import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { SAMPLE_POSES } from "../../lib/calibration/sample";
import { readinessProblem, type CalibrationView, type SessionProblem } from "../../lib/calibration/session";
import { useCalibrationStore } from "../../store/calibration/useCalibrationStore";

/** How long the target must stay unchanged before the photos are searched for it: the time to type a number. */
export const DETECT_DELAY_MS = 400;

const isSearched = ({ detection }: CalibrationView) => detection.state === "done" || detection.state === "failed";

export interface CalibrationRun {
    phase: "idle" | "loading-sample" | "detecting" | "solving";
    /** How far `phase` is: photos of the sample made, or photos searched of those that take part. */
    done: number;
    total: number;
    /** Detection was cancelled with photos left. */
    cancelled: boolean;
    cancel: () => void;
    /** Go on after `cancel`; also to be called when photos or a target are added. */
    resume: () => void;
    /** Why there is no up-to-date result; null while one is there or on its way. */
    problem: SessionProblem | null;
    /** Solve once more after the solver failed. */
    retry: () => void;
}

/**
 * Runs the session without a button: queued photos are searched, and once none is left, or the
 * user cancelled, the camera is solved, again after every change. Both run in the worker, so the
 * page stays responsive; 30 photos with 14 000 points take a little over a second to solve.
 */
export function useAutoCalibrate(): CalibrationRun {
    const { views, target, detecting, solving, loadingSample, report, stale, problem } = useCalibrationStore(
        useShallow((s) => ({
            views: s.views,
            target: s.target,
            detecting: s.detecting,
            solving: s.solving,
            loadingSample: s.loadingSample,
            report: s.report,
            stale: s.stale,
            problem: s.problem,
        })),
    );
    const { detect, solve, cancelDetection, cancelSample } = useCalibrationStore.getState();
    const [cancelled, setCancelled] = useState(false);

    const queued = views.some((v) => v.status === "queued");
    const willDetect = queued && !detecting && !loadingSample && !cancelled;
    const settled = views.length > 0 && !detecting && !loadingSample && !willDetect;
    const notReady = settled ? readinessProblem(views) : null;
    const willSolve = settled && !solving && notReady === null && problem === null && (report === null || stale);

    useEffect(() => {
        if (!willDetect) return;
        const timer = setTimeout(() => void detect(), DETECT_DELAY_MS);
        return () => clearTimeout(timer);
    }, [willDetect, target, detect]);

    useEffect(() => {
        if (willSolve) void solve();
    }, [willSolve, solve]);

    const taking = views.filter((v) => !v.excluded);
    return {
        phase: loadingSample
            ? "loading-sample"
            : detecting || willDetect
              ? "detecting"
              : solving || willSolve
                ? "solving"
                : "idle",
        done: loadingSample ? views.filter((v) => v.source === "sample").length : taking.filter(isSearched).length,
        total: loadingSample ? SAMPLE_POSES.length : taking.length,
        cancelled: cancelled && queued,
        cancel: () => {
            if (loadingSample) {
                cancelSample();
                return;
            }
            setCancelled(true);
            cancelDetection();
        },
        resume: () => setCancelled(false),
        problem: notReady ?? problem,
        retry: () => void solve(),
    };
}
