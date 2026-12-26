/** The page's words and number formats, in one place. */

import type { PlanarIntrinsicsExport } from "@vitavision/calibration";

import type { SessionProblem, UnusableReason } from "../../lib/calibration/session";

type NoSigma = Extract<PlanarIntrinsicsExport["uncertainty"], { status: "unavailable" }>["reason"]["kind"];

/** Why a photo is unusable, short enough for its row in the list. */
export function reasonText(reason: UnusableReason): string {
    switch (reason.kind) {
        case "cannot-decode":
            return "Not readable";
        case "too-large":
            return `${reason.width} × ${reason.height}, limit ${reason.maxPixels / 1e6} MP`;
        case "unknown-orientation":
            return "Orientation unknown";
        case "no-target":
            return "Target not found";
        case "other-target":
            return "Different target";
        case "too-few-points":
            return `${reason.found} points, ${reason.needed} needed`;
        case "points-on-a-line":
            return "Points on one line";
        case "size-differs":
            return `${reason.width} × ${reason.height}, others ${reason.expectedWidth} × ${reason.expectedHeight}`;
        case "detector-failed":
            return `Detection failed: ${reason.message}`;
    }
}

export function problemText(problem: SessionProblem): { title: string; text: string } {
    switch (problem.kind) {
        case "too-few-views":
            return { title: "Too few photos", text: `${problem.usable} usable, ${problem.needed} needed` };
        case "too-little-tilt":
            return { title: "Too little tilt", text: "Tilt the target differently in each photo." };
        case "undetermined":
            return { title: "Calibration failed", text: "Add more photos." };
        case "solver-failed":
            return { title: "Calibration failed", text: problem.message };
    }
}

export const NO_SIGMA_TEXT: Readonly<Record<NoSigma, string>> = {
    not_converged: "the solution did not converge",
    rank_deficient: "the photos do not determine every parameter",
    at_bound: "a parameter is at its limit",
    no_redundancy: "too few points",
    not_computed: "not computed",
    calibration_without_covariance: "not computed",
};

/** `toFixed` without a negative zero. */
export function fixed(value: number, decimals: number): string {
    const text = value.toFixed(decimals);
    return Number(text) === 0 ? text.replace("-", "") : text;
}

/** The decimals that show `sigma` with two significant digits, up to `most`; `most` without a sigma. */
export function decimalsFor(sigma: number | null, most: number): number {
    if (sigma === null || !(sigma > 0)) return most;
    return Math.min(most, Math.max(0, 1 - Math.floor(Math.log10(sigma))));
}

/** A length in pixels, without its unit. */
export const px = (value: number): string => fixed(value, 3);
