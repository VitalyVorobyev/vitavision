/**
 * The calibration session: the target, the photos, the points found in them and the last result.
 * Apart from the editor's store. Nothing here is saved; a reload loses uploaded photos.
 */

import { create } from "zustand";

import { detectTarget, maxPixelsFor } from "../../lib/calibration/detect";
import { buildReport, type CalibrationReport, type ParameterName } from "../../lib/calibration/report";
import { SAMPLE_POSES, SAMPLE_TARGET, SAMPLE_TRUTH, sampleRequest } from "../../lib/calibration/sample";
import {
    classifyViews,
    newView,
    problemOf,
    readinessProblem,
    solverViews,
    type CalibrationView,
    type Detection,
    type SessionProblem,
} from "../../lib/calibration/session";
import { DEFAULT_SOLVE_OPTIONS, type SolveOptions } from "../../lib/calibration/solver";
import { calibrationTargetOf, defaultCalibrationTarget, type CalibrationTarget } from "../../lib/calibration/target";
import type { ImageFrame } from "../../lib/calibration/orientation";
import { appliedOrientation } from "../../lib/calibration/photoOrientation";
import { registerUnsavedWork } from "../../lib/staleChunk";
import { decodeImageBlob, ImageTooLargeError } from "../../lib/wasm/imageDecoder";
import { calibrateCameraWasm, simulateCameraWasm } from "../../lib/wasm/wasmWorkerProxy";

export interface CalibrationState {
    target: CalibrationTarget;
    options: SolveOptions;
    views: CalibrationView[];
    /** The pixel frame the camera is solved in; null while no view is usable. */
    frame: ImageFrame | null;
    detecting: boolean;
    solving: boolean;
    /** Sample photos still being rendered. */
    loadingSample: boolean;
    report: CalibrationReport | null;
    /** Something changed since `report` was solved. */
    stale: boolean;
    /** Why the last `solve` gave no result; cleared by any change. */
    problem: SessionProblem | null;
    /** The simulated camera, when every view is a sample; for `compareWithTruth`. */
    truth: Readonly<Record<ParameterName, number>> | null;

    /** Add photos to the queue. Call `detect` to process them. */
    addFiles: (files: readonly File[]) => void;
    /** Replace the session with the sample set; resolves when all photos are rendered and queued. Await it before `detect`. */
    loadSample: () => Promise<void>;
    /** Stop `loadSample`: its photos go, photos added meanwhile stay, and the target is what it was. */
    cancelSample: () => void;
    removeView: (id: string) => void;
    setExcluded: (id: string, excluded: boolean) => void;
    /** Change the target. Every view goes back to the queue. */
    setTarget: (target: CalibrationTarget) => void;
    setOptions: (options: SolveOptions) => void;
    /** Find the target in the queued views, one after another; resolves when none is left or it is cancelled. */
    detect: () => Promise<void>;
    /** Stop detecting. The view in progress goes back to the queue. */
    cancelDetection: () => void;
    /** Calibrate from the detected views. Sets `report` or `problem`; never rejects. */
    solve: () => Promise<void>;
    /** Remove all views and the result; the target and the options stay. */
    clear: () => void;
}

const EMPTY = {
    views: [],
    frame: null,
    detecting: false,
    solving: false,
    loadingSample: false,
    report: null,
    stale: false,
    problem: null,
    truth: null,
} satisfies Partial<CalibrationState>;

export const useCalibrationStore = create<CalibrationState>((set, get) => {
    // Work in flight compares these with the values it started from: a changed one means that the
    // work was cancelled, or that its result no longer belongs to the session as it is.
    let detectionRun = 0;
    let session = 0;
    let revision = 0;
    /** The target from before `loadSample`, while it runs; null once the user chose another. */
    let targetBeforeSample: CalibrationTarget | null = null;

    /** Replace the views after a change to the session's input. */
    const change = (views: CalibrationView[], more: Partial<CalibrationState> = {}) => {
        revision++;
        const truth = views.length > 0 && views.every((v) => v.source === "sample") ? SAMPLE_TRUTH : null;
        set({ ...classifyViews(views), truth, stale: get().report !== null, problem: null, ...more });
    };

    const updateView = (id: string, patch: Partial<CalibrationView>) =>
        change(get().views.map((v) => (v.id === id ? { ...v, ...patch } : v)));

    const addViews = (items: ReadonlyArray<{ name: string; blob: Blob }>, source: CalibrationView["source"]) => {
        const added = items.map(({ name, blob }) =>
            newView({ id: crypto.randomUUID(), name, src: URL.createObjectURL(blob), source }),
        );
        change([...get().views, ...added]);
    };

    /** Never rejects: whatever goes wrong with one view is that view's outcome. */
    const detectView = async (
        { src }: CalibrationView,
        target: CalibrationTarget,
    ): Promise<{ frame: ImageFrame | null; detection: Detection }> => {
        const maxPixels = maxPixelsFor(target.kind);
        let image;
        let frame: ImageFrame;
        try {
            const blob = await (await fetch(src)).blob();
            image = await decodeImageBlob(blob, maxPixels);
            const orientation = await appliedOrientation(blob);
            if (orientation === null) {
                return { frame: null, detection: { state: "failed", reason: { kind: "unknown-orientation" } } };
            }
            frame = { width: image.width, height: image.height, orientation };
        } catch (error) {
            if (!(error instanceof ImageTooLargeError)) {
                return { frame: null, detection: { state: "failed", reason: { kind: "cannot-decode" } } };
            }
            const { width, height } = error;
            const reason = { kind: "too-large", width, height, maxPixels } as const;
            return { frame: null, detection: { state: "failed", reason } };
        }
        try {
            return { frame, detection: { state: "done", ...(await detectTarget(target, image)) } };
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return { frame, detection: { state: "failed", reason: { kind: "detector-failed", message } } };
        }
    };

    const stopDetection = () => {
        detectionRun++;
        return get().views.map((v): CalibrationView =>
            v.detection.state === "detecting" ? { ...v, detection: { state: "queued" } } : v,
        );
    };

    return {
        target: defaultCalibrationTarget("charuco"),
        options: DEFAULT_SOLVE_OPTIONS,
        ...EMPTY,

        addFiles: (files) => {
            if (files.length === 0) return;
            addViews(
                files.map((file) => ({ name: file.name, blob: file })),
                "upload",
            );
        },

        loadSample: async () => {
            get().clear();
            const started = session;
            targetBeforeSample = get().target;
            set({ target: calibrationTargetOf(SAMPLE_TARGET)!, loadingSample: true });
            try {
                for (let i = 0; i < SAMPLE_POSES.length; i++) {
                    const { png } = await simulateCameraWasm(sampleRequest(i));
                    if (session !== started || !get().loadingSample) return;
                    const blob = new Blob([new Uint8Array(png)], { type: "image/png" });
                    addViews([{ name: `sample-${String(i + 1).padStart(2, "0")}.png`, blob }], "sample");
                }
                if (session === started) set({ loadingSample: false });
            } catch (error) {
                if (session === started) get().cancelSample();
                throw error;
            }
        },

        cancelSample: () => {
            if (!get().loadingSample) return;
            const [sample, own] = [true, false].map((s) => get().views.filter((v) => (v.source === "sample") === s));
            for (const view of sample!) URL.revokeObjectURL(view.src);
            change(own!, { loadingSample: false, target: targetBeforeSample ?? get().target });
        },

        removeView: (id) => {
            const view = get().views.find((v) => v.id === id);
            if (!view) return;
            URL.revokeObjectURL(view.src);
            change(get().views.filter((v) => v.id !== id));
        },

        setExcluded: (id, excluded) => updateView(id, { excluded }),

        setTarget: (target) => {
            targetBeforeSample = null;
            const views = stopDetection().map((v): CalibrationView => ({
                ...v,
                detection: { state: "queued" },
                rmsPx: null,
                maxPx: null,
            }));
            change(views, { target, detecting: false });
        },

        setOptions: (options) => change(get().views, { options }),

        detect: async () => {
            if (get().detecting) return;
            const run = ++detectionRun;
            set({ detecting: true });
            for (;;) {
                const view = get().views.find((v) => v.status === "queued");
                if (!view) break;
                updateView(view.id, { detection: { state: "detecting" } });
                const outcome = await detectView(view, get().target);
                if (run !== detectionRun) return;
                // The view may have been removed meanwhile; then this changes nothing.
                updateView(view.id, outcome);
            }
            set({ detecting: false });
        },

        cancelDetection: () => {
            if (!get().detecting) return;
            const views = stopDetection();
            set({ ...classifyViews(views), detecting: false });
        },

        solve: async () => {
            const { views, frame, options, solving } = get();
            if (solving) return;
            const notReady = readinessProblem(views);
            if (notReady || !frame) {
                set({ problem: notReady });
                return;
            }
            const [startedSession, startedRevision] = [session, revision];
            set({ solving: true, problem: null });
            const input = solverViews(views, frame);
            let report: CalibrationReport;
            try {
                const request = { views: input.map((v) => v.points), options };
                const { calibration, runtimeMs } = await calibrateCameraWasm(request);
                report = buildReport(calibration, input, frame, options, runtimeMs);
            } catch (error) {
                // A problem of views that have changed since says nothing about the ones there now.
                if (session === startedSession) {
                    const points = input.map((v) => v.points);
                    const problem = revision === startedRevision ? problemOf(error, points, frame) : null;
                    set({ solving: false, problem });
                }
                return;
            }
            if (session !== startedSession) return;
            const errors = new Map(report.views.map((v) => [v.id, v]));
            set({
                solving: false,
                report,
                stale: revision !== startedRevision,
                views: get().views.map((v) => {
                    const own = errors.get(v.id);
                    return { ...v, rmsPx: own?.rmsPx ?? null, maxPx: own?.maxPx ?? null };
                }),
            });
        },

        clear: () => {
            detectionRun++;
            session++;
            revision++;
            for (const view of get().views) URL.revokeObjectURL(view.src);
            set(EMPTY);
        },
    };
});

// Uploaded photos live only in this store; the sample set can be rendered again.
registerUnsavedWork(() => useCalibrationStore.getState().views.some((v) => v.source === "upload"));
