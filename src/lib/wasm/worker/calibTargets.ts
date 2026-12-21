import {
    generateId,
    toPoint,
    toPointOrNull,
    toPointArray,
    toPointArrayOrNull,
    gridFromWasm,
    alignmentFromWasm,
    mergeConfig,
    unwrapMaps,
    qualityFromWasm,
    mapTargetBundle,
    type TargetBundle,
    type RawTargetBundle,
    type ScreenBundle,
} from "./util";
import { getCalibModule } from "./modules";

export function adaptCalibTargetResult(
    raw: unknown,
    algorithm: "chessboard" | "charuco" | "markerboard",
    width: number,
    height: number,
    runtimeMs: number,
) {
    if (raw === null || raw === undefined) {
        // No detection - return empty result
        const kind = algorithm === "markerboard" ? "checkerboard_marker" : algorithm;
        return {
            status: "success" as const,
            key: "wasm://local",
            storage_mode: "local" as const,
            algorithm,
            image_width: width,
            image_height: height,
            frame: {
                name: "image_px_center" as const,
                origin: "top_left" as const,
                x_axis: "right" as const,
                y_axis: "down" as const,
                units: "pixels" as const,
            },
            summary: {
                corner_count: 0,
                marker_count: null,
                circle_candidate_count: null,
                circle_match_count: null,
                alignment_inliers: null,
                alignment_runner_up_inliers: null,
                runtime_ms: runtimeMs,
            },
            detection: { kind, corners: [] },
            markers: null,
            alignment: null,
            circle_candidates: null,
            circle_matches: null,
            quality: null,
            cell_size: null,
        };
    }

    const r = raw as Record<string, unknown>;
    const detection = r.detection as { kind: string; corners: Array<Record<string, unknown>> };
    const kind = detection.kind;

    // Map LabeledCorner { position: [x, y], grid, id, target_position, score }
    // to CalibrationCorner { id, x, y, x_norm, y_norm, score, grid, corner_id, target_position }
    const corners = detection.corners.map((c, idx) => {
        const pos = toPoint(c.position);
        // calib-targets 0.10.1 renamed the wire grid coordinate from
        // GridCoords{i,j} to Coord{u,v}; map it back onto the internal {i,j}
        // shape the rest of the app (overlays, feature meta) still uses.
        const grid = gridFromWasm(c.grid);
        return {
            id: generateId(),
            x: pos.x,
            y: pos.y,
            x_norm: pos.x / width,
            y_norm: pos.y / height,
            score: (c.score as number) ?? 0,
            grid,
            // 0.10.1 chessboard corners carry `input_index` instead of `id`/
            // `target_position`; charuco/markerboard corners still carry `id`.
            // Prefer input_index, then id, then fall back to array position.
            corner_id: (c.input_index as number) ?? (c.id as number) ?? idx,
            target_position: toPointOrNull(c.target_position),
        };
    });

    // Map markers for charuco — WASM returns corners as [[x,y], ...] arrays
    let markers = null;
    if (algorithm === "charuco" && r.markers) {
        const rawMarkers = r.markers as Array<Record<string, unknown>>;
        markers = rawMarkers.map((m) => {
            const gc = m.gc as { u: number; v: number };
            return {
                id: m.id as number,
                grid_cell: { gx: gc.u, gy: gc.v },
                rotation: m.rotation as number,
                hamming: m.hamming as number,
                score: m.score as number,
                border_score: m.border_score as number,
                code: m.code as number,
                inverted: m.inverted as boolean,
                corners_rect: toPointArray(m.corners_rect),
                corners_img: toPointArrayOrNull(m.corners_img),
            };
        });
    }

    // Map circle data for markerboard
    let circleCandidates = null;
    let circleMatches = null;
    let alignmentInliers = null;
    let alignmentRunnerUpInliers = null;
    if (algorithm === "markerboard") {
        if (r.circle_candidates) {
            circleCandidates = (r.circle_candidates as Array<Record<string, unknown>>).map((cc) => ({
                center_img: toPoint(cc.center_img),
                cell: cc.cell as { i: number; j: number },
                polarity: cc.polarity as "white" | "black",
                score: cc.score as number,
                contrast: cc.contrast as number,
            }));
        }
        if (r.circle_matches) {
            circleMatches = (r.circle_matches as Array<Record<string, unknown>>).map((cm) => ({
                expected: cm.expected as { cell: { i: number; j: number }; polarity: "white" | "black" },
                matched_index: (cm.matched_index as number) ?? null,
                offset_cells: (cm.offset_cells as { di: number; dj: number }) ?? null,
            }));
        }
        alignmentInliers = (r.alignment_inliers as number) ?? null;
        alignmentRunnerUpInliers = (r.alignment_runner_up_inliers as number) ?? null;
    }

    // Alignment (charuco and markerboard)
    const alignment = r.alignment ? alignmentFromWasm(r.alignment) : null;

    return {
        status: "success" as const,
        key: "wasm://local",
        storage_mode: "local" as const,
        algorithm,
        image_width: width,
        image_height: height,
        frame: {
            name: "image_px_center" as const,
            origin: "top_left" as const,
            x_axis: "right" as const,
            y_axis: "down" as const,
            units: "pixels" as const,
        },
        summary: {
            corner_count: corners.length,
            marker_count: markers ? markers.length : null,
            circle_candidate_count: circleCandidates ? circleCandidates.length : null,
            circle_match_count: circleMatches ? circleMatches.filter((m) => m.matched_index !== null).length : null,
            alignment_inliers: alignmentInliers,
            alignment_runner_up_inliers: alignmentRunnerUpInliers,
            runtime_ms: runtimeMs,
        },
        detection: { kind, corners },
        markers,
        alignment,
        circle_candidates: circleCandidates,
        circle_matches: circleMatches,
        quality: qualityFromWasm(r.quality),
        cell_size: typeof r.cell_size === "number" ? r.cell_size : null,
    };
}

/** Shape of `diagnose_marker_board` after `unwrapMaps`. */
export interface MarkerBoardDiagnosis {
    result?: { corners: unknown[]; alignment: unknown; quality?: unknown } | null | undefined;
    diagnostics?:
        | {
              circle_candidates: unknown[];
              circle_matches: unknown[];
              alignment_inliers: number;
              alignment_runner_up_inliers: number;
              alignment_ambiguous: boolean;
          }
        | null
        | undefined;
}

/**
 * Turn a (Map-unwrapped) `diagnose_marker_board` payload into the internal
 * `{ detection, alignment, circle_* }` shape `adaptCalibTargetResult` expects,
 * or `null` when the detector found nothing.
 *
 * Throws when the detector reports `alignment_ambiguous`. calib-targets 0.15
 * resolves the board frame by hypothesis-and-verify over the four 90-degree
 * rotations; when a second frame explains the circles as well as the best one
 * it returns NO result at all (`result` is `undefined`, the corners are
 * withheld) rather than guessing. Without this check that case would fall into
 * the "nothing detected" branch and surface as a misleading "No corners
 * detected" — the board is there, it is its orientation that is undecidable.
 * `== null`, not `=== null`: Rust `None` serialises as `undefined`.
 */
export function adaptMarkerBoardDiagnosis(withDiag: MarkerBoardDiagnosis) {
    const diag = withDiag.diagnostics;
    if (withDiag.result == null) {
        if (diag?.alignment_ambiguous) {
            throw new Error(
                `Marker board orientation is ambiguous: a second board frame explains the circles as well as the best one ` +
                    `(${diag.alignment_inliers} vs ${diag.alignment_runner_up_inliers} circle inliers), so no alignment was returned. ` +
                    `Check that the three circle cells and polarities (and the circle diameter) match the printed board.`,
            );
        }
        return null;
    }
    return {
        detection: { kind: "checkerboard_marker", corners: withDiag.result.corners },
        alignment: withDiag.result.alignment,
        quality: withDiag.result.quality,
        circle_candidates: diag?.circle_candidates ?? [],
        circle_matches: diag?.circle_matches ?? [],
        alignment_inliers: diag?.alignment_inliers ?? null,
        alignment_runner_up_inliers: diag?.alignment_runner_up_inliers ?? null,
    };
}

/** A config document is an object; anything else is a malformed deep link or a caller bug. */
const asRecord = (value: unknown, what: string): Record<string, unknown> => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(`${what} must be an object`);
    }
    return value as Record<string, unknown>;
};

/**
 * Run one of the three board detectors. `config` is the package's own params document:
 *
 * - chessboard: `{ chess, params }` — `detect_chessboard` takes the ChESS front-end
 *   (`schemas/chess_config.json`) and the chessboard params (`schemas/chessboard_params.json`)
 *   as separate arguments.
 * - charuco / markerboard: `CharucoParams` / `MarkerBoardParams`, which carry their front-end
 *   under `chess`, so the separate argument is `null`.
 *
 * Each is merged over the library's defaults first, so a document with fields missing (a
 * hand-edited deep link) is completed rather than rejected. `mergeConfig`, not `deepMerge`:
 * the ChESS config holds externally tagged enums (`strategy`, `refiner`, `multiscale`, `upscale`), and
 * merging the default's variant key into another variant's yields an invalid two-key object.
 */
export async function handleCalibTarget(
    algorithm: "chessboard" | "charuco" | "markerboard",
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
) {
    const mod = await getCalibModule();

    // Convert RGBA to grayscale
    const gray = mod.rgba_to_gray(pixels, width, height);

    const t0 = performance.now();
    let result: unknown;

    if (algorithm === "chessboard") {
        const chess = mergeConfig(
            mod.default_chess_config() as Record<string, unknown>,
            asRecord(config.chess ?? {}, "chessboard config.chess"),
        );
        const params = mergeConfig(
            mod.default_chessboard_params() as Record<string, unknown>,
            asRecord(config.params ?? {}, "chessboard config.params"),
        );
        const raw = mod.detect_chessboard(width, height, gray, chess, params) as {
            corners: unknown[];
            cell_size: number | null;
            quality: unknown;
        } | null;
        // 0.18 returns { corners, cell_size, quality }. Re-wrap into the internal
        // { detection: { kind, corners } } shape adaptCalibTargetResult and the rest
        // of the app expect.
        result = raw
            ? {
                  detection: { kind: "chessboard", corners: raw.corners },
                  cell_size: raw.cell_size,
                  quality: raw.quality,
              }
            : null;
    } else if (algorithm === "charuco") {
        // The defaults depend on the board (marker size, dictionary), so they are asked for
        // with the board the config describes.
        const board = asRecord(config.board, "charuco config.board");
        const defaults = mod.default_charuco_params(
            board.rows as number,
            board.cols as number,
            board.marker_size_rel as number,
            board.dictionary as string,
        ) as Record<string, unknown>;
        const params = mergeConfig(defaults, config);
        // calib-targets 0.18 returns `null` for "no board found" (it used to throw
        // "chessboard not detected"); invalid input still throws. A miss is an empty result.
        const raw = mod.detect_charuco(width, height, gray, null, params) as {
            corners: unknown[];
            markers: unknown[];
            alignment: unknown;
            quality: unknown;
        } | null;
        // 0.18 returns { corners, markers, alignment, quality }.
        result = raw
            ? {
                  detection: { kind: "charuco", corners: raw.corners },
                  markers: raw.markers,
                  alignment: raw.alignment,
                  quality: raw.quality,
              }
            : null;
    } else {
        const defaults = mod.default_marker_board_params() as Record<string, unknown>;
        const params = mergeConfig(defaults, config);
        // 0.10.1 flattened MarkerBoardDetectionResult to { corners, alignment } and
        // moved circle_candidates / circle_matches / alignment_inliers into the
        // diagnostics channel. Call the diagnose_* variant and deep-unwrap
        // its Map-based payload (see unwrapMaps) to keep those fields populated —
        // the overlay's circle-candidate/match rendering depends on them.
        result = adaptMarkerBoardDiagnosis(
            unwrapMaps(mod.diagnose_marker_board(width, height, gray, null, params)) as MarkerBoardDiagnosis,
        );
    }

    const runtimeMs = performance.now() - t0;

    return adaptCalibTargetResult(result, algorithm, width, height, runtimeMs);
}

/**
 * The `[circumference_squares, start_row]` pairs for which a PuzzlePole strip
 * closes seamlessly (`puzzlepole_periods()`), as a plain array of pairs.
 *
 * Shape verified against the real module on 0.15.1: a JS array of
 * two-element number arrays. The library, not a TypeScript copy, owns this
 * table (it is pinned by a Rust test), so the app reads it at runtime.
 */
export async function handlePuzzlepolePeriods(): Promise<Array<[number, number]>> {
    const mod = await getCalibModule();
    const raw = mod.puzzlepole_periods() as unknown;
    const isNumberPair = (p: unknown): p is [number, number] =>
        Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number");
    if (!Array.isArray(raw) || raw.length === 0 || !raw.every(isNumberPair)) {
        throw new Error(`puzzlepole_periods() returned an unexpected shape: ${JSON.stringify(raw)?.slice(0, 120)}`);
    }
    return raw.map(([circumference, startRow]) => [circumference, startRow]);
}

/**
 * Every built-in ArUco / AprilTag dictionary name (`list_aruco_dictionaries()`), as a
 * plain array of strings. Shape verified against the real module on 0.18: a JS array of
 * `DICT_...` strings in the library's own order.
 */
export async function handleArucoDictionaries(): Promise<string[]> {
    const mod = await getCalibModule();
    const raw = mod.list_aruco_dictionaries() as unknown;
    if (!Array.isArray(raw) || raw.length === 0 || !raw.every((n) => typeof n === "string")) {
        throw new Error(
            `list_aruco_dictionaries() returned an unexpected shape: ${JSON.stringify(raw)?.slice(0, 120)}`,
        );
    }
    return raw;
}

/**
 * Render a `PrintableTargetDocument` (see
 * `src/components/targetgen/printableDocument.ts`) via the library's own
 * renderer, returning the full JSON/SVG/PNG/DXF bundle.
 *
 * `render_target_bundle_json` returns a `GeneratedTargetBundle` JS object
 * with fields `{ json_text, svg_text, png_bytes, dxf_text }` — verified
 * against the real WASM module (see `printableDocument.ts`'s header comment
 * for the verification method), not inferred from the `.d.ts`'s `any`
 * return type.
 */
export async function handleRenderTargetBundle(doc: unknown): Promise<TargetBundle> {
    const mod = await getCalibModule();
    const bundle = mod.render_target_bundle_json(doc) as RawTargetBundle;
    return mapTargetBundle(bundle);
}

/** The slice of the calib-targets module the screen renderer needs. Taking it
 * as a parameter lets `scripts/test-target-generators.ts` drive the exact code
 * the worker runs without the worker's lazy module loader. */
export interface CalibScreenModule {
    render_screen_target(target: unknown, screen: unknown): { png_bytes: Uint8Array; json_text: string };
}

/** Render a chessboard / ChArUco / PuzzleBoard for 1:1 display. Throws the
 * library's own error string for invalid input. */
export function renderScreenTargetWith(mod: CalibScreenModule, target: unknown, screen: unknown): ScreenBundle {
    const bundle = mod.render_screen_target(target, screen);
    return { png: bundle.png_bytes, json: bundle.json_text };
}

export async function handleRenderScreenTarget(target: unknown, screen: unknown): Promise<ScreenBundle> {
    const mod = await getCalibModule();
    return renderScreenTargetWith(mod, target, screen);
}
