import { mergeConfig } from "../../../lib/wasm/worker/util";
import { initialConfig as charucoInitial } from "./calibrationTargets/charuco/config";
import { initialConfig as chessboardInitial } from "./calibrationTargets/chessboard/config";
import { initialConfig as markerboardInitial } from "./calibrationTargets/markerboard/config";
import { initialConfig as chessCornersInitial } from "./chessCorners/config";
import { CHESS_CORNERS_DEFAULTS, RADON_DEFAULTS } from "./chessDetectorDefaults";
import { initialConfig as puzzleboardInitial } from "./puzzleboard/config";
import { RADSYM_DEFAULTS, initialConfig as radsymInitial, radiusRange } from "./radsym/config";
import { initialConfig as ringgridInitial } from "./ringgrid/config";
import { FULL_ROTATION, TEMPLATE_MATCH_DEFAULTS } from "./templateMatch/config";
import type { ConfigDocument } from "./types";

/*
 * Old deep links.
 *
 * Until the config forms were generated from the WASM packages' JSON Schemas, every
 * algorithm kept a flat camelCase config of its own (`{ nmsRadius, pyramidLevels, ... }`)
 * and its adapter turned that into the package's nested snake_case document on each run.
 * A `?config=` URL saved by that editor still carries the flat shape. This module is the
 * one place that shape survives: it recognises it by its keys and rebuilds the document the
 * old adapter would have sent, so the link opens on the same settings.
 *
 * Keys a flat config does not carry (a link saved before a field existed) take the
 * editor's current default, which is what the old adapters' deep-merge over the library
 * defaults amounted to for every field the editor ever had.
 *
 * A second, smaller migration covers links saved by the editor that already sent whole
 * library documents, but for the previous generation of the libraries (chess-corners 1.x,
 * calib-targets <= 0.15): the ChESS refiner moved out of `strategy.chess.refiner`, and the
 * ChArUco `scan` block and PuzzleBoard `px_per_square` were removed, and ringgrid 0.18 and 0.20 dropped or
 * renamed some detection-config keys (the editor stores whole documents, so a saved link carries them). chess-corners 2.x
 * REJECTS an unknown key, so such a link would otherwise fail every run; calib-targets drops
 * unknown keys silently, which would lose the setting without a word. corrmatch 0.3 moved the
 * rotation search and rejects the old keys; radsym 0.6 redefined the support score and
 * 0.8 removed `frst_fused`; chess-corners 2.2
 * reads an omitted `refiner` as its new default.
 */

type Flat = Record<string, unknown>;

/** Keys that exist in a flat config and in no current config document: any one gives it away. */
const SIGNATURE_KEYS: Record<string, string[]> = {
    // The flat `refiner` was a string ("forstner"); the document's own `refiner` is an object or null.
    "chess-corners": ["nmsRadius", "minClusterSize", "broadMode", "pyramidLevels", "pyramidMinSize", "upscaleFactor"],
    chessboard: ["minCornerStrength", "minLabeledCorners", "maxComponents"],
    charuco: ["cellSize", "markerSizeRel", "pxPerSquare", "chessMinCornerStrength", "borderBits", "minMarkerInliers"],
    markerboard: ["boardRows", "boardCols", "circleDiameterRel", "circleScorePatchSize", "matchMinOffsetInliers"],
    ringgrid: ["longRowCols", "pitchMm", "markerOuterRadiusMm", "diameterMinPx", "profile"],
    radsym: [
        "minRadius",
        "maxRadius",
        "gradientThreshold",
        "smoothingFactor",
        "nmsRadius",
        "nmsThreshold",
        "maxDetections",
        "gradientOperator",
    ],
    puzzleboard: ["boardRows", "boardCols", "originRow", "decodeMinWindow", "chessMinCornerStrength"],
};

const isRecord = (value: unknown): value is Flat =>
    value !== null && typeof value === "object" && !Array.isArray(value);

/** Whether `config` is the flat shape an older editor saved for `algorithmId`. */
export function isLegacyConfig(algorithmId: string, config: unknown): boolean {
    const signature = SIGNATURE_KEYS[algorithmId];
    if (signature === undefined || !isRecord(config)) return false;
    if (algorithmId === "chess-corners" && typeof config.refiner === "string") return true;
    return signature.some((key) => key in config);
}

// ── Reading a flat config ───────────────────────────────────────────────────

const num = (flat: Flat, key: string): number | undefined => (typeof flat[key] === "number" ? flat[key] : undefined);
const bool = (flat: Flat, key: string): boolean | undefined => (typeof flat[key] === "boolean" ? flat[key] : undefined);
const str = (flat: Flat, key: string): string | undefined => (typeof flat[key] === "string" ? flat[key] : undefined);

/** An object holding only the entries whose value is defined: an absent field is not overridden. */
const defined = (entries: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined));

/** `base` with `overrides` merged in; an override that is `{}` after dropping undefined changes nothing. */
const apply = (base: ConfigDocument, overrides: Record<string, unknown>): ConfigDocument =>
    mergeConfig(base, overrides);

// ── Per algorithm ───────────────────────────────────────────────────────────

/**
 * What the flat `refiner: "saddle_point"` stands for now: the image refiner with the library's own
 * tuning (`ImageRefiner.saddlePoint()`; checked against the live library by `test-wasm-schemas.ts`).
 * The flat `"center_of_mass"` was the editor's default, and `"forstner"` has no counterpart any more
 * (chess-corners 2.0 removed it), so both take the current default.
 */
export const SADDLE_POINT_REFINER: Record<string, unknown> = {
    saddle_point: { det_margin: 0.001, max_offset: 1.5, min_abs_det: 0.0001, radius: 2 },
};

function fromChessCorners(flat: Flat): ConfigDocument {
    const upscale = num(flat, "upscaleFactor");
    const refiner = str(flat, "refiner");
    const broad = bool(flat, "broadMode");
    const [levels, minSize] = [num(flat, "pyramidLevels"), num(flat, "pyramidMinSize")];
    return apply(
        chessCornersInitial,
        defined({
            threshold: num(flat, "threshold"),
            upscale: upscale === undefined ? undefined : upscale >= 2 ? { fixed: upscale } : "disabled",
            // A flat config always ran the pyramid; the values it does not carry are the ones it ran with.
            multiscale:
                levels === undefined && minSize === undefined
                    ? undefined
                    : { pyramid: { levels: levels ?? 4, min_size: minSize ?? 128, refinement_radius: 3 } },
            detection: defined({ nms_radius: num(flat, "nmsRadius"), min_cluster_size: num(flat, "minClusterSize") }),
            refiner: refiner === "saddle_point" ? SADDLE_POINT_REFINER : undefined,
            strategy: {
                chess: defined({
                    ring: broad === undefined ? undefined : broad ? "broad" : "canonical",
                }),
            },
        }),
    );
}

function fromChessboard(flat: Flat): ConfigDocument {
    const strength = num(flat, "minCornerStrength");
    return apply(chessboardInitial, {
        chess: defined({ threshold: strength }),
        params: defined({
            min_corner_strength: strength,
            min_labeled_corners: num(flat, "minLabeledCorners"),
            max_components: num(flat, "maxComponents"),
        }),
    });
}

function fromCharuco(flat: Flat): ConfigDocument {
    const strength = num(flat, "chessMinCornerStrength");
    return apply(charucoInitial, {
        chess: defined({ threshold: strength }),
        px_per_square: num(flat, "pxPerSquare"),
        board: defined({
            rows: num(flat, "rows"),
            cols: num(flat, "cols"),
            cell_size: num(flat, "cellSize"),
            marker_size_rel: num(flat, "markerSizeRel"),
            dictionary: str(flat, "dictionary"),
            border_bits: num(flat, "borderBits"),
        }),
        chessboard: defined({
            min_corner_strength: strength,
            min_labeled_corners: num(flat, "chessMinLabeledCorners"),
            max_components: num(flat, "chessMaxComponents"),
        }),
        // calib-targets 0.18 removed the scan block; its inset fraction is the top-level `inset_frac`
        // (same meaning, same 0.06 default). The border score, dedup and multi-threshold knobs are gone.
        inset_frac: num(flat, "scanInsetFrac"),
        min_marker_inliers: num(flat, "minMarkerInliers"),
    });
}

/** The flat config held circles as app (row, col); the library's cell is `i` = column, `j` = row. */
function circlesFromFlat(value: unknown): unknown[] | undefined {
    if (!Array.isArray(value)) return undefined;
    return value.map((circle: unknown) => {
        const { row, col, polarity }: Flat = isRecord(circle) ? circle : {};
        return { cell: { i: col, j: row }, polarity };
    });
}

function fromMarkerboard(flat: Flat): ConfigDocument {
    const strength = num(flat, "minCornerStrength");
    return apply(markerboardInitial, {
        board: defined({
            rows: num(flat, "boardRows"),
            cols: num(flat, "boardCols"),
            circle_diameter_rel: num(flat, "circleDiameterRel"),
            circles: circlesFromFlat(flat.circles),
        }),
        chess: defined({ threshold: strength }),
        chessboard: defined({
            min_corner_strength: strength,
            min_labeled_corners: num(flat, "minLabeledCorners"),
            max_components: num(flat, "maxComponents"),
        }),
        circle_score: defined({
            patch_size: num(flat, "circleScorePatchSize"),
            ring_thickness_frac: num(flat, "circleScoreRingThicknessFrac"),
            ring_radius_mul: num(flat, "circleScoreRingRadiusMul"),
            min_contrast: num(flat, "circleScoreMinContrast"),
            samples: num(flat, "circleScoreSamples"),
            center_search_px: num(flat, "circleScoreCenterSearchPx"),
        }),
        match_params: defined({
            max_candidates_per_polarity: num(flat, "matchMaxCandidatesPerPolarity"),
            min_offset_inliers: num(flat, "matchMinOffsetInliers"),
        }),
    });
}

function fromPuzzleboard(flat: Flat): ConfigDocument {
    const searchMode = str(flat, "decodeSearchMode");
    const scoringMode = str(flat, "decodeScoringMode");
    return apply(puzzleboardInitial, {
        board: defined({
            rows: num(flat, "boardRows"),
            cols: num(flat, "boardCols"),
            cell_size: num(flat, "cellSize"),
            origin_row: num(flat, "originRow"),
            origin_col: num(flat, "originCol"),
        }),
        chessboard: defined({
            min_corner_strength: num(flat, "chessMinCornerStrength"),
            min_labeled_corners: num(flat, "chessMinLabeledCorners"),
            max_components: num(flat, "chessMaxComponents"),
        }),
        decode: defined({
            min_window: num(flat, "decodeMinWindow"),
            min_bit_confidence: num(flat, "decodeMinBitConfidence"),
            max_bit_error_rate: num(flat, "decodeMaxBitErrorRate"),
            sample_radius_rel: num(flat, "decodeSampleRadiusRel"),
            search_all_components: bool(flat, "decodeSearchAllComponents"),
            search_mode: searchMode === undefined ? undefined : { kind: searchMode },
            scoring_mode: scoringMode === undefined ? undefined : { kind: scoringMode },
        }),
    });
}

/**
 * The `scale` / `self_undistort` pair of a pre-0.20 ringgrid config. Before 0.20 the editor searched for the
 * marker size (`detect_adaptive`) and the range was only a prior, so the stock 14-66 px range, or none,
 * is `adaptive`; a range the user changed is kept as a `fixed` one, and so is any range when
 * self-undistort is on (the library rejects it with `adaptive`). `self_undistort` is `null` when off.
 */
function ringgridScale(min: number | undefined, max: number | undefined, undistort: boolean | undefined): Flat {
    const stock = (min === undefined || min === 14) && (max === undefined || max === 66);
    const fixed = undistort === true || !stock;
    return {
        scale: fixed
            ? { mode: "fixed", diameter_min_px: min ?? 14, diameter_max_px: max ?? 66 }
            : { mode: "adaptive", hint_diameter_px: null },
        self_undistort: undistort === true ? {} : null,
    };
}

function fromRinggrid(flat: Flat): ConfigDocument {
    const extended = str(flat, "profile") === "extended";
    const board = ringgridInitial.board as ConfigDocument;
    return {
        board: apply(board, {
            lattice: defined({
                rows: num(flat, "rows"),
                long_row_cols: num(flat, "longRowCols"),
                pitch_mm: num(flat, "pitchMm"),
            }),
            marker: defined({
                outer_radius_mm: num(flat, "markerOuterRadiusMm"),
                inner_radius_mm: num(flat, "markerInnerRadiusMm"),
            }),
            // The codebook is a property of the printed target now (`board.coding`); the
            // detection config derives its own profile from it.
            coding: defined({
                ring_width_mm: num(flat, "markerRingWidthMm"),
                codebook_profile: extended ? "extended" : "base",
            }),
        }),
        config: {
            ...apply(ringgridInitial.config as ConfigDocument, {
                advanced: {
                    proposal: defined({ grad_threshold: num(flat, "gradThreshold") }),
                    // `maxDecodeDist` / `minDecodeConfidence` have no counterpart in ringgrid 0.18: the keys
                    // were removed from the detection config (`config.min_confidence` is a different gate).
                    completion: defined({ enable: bool(flat, "enableCompletion") }),
                },
            }),
            // Set after the merge: a scale is one variant, and merging `fixed` into the stored `adaptive`
            // would keep its `hint_diameter_px`. Self-undistort needs `fixed`, so asking for it pins the range.
            ...ringgridScale(num(flat, "diameterMinPx"), num(flat, "diameterMaxPx"), bool(flat, "enableSelfUndistort")),
        },
    };
}

/** The radsym enums kept their lowercase spelling in the flat config and are `"Bright"` etc. in the document. */
const capitalize = (value: string | undefined): string | undefined =>
    value === undefined ? undefined : value.charAt(0).toUpperCase() + value.slice(1);

function fromRadsym(flat: Flat): ConfigDocument {
    const min = num(flat, "minRadius");
    const max = num(flat, "maxRadius");
    const lowest = Math.min(min ?? max ?? 0, max ?? min ?? 0);
    const highest = Math.max(min ?? max ?? 0, max ?? min ?? 0);
    const detect = apply(
        radsymInitial.config as ConfigDocument,
        defined({
            radii: min === undefined && max === undefined ? undefined : radiusRange(lowest, highest),
            polarity: capitalize(str(flat, "polarity")),
            gradient_operator: capitalize(str(flat, "gradientOperator")),
            advanced: {
                frst: defined({
                    alpha: num(flat, "alpha"),
                    gradient_threshold: num(flat, "gradientThreshold"),
                    smoothing_factor: num(flat, "smoothingFactor"),
                }),
                nms: defined({
                    radius: num(flat, "nmsRadius"),
                    threshold: num(flat, "nmsThreshold"),
                    max_detections: num(flat, "maxDetections"),
                }),
            },
        }),
    );
    return { algorithm: migrateRadsymAlgorithm(str(flat, "algorithm") ?? "frst"), config: detect };
}

// ── Documents written for the previous library generation ───────────────────

/**
 * A ChESS front-end document (`DetectorConfig`) in the chess-corners 1.x / calib-targets <= 0.15
 * shape, in the current one. The refiner was a variant of `strategy.chess.refiner`:
 *
 * - `center_of_mass: { radius }` is now `strategy.chess.center_of_mass`;
 * - `saddle_point: { ... }` is the optional top-level image refiner, `refiner: { saddle_point }`
 *   (the center of mass it replaced keeps the library default);
 * - `forstner` was removed upstream and has no counterpart: the library default applies.
 *
 * Returns the same object when there is nothing to migrate.
 */
function migrateChessDocument(chess: unknown): unknown {
    if (!isRecord(chess) || !isRecord(chess.strategy) || !isRecord(chess.strategy.chess)) return chess;
    const { refiner: old, ...strategyChess } = chess.strategy.chess;
    if (old === undefined) return chess;
    const migrated: Flat = { ...chess, strategy: { ...chess.strategy, chess: strategyChess } };
    if (isRecord(old)) {
        if (isRecord(old.center_of_mass)) {
            strategyChess.center_of_mass = old.center_of_mass;
        } else if (isRecord(old.saddle_point) && migrated.refiner === undefined) {
            migrated.refiner = { saddle_point: old.saddle_point };
        }
    }
    return migrated;
}

/**
 * A chess-corners config: `migrateChessDocument`, and the image refiner stated. chess-corners 2.2 reads
 * an omitted `refiner` as the saddle-point fit (none before), and the form would show it as off.
 */
function migrateChessCornersConfig(config: Flat): Flat {
    const doc = migrateChessDocument(config) as Flat;
    if (doc.refiner !== undefined) return doc;
    const defaults = isRecord(doc.strategy) && "radon" in doc.strategy ? RADON_DEFAULTS : CHESS_CORNERS_DEFAULTS;
    return { ...doc, refiner: structuredClone(defaults.refiner) };
}

/**
 * A corrmatch 0.2 document in the 0.3 shape. 0.3 made the two searches optional blocks of `compile`,
 * renamed two keys and dropped five it no longer needs; a value the user left at the 0.2 default
 * takes the 0.3 one.
 */
function migrateTemplateMatch(config: Flat): Flat {
    const { compile, match } = config;
    if (!isRecord(match) || !isRecord(compile)) return config;
    if (!("rotation" in match) && !("nms_radius" in match) && !("coarse_step_deg" in compile)) return config;
    const distance = num(match, "nms_radius");
    const radius = num(match, "roi_radius");
    // 0.3 rejects a step below 0.1°.
    const step = (key: string) => {
        const value = num(compile, key);
        return value === undefined ? undefined : Math.max(0.1, value);
    };
    return mergeConfig(TEMPLATE_MATCH_DEFAULTS, {
        compile: defined({
            max_levels: num(compile, "max_levels"),
            rotation:
                match.rotation === "enabled"
                    ? mergeConfig(
                          FULL_ROTATION,
                          defined({ coarse_step_deg: step("coarse_step_deg"), min_step_deg: step("min_step_deg") }),
                      )
                    : null,
        }),
        match: defined({
            metric: str(match, "metric"),
            min_score: match.min_score,
            min_variance: num(match, "min_var_i"),
            min_distance: distance === 6 ? undefined : distance,
            beam_width: num(match, "beam_width"),
            roi_radius: radius === 8 ? undefined : radius,
        }),
        ...defined({ top_k: num(config, "top_k") }),
    });
}

/** radsym 0.8 removed `frst_fused`, which gave the same values as `rsd_fused`, and rejects the old name. */
const migrateRadsymAlgorithm = (algorithm: unknown): unknown => (algorithm === "frst_fused" ? "rsd_fused" : algorithm);

/**
 * A radsym document written before 0.6, which redefined the support score and removed its weights:
 * the scoring and refinement blocks, never offered by the form, take the current defaults, and so
 * does a min score still at the editor's old 0.85 start.
 */
function migrateRadsymDetectConfig(saved: unknown): unknown {
    if (!isRecord(saved)) return saved;
    const detect = withMigrated(saved, "proposer", migrateRadsymAlgorithm);
    if (!isRecord(detect.advanced) || !isRecord(detect.advanced.scoring)) return detect;
    if (!("sampling" in detect.advanced.scoring)) return detect;
    const { scoring, refinement } = RADSYM_DEFAULTS.advanced as Flat;
    return {
        ...detect,
        min_score: detect.min_score === 0.85 ? RADSYM_DEFAULTS.min_score : detect.min_score,
        proposer: RADSYM_DEFAULTS.proposer,
        advanced: { ...detect.advanced, scoring: structuredClone(scoring), refinement: structuredClone(refinement) },
    };
}

/**
 * A ringgrid detection config in the 0.13 / 0.18 / 0.19 shapes, in the 0.20 one: keys the library removed are
 * dropped, `seed_min_decode_confidence` is `seed_min_confidence` now, and the two tuning values
 * whose LIBRARY DEFAULT changed (`decode.samples_per_sector` 5 -> 8, `edge_sample.min_ring_depth`
 * 0.08 -> 0.03) are moved to the new default when the saved document still holds the old one
 * (the editor saved whole documents, so an untouched default would otherwise pin the old value).
 * ringgrid 0.20 made the JSON strict (an unknown key fails the run) and moved the scale into the config:
 *
 * - `marker_scale` is `scale` (see `ringgridScale`: the stock range is `adaptive`, a changed one `fixed`);
 * - `self_undistort.enable` is gone: the block is `null` when it was off, the block without the flag when on
 *   (which also forces `scale` to `fixed`);
 * - `require_complete_board` and `advanced.projective_center.max_center_shift_px` were removed;
 * - `advanced.photometric.max_center_shift_px` is `max_correction_shift_px`.
 *
 * Returns the same object when there is nothing to migrate.
 */
function migrateRinggridDetectConfig(detect: unknown): unknown {
    if (!isRecord(detect)) return detect;
    const next = structuredClone(detect) as Record<string, unknown> & {
        advanced?: Record<string, Record<string, unknown> | undefined>;
    };
    delete next.require_complete_board;
    if ("marker_scale" in next) {
        const prior = isRecord(next.marker_scale) ? next.marker_scale : {};
        const undistort = isRecord(next.self_undistort) && next.self_undistort.enable === true;
        const { scale, self_undistort } = ringgridScale(
            num(prior, "diameter_min_px"),
            num(prior, "diameter_max_px"),
            undistort,
        );
        delete next.marker_scale;
        next.scale ??= scale;
        if (undistort) {
            const { enable: _on, ...rest } = next.self_undistort as Flat;
            next.self_undistort = rest;
        } else {
            next.self_undistort = self_undistort;
        }
    } else if (isRecord(next.self_undistort) && "enable" in next.self_undistort) {
        const { enable, ...rest } = next.self_undistort;
        next.self_undistort = enable === true ? rest : null;
    }
    const advanced = next.advanced;
    if (advanced !== undefined) {
        const drop = (block: string, keys: string[]) => {
            for (const key of keys) delete advanced[block]?.[key];
        };
        drop("completion", ["roi_radius_px"]);
        drop("decode", ["codebook_profile", "max_decode_dist", "min_decode_confidence", "min_decode_margin"]);
        drop("id_correction", ["confirm_by_consistency"]);
        drop("inner_as_outer_recovery", ["min_ring_depth"]);
        drop("seed_proposals", ["merge_radius_px", "seed_score"]);
        drop("projective_center", ["max_center_shift_px"]);
        const idCorrection = advanced.id_correction;
        if (idCorrection !== undefined && "seed_min_decode_confidence" in idCorrection) {
            idCorrection.seed_min_confidence ??= idCorrection.seed_min_decode_confidence;
            delete idCorrection.seed_min_decode_confidence;
        }
        const photometric = advanced.photometric;
        if (photometric !== undefined && "max_center_shift_px" in photometric) {
            photometric.max_correction_shift_px ??= photometric.max_center_shift_px;
            delete photometric.max_center_shift_px;
        }
        const decode = advanced.decode;
        if (decode?.samples_per_sector === 5) decode.samples_per_sector = 8;
        const edgeSample = advanced.edge_sample;
        if (edgeSample?.min_ring_depth === 0.08) edgeSample.min_ring_depth = 0.03;
    }
    return JSON.stringify(next) === JSON.stringify(detect) ? detect : next;
}

/** `doc` with `key` replaced by its migrated value (unchanged, same object, when nothing moved). */
function withMigrated(doc: Flat, key: string, migrate: (value: unknown) => unknown): Flat {
    const next = migrate(doc[key]);
    return next === doc[key] ? doc : { ...doc, [key]: next };
}

/**
 * A current-shape document written before the libraries' last generation, in the current
 * shape. Anything else (including a config that needs nothing) comes back as the same object.
 */
export function migrateLibraryDocument(algorithmId: string, config: unknown): unknown {
    if (!isRecord(config)) return config;
    switch (algorithmId) {
        case "chess-corners":
            return migrateChessCornersConfig(config);
        case "template-match":
            return migrateTemplateMatch(config);
        case "radsym":
            return withMigrated(
                withMigrated(config, "config", migrateRadsymDetectConfig),
                "algorithm",
                migrateRadsymAlgorithm,
            );
        case "chessboard":
        case "markerboard":
            return withMigrated(config, "chess", migrateChessDocument);
        case "charuco": {
            const doc = withMigrated(config, "chess", migrateChessDocument);
            if (!("scan" in doc)) return doc;
            const { scan, ...rest } = doc;
            const inset = isRecord(scan) ? num(scan, "inset_frac") : undefined;
            return inset !== undefined && rest.inset_frac === undefined ? { ...rest, inset_frac: inset } : rest;
        }
        case "ringgrid":
            return withMigrated(config, "config", migrateRinggridDetectConfig);
        case "puzzleboard": {
            const doc = withMigrated(config, "chess", migrateChessDocument);
            if (!("px_per_square" in doc)) return doc;
            const { px_per_square: _removed, ...rest } = doc;
            return rest;
        }
        default:
            return config;
    }
}

const CONVERTERS: Record<string, (flat: Flat) => ConfigDocument> = {
    "chess-corners": fromChessCorners,
    chessboard: fromChessboard,
    charuco: fromCharuco,
    markerboard: fromMarkerboard,
    ringgrid: fromRinggrid,
    radsym: fromRadsym,
    puzzleboard: fromPuzzleboard,
};

/**
 * The current config document for a config saved by an older editor: a flat one is rebuilt, and a
 * document written for the previous library generation is moved to the current keys. A config
 * that needs neither comes back as the same object.
 */
export function migrateLegacyConfig(algorithmId: string, config: unknown): unknown {
    const convert = CONVERTERS[algorithmId];
    if (convert !== undefined && isRecord(config) && isLegacyConfig(algorithmId, config)) return convert(config);
    return migrateLibraryDocument(algorithmId, config);
}
