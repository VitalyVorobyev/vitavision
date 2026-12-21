import type { PuzzlePoleCorner, PuzzlePoleDetectResult, PuzzlePoleSpec } from "../../types";
import { generateId, gridFromWasm, mergeConfig, qualityFromWasm, toPointOrNull, unwrapMaps } from "./util";
import { getCalibModule } from "./modules";

/**
 * The raw `PuzzlePoleDetection` of @vitavision/calib-targets 0.18 (`detect_puzzlepole`), as the
 * real module returns it: `{ corners, alignment, decode, spec, quality }`, each corner
 * `{ position: [x, y], grid: {u, v}, id, score, surface_position: [mm, mm],
 * object_position: [x, y, z], position_covariance }`. `null` when no pole is decoded.
 */
interface RawPuzzlePole {
    corners?: Array<Record<string, unknown>>;
    decode?: Record<string, unknown>;
    spec?: Record<string, unknown>;
    quality?: unknown;
}

const num = (v: unknown): number => (typeof v === "number" ? v : 0);

const objectPoint = (v: unknown): [number, number, number] | null =>
    Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "number")
        ? [v[0] as number, v[1] as number, v[2] as number]
        : null;

export function adaptPuzzlepoleResult(
    raw: unknown,
    runtimeMs: number,
    width: number,
    height: number,
): PuzzlePoleDetectResult {
    const r = raw == null ? null : (raw as RawPuzzlePole);

    const corners: PuzzlePoleCorner[] = (r?.corners ?? []).map((c) => {
        const position = toPointOrNull(c.position) ?? { x: 0, y: 0 };
        return {
            id: generateId(),
            // calib-targets reports the centre of pixel `i` at `i`: the editor's own frame, no shift.
            x: position.x,
            y: position.y,
            score: num(c.score),
            grid: gridFromWasm(c.grid),
            master_id: typeof c.id === "number" ? c.id : null,
            surface_position: toPointOrNull(c.surface_position),
            object_position: objectPoint(c.object_position),
        };
    });

    const rings = new Set(corners.flatMap((c) => (c.grid ? [c.grid.j] : [])));
    const decode = r?.decode
        ? {
              edges_observed: num(r.decode.edges_observed),
              edges_matched: num(r.decode.edges_matched),
              mean_confidence: num(r.decode.mean_confidence),
              bit_error_rate: num(r.decode.bit_error_rate),
          }
        : null;

    return {
        status: "success",
        key: "wasm://local",
        storage_mode: "local",
        image_width: width,
        image_height: height,
        frame: { name: "image_px_center", origin: "top_left", x_axis: "right", y_axis: "down", units: "pixels" },
        summary: { corner_count: corners.length, rings_seen: rings.size, runtime_ms: runtimeMs },
        detection: { kind: "puzzlepole", corners },
        decode,
        spec: r?.spec ? (r.spec as unknown as PuzzlePoleSpec) : null,
        quality: r ? qualityFromWasm(r.quality) : null,
    };
}

/**
 * Detect a PuzzlePole. `config` is the package's `PuzzlePoleParams` document
 * (`schemas/puzzlepole_params.json`): the ChESS front-end under `chess`, the chessboard detector,
 * the pole spec and the decoder. It is merged over `default_puzzlepole_params(..)` for the pole it
 * names, so a document with fields missing is completed rather than rejected; an unsupported
 * circumference or seam row throws the library's own message.
 *
 * `detect_puzzlepole` returns `null` when no pole decodes (it throws only on invalid input), so a
 * miss is an empty result, as for the other board detectors.
 */
export async function handlePuzzlepole(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
): Promise<PuzzlePoleDetectResult> {
    const mod = await getCalibModule();
    const gray = mod.rgba_to_gray(pixels, width, height);

    const pole = (config.pole ?? {}) as Record<string, unknown>;
    const defaults = mod.default_puzzlepole_params(
        pole.circumference_squares as number,
        pole.axial_squares as number,
        pole.cell_size_mm as number,
    ) as Record<string, unknown>;
    const params = mergeConfig(unwrapMaps(defaults) as Record<string, unknown>, config);

    const t0 = performance.now();
    const raw = unwrapMaps(mod.detect_puzzlepole(width, height, gray, null, params));
    const runtimeMs = performance.now() - t0;

    return adaptPuzzlepoleResult(raw, runtimeMs, width, height);
}
