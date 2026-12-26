/**
 * The views of a calibration session and their status, as pure functions. The store
 * (`src/store/calibration/useCalibrationStore.ts`) applies them after every change.
 */

import { MIN_POINTS_PER_VIEW, nearlyCollinear, type PointPair } from "./correspondences";
import { mapPoint, storedSize, withOrientation, type ImageFrame, type Orientation } from "./orientation";
import { MIN_VIEWS } from "./solver";
import { estimatedTiltDeg, WEAK_TILT_DEG } from "./tilt";

/** Why a view cannot take part. */
export type UnusableReason =
    /** The file is not an image this browser can read. */
    | { kind: "cannot-decode" }
    | { kind: "too-large"; width: number; height: number; maxPixels: number }
    /** How the photo was held is not known, so neither is its place in the camera's pixel frame. */
    | { kind: "unknown-orientation" }
    | { kind: "no-target" }
    /** A board was found, but its corners are not on the stated one. */
    | { kind: "other-target" }
    | { kind: "too-few-points"; found: number; needed: number }
    /** All points but at most one are on one line. */
    | { kind: "points-on-a-line" }
    /** Another size than most views, so another camera, zoom or crop. Sizes are upright, as shown. */
    | { kind: "size-differs"; width: number; height: number; expectedWidth: number; expectedHeight: number }
    /** The detector refused its input; the message is the library's. */
    | { kind: "detector-failed"; message: string };

export type ViewStatus = "queued" | "detecting" | "detected" | "unusable" | "excluded";

/** What detection has found so far. */
export type Detection =
    | { state: "queued" }
    | { state: "detecting" }
    | { state: "done"; points: PointPair[]; offBoard: number }
    | { state: "failed"; reason: UnusableReason };

export interface CalibrationView {
    id: string;
    name: string;
    /** blob: URL of the image; the store owns and revokes it. */
    src: string;
    source: "upload" | "sample";
    /** The image as shown, upright; null until decoded. Points are in its pixels. */
    frame: ImageFrame | null;
    /** The user left the view out. Its points are kept. */
    excluded: boolean;
    detection: Detection;
    /** Follows from the fields above and the other views (`classifyViews`). */
    status: ViewStatus;
    /** Set exactly when `status` is "unusable". */
    reason: UnusableReason | null;
    /** From the last solve the view took part in; null before one. */
    rmsPx: number | null;
    maxPx: number | null;
}

export function newView(view: Pick<CalibrationView, "id" | "name" | "src" | "source">): CalibrationView {
    return {
        ...view,
        frame: null,
        excluded: false,
        detection: { state: "queued" },
        status: "queued",
        reason: null,
        rmsPx: null,
        maxPx: null,
    };
}

export const pointsOf = (view: CalibrationView): PointPair[] =>
    view.detection.state === "done" ? view.detection.points : [];

/** Why the view's own detection rules it out; null when it does not. */
function ownReason({ detection }: CalibrationView): UnusableReason | null {
    if (detection.state === "failed") return detection.reason;
    if (detection.state !== "done") return null;
    const { points, offBoard } = detection;
    if (points.length === 0) return { kind: offBoard > 0 ? "other-target" : "no-target" };
    if (points.length < MIN_POINTS_PER_VIEW) {
        return { kind: "too-few-points", found: points.length, needed: MIN_POINTS_PER_VIEW };
    }
    return nearlyCollinear(points) ? { kind: "points-on-a-line" } : null;
}

/** The commonest value; the first one among equals. */
function commonest<T extends string | number>(values: readonly T[]): T | null {
    const counts = new Map<T, number>();
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
    let best: T | null = null;
    for (const [v, n] of counts) if (best === null || n > counts.get(best)!) best = v;
    return best;
}

const sizeKey = (frame: ImageFrame): string => storedSize(frame).join("x");

/**
 * The views with `status` and `reason` brought up to date, and the pixel frame the camera is solved
 * in. That is the frame most usable views share, first by the size the sensor wrote (photos taken
 * upright and sideways have the same), then by how they are turned, so the camera parameters
 * belong to the images as the user sees most of them. Null while no view is usable.
 */
export function classifyViews(views: readonly CalibrationView[]): {
    views: CalibrationView[];
    frame: ImageFrame | null;
} {
    const own = views.map(ownReason);
    const candidates = views.flatMap((v, i) =>
        !v.excluded && v.detection.state === "done" && v.frame && own[i] === null ? [v.frame] : [],
    );
    const size = commonest(candidates.map(sizeKey));
    const sameSize = candidates.filter((f) => sizeKey(f) === size);
    const orientation = commonest<Orientation>(sameSize.map((f) => f.orientation));
    const frame = sameSize.find((f) => f.orientation === orientation) ?? null;

    const classified = views.map((view, i): CalibrationView => {
        if (view.excluded) return { ...view, status: "excluded", reason: null };
        if (view.detection.state === "queued" || view.detection.state === "detecting") {
            return { ...view, status: view.detection.state, reason: null };
        }
        let reason = own[i]!;
        if (reason === null && view.frame && frame && sizeKey(view.frame) !== size) {
            const expected = withOrientation(frame, view.frame.orientation);
            reason = {
                kind: "size-differs",
                width: view.frame.width,
                height: view.frame.height,
                expectedWidth: expected.width,
                expectedHeight: expected.height,
            };
        }
        return { ...view, status: reason ? "unusable" : "detected", reason };
    });
    return { views: classified, frame };
}

/** What stops the whole session from giving a camera. */
export type SessionProblem =
    | { kind: "too-few-views"; usable: number; needed: number }
    /** The target faces the camera, or is tilted the same way, in every view. */
    | { kind: "too-little-tilt" }
    /** The views are tilted enough, but the solver's linear start fails on them: too few for their distortion. */
    | { kind: "undetermined" }
    | { kind: "solver-failed"; message: string };

/** Whether the detected views are enough to solve; null when they are. */
export function readinessProblem(views: readonly CalibrationView[]): SessionProblem | null {
    const usable = views.filter((v) => v.status === "detected").length;
    return usable < MIN_VIEWS ? { kind: "too-few-views", usable, needed: MIN_VIEWS } : null;
}

/**
 * What the library's error for `views` (points in `frame`) means. It refuses views that do not
 * determine the intrinsics with one message, whether they lack tilt or its start from a camera
 * without distortion fails, as it does on three or four well-tilted views of a wide lens.
 */
export function problemOf(
    error: unknown,
    views: ReadonlyArray<readonly PointPair[]>,
    frame: ImageFrame,
): SessionProblem {
    const message = error instanceof Error ? error.message : String(error);
    if (!/do not determine the camera intrinsics/.test(message)) return { kind: "solver-failed", message };
    return { kind: estimatedTiltDeg(views, frame) < WEAK_TILT_DEG ? "too-little-tilt" : "undetermined" };
}

/** The detected views with their points in `frame`, ready for the solver. */
export function solverViews(
    views: readonly CalibrationView[],
    frame: ImageFrame,
): Array<{ id: string; frame: ImageFrame; points: PointPair[] }> {
    return views.flatMap((view) => {
        const own = view.frame;
        if (view.status !== "detected" || !own) return [];
        const points = pointsOf(view).map((p) => ({ ...p, imagePx: mapPoint(own, frame, p.imagePx) }));
        return [{ id: view.id, frame: own, points }];
    });
}
