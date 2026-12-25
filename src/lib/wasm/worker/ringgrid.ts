import { mapTargetBundle, mergeConfig, type TargetBundle, type RinggridScreenBundle } from "./util";
import { getRinggridModule } from "./modules";
import { fieldHeatmap, type HeatmapColormap, type HeatmapImage } from "../../heatmap";
import { ringgridCountErrors } from "../../../components/targetgen/ringgridTarget";
import type { RinggridBoardFrame } from "../../types";
import type { RingGridConfig } from "../../../components/targetgen/types";

type Json = Record<string, unknown>;

const numOrNull = (v: unknown): number | null => (typeof v === "number" ? v : null);

function ellipseFromWasm(e: Json) {
    return { cx: e.cx as number, cy: e.cy as number, a: e.a as number, b: e.b as number, angle: e.angle as number };
}

function decodeFromWasm(raw: unknown) {
    if (raw == null) return null;
    const d = raw as Json;
    return { observed_word: d.observed_word as number, best_id: d.best_id as number, rotation: d.rotation as number };
}

function fitFromWasm(raw: unknown) {
    if (raw == null) return null;
    const f = raw as Json;
    return {
        rms_residual_outer: numOrNull(f.rms_residual_outer),
        rms_residual_inner: numOrNull(f.rms_residual_inner),
        ransac_inlier_ratio_outer: numOrNull(f.ransac_inlier_ratio_outer),
        ransac_inlier_ratio_inner: numOrNull(f.ransac_inlier_ratio_inner),
        h_reproj_err_px: numOrNull(f.h_reproj_err_px),
    };
}

function ransacFromWasm(raw: unknown) {
    if (raw == null) return null;
    const r = raw as Json;
    return {
        n_candidates: r.n_candidates as number,
        n_inliers: r.n_inliers as number,
        threshold_px: r.threshold_px as number,
        mean_err_px: r.mean_err_px as number,
        p95_err_px: r.p95_err_px as number,
    };
}

/**
 * Adapt the JSON of `detect_with_diagnostics[_rgba]`: `{ result, diagnostics }`, where
 * `result` is the slim `DetectionResult` and `diagnostics.markers[i]` describes
 * `result.detected_markers[i]` (positional, 1:1; checked on ringgrid 0.20.4 against the
 * sample: 89 markers each side, ids and centres identical to `detect_rgba`).
 *
 * Fit and decode metrics live only in the diagnostics. A marker whose code was read has a
 * `decode` block; one labelled from the lattice without reading its code (source
 * `completion`) keeps its `id` and has `decode: null`.
 */
export function adaptRinggridResult(jsonStr: string, width: number, height: number, runtimeMs: number) {
    const raw = JSON.parse(jsonStr) as { result?: Json; diagnostics?: Json };
    const result = raw.result ?? {};
    const diagnostics = raw.diagnostics ?? {};
    const detectedMarkers = (result.detected_markers as Json[] | undefined) ?? [];
    const markerDiagnostics = (diagnostics.markers as Json[] | undefined) ?? [];
    if (markerDiagnostics.length !== detectedMarkers.length) {
        throw new Error(
            `ringgrid diagnostics describe ${markerDiagnostics.length} markers, the result has ${detectedMarkers.length}`,
        );
    }

    const markers = detectedMarkers.map((m, index) => {
        const center = m.center as number[];
        const ellipseInner = m.ellipse_inner as Json | undefined;
        const boardXy = m.board_xy_mm as number[] | null | undefined;
        const gridCoord = m.grid_coord as [number, number] | undefined;
        const diag = markerDiagnostics[index];

        return {
            // The codebook index on coded targets; null on plain targets.
            id: typeof m.id === "number" ? m.id : null,
            confidence: (m.confidence as number) ?? 0,
            center: { x: center[0] ?? NaN, y: center[1] ?? NaN },
            ellipse_outer: ellipseFromWasm(m.ellipse_outer as Json),
            ellipse_inner: ellipseInner
                ? ellipseFromWasm(ellipseInner)
                : { cx: center[0] ?? NaN, cy: center[1] ?? NaN, a: 0, b: 0, angle: 0 },
            decode: decodeFromWasm(diag?.decode),
            fit: fitFromWasm(diag?.fit),
            grid_coord: gridCoord ? { i: gridCoord[0], j: gridCoord[1] } : null,
            board_xy_mm: boardXy ? { x: boardXy[0] ?? NaN, y: boardXy[1] ?? NaN } : null,
        };
    });

    const boardFrame = result.board_frame as RinggridBoardFrame | undefined;

    return {
        status: "success" as const,
        key: "wasm://local",
        storage_mode: "local" as const,
        image_width: width,
        image_height: height,
        summary: {
            marker_count: markers.length,
            decoded_count: markers.filter((m) => m.decode !== null).length,
            ransac: ransacFromWasm(diagnostics.ransac),
            board_frame: boardFrame ?? null,
            runtime_ms: runtimeMs,
        },
        markers,
    };
}

/**
 * The ring-grid detector of a stored config. `config` is `{ board, config }`: a target spec
 * (`schemas/target_spec.json`) and a detection config (`schemas/detect_config.json`).
 *
 * The board goes in whole (it is a complete document; merging a default `hex` lattice into
 * a `rect` one would keep fields the variant does not have). The detection config is merged
 * over `default_config_json(board)` — a complete snapshot is what `with_config` takes, and
 * the fields the library derives from the board (the schema's `readOnly` ones) come from
 * there too. The config's `scale` selects the detection strategy; the detector just calls `detect`.
 */
async function createRinggridDetector(config: Record<string, unknown>) {
    const mod = await getRinggridModule();

    const board =
        (config.board as Record<string, unknown> | undefined) ??
        (JSON.parse(mod.default_board_json()) as Record<string, unknown>);
    const boardJson = JSON.stringify(board);
    const defaults = JSON.parse(mod.default_config_json(boardJson)) as Record<string, unknown>;
    const overrides = (config.config as Record<string, unknown> | undefined) ?? {};
    // `scale` is an internally tagged variant (`fixed` / `adaptive` / `tiers`) and the JSON config is
    // strict: merging an `adaptive` override into the default `fixed` one would keep `diameter_*_px`
    // and be rejected, so a stored scale replaces the default wholesale.
    const detectConfig = {
        ...mergeConfig(defaults, overrides),
        ...("scale" in overrides ? { scale: overrides.scale } : {}),
    };

    return mod.RinggridDetector.with_config(boardJson, JSON.stringify(detectConfig));
}

/** Run the ring-grid detector of `config` (see `createRinggridDetector`). */
export async function handleRinggrid(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
) {
    const detector = await createRinggridDetector(config);
    try {
        const t0 = performance.now();
        // The diagnostics variant returns the same detections plus per-marker fit/decode metrics
        // and the homography RANSAC statistics, at no measurable extra cost on the sample.
        const resultJson = detector.detect_with_diagnostics_rgba(pixels, width, height);
        const runtimeMs = performance.now() - t0;

        return adaptRinggridResult(resultJson, width, height, runtimeMs);
    } finally {
        detector.free();
    }
}

/**
 * The proposal stage's vote map, coloured: `propose_with_heatmap_rgba`, then `heatmap_f32()`
 * (`heatmap_width()` × `heatmap_height()`, the image's size; ringgrid 0.20's proposals sit on its
 * integer maxima, so pixel (i, j) is the image pixel (i, j)).
 */
export async function handleRinggridHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
    colormap: HeatmapColormap,
): Promise<HeatmapImage> {
    const detector = await createRinggridDetector(config);
    try {
        detector.propose_with_heatmap_rgba(pixels, width, height);
        const field = {
            values: detector.heatmap_f32(),
            width: detector.heatmap_width(),
            height: detector.heatmap_height(),
            scale: 1,
            offset: 0,
        };
        return fieldHeatmap(field, colormap);
    } finally {
        detector.free();
    }
}

/** The slice of the ringgrid module the target builder needs (see `RinggridScreenModule`). */
export interface RinggridTargetModule {
    coded_hex_target_json(
        pitch_mm: number,
        rows: number,
        long_row_cols: number,
        outer_radius_mm: number,
        inner_radius_mm: number,
        ring_width_mm: number,
        code_period?: number | null,
    ): string;
    coded_rect_target_json(
        pitch_mm: number,
        rows: number,
        cols: number,
        outer_radius_mm: number,
        inner_radius_mm: number,
        ring_width_mm: number,
        code_period?: number | null,
    ): string;
    plain_hex_target_json(
        pitch_mm: number,
        rows: number,
        long_row_cols: number,
        outer_radius_mm: number,
        inner_radius_mm: number,
        origin_dots: boolean,
    ): string;
    plain_rect_target_json(
        pitch_mm: number,
        rows: number,
        cols: number,
        outer_radius_mm: number,
        inner_radius_mm: number,
        origin_dots: boolean,
    ): string;
    canonical_target_spec_json(target_json: string): string;
}

/**
 * The `ringgrid.target.v6` spec of a ring-grid config, built by the library's own
 * constructors (which validate it and derive what the app must not guess). Throws the
 * library's message for a spec it rejects, e.g. markers that overlap or too few cells for
 * the origin dots.
 *
 * The constructors have no codebook-profile argument and check the number of coded cells
 * against the base codebook (893 codewords). The extended profile (2180) is therefore built
 * with a code period that codes a single cell, after which its real code period and the
 * profile are set on the constructed spec and the result is re-validated by
 * `canonical_target_spec_json`, which counts the cells against the extended codebook.
 */
export function buildRinggridTarget(mod: RinggridTargetModule, c: RingGridConfig): string {
    const problems = ringgridCountErrors(c);
    if (problems.length > 0) throw new Error(problems.join(" "));

    const { pitchMm, rows, markerOuterRadiusMm: outer, markerInnerRadiusMm: inner } = c;
    const hex = c.lattice === "hex";
    const columns = hex ? c.longRowCols : c.cols;
    if (c.marking === "plain") {
        return hex
            ? mod.plain_hex_target_json(pitchMm, rows, columns, outer, inner, c.originDots)
            : mod.plain_rect_target_json(pitchMm, rows, columns, outer, inner, c.originDots);
    }
    const extended = c.profile === "extended";
    const codePeriod = extended ? Math.max(rows, columns) : c.codePeriod;
    const json = hex
        ? mod.coded_hex_target_json(pitchMm, rows, columns, outer, inner, c.markerRingWidthMm, codePeriod)
        : mod.coded_rect_target_json(pitchMm, rows, columns, outer, inner, c.markerRingWidthMm, codePeriod);
    if (!extended) return json;

    const spec = JSON.parse(json) as { coding: Record<string, unknown> };
    spec.coding.codebook_profile = "extended";
    if (c.codePeriod > 1) spec.coding.code_period = c.codePeriod;
    else delete spec.coding.code_period;
    return mod.canonical_target_spec_json(JSON.stringify(spec));
}

export async function handleRinggridTarget(c: RingGridConfig): Promise<string> {
    return buildRinggridTarget(await getRinggridModule(), c);
}

/**
 * Render a `ringgrid.target.v6` target (built by `buildRinggridTarget`) via
 * `@vitavision/ringgrid`'s own renderer, returning the full JSON/SVG/PNG/DXF bundle.
 *
 * Unlike `handleRenderTargetBundle` (calib-targets), `render_target_bundle_json`
 * here takes TWO JSON STRING arguments and runs through the ringgrid WASM
 * module (`getRinggridModule()`), see `ringgridTarget.ts`'s header comment.
 */
export async function handleRenderRinggridBundle(targetJson: string, optionsJson: string): Promise<TargetBundle> {
    const mod = await getRinggridModule();
    const bundle = mod.render_target_bundle_json(targetJson, optionsJson);
    return mapTargetBundle(bundle);
}

/**
 * The printed page size a ring-grid target would occupy for the given render
 * options, as `[width_mm, height_mm]`. Companion to
 * `handleRenderRinggridBundle` for a "will this fit?" check without paying
 * for a full render — used by the board-dimension validation/preview path.
 */
export async function handleRinggridPageSize(targetJson: string, optionsJson: string): Promise<[number, number]> {
    const mod = await getRinggridModule();
    const sizeJson = mod.target_page_size_mm(targetJson, optionsJson);
    return JSON.parse(sizeJson) as [number, number];
}

/** The slice of the ringgrid module the screen renderer needs (see `CalibScreenModule`). */
export interface RinggridScreenModule {
    render_fitted_screen_target_json(
        targetJson: string,
        optionsJson: string,
    ): { png_bytes: Uint8Array; json_text: string; metadata: unknown };
}

/** Fit and render a ring grid for 1:1 display. `json` is the fitted detector spec. */
export function renderRinggridScreenWith(
    mod: RinggridScreenModule,
    targetJson: string,
    optionsJson: string,
): RinggridScreenBundle {
    const bundle = mod.render_fitted_screen_target_json(targetJson, optionsJson);
    return { png: bundle.png_bytes, json: bundle.json_text, metadata: bundle.metadata };
}

export async function handleRenderRinggridScreenTarget(
    targetJson: string,
    optionsJson: string,
): Promise<RinggridScreenBundle> {
    const mod = await getRinggridModule();
    return renderRinggridScreenWith(mod, targetJson, optionsJson);
}
