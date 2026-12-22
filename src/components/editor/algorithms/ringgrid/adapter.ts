import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { Feature, RingMarkerFeature } from "../../../../store/editor/useEditorStore";
import type { RinggridDetectResult } from "../../../../lib/types";
import { detectRinggridWasm, generateRinggridHeatmap } from "../../../../lib/wasm/wasmWorkerProxy";

import { createConfigForm } from "../createConfigForm";
import { runConfigOf, keepRunConfig } from "../runConfig";
import { initialConfig, plainSampleConfig } from "./config";
import { schema } from "./schema";
import { ui } from "./ui";

const RAD_TO_DEG = 180 / Math.PI;
/** A ringgrid code has 16 sectors; its decoded rotation is reported in sectors. */
const DEG_PER_CODE_SECTOR = 360 / 16;

/** Whether the run's target has rings without a code, so there is nothing to decode. */
const isPlainBoard = (result: RinggridDetectResult): boolean =>
    (runConfigOf(result).board as { coding?: { kind?: string } } | undefined)?.coding?.kind === "plain";

const toSummary = (result: RinggridDetectResult): AlgorithmSummaryEntry[] => {
    const { marker_count, decoded_count, ransac, board_frame, runtime_ms } = result.summary;
    const rows: AlgorithmSummaryEntry[] = [{ label: "Markers", value: `${marker_count}` }];
    if (!isPlainBoard(result)) {
        rows.push({ label: "Decoded", value: `${decoded_count} / ${marker_count}` });
    }
    if (ransac) {
        rows.push(
            { label: "RANSAC inliers", value: `${ransac.n_inliers} / ${ransac.n_candidates}` },
            { label: "Mean reproj. error", value: `${ransac.mean_err_px.toFixed(2)} px` },
        );
    }
    if (board_frame) {
        rows.push({ label: "Board complete", value: board_frame.complete ? "yes" : "no" });
    }
    rows.push({ label: "Runtime", value: `${runtime_ms.toFixed(2)} ms` });
    return rows;
};

/** Group of a marker: its code was read, it has an id without reading it, only a lattice cell, or no label. */
const markerKind = (marker: RinggridDetectResult["markers"][number]): string => {
    if (marker.decode) return "ringgrid_decoded";
    if (marker.id !== null) return "ringgrid_undecoded";
    return marker.grid_coord ? "ringgrid" : "ringgrid_proposal";
};

const toDiagnostics = (result: RinggridDetectResult): DiagnosticEntry[] => {
    if (result.summary.marker_count === 0) {
        return [
            {
                level: "warning",
                message: "No markers detected",
                detail: "Check that the board parameters match the target in the image.",
            },
        ];
    }
    if (result.summary.board_frame?.kind === "relative_canonical") {
        return [
            {
                level: "info",
                message: "Board origin not resolved",
                detail: "Grid coordinates are relative to the detected grid, not to the board's origin.",
            },
        ];
    }
    return [];
};

const toFeatures = (result: RinggridDetectResult, runId: string): Feature[] => {
    return result.markers.map((marker, index): RingMarkerFeature => ({
        id: `rg-${index}-${runId}`,
        type: "ring_marker",
        source: "algorithm",
        algorithmId: "ringgrid",
        runId,
        readonly: true,
        x: marker.center.x,
        y: marker.center.y,
        outerEllipse: {
            cx: marker.ellipse_outer.cx,
            cy: marker.ellipse_outer.cy,
            a: marker.ellipse_outer.a,
            b: marker.ellipse_outer.b,
            angleDeg: marker.ellipse_outer.angle * RAD_TO_DEG,
        },
        innerEllipse: {
            cx: marker.ellipse_inner.cx,
            cy: marker.ellipse_inner.cy,
            a: marker.ellipse_inner.a,
            b: marker.ellipse_inner.b,
            angleDeg: marker.ellipse_inner.angle * RAD_TO_DEG,
        },
        meta: {
            kind: markerKind(marker),
            markerId: marker.id,
            grid: marker.grid_coord ?? undefined,
            score: marker.confidence,
            // Parametric angle on the outer ellipse from its major axis (ringgrid `DecodeMetrics::rotation`).
            rotation: marker.decode ? marker.decode.rotation * DEG_PER_CODE_SECTOR : undefined,
            targetPosition: marker.board_xy_mm ? { x: marker.board_xy_mm.x, y: marker.board_xy_mm.y } : undefined,
        },
    }));
};

export const ringgridAlgorithm: AlgorithmDefinition = {
    id: "ringgrid",
    title: "Ring Grid",
    description: "Detect concentric ring markers on a hex-lattice grid with binary code bands.",
    initialConfig,
    sampleDefaults: {
        ringgrid: { ...initialConfig },
        "ringgrid-plain": plainSampleConfig,
    },
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui }),
    run: () => Promise.reject(new Error("Ring Grid detection is only available via client-side WASM.")),
    runWasm: async ({ pixels, width, height, config }) =>
        keepRunConfig(await detectRinggridWasm(pixels, width, height, config), config),
    toFeatures: (result, runId) => toFeatures(result as RinggridDetectResult, runId),
    summary: (result) => toSummary(result as RinggridDetectResult),
    diagnostics: (result) => toDiagnostics(result as RinggridDetectResult),
    heatmap: {
        title: "Proposal Heatmap",
        generate: ({ pixels, width, height, result, colormap }) =>
            generateRinggridHeatmap(pixels, width, height, runConfigOf(result), colormap),
    },
};
