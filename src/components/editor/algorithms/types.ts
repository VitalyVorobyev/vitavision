import type { ComponentType } from "react";

import type { Feature, SampleId } from "../../../store/editor/useEditorStore";
import type { HeatmapColormap, HeatmapImage } from "../../../lib/heatmap";
import type { RunRegion } from "../../../lib/types";

export interface AlgorithmSummaryEntry {
    label: string;
    value: string;
}

export interface DiagnosticEntry {
    level: "info" | "warning" | "error";
    message: string;
    detail?: string;
}

/**
 * An algorithm's stored config: the JSON document its WASM package takes (or, where the
 * call takes several documents, a small object holding them side by side), in the
 * package's own snake_case shape. `AlgorithmConfigFormProps` is generic over it only so
 * a form can be typed more tightly; the editor treats it as opaque JSON.
 */
export type ConfigDocument = Record<string, unknown>;

export interface AlgorithmPreset {
    label: string;
    description?: string;
    config: unknown;
}

export interface AlgorithmConfigFormProps<TConfig = unknown> {
    config: TConfig;
    onChange: (next: TConfig) => void;
    disabled: boolean;
    modal?: boolean | undefined;
}

/** A response map an algorithm can draw under its overlay, computed on demand for its last run. */
export interface AlgorithmHeatmap {
    /** The title of its controls in the results panel. */
    title: string;
    /** The map of a run: `result` is what `runWasm` returned, `pixels` the image it ran on. */
    generate: (args: {
        pixels: Uint8Array;
        width: number;
        height: number;
        result: unknown;
        colormap: HeatmapColormap;
    }) => Promise<HeatmapImage>;
}

/** The region an algorithm reads: a hand-drawn bounding box or line, and what it stands for. */
export interface RegionSpec {
    shape: RunRegion["shape"];
    /** What the region is to the algorithm ("Template", "Line"): its name in the panel and on the canvas. */
    label: string;
}

export interface AlgorithmDefinition {
    id: string;
    title: string;
    description: string;
    blogSlug?: string;
    initialConfig: unknown;
    sampleDefaults?: Partial<Record<SampleId, unknown>>;
    /** Set for an algorithm that runs on a region the user draws; it cannot run without one. */
    region?: RegionSpec;
    /** The region the editor adds when a sample is opened with this algorithm. */
    sampleRegions?: Partial<Record<SampleId, RunRegion>>;
    ConfigComponent: ComponentType<AlgorithmConfigFormProps<unknown>>;
    executionModes?: ["wasm"];
    /** Server-side stub — always throws. Kept for interface compatibility. */
    run: (args: { key: string; storageMode: string; config: unknown }) => Promise<unknown>;
    /** Client-side WASM execution path. Called with decoded image pixels, and the region when the algorithm reads one. */
    runWasm?: (args: {
        pixels: Uint8Array;
        width: number;
        height: number;
        config: unknown;
        region?: RunRegion | undefined;
    }) => Promise<unknown>;
    toFeatures: (result: unknown, runId: string) => Feature[];
    summary: (result: unknown) => AlgorithmSummaryEntry[];
    diagnostics?: (result: unknown) => DiagnosticEntry[];
    presets?: AlgorithmPreset[];
    heatmap?: AlgorithmHeatmap;
    /** The library's own output of a run, as a JSON document; the results panel offers it as a download. */
    rawResult?: (result: unknown) => Record<string, unknown>;
}

export interface AlgorithmRunResult {
    runId: string;
    result: unknown;
}
