import type {
    CalibRawRun,
    CalibrationDetectionQuality,
    CalibrationCircleCandidate,
    CalibrationCircleMatch,
    CalibrationMarker,
    CalibrationTargetResult,
} from "../../../../lib/types";
import { DETECTION_COLORS } from "../../../../store/editor/featureColors";
import type { ArUcoMarkerFeature, Feature } from "../../../../store/editor/useEditorStore";
import type { PositionCovariance } from "../../../../lib/covariance";
import { sweepOn } from "../../../../lib/wasm/worker/sweep";
import { uncertaintyOn, upscaleWithoutRefiner } from "../chessDetectorUi";
import { runConfigOf } from "../runConfig";
import type { DiagnosticEntry } from "../types";

const averagePoint = (points: Array<{ x: number; y: number }>): { x: number; y: number } => {
    const total = points.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
    return {
        x: total.x / points.length,
        y: total.y / points.length,
    };
};

/**
 * The detection-quality rows a practitioner reads first: the leave-one-out corner residual, for a
 * chessboard the grid cell size, and, when the run computed position covariances, the median σ
 * and the noise σ. Shared by the five calib-targets detectors (same `quality` block).
 */
export const detectionQualitySummary = (
    quality: CalibrationDetectionQuality | null,
    cellSize: number | null = null,
): Array<{ label: string; value: string }> => {
    const rows: Array<{ label: string; value: string }> = [];
    if (quality?.local_residual_rms_px != null) {
        rows.push({ label: "Residual RMS", value: `${quality.local_residual_rms_px.toFixed(2)} px` });
    }
    if (cellSize !== null) {
        rows.push({ label: "Cell size", value: `${cellSize.toFixed(1)} px` });
    }
    if (quality?.median_sigma_px != null) {
        rows.push({ label: "Median σ", value: `${quality.median_sigma_px.toFixed(3)} px` });
    }
    if (quality?.noise_sigma != null) {
        rows.push({ label: "Noise σ", value: quality.noise_sigma.toFixed(2) });
    }
    return rows;
};

/** Whether the run a result comes from was a multi-config sweep. */
export const ranSweep = (result: unknown): boolean => sweepOn(runConfigOf(result));

/**
 * Uncertainty was asked for but no corner has one. On upscaled input only the image refiner reports
 * it (since calib-targets 0.18.2), and without an estimate of the image's noise nothing does (rendered
 * or heavily processed images). A sweep runs its presets' front-ends, which do not upscale; only the
 * chessboard's takes the user's.
 */
export const uncertaintyDiagnostics = (result: {
    detection: { kind: string; corners: Array<{ covariance?: PositionCovariance | undefined }> };
}): DiagnosticEntry[] => {
    const { kind, corners } = result.detection;
    const { chess } = runConfigOf(result);
    if (!uncertaintyOn(chess) || corners.length === 0 || corners.some((corner) => corner.covariance)) return [];
    const upscaled = upscaleWithoutRefiner(chess) && (kind === "chessboard" || !ranSweep(result));
    return [
        {
            level: "info",
            message: "No position uncertainty",
            detail: upscaled ? "Upscaled input needs the image refiner." : "The image noise could not be estimated.",
        },
    ];
};

/** A run as a file: the library's own output with the config it ran on (`AlgorithmDefinition.rawResult`). */
export const calibRawResult = (algorithm: string, result: unknown): Record<string, unknown> => {
    const { raw, summary } = result as { raw: CalibRawRun; summary: { runtime_ms: number } };
    const { config, result: detection, diagnostics } = raw;
    return {
        tool: "calib-targets",
        algorithm,
        config,
        time_ms: summary.runtime_ms,
        result: detection,
        ...(diagnostics !== undefined && { diagnostics }),
    };
};

export const calibrationSummary = (result: CalibrationTargetResult): Array<{ label: string; value: string }> => {
    const summary = [
        { label: "Kind", value: result.detection.kind },
        { label: "Corners", value: `${result.summary.corner_count}` },
        ...detectionQualitySummary(result.quality, result.cell_size),
        { label: "Runtime", value: `${result.summary.runtime_ms.toFixed(2)} ms` },
    ];

    if (result.summary.marker_count !== null) {
        summary.push({ label: "Markers", value: `${result.summary.marker_count}` });
    }
    if (result.summary.circle_match_count !== null) {
        summary.push({ label: "Circle matches", value: `${result.summary.circle_match_count}` });
    }
    if (result.summary.alignment_inliers !== null) {
        summary.push({ label: "Alignment inliers", value: `${result.summary.alignment_inliers}` });
    }
    if (result.summary.alignment_runner_up_inliers !== null) {
        summary.push({ label: "Runner-up inliers", value: `${result.summary.alignment_runner_up_inliers}` });
    }

    return summary;
};

export const calibrationCornerFeatures = (
    result: CalibrationTargetResult,
    runId: string,
    algorithmId: string,
    color = DETECTION_COLORS.corner,
): Feature[] => {
    return result.detection.corners.map((corner, index) => ({
        id: corner.id,
        type: "point",
        source: "algorithm",
        algorithmId,
        runId,
        readonly: true,
        x: corner.x,
        y: corner.y,
        color,
        label: `corner ${index + 1}`,
        meta: {
            kind: result.detection.kind,
            score: corner.score,
            grid: corner.grid ?? undefined,
            cornerId: corner.corner_id,
            targetPosition: corner.target_position ?? undefined,
        },
        ...(corner.covariance && { covariance: corner.covariance }),
    }));
};

export const calibrationMarkerFeatures = (
    markers: CalibrationMarker[] | null,
    runId: string,
    algorithmId: string,
): Feature[] => {
    if (!markers) {
        return [];
    }

    return markers
        .filter((marker) => marker.corners_img !== null && marker.corners_img.length === 4)
        .map((marker) => {
            const imgCorners = marker.corners_img as Array<{ x: number; y: number }>;
            const center = averagePoint(imgCorners);
            const corners = imgCorners.flatMap((c) => [c.x, c.y]) as ArUcoMarkerFeature["corners"];
            const feature: ArUcoMarkerFeature = {
                id: `${algorithmId}-marker-${marker.id}`,
                type: "aruco_marker",
                source: "algorithm",
                algorithmId,
                runId,
                readonly: true,
                x: center.x,
                y: center.y,
                corners,
                label: `marker ${marker.id}`,
                meta: {
                    kind: "marker",
                    markerId: marker.id,
                    gridCell: marker.grid_cell,
                    score: marker.score,
                    rotation: marker.rotation,
                    hamming: marker.hamming,
                    borderScore: marker.border_score,
                    code: marker.code,
                    inverted: marker.inverted,
                },
            };
            return feature;
        });
};

export const calibrationCircleMatchFeatures = (
    matches: CalibrationCircleMatch[] | null,
    candidates: CalibrationCircleCandidate[] | null,
    runId: string,
    algorithmId: string,
    color = DETECTION_COLORS.marker,
): Feature[] => {
    if (!matches || !candidates) return [];

    return matches
        .filter((m) => m.matched_index !== null && m.matched_index < candidates.length)
        .flatMap((m) => {
            const candidate = candidates[m.matched_index!];
            if (!candidate) return [];
            return [
                {
                    id: `${algorithmId}-circle-match-${m.expected.cell.i}-${m.expected.cell.j}`,
                    type: "point" as const,
                    source: "algorithm" as const,
                    algorithmId,
                    runId,
                    readonly: true,
                    x: candidate.center_img.x,
                    y: candidate.center_img.y,
                    color,
                    label: `(${m.expected.cell.i}, ${m.expected.cell.j})`,
                    meta: {
                        kind: "circle_match",
                        grid: m.expected.cell,
                        polarity: m.expected.polarity,
                        score: candidate.score,
                        contrast: candidate.contrast,
                        offsetCells: m.offset_cells,
                    },
                },
            ];
        });
};
