import type { CalibRawRun, PuzzlePoleCorner, PuzzlePoleDetectResult, PuzzlePoleSpec } from "../../types";
import {
    covarianceFromWasm,
    generateId,
    gridFromWasm,
    mergeConfig,
    plainRawRun,
    qualityFromWasm,
    toPointOrNull,
    unwrapMaps,
} from "./util";
import { getCalibModule } from "./modules";
import { sweepConfigs, sweepOn, withoutSweep } from "./sweep";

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
        const covariance = covarianceFromWasm(c.position_covariance);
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
            ...(covariance && { covariance }),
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
 * circumference or seam row throws the library's own message. With the app's `sweep: true` beside its
 * keys the library's presets for that pole run instead (see `sweep.ts`).
 *
 * `detect_puzzlepole` returns `null` when no pole decodes (it throws only on invalid input), so a
 * miss is an empty result, as for the other board detectors.
 */
export async function handlePuzzlepole(
    pixels: Uint8Array,
    width: number,
    height: number,
    stored: Record<string, unknown>,
): Promise<PuzzlePoleDetectResult & { raw: CalibRawRun }> {
    const mod = await getCalibModule();
    const config = withoutSweep(stored);
    const gray = mod.rgba_to_gray(pixels, width, height);

    const pole = (config.pole ?? {}) as Record<string, unknown>;
    const defaults = mod.default_puzzlepole_params(
        pole.circumference_squares as number,
        pole.axial_squares as number,
        pole.cell_size_mm as number,
    ) as Record<string, unknown>;
    const params = mergeConfig(unwrapMaps(defaults) as Record<string, unknown>, config);

    const t0 = performance.now();
    const configs = sweepOn(stored) ? sweepConfigs(mod.puzzlepole_sweep_for_pole(params.pole), "pole", params) : null;
    const detection: unknown = configs
        ? mod.detect_puzzlepole_best(width, height, gray, configs)
        : mod.detect_puzzlepole(width, height, gray, null, params);
    const runtimeMs = performance.now() - t0;

    const raw = plainRawRun({ config: configs ? { sweep: true, configs } : params, result: detection });
    return { ...adaptPuzzlepoleResult(raw.result, runtimeMs, width, height), raw };
}
