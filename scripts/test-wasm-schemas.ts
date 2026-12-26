/**
 * WASM schema integration tests — validates that the config shapes the frontend
 * sends are accepted by the WASM modules without parse errors.
 *
 * Run: bun run scripts/test-wasm-schemas.ts
 *
 * Each WASM module is tested in a separate subprocess to avoid cross-module
 * initialization issues.
 */

import { $ } from "bun";
import { fileURLToPath } from "node:url";

// Each test's `code` runs in its own `bun -e` subprocess (see the runner loop
// below), so it can't `import` a sibling module by relative path the way the
// rest of this file does. Resolve the shared worker helpers to an absolute
// file path once, up front, and inject an import line into every test that
// needs `deepMerge`/`unwrapMaps` — these must stay the exact same
// implementations the worker itself uses (src/lib/wasm/worker/util.ts), not
// private copies that can silently drift from them.
const UTIL_PATH = fileURLToPath(new URL("../src/lib/wasm/worker/util.ts", import.meta.url));
const ADAPTERS_DIR = fileURLToPath(new URL("../src/components/editor/algorithms/", import.meta.url));
const IMPORT_DEEP_MERGE = `const { deepMerge } = await import(${JSON.stringify(UTIL_PATH)});`;
const IMPORT_DEEP_MERGE_AND_UNWRAP_MAPS = `const { deepMerge, unwrapMaps } = await import(${JSON.stringify(UTIL_PATH)});`;
const SNAPSHOT_PATH = fileURLToPath(
    new URL("../src/components/editor/algorithms/__tests__/fixtures/legacy-snapshot.json", import.meta.url),
);

// Shared by the tests below: compare a stored config (or a snapshotted library default) with
// the live one. Floats cross the WASM boundary as f32, so they are compared as f32.
const HELPERS = `
const sameValue = (a, b, path = '') => {
    if (a !== null && typeof a === 'object' && b !== null && typeof b === 'object') {
        if (Array.isArray(a) !== Array.isArray(b)) return [path + ': array vs object'];
        // serde's None crosses the boundary as a key holding undefined: the same as absent.
        const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => a[k] !== undefined || b[k] !== undefined));
        return [...keys].flatMap((k) => (k in a) !== (k in b)
            ? [path + '.' + k + ': ' + ((k in a) ? 'only in first' : 'only in second')]
            : sameValue(a[k], b[k], path + '.' + k));
    }
    if (typeof a === 'number' && typeof b === 'number') return Math.fround(a) === Math.fround(b) ? [] : [path + ': ' + a + ' vs ' + b];
    return Object.is(a, b) ? [] : [path + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)];
};
const assertSame = (label, a, b) => {
    const diff = sameValue(a, b);
    if (diff.length) throw new Error(label + ' differs from the live library value: ' + diff.slice(0, 6).join('; '));
};
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// every leaf of \`expected\` is in \`actual\` with the same value (floats as f32); extra keys in \`actual\` are fine
const subsetDiff = (expected, actual, path = '') => {
    if (isObj(expected)) {
        if (!isObj(actual)) return [path + ': expected an object'];
        return Object.entries(expected).flatMap(([k, v]) => subsetDiff(v, actual[k], path + '.' + k));
    }
    if (Array.isArray(expected)) return !Array.isArray(actual) || actual.length !== expected.length ? [path + ': array mismatch'] : expected.flatMap((v, i) => subsetDiff(v, actual[i], path + '[' + i + ']'));
    return sameValue(expected, actual, path);
};
function deadKeys(sent, ref, path) {
    const out = [];
    if (Array.isArray(sent)) {
        if (Array.isArray(ref) && ref.length > 0 && isObj(ref[0]))
            sent.forEach((el, i) => out.push(...deadKeys(el, ref[0], path + '[' + i + ']')));
        return out;
    }
    if (!isObj(sent) || !isObj(ref)) return out;
    for (const k of Object.keys(sent)) {
        if (!(k in ref)) out.push(path + k);
        else if (ref[k] !== undefined && ref[k] !== null) out.push(...deadKeys(sent[k], ref[k], path + k + '.'));
    }
    return out;
}
const { readFileSync: readFileSyncH } = await import('fs');
const snapshot = JSON.parse(readFileSyncH(${JSON.stringify(SNAPSHOT_PATH)}, 'utf8'));
// every stored config of an algorithm: initialConfig, presets, sample defaults
const storedConfigs = (algo) => [
    ['initialConfig', algo.initialConfig],
    ...(algo.presets ?? []).map((p) => ['preset ' + p.label, p.config]),
    ...Object.entries(algo.sampleDefaults ?? {}).map(([k, c]) => ['sample ' + k, c]),
];
`;

const tests: Array<{ name: string; code: string }> = [
    {
        name: "@vitavision/chess-corners",
        code: `
${HELPERS}
const mod = await import('@vitavision/chess-corners');
await mod.default();
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { CHESS_CORNERS_DEFAULTS, CHESS_CORNERS_FAST, CHESS_CORNERS_THOROUGH, CALIB_CHESS_DEFAULTS } = await import(A + 'chessDetectorDefaults.ts');
const { chessCornersAlgorithm } = await import(A + 'chessCorners/adapter.ts');
const { SADDLE_POINT_REFINER, migrateLibraryDocument } = await import(A + 'legacyConfig.ts');
if (mod.Threshold !== undefined)
    throw new Error('Threshold enum is back — revisit the scalar-threshold migration');

// 1. The snapshot of the library default the configs are written against is the live one.
assertSame('CHESS_CORNERS_DEFAULTS', CHESS_CORNERS_DEFAULTS, JSON.parse(mod.default_detector_config_json()));
console.log('PASS: CHESS_CORNERS_DEFAULTS equals default_detector_config_json()');

// 2. The editor's config is the DetectorConfig document itself: every stored config is
// accepted by fromJson + ChessDetector.withConfig, and survives toJson unchanged — a key
// the library does not know would be dropped by fromJson and show up here as a difference.
// (Nothing in the type-checker sees this: the document is plain JSON.)
let checked = 0;
for (const [label, config] of storedConfigs(chessCornersAlgorithm)) {
    const cfg = mod.DetectorConfig.fromJson(JSON.stringify(config));
    assertSame('chess-corners ' + label + ' after a round trip', config, JSON.parse(cfg.toJson()));
    const d = mod.ChessDetector.withConfig(cfg);
    d.free();
    cfg.free();
    checked++;
}
console.log('PASS: ' + checked + ' stored configs (initialConfig + presets) are accepted and round-trip through DetectorConfig');

// 3. The editor starts from the library default, which is the middle of its three levels, and its
// presets are those levels.
const levelOf = (cfg) => { const doc = JSON.parse(cfg.toJson()); cfg.free(); return doc; };
assertSame('initialConfig', chessCornersAlgorithm.initialConfig, levelOf(mod.DetectorConfig.balanced()));
assertSame('CHESS_CORNERS_FAST', CHESS_CORNERS_FAST, levelOf(mod.DetectorConfig.fast()));
assertSame('CHESS_CORNERS_THOROUGH', CHESS_CORNERS_THOROUGH, levelOf(mod.DetectorConfig.thorough()));
assertSame('presets', Object.fromEntries(chessCornersAlgorithm.presets.map((p) => [p.label, p.config])),
    { Fast: CHESS_CORNERS_FAST, Balanced: CHESS_CORNERS_DEFAULTS, Thorough: CHESS_CORNERS_THOROUGH });
console.log('PASS: initialConfig = DetectorConfig.balanced(); the presets are fast(), balanced() and thorough()');

// 3b. The Radon strategy: what the form's ChESS | Radon switch loads is the live
// DetectorConfig.radon(), it round-trips, and it finds corners on the editor's chessboard sample.
{
    const { RADON_DEFAULTS } = await import(A + 'chessDetectorDefaults.ts');
    const { radonConfig } = await import(A + 'chessCorners/config.ts');
    const live = mod.DetectorConfig.radon();
    assertSame('RADON_DEFAULTS', RADON_DEFAULTS, JSON.parse(live.toJson()));
    live.free();
    const cfg = mod.DetectorConfig.fromJson(JSON.stringify(radonConfig));
    assertSame('chess-corners radonConfig after a round trip', radonConfig, JSON.parse(cfg.toJson()));
    const det = mod.ChessDetector.withConfig(cfg);
    cfg.free();
    const { PNG } = await import('pngjs');
    const { readFileSync } = await import('fs');
    const png = PNG.sync.read(readFileSync('public/chessboard.png'));
    const raw = det.detect_rgba(new Uint8Array(png.data), png.width, png.height);
    det.free();
    if (raw.length % 7 !== 0 || raw.length / 7 < 50)
        throw new Error('Radon config found ' + raw.length / 7 + ' corners on public/chessboard.png, expected the board (~78)');
    console.log('PASS: radonConfig = DetectorConfig.radon(), accepted, ' + raw.length / 7 + ' corners on public/chessboard.png');
}

// 4. chess-corners 2.0 replaced the ChessRefiner class (center_of_mass / forstner / saddle_point)
// with ChESS's own center of mass (strategy.chess.center_of_mass) plus an OPTIONAL image refiner
// (top-level \`refiner\`, saddle point only). Nothing in the type-checker sees a stale class here
// (the document is plain JSON), and assigning a removed property on a wasm-bindgen wrapper
// silently succeeds, so assert the exports and the property by presence, not by not-throwing.
for (const gone of ['ChessRefiner', 'ForstnerConfig'])
    if (gone in mod) throw new Error(gone + ' is back in the chess-corners exports -- revisit the refiner migration');
for (const there of ['ImageRefiner', 'Uncertainty', 'OnRefinerReject'])
    if (!(there in mod)) throw new Error(there + ' is missing from the chess-corners exports');
{
    const cfg = mod.DetectorConfig.chess();
    if ('refiner' in cfg.strategy.chess)
        throw new Error('strategy.chess.refiner is back (it moved to DetectorConfig.refiner in 2.0)');
    if (!('centerOfMass' in cfg.strategy.chess))
        throw new Error('strategy.chess.centerOfMass is gone');
    if (cfg.refiner !== undefined)
        throw new Error('DetectorConfig.chess() has an image refiner: ' + cfg.refiner.kind);
    // What an old deep link's flat "refiner": "saddle_point" stands for.
    const withSaddle = cfg.withRefiner(mod.ImageRefiner.saddlePoint());
    assertSame('image refiner saddle_point', SADDLE_POINT_REFINER, JSON.parse(withSaddle.toJson()).refiner);
    withSaddle.free();
    cfg.free();
}
console.log('PASS: ChessRefiner/ForstnerConfig are gone; the flat saddle_point refiner is ImageRefiner.saddlePoint()');

// Since 2.2 an omitted refiner is the saddle-point fit and null is none, so the stored documents and
// the migrated ones always state it: the form would show an absent one as off.
{
    const { refiner, ...without } = CHESS_CORNERS_DEFAULTS;
    const read = (doc) => levelOf(mod.DetectorConfig.fromJson(JSON.stringify(doc))).refiner;
    assertSame('an omitted refiner', refiner, read(without));
    if (read({ ...without, refiner: null }) !== null) throw new Error('refiner: null no longer means none');
    assertSame('a migrated document without a refiner', refiner, migrateLibraryDocument('chess-corners', without).refiner);
    console.log('PASS: an omitted refiner is the saddle-point fit, null is none');
}

// chess-corners 2.x REJECTS an unknown key at any level (1.x dropped it), so a document in the
// old shape must be migrated before it reaches fromJson -- and the migrated one must load.
const oldShape = { strategy: { chess: { ring: 'canonical', refiner: { forstner: { radius: 2 } } } }, threshold: 30 };
let rejected = '';
try { mod.DetectorConfig.fromJson(JSON.stringify(oldShape)).free(); } catch (e) { rejected = String(e); }
if (!rejected.includes('refiner'))
    throw new Error('an unknown strategy.chess.refiner key was not rejected: ' + rejected);
for (const refiner of [{ center_of_mass: { radius: 3 } }, { saddle_point: SADDLE_POINT_REFINER.saddle_point }]) {
    const migrated = migrateLibraryDocument('chess-corners', { strategy: { chess: { ring: 'canonical', refiner } }, threshold: 30 });
    const cfg = mod.DetectorConfig.fromJson(JSON.stringify(migrated));
    const round = JSON.parse(cfg.toJson());
    cfg.free();
    if ('center_of_mass' in refiner && round.strategy.chess.center_of_mass.radius !== 3)
        throw new Error('the migrated center-of-mass radius did not arrive: ' + JSON.stringify(round.strategy));
    if ('saddle_point' in refiner) assertSame('migrated saddle_point refiner', SADDLE_POINT_REFINER, round.refiner);
}
console.log('PASS: an old-shape document is rejected by fromJson; its migration loads and keeps the refiner settings');

// 5. Every library default is spelled out, so a field the library adds is noticed (the form
// shows it from the schema; this tells the maintainer the stored configs do not carry it).
assertSame('CALIB_CHESS_DEFAULTS vs chess_config (shape only)',
    Object.keys(CHESS_CORNERS_DEFAULTS).sort(), Object.keys(CALIB_CHESS_DEFAULTS).sort());

// Stride guard. The detector hands back a bare Float32Array, so a stride the
// type-checker cannot see (9 in 0.11, 7 in 1.x and 2.x -- 2.0 only renamed sigma -> fitStdError) would silently reinterpret
// axis angles as contrast and shear every corner. Pin it against a synthetic
// board whose corner count and positions are known exactly.
const W = 256, H = 256, SQ = 32;
const rgba = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
        const v = ((Math.floor(x / SQ) + Math.floor(y / SQ)) % 2) === 0 ? 235 : 20;
        const i = (y * W + x) * 4;
        rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
        rgba[i + 3] = 255;
    }
}
const STRIDE = 7; // x, y, response, axis0_angle, axis0_fitStdError, axis1_angle, axis1_fitStdError
const cfg = mod.DetectorConfig.balanced();
const det = mod.ChessDetector.withConfig(cfg);
cfg.free();
const raw = det.detect_rgba(rgba, W, H);
if (raw.length % STRIDE !== 0)
    throw new Error('detect_rgba output ' + raw.length + ' is not a multiple of stride ' + STRIDE);
// A 256px board of 32px squares has 7x7 = 49 interior X-junctions.
const count = raw.length / STRIDE;
if (count !== 49)
    throw new Error('expected 49 interior corners on the synthetic board, got ' + count);
// First corner sits at the first interior junction; with stride 7 the two
// following floats are an angle in [-pi, pi] and a small fit std-error, not a
// contrast/fit_rms pair. A stale stride of 9 fails both checks.
const [x0, y0, r0, a0, s0] = raw;
if (Math.abs(x0 - 31.5) > 1.5 || Math.abs(y0 - 31.5) > 1.5)
    throw new Error('first corner at (' + x0 + ',' + y0 + '), expected ~(31.5,31.5)');
if (!(r0 > 100))
    throw new Error('expected a strong response on a synthetic board, got ' + r0);
if (!(Math.abs(a0) <= Math.PI + 1e-3) || !(s0 >= 0 && s0 < 1))
    throw new Error('stride 7 misaligned: angle=' + a0 + ' fitStdError=' + s0);
// Every corner is on its junction, 31.5 + 32k: the refined positions, not just the count.
for (let i = 0; i < count; i++) {
    const off = [raw[STRIDE * i], raw[STRIDE * i + 1]].map((v) => Math.abs(v - 31.5 - SQ * Math.round((v - 31.5) / SQ)));
    if (Math.max(...off) > 0.01) throw new Error('corner ' + i + ' is ' + off + ' px off its junction');
}
console.log('PASS: detect_rgba stride is ' + STRIDE + ' (' + count + ' corners, first at ' + x0.toFixed(1) + ',' + y0.toFixed(1) + ')');

// Threshold is an ABSOLUTE floor on the raw response now, not a 0-1 fraction.
// The UI feeds it straight through, so prove the scale: a value the old
// relative UI would have sent (0.2) keeps every corner, and a value far above
// the response range removes them all.
function countAt(threshold) {
    const c = mod.DetectorConfig.balanced();
    c.threshold = threshold;
    const d = mod.ChessDetector.withConfig(c);
    c.free();
    const n = d.detect_rgba(rgba, W, H).length / STRIDE;
    d.free();
    return n;
}
if (countAt(0.2) !== 49)
    throw new Error('threshold 0.2 should admit every corner under absolute semantics');
if (countAt(1e6) !== 0)
    throw new Error('threshold 1e6 should reject every corner under absolute semantics');
console.log('PASS: cfg.threshold is an absolute response floor (0.2 -> 49 corners, 1e6 -> 0)');
det.free();
process.exit(0);
`,
    },
    {
        name: "@vitavision/ringgrid",
        code: `
${HELPERS}
const mod = await import('@vitavision/ringgrid');
await mod.default();
const { mergeConfig } = await import(${JSON.stringify(UTIL_PATH)});
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { RINGGRID_DEFAULT_BOARD, RINGGRID_DEFAULT_CONFIG } = await import(A + 'ringgrid/config.ts');
const { ringgridAlgorithm } = await import(A + 'ringgrid/adapter.ts');
const { schema } = await import(A + 'ringgrid/schema.ts');
const { readOnlyPaths } = await import(A + 'schemaTools.ts');
const { migrateLibraryDocument } = await import(A + 'legacyConfig.ts');

// 1. The board is a v6 target spec, and the stored default is the library's.
const defBoard = JSON.parse(mod.default_board_json());
if (defBoard.schema !== 'ringgrid.target.v6' || typeof defBoard.name !== 'string')
    throw new Error('default board missing schema/name: ' + JSON.stringify(defBoard));
assertSame('RINGGRID_DEFAULT_BOARD', RINGGRID_DEFAULT_BOARD, defBoard);
console.log('PASS: RINGGRID_DEFAULT_BOARD equals default_board_json() (ringgrid.target.v6)');

// 2. The stored detection config is the library's default for that board, minus the fields
// the schema marks readOnly (derived from the board when a config is loaded).
const derived = readOnlyPaths(schema).filter((p) => p.startsWith('config.')).map((p) => p.slice('config.'.length));
const liveConfig = JSON.parse(mod.default_config_json(mod.default_board_json()));
const stripped = structuredClone(liveConfig);
for (const path of derived) {
    const parts = path.split('.');
    let o = stripped;
    for (const part of parts.slice(0, -1)) o = o[part];
    delete o[parts.at(-1)];
}
// ringgrid 0.18 stopped deriving two of the ten fields (completion.roi_radius_px, decode.codebook_profile):
// they are gone from the detection config altogether.
if (derived.length !== 8) throw new Error('expected 8 readOnly detection fields, got ' + derived.length + ': ' + derived.join(', '));
// The one deliberate difference: the library default scale is fixed (14-66 px); the editor starts in adaptive
// (what its pre-0.20 worker ran), which is a complete scale value on its own.
if (stripped.scale.mode !== 'fixed' || stripped.self_undistort !== null)
    throw new Error('library default scale/self_undistort changed: ' + JSON.stringify([stripped.scale, stripped.self_undistort]));
stripped.scale = { mode: 'adaptive', hint_diameter_px: null };
assertSame('RINGGRID_DEFAULT_CONFIG', RINGGRID_DEFAULT_CONFIG, stripped);
console.log('PASS: RINGGRID_DEFAULT_CONFIG equals default_config_json(board) (scale: adaptive) without its ' + derived.length + ' readOnly fields');

// 3. What the worker builds (src/lib/wasm/worker/ringgrid.ts): the config merged over
// default_config_json(board), then with_config. Every stored config constructs a detector.
function build(config) {
    const boardJson = JSON.stringify(config.board);
    // as handleRinggrid: a stored scale replaces the default one (the variants must not be merged)
    const effective = { ...mergeConfig(JSON.parse(mod.default_config_json(boardJson)), config.config), scale: config.config.scale };
    const det = mod.RinggridDetector.with_config(boardJson, JSON.stringify(effective));
    const loaded = JSON.parse(det.config_json());
    det.free();
    return loaded;
}
let n = 0;
for (const [label, config] of storedConfigs(ringgridAlgorithm)) { build(config); n++; }
console.log('PASS: ' + n + ' stored configs build a detector');

// 4. Same config as before: the document the old adapter produced (default board merged with
// the flat overrides, update_config on top; snapshotted before the change, against ringgrid 0.13)
// is what the stored configs load to now. The snapshot is moved to the 0.18 keys first (keys the
// library removed dropped, seed_min_decode_confidence renamed, the two values whose library default
// changed -- decode.samples_per_sector 5 -> 8, edge_sample.min_ring_depth 0.08 -> 0.03 -- follow the
// library), and the new config may carry more (min_confidence, photometric ...): every value the old
// one had must be there unchanged.
for (const entry of snapshot.algorithms.ringgrid) {
    const config = entry.kind === 'initial' ? ringgridAlgorithm.initialConfig : ringgridAlgorithm.sampleDefaults[entry.label];
    const old = migrateLibraryDocument('ringgrid', entry.oldWasm);
    const boardNow = structuredClone(config.board);
    if (boardNow.coding.codebook_profile === 'base') delete boardNow.coding.codebook_profile; // the library leaves the baseline out
    assertSame('ringgrid ' + entry.kind + ' ' + entry.label + ' board', boardNow, old.board);
    const diff = subsetDiff(old.config, build(config), 'config');
    if (diff.length) throw new Error('ringgrid ' + entry.kind + ' ' + entry.label + ' detection config lost values the old adapter built: ' + diff.slice(0, 6).join('; '));
}
console.log('PASS: initialConfig and the sample default load to every value the old adapter built (moved to the 0.18 keys)');

// 5. Derived fields really are re-derived: whatever a stored config says about them, the
// detector ends up with the value for the board. (This is why the form can hide them.)
const lied = structuredClone(ringgridAlgorithm.initialConfig);
lied.config.advanced.proposal = { ...lied.config.advanced.proposal, r_min: 999, r_max: 1000, min_distance: 555 };
const loadedLied = build(lied);
const loadedTrue = build(ringgridAlgorithm.initialConfig);
for (const k of ['r_min', 'r_max', 'min_distance'])
    if (loadedLied.advanced.proposal[k] !== loadedTrue.advanced.proposal[k])
        throw new Error('advanced.proposal.' + k + ' was not re-derived from the board: ' + loadedLied.advanced.proposal[k]);
console.log('PASS: readOnly fields are re-derived from the board on load');

// 6. The codebook profile lives on the board only. ringgrid 0.18 dropped
// advanced.decode.codebook_profile from the detection config (it was derived from the board in
// 0.13), so the key must not come back unnoticed; a board that asks for the extended codebook is
// accepted, keeps the profile in its canonical form, and builds a detector. (Whether the extended
// codebook then decodes differently is not asserted: no sample here is printed with it.)
if ('codebook_profile' in liveConfig.advanced.decode)
    throw new Error('advanced.decode.codebook_profile is back in the detection config -- revisit the board.coding migration');
const ext = structuredClone(ringgridAlgorithm.initialConfig);
ext.board.coding.codebook_profile = 'extended';
if (JSON.parse(mod.canonical_target_spec_json(JSON.stringify(ext.board))).coding.codebook_profile !== 'extended')
    throw new Error('board.coding.codebook_profile = extended did not survive the target spec round trip');
build(ext);
console.log('PASS: board.coding.codebook_profile = extended is accepted by the library; the detection config no longer carries a profile');

process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: chessboard schema",
        code: `
${IMPORT_DEEP_MERGE}
const mod = await import('@vitavision/calib-targets');
await mod.default();
const gray = new Uint8Array(32 * 32).fill(128);

// 0.11 collapsed ChessConfig.threshold from the 0.10.1 tagged Rust enum
// ({ absolute: N } | { relative: N }) back to a plain f32 — an ABSOLUTE floor
// on the raw ChESS response, default 15. Relative mode is gone. Passing the
// old object shape throws "invalid type: JsValue(Object(...)), expected f32"
// at detect time, not at config-build time, so assert the scalar shape here.
// The wholesale-replace path in buildChessCfg is kept: 'upscale' is still a
// tagged enum, and a naive deepMerge would union its variant keys.
function buildChessCfg(overrides) {
    const merged = deepMerge(mod.default_chess_config(), overrides);
    if (overrides.threshold !== undefined) merged.threshold = overrides.threshold;
    if (overrides.upscale !== undefined) merged.upscale = overrides.upscale;
    return merged;
}
const defaultCfg = mod.default_chess_config();
if (typeof defaultCfg.threshold !== 'number')
    throw new Error('default_chess_config().threshold is no longer a scalar: ' + JSON.stringify(defaultCfg.threshold));
// 0.11 also relocated the NMS / clustering knobs onto a shared 'detection'
// block, mirroring chess-corners 1.x.
if (typeof defaultCfg.detection?.nms_radius !== 'number')
    throw new Error('default_chess_config().detection.nms_radius missing: ' + JSON.stringify(defaultCfg));
const chessCfg = buildChessCfg({ threshold: 20 });
if (chessCfg.threshold !== 20)
    throw new Error('threshold override was merged instead of replaced: ' + JSON.stringify(chessCfg.threshold));
console.log('PASS: chess config threshold is a scalar absolute floor (default ' + defaultCfg.threshold + '), detection block present');

// FORWARD-COMPAT ONLY: the legacy flat fields the old ChessboardParams schemas
// used (expected_rows, completeness_threshold, graph, max_fit_rms_ratio, ...)
// are NOT live keys on 0.15.1 -- default_chessboard_params() is exactly
// { min_labeled_corners, max_components, min_corner_strength }, and the
// "sent keys are all live" test further down proves the app no longer sends
// the dead ones. They stay in this merge only to confirm that a stale payload
// (e.g. a deep link saved by an older build) is dropped without a schema
// error instead of crashing the run.
const params = deepMerge(mod.default_chessboard_params(), {
    min_corner_strength: 15, completeness_threshold: 0.1,
    expected_rows: 7, expected_cols: 11,
    max_fit_rms_ratio: 0.5, peak_min_separation_deg: 60, min_peak_weight_fraction: 0.02,
    graph: { min_spacing_pix: 5, max_spacing_pix: 50 },
});
mod.detect_chessboard(32, 32, gray, chessCfg, params);
console.log('PASS: detect_chessboard accepts merged params (forward-compatible with legacy fields)');

// Regression guard: prove the threshold override is actually wired into
// detection sensitivity on a real image, not silently dropped like the old
// flat threshold_value field was. Under absolute semantics the strict end of
// the range is a large response floor, not a fraction near 1.
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const png = PNG.sync.read(readFileSync('public/chessboard.png'));
const grayReal = mod.rgba_to_gray(new Uint8Array(png.data), png.width, png.height);
const paramsReal = mod.default_chessboard_params();
const lenient = mod.detect_chessboard(png.width, png.height, grayReal, buildChessCfg({ threshold: 15 }), paramsReal);
const strict = mod.detect_chessboard(png.width, png.height, grayReal, buildChessCfg({ threshold: 1e6 }), paramsReal);
if (!lenient || lenient.corners.length === 0)
    throw new Error('lenient threshold found no corners on public/chessboard.png');
if (strict !== null && strict !== undefined && strict.corners.length === lenient.corners.length)
    throw new Error('threshold override had no effect on detection (chessCfg is not reaching the detector)');
console.log('PASS: chessCfg.threshold override changes real detection sensitivity (lenient=' + lenient.corners.length + ' corners, strict=' + (strict ? strict.corners.length : 'null') + ')');
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: charuco",
        code: `
${IMPORT_DEEP_MERGE}
const mod = await import('@vitavision/calib-targets');
await mod.default();
const gray = new Uint8Array(32 * 32).fill(128);
// threshold is a plain f32 absolute response floor as of 0.11 — see the
// "chessboard schema" test above for why this can't be a plain deepMerge.
const chessCfg = { ...mod.default_chess_config(), threshold: 15 };
const cbDefaults = mod.default_chessboard_params();

// calib-targets 0.14 added border_bits to CharucoBoardSpec and
// CharucoDetector::new now derives scan.border_bits from the board on every
// construction path — the adapter must send it under board, not scan. This is
// the 0.14 contract the app's charucoAdapter.ts migration depends on; if a
// later release moves the field again, this assertion is what catches it.
const defaultCharucoParams = mod.default_charuco_params(5, 7, 0.75, 'DICT_4X4_50');
if (!defaultCharucoParams || !defaultCharucoParams.board || !('border_bits' in defaultCharucoParams.board))
    throw new Error('default_charuco_params().board has no border_bits key — has the 0.14 contract moved again?');
console.log('PASS: default_charuco_params().board.border_bits = ' + defaultCharucoParams.board.border_bits);

// 0.14 rejects border_bits = 0 ("a marker with no ring cannot be told from the
// white square under it"), which is why the CharucoConfigForm field is min=1.
let rejectedZeroBorder = false;
try {
    const p0 = mod.default_charuco_params(5, 7, 0.75, 'DICT_4X4_50');
    p0.board.border_bits = 0;
    mod.detect_charuco(32, 32, gray, chessCfg, p0);
} catch(e) {
    if (String(e).includes('border_bits')) rejectedZeroBorder = true; else throw e;
}
if (!rejectedZeroBorder)
    throw new Error('expected board.border_bits = 0 to be rejected; the form min=1 depends on it');
console.log('PASS: board.border_bits = 0 is rejected (form min=1 is justified)');

// calib-targets 0.18 removed the ScanDecodeConfig block: \`scan\` is a dead key now (dropped
// silently, like any unknown one), and the one scan knob left is the top-level \`inset_frac\`.
// Only an invalid payload (a string where a number belongs) tells a live key from a dead one.
const isLiveCharucoKey = (key, bad) => {
    const p = mod.default_charuco_params(5, 7, 0.75, 'DICT_4X4_50');
    p[key] = bad;
    try { mod.detect_charuco(32, 32, gray, null, p); return false; }
    catch (e) { return String(e).includes('invalid type'); }
};
if (!isLiveCharucoKey('inset_frac', 'BAD'))
    throw new Error('inset_frac is not a live charuco key (invalid payload was accepted)');
if (isLiveCharucoKey('scan', 'BAD'))
    throw new Error('charuco scan is live again -- revisit the 0.18 migration');
if ('scan' in defaultCharucoParams)
    throw new Error('default_charuco_params() has a scan block again');
console.log('PASS: charuco inset_frac is live (default ' + defaultCharucoParams.inset_frac.toFixed(2) + '); the scan block is gone');

// 0.18: a board that is not found is \`null\` (it used to throw "chessboard not detected").
if (mod.detect_charuco(32, 32, gray, null, mod.default_charuco_params(5, 7, 0.75, 'DICT_4X4_50')) !== null)
    throw new Error('expected null for a blank image');
console.log('PASS: detect_charuco returns null on a miss (the worker turns it into an empty result)');

const params = {
    px_per_square: 40,
    board: {
        rows: 22, cols: 22, cell_size: 4.8, marker_size_rel: 0.75, dictionary: 'DICT_4X4_1000',
        marker_layout: 'opencv_charuco', border_bits: 1,
    },
    chessboard: deepMerge(cbDefaults, {
        min_corner_strength: 15, min_labeled_corners: 8, max_components: 3,
    }),
};
try {
    mod.detect_charuco(32, 32, gray, chessCfg, params);
    console.log('PASS: detect_charuco accepts merged params with board.border_bits');
} catch(e) {
    // "chessboard not detected" is expected on a blank image — that's a detection
    // failure, not a schema error. Schema was parsed successfully.
    if (String(e).includes('chessboard not detected')) {
        console.log('PASS: detect_charuco accepts merged params (no board in blank image, as expected)');
    } else {
        throw e;
    }
}
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: markerboard",
        code: `
${HELPERS}
${IMPORT_DEEP_MERGE_AND_UNWRAP_MAPS}
const mod = await import('@vitavision/calib-targets');
await mod.default();
const gray = new Uint8Array(32 * 32).fill(128);
// threshold is a plain f32 absolute response floor as of 0.11 — see the
// "chessboard schema" test above for why this can't be a plain deepMerge.
const chessCfg = { ...mod.default_chess_config(), threshold: 15 };
// The board block MUST be sent under "board". markerboardAdapter.ts sent it
// under "layout" until this change; the struct has no such field, and the WASM
// boundary drops unknown keys silently, so the user's rows/cols/circles never
// reached the detector at all -- every run used the library default 6x8 board.
// The guard below pins that: an invalid payload under "board" must throw, and
// the very same payload under "layout" must be accepted exactly like a
// made-up key. If a future release adds a real "layout" field, this fails.
const badBoard = { rows: 'not-a-number', cols: 8 };
let boardKeyIsLive = false;
try {
    const p = mod.default_marker_board_params();
    p.board = { ...p.board, ...badBoard };
    mod.detect_marker_board(32, 32, gray, chessCfg, p);
} catch(e) {
    if (String(e).includes('expected u32')) boardKeyIsLive = true; else throw e;
}
if (!boardKeyIsLive)
    throw new Error('expected an invalid board.rows to be rejected -- is "board" still the schema key?');
const pLayout = mod.default_marker_board_params();
pLayout.layout = badBoard;
pLayout.totally_made_up_key = badBoard;
mod.detect_marker_board(32, 32, gray, chessCfg, pLayout);
console.log('PASS: "board" is the live schema key; "layout" is dropped like any unknown key');

const params = deepMerge(mod.default_marker_board_params(), {
    board: { rows: 22, cols: 22, circles: [{ cell: { i: 11, j: 11 }, polarity: 'black' }, { cell: { i: 12, j: 11 }, polarity: 'white' }, { cell: { i: 12, j: 12 }, polarity: 'white' }] },
    chessboard: { min_corner_strength: 15, min_labeled_corners: 8, max_components: 3 },
    circle_score: { patch_size: 64, min_contrast: 10 },
});
mod.detect_marker_board(32, 32, gray, chessCfg, params);
console.log('PASS: detect_marker_board accepts merged params under board (3 circles)');

// Probe the array-length contract on MarkerBoardSpec.circles directly.
//
// Measured directly against 0.14.0: fewer than 3 circles is rejected with a
// serde "invalid length" error. MORE than 3 is, surprisingly, NOT rejected —
// serde's generated Deserialize for a fixed-size array only checks that at
// least N elements are present; trailing elements beyond the third are
// silently dropped rather than erroring. So the runtime contract is "at
// least 3, extras silently ignored", not "exactly 3, else reject" — the app
// still constrains the UI/types to exactly 3 because a silently-truncated
// 4th circle is a worse footgun than an outright error, not because the
// library itself throws on it. Assert both halves of the real contract so a
// future @vitavision/calib-targets release that tightens this (or loosens
// the lower bound) is caught here.
function circlesOfLength(n) {
    const pool = [
        { cell: { i: 11, j: 11 }, polarity: 'black' },
        { cell: { i: 12, j: 11 }, polarity: 'white' },
        { cell: { i: 12, j: 12 }, polarity: 'white' },
        { cell: { i: 13, j: 12 }, polarity: 'black' },
        { cell: { i: 14, j: 12 }, polarity: 'white' },
    ];
    return pool.slice(0, n);
}
function detectWithCircleCount(n) {
    const p = mod.default_marker_board_params();
    // 0.18 checks the circle cells against the board (the default board is only 8x6 squares).
    p.board.rows = 22;
    p.board.cols = 22;
    p.board.circles = circlesOfLength(n);
    return mod.detect_marker_board(32, 32, gray, chessCfg, p);
}

let rejectedTwoCircles = false;
try {
    detectWithCircleCount(2);
} catch(e) {
    if (String(e).includes('invalid length 2') && String(e).includes('length 3')) {
        rejectedTwoCircles = true;
    } else {
        throw e;
    }
}
if (!rejectedTwoCircles)
    throw new Error('expected detect_marker_board to reject board.circles with 2 elements as a schema error, but it did not throw');
console.log('PASS: detect_marker_board rejects board.circles with fewer than 3 elements');

// board.circles with exactly 3 elements (the realistic, app-enforced case).
detectWithCircleCount(3);
console.log('PASS: detect_marker_board accepts board.circles with exactly 3 elements');

// board.circles with 4 elements must NOT throw (documented quirk above) —
// assert this explicitly so the test fails loudly if a future release starts
// rejecting it (in which case the app's runtime validation message can be
// relaxed) or, worse, silently starts accepting a 4th circle's data.
try {
    detectWithCircleCount(4);
} catch(e) {
    throw new Error('expected detect_marker_board to silently accept 4 circles (extras ignored per the 0.14.0 array-deserialization quirk), but it threw: ' + String(e));
}
console.log('PASS: detect_marker_board silently ignores a 4th circle rather than rejecting it (matches measured 0.14.0 behavior — see comment above)');

// The worker calls diagnose_marker_board (renamed from
// detect_marker_board_with_diagnostics in 0.13) and must survive a MISS.
// serde-wasm-bindgen serialises Rust None as *undefined*, not null, so the
// key is present with an undefined value: a strict "=== null" check falls
// through to the success branch and throws TypeError on result.corners.
// That is invisible to tsc because the module is any-typed, so assert the
// actual value here.
const miss = unwrapMaps(mod.diagnose_marker_board(32, 32, gray, chessCfg, params));
if (!('result' in miss))
    throw new Error('diagnose_marker_board payload has no result key: ' + JSON.stringify(Object.keys(miss)));
if (miss.result != null)
    throw new Error('expected a miss on a blank image, got a detection: ' + JSON.stringify(miss.result));
console.log('PASS: diagnose_marker_board returns a nullish result on a miss (value is '
    + (miss.result === null ? 'null' : 'undefined') + ', so the worker must use loose == null)');

// ---- calib-targets 0.15 marker-board schema migration guards --------------
// Every one of these changed SILENTLY in 0.15: a stale key is dropped by the
// WASM boundary like any unknown key, so only the invalid-payload probe (a
// string where a number belongs: live key -> throws, dead key -> accepted)
// can tell a live key from a dead one.
function isLive(path, bad) {
    const p = mod.default_marker_board_params();
    let o = p;
    for (const k of path.slice(0, -1)) { o[k] ??= {}; o = o[k]; }
    o[path[path.length - 1]] = bad;
    try { mod.diagnose_marker_board(32, 32, gray, chessCfg, p); return false; }
    catch (e) { return String(e).includes('invalid type'); }
}
const dflt = mod.default_marker_board_params();

// 1. The printed disk diameter lives on the board spec now.
if (dflt.board.circle_diameter_rel !== 0.5)
    throw new Error('default board.circle_diameter_rel is no longer 0.5: ' + JSON.stringify(dflt.board));
if ('diameter_frac' in dflt.circle_score)
    throw new Error('circle_score.diameter_frac is back in the defaults -- revisit the 0.15 migration');
if (!isLive(['board', 'circle_diameter_rel'], 'BAD'))
    throw new Error('board.circle_diameter_rel is not a live key (invalid payload was accepted)');
if (isLive(['circle_score', 'diameter_frac'], 'BAD'))
    throw new Error('circle_score.diameter_frac is live again -- the adapter may need to send it');
console.log('PASS: board.circle_diameter_rel is live (default 0.5); circle_score.diameter_frac is gone');

// 2. circle_match max_distance_cells was removed; min_offset_inliers is the whole layout.
if (isLive(['match_params', 'max_distance_cells'], 'BAD'))
    throw new Error('match_params.max_distance_cells is live again -- the adapter may need to send it');
if (!isLive(['match_params', 'min_offset_inliers'], 'BAD'))
    throw new Error('match_params.min_offset_inliers is not a live key');
if (dflt.match_params.min_offset_inliers !== 3)
    throw new Error('default min_offset_inliers is no longer 3: ' + dflt.match_params.min_offset_inliers);
console.log('PASS: match_params.max_distance_cells is gone; min_offset_inliers is live (default 3)');

// 3. The app's initial config must equal the library defaults for every circle-detector
// knob it states (the worker merges over the defaults, so a drifted app default silently
// overrides the library one) -- and the snapshot of those defaults is the live one.
const { readFileSync: readSrc } = await import('fs');
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { MARKERBOARD_DEFAULTS, MARKERBOARD_CIRCLE_DIAMETER_REL, initialConfig: markerInitial } = await import(A + 'calibrationTargets/markerboard/config.ts');
const { CALIB_CHESS_DEFAULTS } = await import(A + 'chessDetectorDefaults.ts');
{
    const { board: _b, ...liveRest } = dflt;
    // chessboard.min_corner_strength is the one value the app states differently (15; library 33).
    const ours = structuredClone(MARKERBOARD_DEFAULTS);
    assertSame('MARKERBOARD_DEFAULTS', ours, liveRest);
    assertSame('CALIB_CHESS_DEFAULTS', CALIB_CHESS_DEFAULTS, mod.default_chess_config());
    assertSame('MARKERBOARD_CIRCLE_DIAMETER_REL', MARKERBOARD_CIRCLE_DIAMETER_REL, dflt.board.circle_diameter_rel);
    // initialConfig states only these departures from the library defaults:
    const departures = [];
    const walk = (a, b, path) => {
        for (const k of Object.keys(a)) {
            if (isObj(a[k]) && isObj(b?.[k])) walk(a[k], b[k], path + k + '.');
            else if (sameValue(a[k], b?.[k], path + k).length) departures.push(path + k);
        }
    };
    walk(markerInitial, { ...dflt, board: {} }, '');
    const expected = ['board.rows', 'board.cols', 'board.circles', 'chessboard.min_corner_strength'];
    if (JSON.stringify(departures.filter((d) => !d.startsWith('board.circle_diameter_rel')).sort()) !== JSON.stringify(expected.sort()))
        throw new Error('markerboard initialConfig departs from the library defaults at: ' + departures.join(', '));
}
// ...and the target generator's printed diameter default must agree with it.
const reducerSrc = readSrc('src/components/targetgen/reducer.ts', 'utf8');
const genDefault = /circleDiameterRel: ([0-9.]+),/.exec(reducerSrc);
if (!genDefault || Math.abs(Number(genDefault[1]) - dflt.board.circle_diameter_rel) > 1e-6)
    throw new Error('target generator circleDiameterRel default != detector default ' + dflt.board.circle_diameter_rel);
console.log('PASS: app detector defaults and target-generator diameter default equal the library defaults');

// 4. The diagnostics payload gained the ambiguity channel. A blank image has no
// alignment, so also assert the miss is NOT flagged ambiguous (the worker turns
// alignment_ambiguous into a hard error; a false positive here would break
// every plain miss).
const dg = miss.diagnostics;
for (const k of ['alignment_inliers', 'alignment_runner_up_inliers', 'alignment_ambiguous', 'circle_candidates', 'circle_matches', 'inliers'])
    if (!(k in dg)) throw new Error('diagnostics.' + k + ' missing; keys: ' + JSON.stringify(Object.keys(dg)));
if (dg.alignment_ambiguous !== false)
    throw new Error('blank-image miss reported alignment_ambiguous=' + dg.alignment_ambiguous);
console.log('PASS: diagnostics carry alignment_runner_up_inliers / alignment_ambiguous (blank miss is not ambiguous)');
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: every key a stored config states is live",
        code: `
${HELPERS}
// The check that would have caught the dead chessboard sub-config: the WASM boundary drops
// unknown keys silently, so the only defence is to compare what the editor STORES against
// the library's own defaults. The stored config IS the document the library takes now, so
// this runs the real adapters' initialConfig, presets and sample defaults and asserts that
// every key path they state exists in the matching default_*_params() (a recursive subset;
// arrays of objects are compared by element shape).
const mod = await import('@vitavision/calib-targets');
await mod.default();
const A = ${JSON.stringify(ADAPTERS_DIR)};
const adapters = {
    chessboard: (await import(A + 'calibrationTargets/chessboardAdapter.ts')).chessboardAlgorithm,
    charuco: (await import(A + 'calibrationTargets/charucoAdapter.ts')).charucoAlgorithm,
    markerboard: (await import(A + 'calibrationTargets/markerboardAdapter.ts')).markerboardAlgorithm,
    puzzleboard: (await import(A + 'puzzleboard/adapter.ts')).puzzleboardAlgorithm,
    puzzlepole: (await import(A + 'puzzlepole/adapter.ts')).puzzlepoleAlgorithm,
};
const reference = (name, c) =>
    name === 'chessboard' ? { chess: mod.default_chess_config(), params: mod.default_chessboard_params() }
    : name === 'charuco' ? mod.default_charuco_params(c.board.rows, c.board.cols, c.board.marker_size_rel, c.board.dictionary)
    : name === 'markerboard' ? mod.default_marker_board_params()
    : name === 'puzzlepole' ? mod.default_puzzlepole_params(c.pole.circumference_squares, c.pole.axial_squares, c.pole.cell_size_mm)
    : mod.default_puzzleboard_params(c.board.rows, c.board.cols);
let checked = 0;
for (const [name, algo] of Object.entries(adapters)) {
    for (const [label, config] of storedConfigs(algo)) {
        const ref = reference(name, config);
        const dead = deadKeys(config, ref, '');
        if (dead.length > 0)
            throw new Error(name + ' ' + label + ' states keys the library does not have (silently dropped): ' + dead.join(', '));
        // Every non-board knob the config states must equal the library default or be a
        // deliberate departure; list them so a drift is a visible diff, not a silent override.
        checked++;
    }
}
console.log('PASS: ' + checked + ' stored configs (initialConfig + presets + samples, 5 board detectors) state only keys present in the library defaults');

// The chessboard params and ChESS config the other three embed are the same documents the
// standalone chessboard config pairs: the defaults they share are the live ones.
const { CALIB_CHESS_DEFAULTS } = await import(A + 'chessDetectorDefaults.ts');
const { CHESSBOARD_DEFAULT_PARAMS } = await import(A + 'calibrationTargets/chessboard/config.ts');
assertSame('CALIB_CHESS_DEFAULTS', CALIB_CHESS_DEFAULTS, mod.default_chess_config());
assertSame('CHESSBOARD_DEFAULT_PARAMS', CHESSBOARD_DEFAULT_PARAMS, mod.default_chessboard_params());
const { CHARUCO_DEFAULTS } = await import(A + 'calibrationTargets/charuco/config.ts');
const liveCharuco = mod.default_charuco_params(22, 22, 0.75, 'DICT_4X4_1000');
{
    const { board: _b, ...rest } = liveCharuco;
    assertSame('CHARUCO_DEFAULTS', CHARUCO_DEFAULTS, rest);
}
const { PUZZLEBOARD_DEFAULTS } = await import(A + 'puzzleboard/config.ts');
{
    const { board: _b, ...rest } = mod.default_puzzleboard_params(10, 10);
    assertSame('PUZZLEBOARD_DEFAULTS', PUZZLEBOARD_DEFAULTS, rest);
}
const { PUZZLEPOLE_DEFAULTS, initialConfig: puzzlepoleInitial } = await import(A + 'puzzlepole/config.ts');
{
    // The pole-independent part is the same for every pole; the editor's config is the
    // library default for the sample's pole, unchanged.
    for (const [c, a, mm] of [[12, 8, 10], [48, 40, 30]]) {
        const { pole: _p, ...rest } = mod.default_puzzlepole_params(c, a, mm);
        assertSame('PUZZLEPOLE_DEFAULTS (' + c + 'x' + a + ')', PUZZLEPOLE_DEFAULTS, rest);
    }
    assertSame('puzzlepole initialConfig', puzzlepoleInitial, mod.default_puzzlepole_params(24, 12, 20));
}
console.log('PASS: the snapshotted library defaults the board configs are written against equal the live default_*_params()');

// Teeth: the scan must flag a dead key. (A silent-pass guard is worse than none.)
const probe = deadKeys({ chessboard: { expected_rows: 7, min_corner_strength: 1 } }, mod.default_marker_board_params(), '');
if (probe.join() !== 'chessboard.expected_rows')
    throw new Error('dead-key scan has no teeth, flagged: ' + JSON.stringify(probe));
console.log('PASS: the dead-key scan flags chessboard.expected_rows');
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: same config as before",
        code: `
${HELPERS}
// The four board detectors' stored configs, completed the way the worker completes them
// (mergeConfig over the live default_*_params()), contain every value the OLD adapters sent
// merged over the same defaults (src/components/editor/algorithms/__tests__/fixtures/
// legacy-snapshot.json, written before the forms were generated from the schemas).
const { mergeConfig } = await import(${JSON.stringify(UTIL_PATH)});
const mod = await import('@vitavision/calib-targets');
await mod.default();
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { migrateLibraryDocument } = await import(A + 'legacyConfig.ts');
const adapters = {
    chessboard: (await import(A + 'calibrationTargets/chessboardAdapter.ts')).chessboardAlgorithm,
    charuco: (await import(A + 'calibrationTargets/charucoAdapter.ts')).charucoAlgorithm,
    markerboard: (await import(A + 'calibrationTargets/markerboardAdapter.ts')).markerboardAlgorithm,
    puzzleboard: (await import(A + 'puzzleboard/adapter.ts')).puzzleboardAlgorithm,
};
const complete = (name, c) => {
    if (name === 'chessboard') return { chess: mergeConfig(mod.default_chess_config(), c.chess), params: mergeConfig(mod.default_chessboard_params(), c.params) };
    if (name === 'charuco') return { params: mergeConfig(mod.default_charuco_params(c.board.rows, c.board.cols, c.board.marker_size_rel, c.board.dictionary), c) };
    if (name === 'markerboard') return { params: mergeConfig(mod.default_marker_board_params(), c) };
    return { params: mergeConfig(mod.default_puzzleboard_params(c.board.rows, c.board.cols), c) };
};
let n = 0;
for (const [name, algo] of Object.entries(adapters)) {
    for (const entry of snapshot.algorithms[name]) {
        const config = entry.kind === 'initial' ? algo.initialConfig : entry.kind === 'preset' ? algo.presets.find((p) => p.label === entry.label).config : algo.sampleDefaults[entry.label];
        const now = complete(name, config);
        const old = entry.oldWasm;
        // the front-end: the old worker's chess_cfg argument overrode params.chess where it was given
        // (the snapshot is a document of the old libraries: moved to the current keys first --
        // refiner out of strategy.chess, charuco scan -> inset_frac, puzzleboard px_per_square dropped)
        const oldChess = migrateLibraryDocument('chessboard', { chess: old.chess ?? old.params.chess }).chess;
        const nowChess = name === 'chessboard' ? now.chess : now.params.chess;
        const { chess: _c, ...oldParamsRaw } = old.params;
        const oldParams = name === 'chessboard' ? oldParamsRaw : migrateLibraryDocument(name, oldParamsRaw);
        const diff = [
            ...subsetDiff(oldChess, nowChess, 'chess'),
            ...subsetDiff(name === 'chessboard' ? old.params : oldParams, name === 'chessboard' ? now.params : now.params, 'params'),
        ];
        if (diff.length) throw new Error(name + ' ' + entry.kind + ' ' + entry.label + ': ' + diff.slice(0, 5).join('; '));
        n++;
    }
}
console.log('PASS: ' + n + ' stored configs complete to every value the old adapters sent (' + Object.keys(adapters).join(', ') + ')');
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: puzzlepole (printable)",
        code: `
const mod = await import('@vitavision/calib-targets');
await mod.default();
// puzzlepole_periods() is the library's table of strips that close
// seamlessly; the generator reads it at runtime (worker command
// 'puzzlepole-periods') instead of copying it. It must stay an array of
// [circumference_squares, start_row] integer pairs.
const periods = mod.puzzlepole_periods();
if (!Array.isArray(periods) || periods.length === 0 || !periods.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger)))
    throw new Error('puzzlepole_periods() shape changed: ' + JSON.stringify(periods).slice(0, 200));
console.log('PASS: puzzlepole_periods() is ' + periods.length + ' [circumference, start_row] pairs');

// The generator renders through render_target_bundle_json with kind
// 'puzzlepole' (page size / orientation / margin apply) rather than
// render_puzzlepole_bundle (fixed tight page, no options).
const [circumference, startRow] = periods[0];
const doc = (over) => ({
    schema_version: 1,
    target: { kind: 'puzzlepole', circumference_squares: circumference, start_row: startRow, axial_squares: 6, square_size_mm: 5, ...over },
    page: { size: { kind: 'a4' }, orientation: 'portrait', margin_mm: 10 },
    render: { debug_annotations: false, png_dpi: 100 },
});
const bundle = mod.render_target_bundle_json(doc({}));
for (const k of ['json_text', 'svg_text', 'png_bytes', 'dxf_text'])
    if (!bundle[k] || bundle[k].length === 0) throw new Error('puzzlepole bundle has empty ' + k);
if (!/width="210mm" height="297mm"/.test(bundle.svg_text))
    throw new Error('puzzlepole page options were not applied: ' + bundle.svg_text.slice(0, 200));
console.log('PASS: render_target_bundle_json renders kind puzzlepole at the requested A4 page');

// Invalid-payload probes: the optional keys the app does NOT send are live
// (a string where a number belongs throws); a made-up key is accepted silently.
for (const key of ['axial_start_col', 'dot_diameter_rel']) {
    let live = false;
    try { mod.render_target_bundle_json(doc({ [key]: 'BAD' })); } catch (e) { live = String(e).includes('invalid type'); }
    if (!live) throw new Error('puzzlepole target key ' + key + ' is not live');
}
mod.render_target_bundle_json(doc({ totally_made_up_key: 'BAD' }));
console.log('PASS: axial_start_col / dot_diameter_rel are live keys; unknown keys are dropped silently');

let rejected = '';
try { mod.render_target_bundle_json(doc({ circumference_squares: 25 })); } catch (e) { rejected = String(e); }
if (!rejected.includes('25')) throw new Error('unsupported period 25 was not rejected: ' + rejected);
console.log('PASS: unsupported period rejected by the library: ' + rejected.replace(/^Error: /, ''));
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: chessboard coordinates (real image)",
        code: `
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const png = PNG.sync.read(readFileSync('public/chessboard.png'));
const mod = await import('@vitavision/calib-targets');
await mod.default();
const gray = mod.rgba_to_gray(new Uint8Array(png.data), png.width, png.height);
// 0.10.1 flattened ChessboardDetectionResult to { corners, cell_size } — the
// target/detection wrapper is gone entirely. The worker re-wraps this into
// the internal { detection: { kind, corners } } shape; here we validate the
// raw WASM shape directly so a future package change is caught early.
const result = mod.detect_chessboard(png.width, png.height, gray, mod.default_chess_config(), mod.default_chessboard_params());
const corners = result?.corners;
if (!corners || corners.length === 0)
    throw new Error('no corners detected on real chessboard image');
// Regression guard: 0.10.1 must detect the same 77 corners 0.8.0 found on
// this image (verified same positions, not just same count).
if (corners.length !== 77)
    throw new Error('expected exactly 77 corners on public/chessboard.png (0.8.0 parity), got ' + corners.length);
console.log('PASS: detected ' + corners.length + ' corners (matches 0.8.0 baseline)');
const c = corners[0];
if (!Array.isArray(c.position) || c.position.length !== 2)
    throw new Error('corner.position is not [x,y] array: ' + JSON.stringify(c.position));
const [x, y] = c.position;
if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y))
    throw new Error('corner coordinates are not valid numbers');
if (x < 0 || x > png.width || y < 0 || y > png.height)
    throw new Error('corner coordinates out of image bounds: ' + x + ', ' + y);
console.log('PASS: corner coordinates are valid [x,y] arrays within image bounds');
// 0.10.1 renamed the grid coordinate from GridCoords{i,j} to Coord{u,v}.
if (!c.grid || typeof c.grid.u !== 'number' || typeof c.grid.v !== 'number')
    throw new Error('corner.grid is missing or malformed (expected {u,v}): ' + JSON.stringify(c.grid));
console.log('PASS: corner.grid is a {u,v} Coord (0.10.1 rename from {i,j})');
process.exit(0);
`,
    },
    {
        name: "@vitavision/calib-targets: puzzleboard defaults + round-trip",
        code: `
const mod = await import('@vitavision/calib-targets');
await mod.default();

const params = mod.default_puzzleboard_params(10, 10);
if (typeof params !== 'object' || params === null)
    throw new Error('default_puzzleboard_params returned non-object: ' + typeof params);
const keys = Object.keys(params);
// 0.18 removed px_per_square from PuzzleBoardParams (the app no longer stores it).
for (const k of ['chessboard', 'board', 'decode']) {
    if (!keys.includes(k))
        throw new Error('missing key: ' + k + ' in ' + JSON.stringify(keys));
}
if ('px_per_square' in params)
    throw new Error('px_per_square is back in default_puzzleboard_params -- revisit the 0.18 migration');
console.log('PASS: default_puzzleboard_params(10,10) returns object with chessboard, board, decode (and no px_per_square)');
if (params.board.rows !== 10 || params.board.cols !== 10)
    throw new Error('board rows/cols mismatch: ' + JSON.stringify(params.board));
if (params.decode?.search_mode?.kind !== 'full')
    throw new Error('expected default decode.search_mode.kind=full, got: ' + JSON.stringify(params.decode?.search_mode));
console.log('PASS: board=10x10 and decode.search_mode.kind=full');

// A deterministic round-trip using a library-rendered board, which exercises
// the detect_puzzleboard contract without depending on any committed asset.
const { PNG } = await import('pngjs');
const pngBytes = mod.render_puzzleboard_png(10, 10, 20, 150);
const rendered = PNG.sync.read(Buffer.from(pngBytes));
const gray = mod.rgba_to_gray(new Uint8Array(rendered.data), rendered.width, rendered.height);
const result = mod.detect_puzzleboard(rendered.width, rendered.height, gray, null, params);
if (!result?.corners?.length)
    throw new Error('no corners detected on rendered round-trip puzzleboard');
console.log('PASS: detected ' + result.corners.length + ' puzzleboard corners on rendered round-trip (bit_error_rate ' + result.decode.bit_error_rate.toFixed(3) + ')');
const c = result.corners[0];
if (!Array.isArray(c.position) || c.position.length !== 2)
    throw new Error('corner.position is not [x,y] array: ' + JSON.stringify(c.position));
// 0.10.1 renamed the grid coordinate from GridCoords{i,j} to Coord{u,v}.
if (!c.grid || typeof c.grid.u !== 'number' || typeof c.grid.v !== 'number')
    throw new Error('corner.grid is missing or malformed (expected {u,v}): ' + JSON.stringify(c.grid));
console.log('PASS: corner has [x,y] position and {u,v} grid index');

// Real-photo decode, via the exact path the worker uses. The plain
// detect_puzzleboard throws on failure, but diagnose_puzzleboard resolves
// \`result\` to *undefined* and still returns diagnostics — so the worker calls
// the diagnostics variant (for observed_edges) and re-raises itself. Both
// halves of that contract are asserted here.
//
// The board self-locates against a master map: params.board rows/cols do not
// constrain detection (verified — 4x4 through 30x30 all yield 361 corners),
// which is why a mismatched 10x10 declaration is fine.
const { readFileSync } = await import('fs');
const photo = PNG.sync.read(readFileSync('public/author_like_oblique.png'));
const photoGray = mod.rgba_to_gray(new Uint8Array(photo.data), photo.width, photo.height);
const unwrap = (v) => v instanceof Map
    ? Object.fromEntries([...v].map(([k, x]) => [k, unwrap(x)]))
    : Array.isArray(v) ? v.map(unwrap) : v;
const diag = unwrap(mod.diagnose_puzzleboard(photo.width, photo.height, photoGray, null, params));
if (diag?.result == null)
    throw new Error('public/author_like_oblique.png failed to decode (result is ' + diag?.result + ')');
if (diag.result.corners.length !== 361)
    throw new Error('expected 361 corners on public/author_like_oblique.png, got ' + diag.result.corners.length);
if (diag.result.decode.bit_error_rate !== 0)
    throw new Error('expected a clean decode (bit_error_rate 0), got ' + diag.result.decode.bit_error_rate);
console.log('PASS: real photo decodes to 361 corners at bit_error_rate 0');
// 0.14 reshaped GridAlignment to { lattice, matrix: [[a,b],[c,d]], translation }.
// wasmWorker.ts alignmentFromWasm() converts it for PuzzleboardOverlay.
const al = diag.result.alignment;
if (!Array.isArray(al?.matrix) || al.matrix.length !== 2 || !al.matrix.every((row) => Array.isArray(row) && row.length === 2)
    || !Array.isArray(al.translation) || al.translation.length !== 2)
    throw new Error('alignment is not { matrix: 2x2, translation: [tx, ty] }: ' + JSON.stringify(al));
console.log('PASS: alignment is { matrix: 2x2, translation } (0.14 GridTransform)');
// observed_edges backs PuzzleboardOverlay's edge-bit markers and lives ONLY on
// the diagnostics side — an empty array here means the overlay renders nothing.
const edges = diag.diagnostics?.observed_edges;
if (!edges?.length)
    throw new Error('diagnostics.observed_edges is empty — PuzzleboardOverlay edge-bit markers would not render');
const e = edges[0];
if (typeof e.row !== 'number' || typeof e.col !== 'number' || (e.orientation !== 'horizontal' && e.orientation !== 'vertical'))
    throw new Error('observed_edges entry is malformed: ' + JSON.stringify(e));
console.log('PASS: diagnostics.observed_edges has ' + edges.length + ' well-formed entries');
process.exit(0);
`,
    },
    {
        name: "@vitavision/radsym",
        code: `
${HELPERS}
const mod = await import('@vitavision/radsym');
await mod.default();
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { RADSYM_DEFAULTS, radiusRange } = await import(A + 'radsym/config.ts');
const { radsymAlgorithm } = await import(A + 'radsym/adapter.ts');

// 1. The snapshot of the library default the configs are written against is the live one, in
// the Rust spelling of the enums ("Bright", "Sobel"), which the processor's set_* methods
// do not use.
assertSame('RADSYM_DEFAULTS', RADSYM_DEFAULTS, JSON.parse(mod.default_config_json()));
console.log('PASS: RADSYM_DEFAULTS equals default_config_json()');

// 2. Every stored config builds a processor, and the processor reads back exactly the
// document it was given (an unknown key would be ignored and show up as a difference).
const png = (await import('pngjs')).PNG.sync.read((await import('fs')).readFileSync('public/ringgrid.png'));
const pixels = new Uint8Array(png.data);
let n = 0;
for (const [label, config] of storedConfigs(radsymAlgorithm)) {
    const p = mod.RadSymProcessor.with_config_json(JSON.stringify(config.config));
    assertSame('radsym ' + label + ' read back', config.config, JSON.parse(p.config_json()));
    p.free();
    n++;
}
console.log('PASS: ' + n + ' stored configs round-trip through with_config_json');

// 3. What the worker builds from a stored config (library defaults, the document and the derived
// radius_hint) is a valid document, read back unchanged.
const W = ${JSON.stringify(fileURLToPath(new URL("../src/lib/wasm/worker/", import.meta.url)))};
const { radsymDetectionConfig, handleRadsym } = await import(W + 'radsym.ts');
const defaults = JSON.parse(mod.default_config_json());
for (const [label, config] of storedConfigs(radsymAlgorithm)) {
    const built = radsymDetectionConfig(defaults, config.config);
    const p = mod.RadSymProcessor.with_config_json(JSON.stringify(built));
    assertSame('radsym ' + label + ' detection config read back', built, JSON.parse(p.config_json()));
    p.free();
}
console.log('PASS: the detection config the worker builds round-trips for every stored config');

// 4. The starting config, through the real worker handler on the editor's radsym sample, draws
// circles on the outer ring edges (outer radius 20-25 px, less for the far ones): at least 100 circles,
// every radius in 16..27, every σ known. Then every stored config (every algorithm) and the heatmap run.
const start = await handleRadsym(pixels, png.width, png.height, radsymAlgorithm.initialConfig);
const radii = start.circles.map((c) => c.radius);
if (start.circles.length < 100) throw new Error('radsym starting config: ' + start.circles.length + ' circles on ringgrid.png, expected >= 100');
const outside = radii.filter((r) => !(r >= 16 && r <= 27));
if (outside.length) throw new Error('radsym starting config: radii outside 16..27: ' + outside.slice(0, 5).join(', '));
if (start.circles.some((c) => !(c.center_sigma > 0 && c.center_sigma < 1 && c.radius_sigma > 0 && c.radius_sigma < 1)))
    throw new Error('radsym starting config: a circle without a plausible σ -- is the row layout still x, y, r, score, ringness, coverage, status, σ, σ?');
console.log('PASS: radsym starting config on ringgrid.png -> ' + start.circles.length + ' circles, radius ' + Math.min(...radii).toFixed(1) + '..' + Math.max(...radii).toFixed(1));
// The centres and radii against the ringgrid detector's outer ellipses on the same image. The centres
// are compared on the rings whose code was read: a blurred ring that ringgrid places by the grid is a
// poor reference for radsym. Medians 0.35 px (centre) and 0.15 px (radius, all rings) measured on
// radsym 0.8.1 and ringgrid 0.20.4.
const rg = await import('@vitavision/ringgrid');
await rg.default();
const rgDetector = new rg.RinggridDetector(rg.default_board_json());
const { result: rgResult, diagnostics: rgDiagnostics } = JSON.parse(rgDetector.detect_with_diagnostics_rgba(pixels, png.width, png.height));
const rgMarkers = rgResult.detected_markers.map((m, i) => ({ ...m, decoded: rgDiagnostics.markers[i].decode != null }));
rgDetector.free();
const medianOf = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const matched = rgMarkers.flatMap(({ center: [x, y], ellipse_outer: { a, b }, decoded }) => {
    const nearest = start.circles.map((c) => [Math.hypot(x - c.x, y - c.y), Math.abs(c.radius - Math.sqrt(a * b)), decoded]).sort((p, q) => p[0] - q[0])[0];
    return nearest[0] < 8 ? [nearest] : [];
});
const decoded = matched.filter((m) => m[2]);
const [centreError, radiusError] = [medianOf(decoded.map((m) => m[0])), medianOf(matched.map((m) => m[1]))];
if (matched.length < 78 || decoded.length < 70 || !(centreError < 0.4) || !(radiusError < 0.2))
    throw new Error('radsym vs ringgrid: ' + matched.length + ' of ' + rgMarkers.length + ' markers, ' + decoded.length + ' decoded, median centre ' + centreError + ' px, radius ' + radiusError + ' px, expected >= 78, >= 70, < 0.4, < 0.2');
console.log('PASS: radsym agrees with ringgrid: ' + matched.length + ' of ' + rgMarkers.length + ' markers, ' + decoded.length + ' decoded, median centre ' + centreError.toFixed(2) + ' px, radius ' + radiusError.toFixed(2) + ' px');

// 4b. Discs with known centres and radii (soft edges, noise): all three algorithms find every one, the
// circles are within 0.05 px, and the reported σ is the size of the error.
{
    let state = 7;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const [w, h] = [640, 480];
    const discs = Array.from({ length: 48 }, (_, i) => ({ x: 40 + 78 * (i % 8) + 6 * random(), y: 42 + 78 * Math.floor(i / 8) + 6 * random(), r: 18.5 + 7 * random() }));
    const scene = new Uint8Array(w * h * 4).fill(255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const inside = Math.max(...discs.map((d) => Math.min(1, Math.max(0, 0.5 - (Math.hypot(x - d.x, y - d.y) - d.r) / 1.6))));
        scene.fill(Math.round(Math.min(255, Math.max(0, 200 - 150 * inside + 8 * normal()))), (y * w + x) * 4, (y * w + x) * 4 + 3);
    }
    const config = { ...radsymAlgorithm.initialConfig.config, radii: radiusRange(18, 26) };
    for (const algorithm of ['frst', 'rsd', 'rsd_fused']) {
        const { circles, summary } = await handleRadsym(scene, w, h, { algorithm, config });
        const errors = discs.map((d) => circles.map((c) => [Math.hypot(c.x - d.x, c.y - d.y), Math.abs(c.radius - d.r)]).sort((p, q) => p[0] - q[0])[0]);
        const worst = [0, 1].map((k) => Math.max(...errors.map((e) => e[k])));
        const ratio = medianOf(errors.map((e) => e[0])) / summary.median_sigma_px;
        if (circles.length !== discs.length || Math.max(...worst) > 0.05 || !(ratio > 0.5 && ratio < 2))
            throw new Error('radsym ' + algorithm + ' on discs: ' + circles.length + ' of ' + discs.length + ', worst ' + worst + ' px, error / σ ' + ratio);
        console.log('PASS: radsym ' + algorithm + ' on 48 noisy discs: all found, worst centre ' + worst[0].toFixed(3) + ' px, radius ' + worst[1].toFixed(3) + ' px, median error ' + ratio.toFixed(2) + ' σ');
    }
}
for (const [label, config] of storedConfigs(radsymAlgorithm)) {
    const result = await handleRadsym(pixels, png.width, png.height, config);
    if (result.circles.length === 0) throw new Error('radsym ' + label + ': no circles on ringgrid.png');
    console.log('  ' + label + ' (' + config.algorithm + '): ' + result.circles.length + ' circles');
}
const cfg = radsymDetectionConfig(defaults, radsymAlgorithm.initialConfig.config);
for (const algorithm of ['frst', 'rsd', 'rsd_fused']) {
    const p = mod.RadSymProcessor.with_config_json(JSON.stringify(cfg));
    const detailed = p.detect_circles_detailed_with(new Uint8Array(32 * 32 * 4).fill(128), 32, 32, algorithm);
    if (detailed.length % 9 !== 0) throw new Error('detect_circles_detailed_with stride is not 9 for ' + algorithm);
    const hm = p.response_heatmap(new Uint8Array(32 * 32 * 4).fill(128), 32, 32, algorithm, 'magma');
    if (!(hm instanceof Uint8Array) || hm.length !== 32 * 32 * 4) throw new Error('response_heatmap wrong output for ' + algorithm);
    p.free();
}
console.log('PASS: detect_circles_detailed_with and response_heatmap run for frst, rsd, rsd_fused');

// 4c. radsym 0.8 removed frst_fused: the library rejects the name, a saved document runs as rsd_fused.
{
    const { migrateLegacyConfig } = await import(A + 'legacyConfig.ts');
    const { algorithm: _start, config } = radsymAlgorithm.initialConfig;
    const saved = { algorithm: 'frst_fused', config: { ...config, proposer: 'frst_fused' } };
    const rejected = await handleRadsym(pixels, png.width, png.height, saved).then(() => '', String);
    rejected.includes('frst_fused') || (() => { throw new Error('radsym accepts frst_fused: ' + rejected); })();
    const { circles } = await handleRadsym(pixels, png.width, png.height, migrateLegacyConfig('radsym', saved));
    if (circles.length !== 100) throw new Error('a migrated frst_fused document finds ' + circles.length + ' circles, radsym 0.7.1 found 100');
    console.log('PASS: a saved frst_fused document is migrated: 100 circles, as with radsym 0.7.1');
}

// 5. The radius range the form edits is the list the document holds.
if (JSON.stringify(radiusRange(5, 8)) !== '[5,6,7,8]') throw new Error('radiusRange');
process.exit(0);
`,
    },
    {
        name: "@vitavision/corrmatch and @vitavision/vision-metrology against the sample scenes' truth",
        code: `
${HELPERS}
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const W = ${JSON.stringify(fileURLToPath(new URL("../src/lib/wasm/worker/", import.meta.url)))};
const A = ${JSON.stringify(ADAPTERS_DIR)};
const { PARTS, PLATE, laserCentre } = await import(${JSON.stringify(fileURLToPath(new URL("./generate-lab-samples.ts", import.meta.url)))});
const { resolveRegion, sampleRegion } = await import(A + 'region.ts');
const { bboxToShape } = await import(A + '../annotations/shapeConvert.ts');
const { templateMatchAlgorithm } = await import(A + 'templateMatch/adapter.ts');
const { shapeMatchAlgorithm } = await import(A + 'shapeMatch/adapter.ts');
const { caliperAlgorithm } = await import(A + 'caliper/adapter.ts');
const { laserStripeAlgorithm } = await import(A + 'laserStripe/adapter.ts');
const { handleTemplateMatch } = await import(W + 'corrmatch.ts');
const { handleShapeMatch, handleCaliper, handleLaserStripe } = await import(W + 'visionMetrology.ts');
const fail = (message) => { throw new Error(message); };
const image = (file) => {
    const png = PNG.sync.read(readFileSync('public/' + file));
    return [new Uint8Array(png.data), png.width, png.height];
};

// 1. The snapshots the stored configs are written against are the live library defaults, and
// every stored config is the whole document (both libraries reject an unknown key).
const cm = await import('@vitavision/corrmatch');
const vm = await import('@vitavision/vision-metrology');
await cm.default();
await vm.default();
const { TEMPLATE_MATCH_DEFAULTS } = await import(A + 'templateMatch/config.ts');
const { SHAPE_MATCH_DEFAULTS } = await import(A + 'shapeMatch/config.ts');
const { CALIPER_DEFAULTS } = await import(A + 'caliper/config.ts');
const { LASER_STRIPE_DEFAULTS } = await import(A + 'laserStripe/config.ts');
assertSame('TEMPLATE_MATCH_DEFAULTS', TEMPLATE_MATCH_DEFAULTS, JSON.parse(cm.default_config_json()));
assertSame('SHAPE_MATCH_DEFAULTS', SHAPE_MATCH_DEFAULTS, JSON.parse(vm.shape_match_default_config_json()));
assertSame('CALIPER_DEFAULTS', CALIPER_DEFAULTS, JSON.parse(vm.caliper_default_config_json()));
assertSame('LASER_STRIPE_DEFAULTS', LASER_STRIPE_DEFAULTS, JSON.parse(vm.laser_stripe_default_config_json()));
console.log('PASS: the four default snapshots equal the live library defaults');

// 2. Pixel centres, on a scene whose truth needs no renderer: bright pixels 40..59 x 30..49 have
// their edges at 39.5 and 59.5, and their outline is what the editor draws around that block.
const blank = new Uint8Array(100 * 80 * 4).fill(255);
for (let y = 0; y < 80; y++) for (let x = 0; x < 100; x++) {
    const v = x >= 40 && x < 60 && y >= 30 && y < 50 ? 200 : 40;
    blank.fill(v, (y * 100 + x) * 4, (y * 100 + x) * 4 + 3);
}
const bar = await handleCaliper(blank, 100, 80, caliperAlgorithm.initialConfig, { shape: 'line', x0: 20, y0: 39.5, x1: 80, y1: 39.5 });
bar.edges.forEach((edge, i) => Math.abs(edge.x - [39.5, 59.5][i]) < 0.02 && Math.abs(edge.y - 39.5) < 1e-6 || fail('caliper edge ' + i + ' at ' + edge.x + ', ' + edge.y));
const pixelBlock = { shape: 'box', x: 30, y: 20, width: 40, height: 40 };
for (const [algo, handle] of [[templateMatchAlgorithm, handleTemplateMatch], [shapeMatchAlgorithm, handleShapeMatch]]) {
    const found = algo.toFeatures(await handle(blank, 100, 80, algo.initialConfig, pixelBlock), 'run');
    const best = found.map(bboxToShape).sort((a, b) => Math.abs(a.rotation) - Math.abs(b.rotation))[0];
    // The box's outline is centred on the bright block: (49.5, 39.5).
    Math.hypot(best.cx - 49.5, best.cy - 39.5) < 0.05 || fail(algo.id + ' box centre ' + best.cx + ', ' + best.cy + ', expected 49.5, 39.5');
}
console.log('PASS: pixel centres: caliper edges at 39.5 and 59.5, match boxes centred on 49.5, 39.5');

// The region the editor adds to the sample, read back as a run reads it.
const seeded = (algo, sample, [, width, height]) => {
    const feature = sampleRegion(algo, sample, []);
    return resolveRegion(algo.region, [feature], null, { width, height }).region;
};
const RAD = Math.PI / 180;

// 3. parts.png: every copy of the bracket, nothing else, where the scene put it. The truth of a
// match is the taught box carried along by the pose of its bracket relative to the first one.
const parts = image('parts.png');
for (const [algo, handle, tolerance] of [
    [templateMatchAlgorithm, handleTemplateMatch, { px: 0.02, deg: 0.02 }],
    [shapeMatchAlgorithm, handleShapeMatch, { px: 0.02, deg: 0.02 }],
]) {
    const region = seeded(algo, 'parts', parts);
    const result = await handle(...parts, algo.initialConfig, region);
    const boxes = algo.toFeatures(result, 'run').map(bboxToShape);
    boxes.length === PARTS.length || fail(algo.id + ': ' + boxes.length + ' matches on parts.png, expected ' + PARTS.length);
    const centre = [region.x + (region.width - 1) / 2 - PARTS[0].x, region.y + (region.height - 1) / 2 - PARTS[0].y];
    let worst = { px: 0, deg: 0 };
    for (const part of PARTS) {
        const [cos, sin] = [Math.cos(part.angleDeg * RAD), Math.sin(part.angleDeg * RAD)];
        const truth = [part.x + cos * centre[0] - sin * centre[1], part.y + sin * centre[0] + cos * centre[1]];
        const errors = boxes.map((box) => ({
            px: Math.hypot(box.cx - truth[0], box.cy - truth[1]),
            deg: Math.abs(((box.rotation / RAD - part.angleDeg + 540) % 360) - 180),
        }));
        const best = errors.sort((a, b) => a.px - b.px)[0];
        worst = { px: Math.max(worst.px, best.px), deg: Math.max(worst.deg, best.deg) };
    }
    worst.px <= tolerance.px && worst.deg <= tolerance.deg || fail(algo.id + ' on parts.png: worst ' + JSON.stringify(worst) + ', tolerance ' + JSON.stringify(tolerance));
    console.log('PASS: ' + algo.id + ' finds the 6 brackets: worst ' + worst.px.toFixed(3) + ' px, ' + worst.deg.toFixed(3) + ' deg (tolerance ' + tolerance.px + ' px, ' + tolerance.deg + ' deg)');
}

// 3b. corrmatch's searches and saved settings: the stored rotation is what \`rotation: {}\` runs, the
// min score separates the copies from the best wrong place, a scale search finds a resized copy and the
// box is drawn at its size, and a document saved for corrmatch 0.2 runs (the raw one is rejected).
{
    const { migrateLegacyConfig } = await import(A + 'legacyConfig.ts');
    const { mergeConfig } = await import(W + 'util.ts');
    const region = seeded(templateMatchAlgorithm, 'parts', parts);
    const start = templateMatchAlgorithm.initialConfig;
    const run = (overrides, img = parts) => handleTemplateMatch(...img, mergeConfig(start, overrides), region);
    const positions = ({ matches }) => JSON.stringify(matches);
    const reference = await run({});
    positions(await run({ compile: { rotation: {} } })) === positions(reference) || fail('FULL_ROTATION is not what rotation: {} runs');
    const all = (await run({ match: { min_score: null } })).matches.map((m) => m.score).sort((a, b) => b - a);
    const [copy, wrong] = [all[PARTS.length - 1], all[PARTS.length]];
    copy > 0.98 && wrong < 0.65 || fail('template-match scores: worst copy ' + copy + ', best wrong place ' + wrong + ' -- recheck the min score of 0.7');

    // The bracket, 1.13 times its size and turned by 20 degrees, over the fifth copy.
    const [pixels, width, height] = parts;
    const [scale, turn, cx, cy] = [1.13, 20 * RAD, PARTS[4].x, PARTS[4].y];
    const resized = new Uint8Array(pixels);
    const [bx, by] = [region.x + (region.width - 1) / 2, region.y + (region.height - 1) / 2];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const u = (Math.cos(turn) * (x - cx) + Math.sin(turn) * (y - cy)) / scale + bx;
        const v = (-Math.sin(turn) * (x - cx) + Math.cos(turn) * (y - cy)) / scale + by;
        if (u < region.x || v < region.y || u > region.x + region.width - 1 || v > region.y + region.height - 1) continue;
        const [i, j, a, b] = [Math.floor(u), Math.floor(v), u % 1, v % 1];
        const at = (p, q) => pixels[(q * width + p) * 4];
        resized.fill(Math.round((1 - a) * (1 - b) * at(i, j) + a * (1 - b) * at(i + 1, j) + (1 - a) * b * at(i, j + 1) + a * b * at(i + 1, j + 1)), (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
    const nearest = (result) => templateMatchAlgorithm.toFeatures(result, 'run').map(bboxToShape).sort((p, q) => Math.hypot(p.cx - cx, p.cy - cy) - Math.hypot(q.cx - cx, q.cy - cy))[0];
    const box = nearest(await run({ compile: { scale: {} } }, [resized, width, height]));
    Math.hypot(box.cx - cx, box.cy - cy) < 0.1 && Math.abs(box.width / region.width - scale) < 0.01 && Math.abs(box.height / region.height - scale) < 0.01
        || fail('template-match with a scale search: ' + JSON.stringify(box) + ', expected ' + scale + ' x at ' + cx + ', ' + cy);

    const saved = {
        compile: { max_levels: 6, coarse_step_deg: 10, min_step_deg: 0.5, fill_value: 0, precompute_coarsest: true },
        match: { metric: 'zncc', rotation: 'enabled', parallel: false, max_image_levels: 6, beam_width: 8, per_angle_topk: 3, nms_radius: 6, roi_radius: 8, angle_half_range_steps: 1, min_var_i: 1e-8, min_score: 0.7 },
        top_k: 20,
    };
    const rejected = await handleTemplateMatch(...parts, saved, region).then(() => '', String);
    rejected.includes('unknown field') || fail('corrmatch accepts a 0.2 document: ' + rejected);
    positions(await handleTemplateMatch(...parts, migrateLegacyConfig('template-match', saved), region)) === positions(reference) || fail('a migrated corrmatch 0.2 document gives other matches');
    console.log('PASS: template-match: copies score ' + copy.toFixed(3) + ' and more, the best wrong place ' + wrong.toFixed(3) + '; a 1.13 x copy is outlined at ' + (box.width / region.width).toFixed(3) + ' x; a 0.2 document is migrated');
}

// 4. plate.png: the slot's two edges and its width.
const plate = image('plate.png');
const line = seeded(caliperAlgorithm, 'plate', plate);
const slot = await handleCaliper(...plate, caliperAlgorithm.initialConfig, line);
slot.rejected === null && slot.edges.length === 2 && slot.pairs.length === 1 || fail('caliper on plate.png: ' + JSON.stringify(slot));
const across = [Math.cos(PLATE.pose.angleDeg * RAD), Math.sin(PLATE.pose.angleDeg * RAD)];
const edgeErrors = slot.edges.map((edge, i) => Math.abs((edge.x - PLATE.pose.x) * across[0] + (edge.y - PLATE.pose.y) * across[1] - (i === 0 ? -0.5 : 0.5) * PLATE.slotWidth));
const widthError = Math.abs(slot.pairs[0].width - PLATE.slotWidth);
Math.max(...edgeErrors) <= 0.05 && widthError <= 0.1 || fail('caliper on plate.png: edges off by ' + edgeErrors + ' px, width by ' + widthError);
console.log('PASS: caliper on plate.png: width ' + slot.pairs[0].width.toFixed(3) + ' px, truth ' + PLATE.slotWidth + ' (edges within ' + Math.max(...edgeErrors).toFixed(3) + ' px, tolerance 0.05)');
const flat = await handleCaliper(...plate, caliperAlgorithm.initialConfig, { shape: 'line', x0: 10, y0: 20, x1: 60, y1: 20 });
flat.rejected === 'no_edge' && caliperAlgorithm.diagnostics(flat)[0].message === 'No edge along the line' || fail('caliper off the plate: ' + flat.rejected);
console.log('PASS: a line across nothing is a "no_edge" rejection, not an error');

// 5. laser.png: the stripe's centre in every row that has one, no centre in the shadow.
const laser = await handleLaserStripe(...image('laser.png'), laserStripeAlgorithm.initialConfig);
const wrong = laser.samples.filter((s) => s.valid !== (laserCentre(s.scan) !== null));
wrong.length === 0 || fail('laser-stripe: rows ' + wrong.map((s) => s.scan) + ' are valid where the scene has no stripe, or the reverse');
const centreErrors = laser.samples.filter((s) => s.valid).map((s) => Math.abs(s.center - laserCentre(s.scan)));
const rms = Math.sqrt(centreErrors.reduce((sum, e) => sum + e * e, 0) / centreErrors.length);
rms <= 0.03 && Math.max(...centreErrors) <= 0.1 || fail('laser-stripe: rms ' + rms + ' px, worst ' + Math.max(...centreErrors));
const traces = laserStripeAlgorithm.toFeatures(laser, 'run');
traces.length === 2 || fail('laser-stripe: ' + traces.length + ' polylines, expected 2 around the gap');
console.log('PASS: laser-stripe on laser.png: ' + centreErrors.length + ' rows, rms ' + rms.toFixed(3) + ' px, worst ' + Math.max(...centreErrors).toFixed(3) + ' px (tolerance 0.03 / 0.1), 2 polylines');
process.exit(0);
`,
    },
    {
        name: "end to end: stored configs through the real worker handlers",
        code: `
${HELPERS}
// Run every algorithm's stored initialConfig through the REAL worker handler on the sample
// image the editor opens for it, map the result with the adapter's own toFeatures, and compare
// with the feature counts the editor e2e fixture committed -- the same counts, from the same
// config, without a browser. (The browser run in e2e/editor-algorithms.spec.ts remains the
// authority; this is the quick check that needs no build.)
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const W = ${JSON.stringify(fileURLToPath(new URL("../src/lib/wasm/worker/", import.meta.url)))};
const A = ${JSON.stringify(ADAPTERS_DIR)};
const expected = JSON.parse(readFileSync('e2e/fixtures/editor-algorithm-counts.json', 'utf8'));
const { handleChessCorners } = await import(W + 'chessCorners.ts');
const { handleCalibTarget } = await import(W + 'calibTargets.ts');
const { handlePuzzleboard } = await import(W + 'puzzleboard.ts');
const { handlePuzzlepole } = await import(W + 'puzzlepole.ts');
const { handleRinggrid } = await import(W + 'ringgrid.ts');
const { handleRadsym } = await import(W + 'radsym.ts');
const { handleTemplateMatch } = await import(W + 'corrmatch.ts');
const { handleShapeMatch, handleCaliper, handleLaserStripe } = await import(W + 'visionMetrology.ts');
const { resolveRegion, sampleRegion } = await import(A + 'region.ts');
const algos = {
    'chess-corners': [(await import(A + 'chessCorners/adapter.ts')).chessCornersAlgorithm, 'chessboard.png', (p, w, h, c) => handleChessCorners(p, w, h, c)],
    chessboard: [(await import(A + 'calibrationTargets/chessboardAdapter.ts')).chessboardAlgorithm, 'chessboard.png', (p, w, h, c) => handleCalibTarget('chessboard', p, w, h, c)],
    charuco: [(await import(A + 'calibrationTargets/charucoAdapter.ts')).charucoAlgorithm, 'charuco.png', (p, w, h, c) => handleCalibTarget('charuco', p, w, h, c)],
    markerboard: [(await import(A + 'calibrationTargets/markerboardAdapter.ts')).markerboardAlgorithm, 'markerboard.png', (p, w, h, c) => handleCalibTarget('markerboard', p, w, h, c)],
    ringgrid: [(await import(A + 'ringgrid/adapter.ts')).ringgridAlgorithm, 'ringgrid.png', (p, w, h, c) => handleRinggrid(p, w, h, c)],
    'ringgrid-plain': [(await import(A + 'ringgrid/adapter.ts')).ringgridAlgorithm, 'ringgrid-plain.png', (p, w, h, c) => handleRinggrid(p, w, h, c)],
    radsym: [(await import(A + 'radsym/adapter.ts')).radsymAlgorithm, 'ringgrid.png', (p, w, h, c) => handleRadsym(p, w, h, c)],
    puzzleboard: [(await import(A + 'puzzleboard/adapter.ts')).puzzleboardAlgorithm, 'author_like_oblique.png', (p, w, h, c) => handlePuzzleboard(p, w, h, c)],
    puzzlepole: [(await import(A + 'puzzlepole/adapter.ts')).puzzlepoleAlgorithm, 'puzzlepole.png', (p, w, h, c) => handlePuzzlepole(p, w, h, c)],
    'template-match': [(await import(A + 'templateMatch/adapter.ts')).templateMatchAlgorithm, 'parts.png', handleTemplateMatch],
    'shape-match': [(await import(A + 'shapeMatch/adapter.ts')).shapeMatchAlgorithm, 'parts.png', handleShapeMatch],
    caliper: [(await import(A + 'caliper/adapter.ts')).caliperAlgorithm, 'plate.png', handleCaliper],
    'laser-stripe': [(await import(A + 'laserStripe/adapter.ts')).laserStripeAlgorithm, 'laser.png', (p, w, h, c) => handleLaserStripe(p, w, h, c)],
};
let n = 0;
for (const [id, [algo, file, run]] of Object.entries(algos)) {
    const png = PNG.sync.read(readFileSync('public/' + file));
    const sampleKey = expected[id].sample;
    // The editor runs an algorithm with the sample default for its sample, else the initial config.
    const config = algo.sampleDefaults?.[sampleKey] ?? algo.initialConfig;
    // The region the editor adds to the sample comes first in the feature list, as in the browser.
    const seeded = sampleRegion(algo, sampleKey, []);
    const region = seeded && resolveRegion(algo.region, [seeded], null, png).region;
    const result = await run(new Uint8Array(png.data), png.width, png.height, config, region);
    const features = [...(seeded ? [seeded] : []), ...algo.toFeatures(result, 'run')];
    const kinds = {};
    for (const f of features) kinds[f.type] = (kinds[f.type] ?? 0) + 1;
    if (features.length !== expected[id].total || JSON.stringify(Object.entries(kinds).sort()) !== JSON.stringify(Object.entries(expected[id].kinds).sort()))
        throw new Error(id + ': ' + features.length + ' features ' + JSON.stringify(kinds) + ', e2e fixture has ' + expected[id].total + ' ' + JSON.stringify(expected[id].kinds));
    const first = features[0];
    const want = expected[id].firstPositions[0];
    const [firstX, firstY] = first.points ?? [first.x, first.y];
    if (Math.abs(firstX - want.x) > 1e-3 || Math.abs(firstY - want.y) > 1e-3)
        throw new Error(id + ': first feature at ' + firstX + ',' + firstY + ', fixture has ' + want.x + ',' + want.y);
    n++;
    console.log('PASS: ' + id + ' on ' + file + ' -> ' + features.length + ' features, first at ' + firstX.toFixed(2) + ',' + firstY.toFixed(2) + ' (matches e2e fixture)');
}
process.exit(0);
`,
    },
    {
        name: "editor results carry what the detectors report (real worker handlers)",
        code: `
// The fields the run summary and the feature inspector read, produced by the REAL worker
// handlers on the sample images: ringgrid's joined diagnostics and the board detectors'
// quality block.
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const W = ${JSON.stringify(fileURLToPath(new URL("../src/lib/wasm/worker/", import.meta.url)))};
const A = ${JSON.stringify(ADAPTERS_DIR)};
const image = (file) => {
    const png = PNG.sync.read(readFileSync('public/' + file));
    return [new Uint8Array(png.data), png.width, png.height];
};

// 1. ringgrid: detect_with_diagnostics joined 1:1 onto the detections.
const { handleRinggrid } = await import(W + 'ringgrid.ts');
const { ringgridAlgorithm } = await import(A + 'ringgrid/adapter.ts');
const rg = await handleRinggrid(...image('ringgrid.png'), ringgridAlgorithm.sampleDefaults.ringgrid);
const decoded = rg.markers.find((m) => m.decode !== null);
if (!decoded || typeof decoded.decode.rotation !== 'number')
    throw new Error('ringgrid: no decoded marker with a rotation on public/ringgrid.png');
if (decoded.decode.best_id !== decoded.id)
    throw new Error('ringgrid: diagnostics are misaligned (decode.best_id ' + decoded.decode.best_id + ' vs id ' + decoded.id + ')');
if (rg.markers.some((m) => m.decode !== null && m.decode.best_id !== m.id))
    throw new Error('ringgrid: a decode belongs to another marker');
const feature = ringgridAlgorithm.toFeatures(rg, 'run').find((f) => f.meta.kind === 'ringgrid_decoded');
if (typeof feature?.meta.rotation !== 'number') throw new Error('ringgrid: a decoded marker feature lacks a rotation');
if (!rg.summary.ransac || typeof rg.summary.ransac.mean_err_px !== 'number' || typeof rg.summary.board_frame?.complete !== 'boolean')
    throw new Error('ringgrid: summary lacks RANSAC statistics or board completeness: ' + JSON.stringify(rg.summary));
console.log('PASS: ringgrid decoded ' + rg.summary.decoded_count + '/' + rg.summary.marker_count + ' (marker ' + decoded.id + ' rotation ' + decoded.decode.rotation + ' sectors), RANSAC ' + rg.summary.ransac.n_inliers + '/' + rg.summary.ransac.n_candidates + ', mean ' + rg.summary.ransac.mean_err_px.toFixed(2) + ' px, board complete ' + rg.summary.board_frame.complete);

// 1b. The plain sample: no ids, and every cell of its target spec found once, at its place on the board.
// Row r of the hex lattice holds long_row_cols rings (one fewer on odd rows, half a step in); columns are
// pitch * sqrt(3) apart, rows pitch * 1.5; cell (0, 0) is the ring at the middle of the middle row.
{
    const plainConfig = ringgridAlgorithm.sampleDefaults['ringgrid-plain'];
    const { rows, long_row_cols: cols, pitch_mm: pitch } = plainConfig.board.lattice;
    const middle = (rows - 1) / 2;
    const cells = new Map();
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols - (r % 2); c++) {
            const column = c + (r % 2) / 2;
            const q = column - (cols - 1) / 2 - (r - middle) / 2;
            cells.set(q + ',' + (r - middle), [column * pitch * Math.sqrt(3), r * pitch * 1.5]);
        }
    }
    const plain = await handleRinggrid(...image('ringgrid-plain.png'), plainConfig);
    if (plain.markers.length !== cells.size)
        throw new Error('ringgrid-plain: ' + plain.markers.length + ' markers, the spec has ' + cells.size);
    if (plain.summary.board_frame?.kind !== 'absolute' || !plain.summary.board_frame.complete)
        throw new Error('ringgrid-plain: board frame ' + JSON.stringify(plain.summary.board_frame));
    for (const m of plain.markers) {
        const key = m.grid_coord && m.grid_coord.i + ',' + m.grid_coord.j;
        const mm = cells.get(key);
        if (m.id !== null || !mm) throw new Error('ringgrid-plain: unexpected marker ' + JSON.stringify([m.id, m.grid_coord]));
        if (Math.hypot(m.board_xy_mm.x - mm[0], m.board_xy_mm.y - mm[1]) > 1e-3)
            throw new Error('ringgrid-plain: cell ' + key + ' at ' + JSON.stringify(m.board_xy_mm) + ' mm, the spec has ' + mm);
        cells.delete(key);
    }
    console.log('PASS: ringgrid-plain: ' + plain.markers.length + ' markers without ids, one per cell of the target spec, at its board position');
}

// 2. chessboard: quality and cell_size pass through the worker.
const { handleCalibTarget } = await import(W + 'calibTargets.ts');
const { chessboardAlgorithm } = await import(A + 'calibrationTargets/chessboardAdapter.ts');
const cb = await handleCalibTarget('chessboard', ...image('chessboard.png'), chessboardAlgorithm.initialConfig);
if (!cb.quality || typeof cb.quality.local_residual_rms_px !== 'number' || !(cb.cell_size > 0))
    throw new Error('chessboard: quality or cell_size missing: ' + JSON.stringify({ quality: cb.quality, cell_size: cb.cell_size }));
console.log('PASS: chessboard quality.local_residual_rms_px ' + cb.quality.local_residual_rms_px.toFixed(3) + ' px, cell_size ' + cb.cell_size.toFixed(2) + ' px');
process.exit(0);
`,
    },
    {
        name: "position uncertainty and response heatmaps (real worker handlers)",
        code: `
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const SRC = ${JSON.stringify(fileURLToPath(new URL("../src/", import.meta.url)))};
const W = SRC + 'lib/wasm/worker/';
const { handleChessCorners, handleChessCornersHeatmap, radonHeatmapOffset, upscaleFactor } = await import(W + 'chessCorners.ts');
const { handleRinggridHeatmap } = await import(W + 'ringgrid.ts');
const { fieldRect } = await import(SRC + 'lib/heatmap.ts');
const { initialConfig, radonConfig } = await import(SRC + 'components/editor/algorithms/chessCorners/config.ts');
const { PROPAGATED_UNCERTAINTY } = await import(SRC + 'components/editor/algorithms/chessDetectorUi.ts');
const mod = await import('@vitavision/chess-corners');
await mod.default();
const load = (name) => { const png = PNG.sync.read(readFileSync('public/' + name)); return { px: () => new Uint8Array(png.data), w: png.width, h: png.height }; };
const board = load('chessboard.png');

// 1. positionCovariance(): 3 floats per corner, finite with the propagated uncertainty, NaN with it
//    off, on both strategies. Through the worker handler, every corner
//    carries one and the summary has the median σ and the noise σ.
for (const [label, base] of [['ChESS (editor start)', initialConfig], ['Radon', radonConfig]]) {
    for (const on of [false, true]) {
        const cfg = mod.DetectorConfig.fromJson(JSON.stringify({ ...base, uncertainty: on ? PROPAGATED_UNCERTAINTY : 'off' }));
        const det = mod.ChessDetector.withConfig(cfg);
        cfg.free();
        const n = det.detect_rgba(board.px(), board.w, board.h).length / 7;
        const cov = det.positionCovariance();
        const finite = Array.from(cov).filter(Number.isFinite).length;
        const sigma = det.noiseSigma();
        det.free();
        if (cov.length !== 3 * n) throw new Error(label + ': covariance length ' + cov.length + ', expected 3 x ' + n);
        if (on && (finite !== cov.length || !(sigma > 0))) throw new Error(label + ' propagated: ' + finite + '/' + cov.length + ' finite, noise ' + sigma);
        if (!on && (finite !== 0 || sigma !== undefined)) throw new Error(label + ' off: ' + finite + ' finite values, noise ' + sigma);
    }
    const result = await handleChessCorners(board.px(), board.w, board.h, { ...base, uncertainty: PROPAGATED_UNCERTAINTY });
    const carried = result.corners.filter((c) => c.covariance).length;
    if (carried !== result.corners.length || !(result.summary.median_sigma_px > 0.03 && result.summary.median_sigma_px < 0.3) || !(result.summary.noise_sigma > 0))
        throw new Error(label + ' handler: ' + carried + '/' + result.corners.length + ' corners with a covariance, median σ ' + result.summary.median_sigma_px + ', noise ' + result.summary.noise_sigma);
    console.log('PASS: ' + label + ': covariance 3 x ' + result.corners.length + ' finite (NaN when off), median σ ' + result.summary.median_sigma_px.toFixed(3) + ' px, noise σ ' + result.summary.noise_sigma.toFixed(3));
}
{
    // Upscaled input: only the image refiner reports one, as the "No position uncertainty" diagnostic says.
    const upscaled = (refiner) => handleChessCorners(board.px(), board.w, board.h, { ...initialConfig, refiner, upscale: { fixed: 2 }, uncertainty: PROPAGATED_UNCERTAINTY });
    const [without, refined] = [await upscaled(null), await upscaled(initialConfig.refiner)];
    if (without.corners.some((c) => c.covariance) || without.summary.median_sigma_px !== null)
        throw new Error('upscaled input without an image refiner now reports a covariance: revisit the "No position uncertainty" diagnostic');
    const carried = refined.corners.filter((c) => c.covariance).length;
    if (carried < 77) throw new Error('upscaled input with the image refiner: only ' + carried + ' corners with a covariance');
    console.log('PASS: upscaled input reports a covariance for ' + carried + '/' + refined.corners.length + ' corners with the image refiner, for none without');
}

// 2. The heatmaps' sizes and placement. The ChESS response is one value per image pixel; the Radon
//    heatmap is at its working scale, and its maxima sit on the unrefined corners once placed
//    (parabolic peak of the raw map, mapped through the same offset the handler uses).
{
    const map = await handleChessCornersHeatmap(board.px(), board.w, board.h, initialConfig, 'magma');
    if (map.width !== board.w || map.height !== board.h || map.rgba.length !== 4 * board.w * board.h || map.rect !== undefined)
        throw new Error('ChESS response heatmap: ' + map.width + 'x' + map.height + ', rect ' + JSON.stringify(map.rect));
    console.log('PASS: ChESS response heatmap is ' + map.width + 'x' + map.height + ', one value per image pixel');
}
const peak = (a, w, h, hx, hy, r) => {
    let bx = -1, by = -1, bv = -Infinity;
    for (let y = Math.max(1, Math.round(hy) - r); y <= Math.min(h - 2, Math.round(hy) + r); y++)
        for (let x = Math.max(1, Math.round(hx) - r); x <= Math.min(w - 2, Math.round(hx) + r); x++) {
            const v = a[y * w + x];
            if (v > bv) { bv = v; bx = x; by = y; }
        }
    const fit = (l, c, r2) => { const d = l - 2 * c + r2; return d < 0 ? (0.5 * (l - r2)) / d : 0; };
    return [bx + fit(a[by * w + bx - 1], bv, a[by * w + bx + 1]), by + fit(a[(by - 1) * w + bx], bv, a[(by + 1) * w + bx])];
};
for (const upscale of [1, 2]) {
    const config = { ...radonConfig, refiner: null, ...(upscale > 1 && { upscale: { fixed: upscale } }) };
    const cfg = mod.DetectorConfig.fromJson(JSON.stringify(config));
    const det = mod.ChessDetector.withConfig(cfg);
    cfg.free();
    const raw = det.detect_rgba(board.px(), board.w, board.h);
    const field = det.diagnostics_radon_heatmap_rgba(board.px(), board.w, board.h);
    const fw = det.diagnostics_radon_heatmap_width(), fh = det.diagnostics_radon_heatmap_height(), scale = det.diagnostics_radon_heatmap_scale();
    det.free();
    const offset = radonHeatmapOffset(upscaleFactor(config));
    let dx = 0, dy = 0, k = 0;
    for (let i = 0; i < raw.length / 7; i++) {
        const [x, y] = [raw[7 * i], raw[7 * i + 1]];
        const [px, py] = peak(field, fw, fh, (x - offset) * scale, (y - offset) * scale, Math.ceil(scale));
        dx += px / scale + offset - x; dy += py / scale + offset - y; k++;
    }
    [dx, dy] = [dx / k, dy / k];
    if (fw !== board.w * scale || Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05)
        throw new Error('Radon heatmap (upscale ' + upscale + '): ' + fw + 'x' + fh + ' at scale ' + scale + ', mean peak offset ' + dx.toFixed(3) + ',' + dy.toFixed(3) + ' px from the corners');
    const map = await handleChessCornersHeatmap(board.px(), board.w, board.h, config, 'jet');
    const expected = fieldRect({ scale, offset }, fw, fh, 1);
    if (map.width !== fw || map.height !== fh || JSON.stringify(map.rect) !== JSON.stringify(expected))
        throw new Error('Radon heatmap handler (upscale ' + upscale + '): ' + map.width + 'x' + map.height + ' rect ' + JSON.stringify(map.rect) + ', expected ' + JSON.stringify(expected));
    console.log('PASS: Radon heatmap (upscale ' + upscale + ') ' + fw + 'x' + fh + ' at scale ' + scale + ', placed at ' + JSON.stringify(map.rect) + '; maxima vs corners mean offset ' + dx.toFixed(3) + ',' + dy.toFixed(3) + ' px over ' + k + ' corners');
}

// 3. ringgrid's proposal heatmap: image-sized, and every proposal sits on an integer maximum of it.
{
    const rg = await import('@vitavision/ringgrid');
    await rg.default();
    const img = load('ringgrid.png');
    const boardJson = rg.default_board_json();
    const det = rg.RinggridDetector.with_config(boardJson, rg.default_config_json(boardJson));
    const proposals = JSON.parse(det.propose_with_heatmap_rgba(img.px(), img.w, img.h)).proposals;
    const field = det.heatmap_f32();
    const [fw, fh] = [det.heatmap_width(), det.heatmap_height()];
    det.free();
    const off = proposals.filter((p) => Math.abs(field[p.y * fw + p.x] - p.score) > 1e-3 * p.score).length;
    if (fw !== img.w || fh !== img.h || field.length !== fw * fh || proposals.length < 60 || off > 0)
        throw new Error('ringgrid heatmap ' + fw + 'x' + fh + ' (' + field.length + '), ' + proposals.length + ' proposals, ' + off + ' not on their map value');
    const map = await handleRinggridHeatmap(img.px(), img.w, img.h, { board: JSON.parse(boardJson) }, 'hot');
    if (map.width !== img.w || map.height !== img.h || map.rect !== undefined) throw new Error('ringgrid heatmap handler: ' + map.width + 'x' + map.height);
    console.log('PASS: ringgrid proposal heatmap ' + fw + 'x' + fh + ', ' + proposals.length + ' proposals each on its map value');
}
process.exit(0);
`,
    },
    {
        name: "calib-targets: sweep, uncertainty and raw result (real worker handlers)",
        code: `
// The board detectors' two switches (\`sweep: true\` and \`chess.uncertainty\`) and the downloadable
// raw result, through the REAL worker handlers and adapters, for all five targets.
const { PNG } = await import('pngjs');
const { readFileSync } = await import('fs');
const { isDeepStrictEqual } = await import('util');
const SRC = ${JSON.stringify(fileURLToPath(new URL("../src/", import.meta.url)))};
const W = SRC + 'lib/wasm/worker/';
const A = SRC + 'components/editor/algorithms/';
const { handleCalibTarget } = await import(W + 'calibTargets.ts');
const { handlePuzzleboard } = await import(W + 'puzzleboard.ts');
const { handlePuzzlepole } = await import(W + 'puzzlepole.ts');
const { withSweep } = await import(W + 'sweep.ts');
const { unwrapMaps } = await import(W + 'util.ts');
const { withUncertainty } = await import(A + 'chessDetectorUi.ts');
const { keepRunConfig } = await import(A + 'runConfig.ts');
const { hasCovariance } = await import(SRC + 'store/editor/features.ts');
const { featuresArraySchema } = await import(SRC + 'store/editor/featureSchema.ts');
const mod = await import('@vitavision/calib-targets');
await mod.default();

const image = (file) => { const png = PNG.sync.read(readFileSync('public/' + file)); return { px: new Uint8Array(png.data), w: png.width, h: png.height }; };
const calib = (id) => (i, c) => handleCalibTarget(id, i.px, i.w, i.h, c);
// covariances: how many corners carry one with the switch on. The library's noise estimate declines on
// the two PuzzleBoard-family samples, so there it is none and the editor says so.
const targets = {
    chessboard: { algo: (await import(A + 'calibrationTargets/chessboardAdapter.ts')).chessboardAlgorithm, file: 'chessboard.png', run: calib('chessboard'), covariances: true },
    charuco: { algo: (await import(A + 'calibrationTargets/charucoAdapter.ts')).charucoAlgorithm, file: 'charuco.png', run: calib('charuco'), key: 'board', position: 'target_position', covariances: true },
    markerboard: { algo: (await import(A + 'calibrationTargets/markerboardAdapter.ts')).markerboardAlgorithm, file: 'markerboard.png', run: calib('markerboard'), key: 'board', position: 'target_position', covariances: true, edit: { board: { cell_size: 7.5 } } },
    puzzleboard: { algo: (await import(A + 'puzzleboard/adapter.ts')).puzzleboardAlgorithm, file: 'author_like_oblique.png', run: (i, c) => handlePuzzleboard(i.px, i.w, i.h, c), key: 'board', position: 'target_position', covariances: false },
    puzzlepole: { algo: (await import(A + 'puzzlepole/adapter.ts')).puzzlepoleAlgorithm, file: 'puzzlepole.png', run: (i, c) => handlePuzzlepole(i.px, i.w, i.h, c), key: 'pole', position: 'surface_position', covariances: false },
};
const fail = (message) => { throw new Error(message); };

// Why the worker puts the user's board into every preset: these two return a default one. If a release
// carries the board through, this fails and the replacement can go.
{
    const charuco = mod.charuco_sweep_for_board(22, 22, 0.75, 'DICT_4X4_1000');
    const puzzle = mod.puzzleboard_sweep_for_board(10, 10);
    if (![...charuco, ...puzzle].every((c) => c.board.cell_size === 1)) fail('the sweep presets no longer carry a default board: revisit sweepConfigs');
    console.log('PASS: charuco / puzzleboard sweep presets carry a placeholder board (cell_size 1), which the worker replaces');
}

// The smallest magnification at which two corners' 1-sigma ellipses touch (Perram-Wertheim contact function).
const touchScale = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    let contact = 0;
    for (let k = 1; k < 200; k++) {
        const l = k / 200;
        const xx = a.covariance.xx / (1 - l) + b.covariance.xx / l;
        const xy = a.covariance.xy / (1 - l) + b.covariance.xy / l;
        const yy = a.covariance.yy / (1 - l) + b.covariance.yy / l;
        contact = Math.max(contact, (yy * dx * dx - 2 * xy * dx * dy + xx * dy * dy) / (xx * yy - xy * xy));
    }
    return Math.sqrt(contact);
};

for (const [id, t] of Object.entries(targets)) {
    const img = image(t.file);
    const initial = t.edit ? { ...t.algo.initialConfig, board: { ...t.algo.initialConfig.board, ...t.edit.board } } : t.algo.initialConfig;
    const run = async (config) => keepRunConfig(await t.run(img, config), config);
    const uncertain = { ...initial, chess: withUncertainty(initial.chess, true) };
    const off = await run(initial);
    const sweep = await run(withSweep(initial, true));
    const sigma = await run(uncertain);
    const both = await run(withSweep(uncertain, true));

    // 1. The sweep finds the board, in the user's units: a corner both runs label has the same position on it.
    const keyOf = (c) => c.grid.i + ',' + c.grid.j;
    const single = new Map(off.detection.corners.map((c) => [keyOf(c), c]));
    if (sweep.detection.corners.length < off.detection.corners.length) fail(id + ': the sweep found ' + sweep.detection.corners.length + ' corners, a single run ' + off.detection.corners.length);
    let compared = 0;
    for (const c of sweep.detection.corners) {
        const same = single.get(keyOf(c));
        if (!t.position || !same) continue;
        const [p, q] = [c[t.position], same[t.position]];
        if (!p || !q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-4) fail(id + ': corner ' + keyOf(c) + ' at ' + JSON.stringify(p) + ' with the sweep, ' + JSON.stringify(q) + ' without');
        compared++;
    }
    if (t.position && compared < off.detection.corners.length) fail(id + ': only ' + compared + ' corners compared');

    // 2. Every config the sweep tried has the user's target and uncertainty, and the app's key stays out.
    const { configs, sweep: marked, ...rest } = both.raw.config;
    if (marked !== true || !(configs.length > 1)) fail(id + ': raw config of a sweep: ' + JSON.stringify(both.raw.config).slice(0, 200));
    for (const c of configs) {
        if ('sweep' in c) fail(id + ': the sweep key reached the library');
        if (t.key && !isDeepStrictEqual(c[t.key], both.raw.config.configs[0][t.key])) fail(id + ': presets with different targets');
        if (t.key) for (const [k, v] of Object.entries(initial[t.key])) if (!isDeepStrictEqual(c[t.key][k], v)) fail(id + ': preset ' + t.key + '.' + k + ' is ' + JSON.stringify(c[t.key][k]));
        const chess = t.key ? c.chess : rest.chess;
        if (!isDeepStrictEqual(chess.uncertainty, uncertain.chess.uncertainty)) fail(id + ': preset uncertainty ' + JSON.stringify(chess.uncertainty));
    }
    if ('sweep' in off.raw.config) fail(id + ': a single run is marked as a sweep');

    // 3. Uncertainty: the same corners, now with a covariance (or none, and the editor says why).
    const counts = [];
    for (const [label, result, on] of [['off', off, false], ['sweep', sweep, false], ['uncertainty', sigma, true], ['sweep + uncertainty', both, true]]) {
        const features = t.algo.toFeatures(result, 'run');
        const corners = features.filter((f) => f.meta?.kind !== 'circle_match' && f.type !== 'aruco_marker');
        const carried = corners.filter(hasCovariance);
        if (carried.length !== (on && t.covariances ? corners.length : 0)) fail(id + ' ' + label + ': ' + carried.length + '/' + corners.length + ' corners with a covariance');
        const rows = Object.fromEntries(t.algo.summary(result).map((r) => [r.label, r.value]));
        const median = Number.parseFloat(rows['Median σ']);
        if (on && t.covariances ? !(median > 0.05 && median < 0.2 && Number.parseFloat(rows['Noise σ']) > 0) : 'Median σ' in rows || 'Noise σ' in rows) fail(id + ' ' + label + ': summary ' + JSON.stringify(rows));
        const notes = t.algo.diagnostics(result);
        const expected = on && !t.covariances ? ['The image noise could not be estimated.'] : [];
        if (!isDeepStrictEqual(notes.map((n) => n.detail ?? n.message), expected)) fail(id + ' ' + label + ': diagnostics ' + JSON.stringify(notes));
        // The feature file keeps what the overlay draws.
        const read = featuresArraySchema.parse(JSON.parse(JSON.stringify(features)));
        if (read.filter(hasCovariance).length !== carried.length) fail(id + ' ' + label + ': the feature schema drops the covariance');
        counts.push(label + ' ' + corners.length);
        if (label === 'uncertainty' && t.covariances) {
            let tightest = Infinity;
            carried.forEach((a, i) => { for (const b of carried.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < 200) tightest = Math.min(tightest, touchScale(a, b)); });
            if (!(tightest > 50)) fail(id + ': two uncertainty ellipses touch at x' + tightest.toFixed(1) + ', the overlay draws them x50');
            counts.push('median σ ' + median.toFixed(3) + ' px, tightest ellipse pair touches at x' + tightest.toFixed(1));
        }
    }
    if (sigma.detection.corners.some((c, i) => c.x !== off.detection.corners[i].x || c.y !== off.detection.corners[i].y)) fail(id + ': uncertainty moved a corner');

    // 4. The raw document is plain JSON (nothing lost to a Map, a typed array or undefined) and holds the
    //    library's own output: the same as calling the library with the config in the file.
    const doc = t.algo.rawResult(sigma);
    const file = JSON.parse(JSON.stringify(doc));
    if (!isDeepStrictEqual(file, JSON.parse(JSON.stringify(unwrapMaps(doc))))) fail(id + ': the raw document holds a Map');
    if (file.tool !== 'calib-targets' || file.algorithm !== id || !(file.time_ms > 0) || file.result.corners.length !== sigma.detection.corners.length) fail(id + ': raw document ' + JSON.stringify(file).slice(0, 200));
    if (('diagnostics' in file) !== (id === 'markerboard' || id === 'puzzleboard')) fail(id + ': raw diagnostics ' + ('diagnostics' in file));
    const gray = mod.rgba_to_gray(img.px, img.w, img.h);
    const best = { charuco: mod.detect_charuco_best, markerboard: mod.detect_marker_board_best, puzzleboard: mod.detect_puzzleboard_best, puzzlepole: mod.detect_puzzlepole_best };
    const plain = { charuco: mod.detect_charuco, markerboard: mod.detect_marker_board, puzzleboard: mod.detect_puzzleboard, puzzlepole: mod.detect_puzzlepole };
    const again = (config) => id === 'chessboard'
        ? (config.sweep ? mod.detect_chessboard_best(img.w, img.h, gray, config.chess, config.configs) : mod.detect_chessboard(img.w, img.h, gray, config.chess, config.params))
        : config.sweep ? best[id](img.w, img.h, gray, config.configs) : plain[id](img.w, img.h, gray, null, config);
    const asJson = (v) => JSON.parse(JSON.stringify(unwrapMaps(v)));
    if (!isDeepStrictEqual(asJson(again(file.config)), file.result)) fail(id + ': the file\\'s config does not reproduce its result');
    const sweepFile = JSON.parse(JSON.stringify(t.algo.rawResult(both)));
    if ('diagnostics' in sweepFile || !isDeepStrictEqual(asJson(again(sweepFile.config)), sweepFile.result)) fail(id + ': the sweep file\\'s config does not reproduce its result');

    // 5. A sweep that finds nothing: an empty result (PuzzleBoard: the error a single run raises).
    const blank = { px: new Uint8Array(320 * 240 * 4).fill(128), w: 320, h: 240 };
    const miss = await t.run(blank, withSweep(initial, true)).catch((e) => String(e.message));
    if (id === 'puzzleboard') { if (!/decoding failed/.test(miss)) fail('puzzleboard: a sweep miss gave ' + JSON.stringify(miss)); }
    else {
        if (miss.summary?.corner_count !== 0 || miss.raw.result !== null) fail(id + ': a sweep miss gave ' + JSON.stringify(miss).slice(0, 200));
        if (t.algo.diagnostics(keepRunConfig(miss, withSweep(initial, true))).filter((d) => d.level === 'error').length !== 1) fail(id + ': a sweep miss is not reported once');
    }
    console.log('PASS: ' + id + ': ' + counts.join(', ') + (compared ? '; ' + compared + ' board positions equal with and without the sweep' : ''));
}

// 6. Upscaled input: only the image refiner reports a covariance, and the note says so. The other sweeps run the
//    presets' own front-ends, so the upscale set in the form is not what stopped them.
{
    const { algo, run, file } = targets.charuco;
    const img = image(file);
    const base = { ...algo.initialConfig, chess: { ...withUncertainty(algo.initialConfig.chess, true), upscale: { fixed: 2 } } };
    const up = keepRunConfig(await run(img, base), base);
    const notes = algo.diagnostics(up);
    if (up.detection.corners.some((c) => c.covariance) || notes.length !== 1 || !/image refiner/.test(notes[0].detail)) fail('upscaled charuco: ' + JSON.stringify(notes));
    const { SADDLE_POINT_REFINER } = await import(A + 'legacyConfig.ts');
    const refinedConfig = { ...base, chess: { ...base.chess, refiner: SADDLE_POINT_REFINER } };
    const refined = keepRunConfig(await run(img, refinedConfig), refinedConfig);
    if (refined.detection.corners.length !== 373 || !refined.detection.corners.every((c) => c.covariance) || algo.diagnostics(refined).length) fail('upscaled charuco with the image refiner: ' + refined.detection.corners.length + ' corners, ' + refined.detection.corners.filter((c) => c.covariance).length + ' with a covariance');
    const swept = keepRunConfig(await run(img, withSweep(base, true)), withSweep(base, true));
    if (!swept.detection.corners.every((c) => c.covariance)) fail('charuco sweep: the upscale of the hidden front-end reached the presets');
    console.log('PASS: upscaled charuco reports a covariance with the image refiner only, as its note says; its sweep ignores the form\\'s front-end');
}
process.exit(0);
`,
    },
    {
        name: "camera view: generated targets through the simulated camera (real renderers, real worker handlers)",
        code: `
// Each generator kind: render the page with the library, warp it through the simulated camera
// (the worker's own createCameraSimulator), detect it with the REAL worker handler and the config
// the generator hands to the editor (editorDetectionFor), and compare with the ground truth.
const { PNG } = await import('pngjs');
const SRC = ${JSON.stringify(fileURLToPath(new URL("../src/", import.meta.url)))};
const { INITIAL_STATE, defaultConfigForType } = await import(SRC + 'components/targetgen/reducer.ts');
const { editorDetectionFor } = await import(SRC + 'components/targetgen/editorHandoff.ts');
const { createCameraSimulator } = await import(SRC + 'lib/wasm/worker/camsim.ts');
const { truthError } = await import(SRC + 'lib/camsim/truth.ts');
const { projectBoardPoint, DEFAULT_POSE, DEFAULT_EFFECTS } = await import(SRC + 'lib/camsim/camera.ts');
const { handleCalibTarget } = await import(SRC + 'lib/wasm/worker/calibTargets.ts');
const { handlePuzzleboard } = await import(SRC + 'lib/wasm/worker/puzzleboard.ts');
const { handleRinggrid, handleRinggridTarget } = await import(SRC + 'lib/wasm/worker/ringgrid.ts');
const simulate = createCameraSimulator({
    async decodePng(png) {
        const img = PNG.sync.read(Buffer.from(png));
        const gray = new Uint8Array(img.width * img.height);
        for (let i = 0; i < gray.length; i++) gray[i] = img.data[i * 4];
        return { gray, width: img.width, height: img.height };
    },
    async encodePng(gray, width, height) {
        const p = new PNG({ width, height });
        for (let i = 0; i < gray.length; i++) { p.data[i * 4] = p.data[i * 4 + 1] = p.data[i * 4 + 2] = gray[i]; p.data[i * 4 + 3] = 255; }
        return new Uint8Array(PNG.sync.write(p));
    },
});
const FLAT = { tiltXDeg: 0, tiltYDeg: 0, rollDeg: 0, fillPct: 70 };
const MODERATE = { tiltXDeg: 25, tiltYDeg: -20, rollDeg: 8, fillPct: 70 };
async function detect(kind, target, page, pose, effects = DEFAULT_EFFECTS) {
    const d = editorDetectionFor(target, kind === 'ringgrid' ? await handleRinggridTarget(target.config) : undefined);
    const view = await simulate({ target, page, pose, effects });
    const img = PNG.sync.read(Buffer.from(view.png));
    const px = new Uint8Array(img.data);
    const result = d.algorithmId === 'puzzleboard' ? await handlePuzzleboard(px, img.width, img.height, d.config)
        : d.algorithmId === 'ringgrid' ? await handleRinggrid(px, img.width, img.height, d.config)
        : await handleCalibTarget(d.algorithmId, px, img.width, img.height, d.config);
    return { view, result, error: truthError(view.truth, result) };
}
const med = (e) => e.errorsPx[(e.errorsPx.length - 1) >> 1];
// The worker's raw positions minus the pixel-centre truth, averaged: the worker's pixel convention.
function rawBias(kind, view, result) {
    if (kind === 'chessboard') {
        // no target positions: the nearest truth corner
        const truth = view.truth.points.map(([x, y]) => projectBoardPoint(view.truth.model, x, y));
        let sx = 0, sy = 0;
        for (const c of result.detection.corners) {
            const q = truth.reduce((a, b) => (Math.hypot(c.x - a[0], c.y - a[1]) <= Math.hypot(c.x - b[0], c.y - b[1]) ? a : b));
            sx += c.x - q[0]; sy += c.y - q[1];
        }
        return [sx / result.detection.corners.length, sy / result.detection.corners.length];
    }
    const obs = kind === 'ringgrid' ? result.markers.map((m) => [m.center, m.board_xy_mm]) : result.detection.corners.map((c) => [c, c.target_position]);
    const [mx, my] = view.truth.masterOffsetMm;
    let sx = 0, sy = 0, n = 0;
    for (const [p, t] of obs) {
        if (!t) continue;
        const q = projectBoardPoint(view.truth.model, t.x - mx, t.y - my);
        sx += p.x - q[0]; sy += p.y - q[1]; n++;
    }
    return [sx / n, sy / n];
}
for (const kind of ['chessboard', 'charuco', 'markerboard', 'puzzleboard', 'ringgrid']) {
    const target = { targetType: kind, config: defaultConfigForType(kind) };
    // 1. Fronto-parallel, effect-free: the truth is exact, so the error is the detector's alone
    //    (measured 0.02-0.13 px median, depending on the detector and the board's scale).
    const flat = await detect(kind, target, INITIAL_STATE.page, FLAT);
    if (flat.error.matched !== flat.error.expected || med(flat.error) > 0.2)
        throw new Error(kind + ' fronto-parallel: matched ' + flat.error.matched + '/' + flat.error.expected + ', median ' + med(flat.error));
    const [bx, by] = rawBias(kind, flat.view, flat.result);
    if (Math.abs(bx) > 0.05 || Math.abs(by) > 0.05)
        throw new Error(kind + ' worker convention moved: raw bias ' + bx.toFixed(3) + ',' + by.toFixed(3) + ' vs the pixel-centre truth');
    const convention = ', worker raw bias ' + bx.toFixed(2) + ',' + by.toFixed(2) + ' px';
    // 2. The moderate pose the brief names, and the default pose the generator opens with.
    const moderate = await detect(kind, target, INITIAL_STATE.page, MODERATE);
    if (moderate.error.matched < 0.95 * moderate.error.expected || med(moderate.error) >= 0.5)
        throw new Error(kind + ' moderate pose: matched ' + moderate.error.matched + '/' + moderate.error.expected + ', median ' + med(moderate.error));
    const dflt = await detect(kind, target, INITIAL_STATE.page, DEFAULT_POSE);
    if (dflt.error.matched !== dflt.error.expected || med(dflt.error) >= 0.5)
        throw new Error(kind + ' default pose: matched ' + dflt.error.matched + '/' + dflt.error.expected + ', median ' + med(dflt.error));
    const fmt = (e) => e.matched + '/' + e.expected + ' median ' + med(e).toFixed(2) + ' max ' + e.errorsPx.at(-1).toFixed(2);
    console.log('PASS: ' + kind + ' fronto-parallel ' + fmt(flat.error) + convention + '; default ' + fmt(dflt.error) + '; moderate (25/-20/8) ' + fmt(moderate.error));
}
// 3. Placement on another page: Letter portrait (the board is centred there too).
{
    const page = { ...INITIAL_STATE.page, sizeKind: 'letter', orientation: 'portrait' };
    const target = { targetType: 'chessboard', config: { ...defaultConfigForType('chessboard'), innerRows: 9, innerCols: 6 } };
    // Centring leaves the board 0.05 mm off the 10 px/mm grid here; the render page is padded so it is not.
    const r = await detect('chessboard', target, page, FLAT);
    const [bx, by] = rawBias('chessboard', r.view, r.result);
    if (r.error.matched !== r.error.expected || Math.abs(bx) > 0.05 || Math.abs(by) > 0.05)
        throw new Error('chessboard on Letter portrait: matched ' + r.error.matched + '/' + r.error.expected + ', mean offset ' + bx + ',' + by);
    console.log('PASS: a 9x6 chessboard on Letter portrait is placed where the truth says (mean offset ' + bx.toFixed(3) + ',' + by.toFixed(3) + ' px, median ' + med(r.error).toFixed(3) + ' px)');
}
// 4. Every effect on: blur, noise, barrel distortion.
{
    const target = { targetType: 'chessboard', config: defaultConfigForType('chessboard') };
    const r = await detect('chessboard', target, INITIAL_STATE.page, MODERATE, { blurSigmaPx: 1, noiseSigma: 3, k1: -0.15 });
    if (r.error.matched !== r.error.expected || med(r.error) >= 0.5)
        throw new Error('chessboard with blur, noise and k1: matched ' + r.error.matched + '/' + r.error.expected + ', median ' + med(r.error));
    console.log('PASS: chessboard at the moderate pose with blur 1, noise 3, k1 -0.15: ' + r.error.matched + '/' + r.error.expected + ' median ' + med(r.error).toFixed(2) + ' px');
}
process.exit(0);
`,
    },
    {
        name: "@vitavision/calibration (real worker handlers)",
        code: `
${HELPERS}
const mod = await import('@vitavision/calibration');
await mod.default();
const SRC = ${JSON.stringify(fileURLToPath(new URL("../src/", import.meta.url)))};
const { handleCalibrateCamera, handleExportCalibration } = await import(SRC + 'lib/wasm/worker/calibration.ts');
const { DEFAULT_SOLVE_OPTIONS, DISTORTION_TERMS, EXPORT_FORMATS, MIN_VIEWS, solverConfig } = await import(SRC + 'lib/calibration/solver.ts');
const { cameraModel, projectBoardPoint } = await import(SRC + 'lib/camsim/camera.ts');
const { SAMPLE_POSES } = await import(SRC + 'lib/calibration/sample.ts');

// 1. The library's default config, whole, and the keys solverConfig adds to it (all optional in the schema).
const defaults = JSON.parse(mod.defaultPlanarIntrinsicsConfig());
assertSame('default config', defaults, {
    camera: { model: { projection: 'pinhole', distortion: 'brown_conrady5', sensor: 'identity' }, fix: {} },
    intrinsics_init: { iterations: 2, fix_k3: true },
    optimize: { reprojection_loss: { kind: 'none' }, fix_poses: [] },
    solver: { backend: 'factrs', max_iters: 120, verbosity: 0 },
});
console.log('PASS: calibration ' + mod.version() + ' default config is the one the options are laid over');

// 2. Every combination of the page's options is accepted.
const views = SAMPLE_POSES.slice(0, 6).map((pose) => {
    const model = cameraModel({ sizeMm: [220, 160], centreMm: [110, 80] }, pose, -0.1);
    return Array.from({ length: 70 }, (_, i) => {
        const x = 20 * (i % 10 + 1), y = 20 * (Math.floor(i / 10) + 1);
        const [u, v] = projectBoardPoint(model, x, y);
        // exact to 0.05 px, in a fixed pattern
        return { imagePx: [u + 0.05 * Math.sin(12.9 * i), v + 0.05 * Math.cos(78.2 * i)], targetM: [x / 1000, y / 1000, 0] };
    });
});
for (const robustScalePx of [null, 1]) {
    for (let mask = 0; mask < 1 << DISTORTION_TERMS.length; mask++) {
        const distortion = DISTORTION_TERMS.filter((_, i) => mask & (1 << i));
        const { calibration } = await handleCalibrateCamera({ views, options: { distortion, robustScalePx } });
        const { labels, status } = calibration.uncertainty;
        // k1 is there, so a solve without it fits badly, but it solves.
        if (status === 'available') assertSame('estimated ' + distortion, [...labels].sort(), ['fx', 'fy', 'cx', 'cy', ...distortion].sort());
        else if (distortion.includes('k1')) throw new Error('no covariance with ' + distortion + ': ' + JSON.stringify(calibration.uncertainty));
        for (const term of DISTORTION_TERMS) if (!distortion.includes(term) && calibration.camera.distortion[term] !== 0) throw new Error(term + ' is not estimated but ' + calibration.camera.distortion[term]);
    }
}
console.log('PASS: every set of distortion terms solves, with and without the robust loss; the others stay at zero');

// 3. The fields the report reads.
const { calibration } = await handleCalibrateCamera({ views, options: DEFAULT_SOLVE_OPTIONS });
const residuals = calibration.diagnostics.per_feature_residuals.target;
if (calibration.camera.distortion.type !== 'brown_conrady5' || calibration.cam_se3_target.length !== views.length || calibration.cam_se3_target[0].rotation.length !== 4 || residuals.length !== 420)
    throw new Error('export shape: ' + JSON.stringify(calibration).slice(0, 300));
for (const key of ['view', 'observed_px', 'projected_px', 'error_px']) if (!(key in residuals[0])) throw new Error('residual without ' + key);
console.log('PASS: the export holds the camera, poses and residuals the report reads');

// 4. Export formats.
for (const format of EXPORT_FORMATS) {
    const { files, omitted } = await handleExportCalibration({ calibration, format, cameraId: 'camera', width: 1280, height: 960 });
    if (files.length !== 1 || !files[0].file_name || !files[0].text.includes(String(calibration.camera.intrinsics.fx))) throw new Error(format + ': ' + JSON.stringify(files));
    console.log('PASS: ' + format + ' file ' + files[0].file_name + ', leaves out ' + omitted.join(', '));
}

// 5. Refusals are errors with the library's message, not traps.
const refuses = async (what, promise, pattern) => {
    const error = await promise.then(() => null, (e) => e);
    if (!(error instanceof Error) || error instanceof WebAssembly.RuntimeError || !pattern.test(error.message)) throw new Error(what + ': ' + error);
};
await refuses('two views', handleCalibrateCamera({ views: views.slice(0, MIN_VIEWS - 1), options: DEFAULT_SOLVE_OPTIONS }), /need 3, got 2/);
await refuses('one view three times', handleCalibrateCamera({ views: [views[0], views[0], views[0]], options: DEFAULT_SOLVE_OPTIONS }), /do not determine the camera intrinsics/);
const withK3 = await handleCalibrateCamera({ views, options: { distortion: DISTORTION_TERMS, robustScalePx: null } });
await refuses('k3 in Kalibr', handleExportCalibration({ calibration: withK3.calibration, format: 'kalibr', cameraId: 'camera', width: 1280, height: 960 }), /no place for its k3/);
console.log('PASS: too few views, parallel views and a format without k3 are refused with a message');
process.exit(0);
`,
    },
];

let passed = 0;
let failed = 0;

/** Every test is its own subprocess, so they run a few at a time; output stays in test order. */
const POOL_SIZE = 4;

async function runTest(test: (typeof tests)[number]): Promise<{ stdout: string; error?: string }> {
    try {
        return { stdout: (await $`bun -e ${test.code}`.quiet().text()).trim() };
    } catch (e: unknown) {
        const err = e as { stdout?: { toString(): string }; stderr?: { toString(): string } };
        return {
            stdout: err.stdout?.toString().trim() ?? "",
            error: err.stderr?.toString().trim() || String(e),
        };
    }
}

const outcomes: Awaited<ReturnType<typeof runTest>>[] = [];
let next = 0;
await Promise.all(
    Array.from({ length: POOL_SIZE }, async () => {
        while (next < tests.length) {
            const index = next++;
            outcomes[index] = await runTest(tests[index]!);
        }
    }),
);

tests.forEach((test, index) => {
    const { stdout, error } = outcomes[index]!;
    console.log(`\n=== ${test.name} ===`);
    if (stdout) console.log(stdout);
    if (error !== undefined) {
        console.error(`  FAIL: ${test.name} crashed`);
        console.error(`  ${error}`);
        failed++;
        return;
    }
    passed += stdout.split("\n").filter((line) => line.startsWith("PASS:")).length;
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
