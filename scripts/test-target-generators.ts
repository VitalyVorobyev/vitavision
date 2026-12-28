/**
 * Target-generator round-trip harness: render, rasterise, detect.
 *
 * This file used to be a *differential* harness: it rendered each target
 * through the app's own TypeScript generators AND through
 * `@vitavision/calib-targets`'s renderer, then compared the two
 * rasterisations pixel-for-pixel. That proved the two agreed — and on the
 * strength of that proof the TS generators were deleted (`svg/index.ts` now
 * routes every printable kind through the library). So both sides of the old
 * comparison called the same Rust function; the diff would have passed
 * tautologically forever, proving nothing.
 *
 * What replaced it is a **generation -> detection round trip**, which is
 * where this whole class of bug actually lives: the ChArUco 180°-rotation
 * bug (commit 044653b) was a disagreement between what the renderer drew and
 * what the detector expected, not between two renderers. So for every case
 * in the matrix this script:
 *
 *   1. builds a `PrintableTargetDocument` via `toPrintableDocument` and
 *      renders it with `render_target_bundle_json` — asserting the call
 *      succeeds, every output channel (`svg_text`/`dxf_text`/`json_text`/
 *      `png_bytes`) is non-empty, and the SVG's page size matches what the
 *      app's own `resolvePageDimensions` would compute for the same
 *      `PageConfig` (Part A — catches page-mapping regressions: orientation
 *      swap, custom size, letter vs A4);
 *   2. rasterises the rendered SVG to an 8-bit grayscale buffer at 300 DPI
 *      (the same painter's-algorithm sampler the old differential harness
 *      used, minus the pixel-diff comparison it existed for) and feeds that
 *      buffer to the library's own real detector for the target's kind,
 *      asserting the detector reads back the geometry that was drawn —
 *      corner counts, marker rotations/ids, decode error rates, or (for
 *      marker boards) the alignment transform (Part B);
 *   3. proves the round-trip assertion actually has teeth by deliberately
 *      reintroducing the marker-board axis-transposition bug this migration
 *      exists to prevent, and asserting detection notices (Part C).
 *
 * Ring grid is a separate case (Part D, below Part C): it has no printable
 * representation in `@vitavision/calib-targets` — it renders through
 * `@vitavision/ringgrid`'s own WASM renderer instead (`ringgridTarget.ts`),
 * a different module with a different target schema, so it gets its own
 * render -> rasterise(PNG) -> detect round trip rather than joining the
 * `Case` matrix above (which is calib-targets-specific: `toPrintableDocument`
 * still throws for `targetType === "ringgrid"`, by design).
 *
 * This harness does NOT adjust expectations to make a case pass. A genuine
 * disagreement between what was rendered and what was detected is reported
 * with the real numbers and the run fails — root-causing it is a follow-up,
 * not something this script papers over.
 *
 * Run: bun run scripts/test-target-generators.ts
 */

import type {
    TargetConfig,
    PageConfig,
    CircleSpec,
    ChessboardConfig,
    CharucoConfig,
    MarkerBoardConfig,
    PuzzleboardConfig,
    PuzzlepoleConfig,
    RingGridConfig,
} from "../src/components/targetgen/types";
import { toPrintableDocument } from "../src/components/targetgen/printableDocument";
import {
    puzzlepoleBoardSizeMm,
    puzzlepoleConfigErrors,
    type PuzzlepolePeriod,
} from "../src/components/targetgen/puzzlepole/geometry";
import {
    DEFAULT_PUZZLEBOARD,
    DEFAULT_PUZZLEPOLE,
    DEFAULT_RINGGRID,
    RINGGRID_LATTICE_DEFAULTS,
    defaultConfigForType,
} from "../src/components/targetgen/reducer";
import { PUZZLEPOLE_CASES, RINGGRID_CASES } from "../src/test/fixtures/targets";
import { arucoDictionaryLabel, sortArucoDictionaries } from "../src/components/targetgen/arucoDictionaries";
import { resolvePageDimensions } from "../src/components/targetgen/svg/paperConstants";
import { deepMerge, unwrapMaps } from "../src/lib/wasm/worker/util";
import {
    adaptMarkerBoardDiagnosis,
    renderScreenTargetWith,
    type MarkerBoardDiagnosis,
} from "../src/lib/wasm/worker/calibTargets";
import { buildRinggridTarget, renderRinggridScreenWith } from "../src/lib/wasm/worker/ringgrid";
import {
    buildRinggridSidecar,
    filledGrid,
    geometryFromCalibSidecar,
    geometryFromRinggridMetadata,
    ringgridDiameterFields,
    ringgridDrawnMarkerDiameterMm,
    smallestBoard,
    toRinggridScreenOptions,
    toScreenOptions,
    toScreenTargetSpec,
    withGrid,
    type RinggridScreenMetadata,
    type SquareGridTarget,
} from "../src/components/targetgen/screenTarget";
import { toRinggridRenderOptions } from "../src/components/targetgen/ringgridTarget";
import type { ScreenSettings } from "../src/components/targetgen/types";
import { PNG } from "pngjs";
import type { defaultCircles as DefaultCirclesFn } from "../src/components/targetgen/reducer";
import type * as CalibTargetsModule from "@vitavision/calib-targets";
import type * as RinggridModule from "@vitavision/ringgrid";

/** Fixed rasterisation resolution for the round trip — real enough to feed a
 * real detector, low enough to keep the script fast. */
const ROUNDTRIP_DPI = 300;

// ── SVG primitive parsing — rects AND circles, in document order ──────────

type Primitive =
    | { kind: "rect"; x: number; y: number; w: number; h: number; fill: string }
    | { kind: "circle"; cx: number; cy: number; r: number; fill: string };

// Matches the exact attribute order emitted by the library's own renderer —
// verified by generating a bundle and reading `svg_text` directly rather
// than assumed from the Rust source.
const RECT_ATTR_RE =
    /^<rect x="([-\d.eE]+)" y="([-\d.eE]+)" width="([-\d.eE]+)" height="([-\d.eE]+)" fill="([^"]+)"\/>$/;
const CIRCLE_ATTR_RE = /^<circle cx="([-\d.eE]+)" cy="([-\d.eE]+)" r="([-\d.eE]+)" fill="([^"]+)"\/>$/;
const TAG_RE = /<(rect|circle)\b[^>]*\/>/g;

function parsePrimitives(svgText: string): Primitive[] {
    const out: Primitive[] = [];
    let m: RegExpExecArray | null;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(svgText))) {
        const tag = m[0];
        if (m[1] === "rect") {
            const rm = RECT_ATTR_RE.exec(tag);
            if (!rm) throw new Error(`unparseable <rect> tag: ${tag}`);
            out.push({ kind: "rect", x: +rm[1], y: +rm[2], w: +rm[3], h: +rm[4], fill: rm[5].toLowerCase() });
        } else {
            const cm = CIRCLE_ATTR_RE.exec(tag);
            if (!cm) throw new Error(`unparseable <circle> tag: ${tag}`);
            out.push({ kind: "circle", cx: +cm[1], cy: +cm[2], r: +cm[3], fill: cm[4].toLowerCase() });
        }
    }
    return out;
}

function parsePageDims(svgText: string): { widthMm: number; heightMm: number } {
    const m = svgText.match(/width="([\d.]+)mm" height="([\d.]+)mm"/);
    if (!m) throw new Error("could not parse page dimensions from <svg> tag");
    return { widthMm: +m[1], heightMm: +m[2] };
}

/** Painter's algorithm: last primitive covering the point wins; white if none. */
function sample(prims: Primitive[], xMm: number, yMm: number): string {
    let fill = "#ffffff";
    for (const p of prims) {
        if (p.kind === "rect") {
            if (xMm >= p.x && xMm < p.x + p.w && yMm >= p.y && yMm < p.y + p.h) fill = p.fill;
        } else {
            const dx = xMm - p.cx;
            const dy = yMm - p.cy;
            if (dx * dx + dy * dy <= p.r * p.r) fill = p.fill;
        }
    }
    return fill;
}

/** The library only ever emits pure black/white fills, but this reads any
 * `#rrggbb` colour rather than hard-coding to exactly two, so a surprising
 * fill value shows up as an unexpected grayscale level instead of silently
 * collapsing to black or white. */
function hexToGray(fill: string): number {
    const m = /^#([0-9a-f]{6})$/i.exec(fill);
    if (!m) throw new Error(`unrecognised fill colour: ${fill}`);
    const r = parseInt(m[1].slice(0, 2), 16);
    const g = parseInt(m[1].slice(2, 4), 16);
    const b = parseInt(m[1].slice(4, 6), 16);
    return Math.round((r + g + b) / 3);
}

interface Raster {
    width: number;
    height: number;
    gray: Uint8Array;
}

function rasterizeGray(svgText: string, dpi: number): Raster {
    const { widthMm, heightMm } = parsePageDims(svgText);
    const prims = parsePrimitives(svgText);
    const mmPerPx = 25.4 / dpi;
    const width = Math.round(widthMm / mmPerPx);
    const height = Math.round(heightMm / mmPerPx);
    const gray = new Uint8Array(width * height);

    for (let py = 0; py < height; py++) {
        const yMm = (py + 0.5) * mmPerPx;
        const rowOff = py * width;
        for (let px = 0; px < width; px++) {
            const xMm = (px + 0.5) * mmPerPx;
            gray[rowOff + px] = hexToGray(sample(prims, xMm, yMm));
        }
    }
    return { width, height, gray };
}

// `deepMerge`/`unwrapMaps` are imported from `src/lib/wasm/worker/util.ts` —
// the same shallow-recursive merge and Map-unwrapping helpers the worker
// itself uses (see that file's doc comments for why each exists: every WASM
// `detect_*`/`default_*_params` call must start from the module's own
// defaults and layer overrides on top, and `diagnose_marker_board` returns a
// payload that is `instanceof Map` at every object level).

/** `#rrggbb` count of `<rect>` tags in a rendered SVG document. */
function countRects(svgText: string): number {
    return (svgText.match(/<rect\b/g) ?? []).length;
}

/**
 * Number of ids a built-in ArUco/AprilTag dictionary holds, parsed from its
 * name (e.g. `DICT_5X5_100` -> 100). Every dictionary this matrix uses
 * (`DICT_4X4_50`, `DICT_5X5_100`, `DICT_6X6_50`) ends in a plain decimal
 * count; this only needs to work for those.
 */
function dictionarySize(dictionaryName: string): number {
    const m = /_(\d+)$/.exec(dictionaryName);
    if (!m) throw new Error(`cannot parse dictionary size out of ${dictionaryName}`);
    return +m[1];
}

/**
 * Convert one app-side circle (row/col `cell.i`/`cell.j`) into the
 * detector's `MarkerCircleSpec` shape — same axis transposition as
 * `printableDocument.ts::toMarkerCircleSpec` (`cell: { i: col, j: row }`),
 * just nested under `cell` instead of flat, because the detector's spec
 * addresses the circle differently from the printable one (see the
 * `MarkerCircleSpec` doc comment in `calib_targets_wasm.d.ts`). Verified
 * against the real module: this transposition reproduces the identity
 * alignment matrix the round trip expects; the untransposed form is exactly
 * the axis bug Part C reintroduces on purpose.
 */
function toDetectorCircle(
    c: CircleSpec,
    transpose: boolean,
): { cell: { i: number; j: number }; polarity: "white" | "black" } {
    const cell = transpose ? { i: c.cell.j, j: c.cell.i } : { i: c.cell.i, j: c.cell.j };
    const polarity = (cell.i + cell.j) % 2 === 0 ? "white" : "black";
    return { cell, polarity };
}

// ── config matrix ───────────────────────────────────────────────────────────
//
// Collectively (not necessarily per case) this matrix covers: a non-zero
// innerSquareRel for each of the three kinds that support it (chessboard,
// charuco, markerboard), a letter page, a landscape orientation, a custom
// page size, a non-default marginMm (the app default is 10, per
// `reducer.ts::INITIAL_STATE`), and for charuco at least two different
// dictionaries plus a borderBits of 2.

interface Case {
    name: string;
    target: TargetConfig;
    page: PageConfig;
    /**
     * Set when the round trip is KNOWN to fail for a reason that is not a
     * defect in this repo. The case then behaves as an expected failure: a
     * failure is reported as XFAIL and does not fail the run, but a *pass*
     * does — because that means the underlying issue was fixed and this
     * escape hatch must be removed rather than left to rot. (Currently unused:
     * the 0.14.1 marker-board inner-square case it was added for is fixed
     * upstream as of 0.15. Only the marker-board branch of Part B honours it.)
     */
    knownIssue?: string;
}

function page(overrides: Partial<PageConfig> = {}): PageConfig {
    return {
        sizeKind: "a4",
        customWidthMm: 210,
        customHeightMm: 297,
        orientation: "portrait",
        marginMm: 10,
        pngDpi: 300,
        // The scale line is a pure app-side overlay with no library
        // equivalent — off, since the library never draws it.
        showScaleLine: false,
        ...overrides,
    };
}

function buildCases(defaultCircles: DefaultCirclesFn): Case[] {
    return [
        // ── chessboard ──────────────────────────────────────────────────────
        {
            name: "chessboard/basic-a4-portrait",
            target: {
                targetType: "chessboard",
                config: { innerRows: 6, innerCols: 7, squareSizeMm: 20, innerSquareRel: 0 },
            },
            page: page(),
        },
        {
            name: "chessboard/inner-square-letter",
            target: {
                targetType: "chessboard",
                config: { innerRows: 6, innerCols: 8, squareSizeMm: 18, innerSquareRel: 0.4 },
            },
            page: page({ sizeKind: "letter" }),
        },
        {
            name: "chessboard/landscape-custom-page-margin",
            target: {
                targetType: "chessboard",
                config: { innerRows: 5, innerCols: 7, squareSizeMm: 25, innerSquareRel: 0 },
            },
            page: page({
                sizeKind: "custom",
                customWidthMm: 180,
                customHeightMm: 250,
                orientation: "landscape",
                marginMm: 15,
            }),
        },

        // ── charuco ─────────────────────────────────────────────────────────
        {
            name: "charuco/dict4x4-basic",
            target: {
                targetType: "charuco",
                config: {
                    rows: 5,
                    cols: 7,
                    squareSizeMm: 15,
                    markerSizeRel: 0.75,
                    dictionary: "DICT_4X4_50",
                    borderBits: 1,
                    innerSquareRel: 0,
                },
            },
            page: page(),
        },
        {
            name: "charuco/dict5x5-borderbits2-inner-square-letter",
            target: {
                targetType: "charuco",
                config: {
                    rows: 5,
                    cols: 7,
                    squareSizeMm: 18,
                    markerSizeRel: 0.7,
                    dictionary: "DICT_5X5_100",
                    borderBits: 2,
                    innerSquareRel: 0.3,
                },
            },
            page: page({ sizeKind: "letter" }),
        },
        {
            name: "charuco/dict6x6-landscape-custom-margin",
            target: {
                targetType: "charuco",
                config: {
                    rows: 6,
                    cols: 8,
                    squareSizeMm: 15,
                    markerSizeRel: 0.8,
                    dictionary: "DICT_6X6_50",
                    borderBits: 1,
                    innerSquareRel: 0,
                },
            },
            page: page({
                sizeKind: "custom",
                customWidthMm: 170,
                customHeightMm: 230,
                orientation: "landscape",
                marginMm: 12,
            }),
        },

        // ── markerboard ─────────────────────────────────────────────────────
        {
            name: "markerboard/basic-a4",
            target: {
                targetType: "markerboard",
                config: {
                    innerRows: 6,
                    innerCols: 7,
                    squareSizeMm: 20,
                    circleDiameterRel: 0.5,
                    circles: defaultCircles(6, 7),
                    innerSquareRel: 0,
                },
            },
            page: page(),
        },
        {
            name: "markerboard/inner-square-letter",
            target: {
                targetType: "markerboard",
                config: {
                    innerRows: 6,
                    innerCols: 8,
                    squareSizeMm: 18,
                    circleDiameterRel: 0.45,
                    circles: defaultCircles(6, 8),
                    innerSquareRel: 0.35,
                },
            },
            page: page({ sizeKind: "letter" }),
        },
        {
            // Exercises the board-level `circle_diameter_rel` (calib-targets
            // 0.15) end to end: printed at 0.45 by the generator, scored at 0.45
            // by the detector (Part B sets `board.circle_diameter_rel` from the
            // same config), and Part A pins the printed disk radius.
            name: "markerboard/circle-diameter-0.45",
            target: {
                targetType: "markerboard",
                config: {
                    innerRows: 6,
                    innerCols: 7,
                    squareSizeMm: 22,
                    circleDiameterRel: 0.45,
                    circles: defaultCircles(6, 7),
                    innerSquareRel: 0,
                },
            },
            page: page(),
        },
        {
            name: "markerboard/landscape-custom-margin",
            target: {
                targetType: "markerboard",
                config: {
                    innerRows: 5,
                    innerCols: 7,
                    squareSizeMm: 22,
                    circleDiameterRel: 0.5,
                    circles: defaultCircles(5, 7),
                    innerSquareRel: 0,
                },
            },
            // NOTE: PageConfig.orientation "landscape" swaps width/height at
            // render time (both here and in the app's own
            // svg/paperConstants.ts::resolvePageDimensions), so a custom page
            // that is meant to render wide must be authored TALL
            // (customWidthMm < customHeightMm) — 160x200 swaps to 200x160.
            page: page({
                sizeKind: "custom",
                customWidthMm: 160,
                customHeightMm: 200,
                orientation: "landscape",
                marginMm: 8,
            }),
        },

        // ── puzzleboard ─────────────────────────────────────────────────────
        {
            name: "puzzleboard/basic-a4",
            target: { targetType: "puzzleboard", config: { ...DEFAULT_PUZZLEBOARD, rows: 8, cols: 8, cellSizeMm: 15 } },
            page: page(),
        },
        {
            name: "puzzleboard/custom-page",
            target: {
                targetType: "puzzleboard",
                config: { ...DEFAULT_PUZZLEBOARD, rows: 10, cols: 10, cellSizeMm: 12 },
            },
            page: page({ sizeKind: "custom", customWidthMm: 180, customHeightMm: 180 }),
        },
        {
            name: "puzzleboard/landscape-margin",
            target: {
                targetType: "puzzleboard",
                config: { ...DEFAULT_PUZZLEBOARD, rows: 9, cols: 12, cellSizeMm: 14 },
            },
            page: page({ orientation: "landscape", marginMm: 14 }),
        },
        {
            // The optional spec fields: a board cut from deep inside the master pattern, with
            // larger edge dots. The detector reports where in the master it found the board.
            name: "puzzleboard/origin-and-dot-diameter",
            target: {
                targetType: "puzzleboard",
                config: {
                    ...DEFAULT_PUZZLEBOARD,
                    rows: 9,
                    cols: 12,
                    cellSizeMm: 15,
                    originRow: 40,
                    originCol: 25,
                    dotDiameterRel: 0.5,
                },
            },
            page: page({ orientation: "landscape" }),
        },

        // ── puzzlepole ──────────────────────────────────────────────────────
        // Generator only: there is no editor detector for PuzzlePole, so Part B
        // skips these and Part A asserts the strip geometry and the DXF/PNG/JSON
        // channels instead. Periods (circumference, start_row) come from the
        // real `puzzlepole_periods()` table.
        {
            name: "puzzlepole/default-12x10-a4-landscape",
            target: { targetType: "puzzlepole", config: { ...DEFAULT_PUZZLEPOLE } },
            page: page({ orientation: "landscape" }),
        },
        {
            name: "puzzlepole/24x8-a4-portrait",
            target: {
                targetType: "puzzlepole",
                config: {
                    ...DEFAULT_PUZZLEPOLE,
                    circumferenceSquares: 24,
                    startRow: 242,
                    axialSquares: 8,
                    squareSizeMm: 10,
                },
            },
            page: page(),
        },
        {
            name: "puzzlepole/36x20-custom-page-margin",
            target: {
                targetType: "puzzlepole",
                config: {
                    ...DEFAULT_PUZZLEPOLE,
                    circumferenceSquares: 36,
                    startRow: 327,
                    axialSquares: 20,
                    squareSizeMm: 5,
                },
            },
            page: page({ sizeKind: "custom", customWidthMm: 160, customHeightMm: 230, marginMm: 12 }),
        },
        {
            name: "puzzlepole/start-col-and-dot-diameter",
            target: {
                targetType: "puzzlepole",
                config: { ...DEFAULT_PUZZLEPOLE, axialStartCol: 30, dotDiameterRel: 0.5 },
            },
            page: page({ orientation: "landscape" }),
        },
        ...PUZZLEPOLE_CASES.map(({ name, config, page: ownPage }) => ({
            name: `puzzlepole/page-${name}`,
            target: { targetType: "puzzlepole" as const, config },
            page: ownPage,
        })),
    ];
}

// ── main ─────────────────────────────────────────────────────────────────

interface GeneratedBundle {
    svg_text: string;
    dxf_text: string;
    json_text: string;
    png_bytes: Uint8Array;
}

/**
 * Geometry and channel checks for a rendered PuzzlePole strip. Returns the list
 * of problems (empty when fine).
 *
 * The strip is `axial_squares` columns by `circumference_squares + 2` rows —
 * measured on calib-targets 0.15.1, NOT circumference x axial: the library
 * prints two rows past the wrap. `puzzlepoleBoardSizeMm` encodes that, and
 * this check pins it to the real renderer so a change upstream fails here.
 */
function checkPuzzlepoleBundle(cfg: PuzzlepoleConfig, bundle: GeneratedBundle): string[] {
    const problems: string[] = [];
    // Skip the first primitive: the white page background.
    const prims = parsePrimitives(bundle.svg_text).slice(1);
    const rects = prims.filter((p): p is Extract<Primitive, { kind: "rect" }> => p.kind === "rect");
    const dots = prims.filter((p): p is Extract<Primitive, { kind: "circle" }> => p.kind === "circle");

    const { widthMm, heightMm } = puzzlepoleBoardSizeMm(cfg);
    const minX = Math.min(...rects.map((r) => r.x));
    const maxX = Math.max(...rects.map((r) => r.x + r.w));
    const minY = Math.min(...rects.map((r) => r.y));
    const maxY = Math.max(...rects.map((r) => r.y + r.h));
    const tol = 1e-3; // the renderer prints a few decimals
    if (Math.abs(maxX - minX - widthMm) > tol) problems.push(`strip width ${maxX - minX}mm != ${widthMm}mm`);
    if (Math.abs(maxY - minY - heightMm) > tol) problems.push(`strip height ${maxY - minY}mm != ${heightMm}mm`);
    const expectedRects = cfg.axialSquares * (cfg.circumferenceSquares + 2);
    if (rects.length !== expectedRects) problems.push(`${rects.length} squares != ${expectedRects}`);
    if (rects.some((r) => Math.abs(r.w - cfg.squareSizeMm) > tol || Math.abs(r.h - cfg.squareSizeMm) > tol)) {
        problems.push(`a square is not ${cfg.squareSizeMm}mm`);
    }
    if (dots.length === 0) problems.push("no edge dots drawn");
    // Edge dots are `dotDiameterRel` of the square side across.
    const dotR = (cfg.dotDiameterRel * cfg.squareSizeMm) / 2;
    if (dots.some((d) => Math.abs(d.r - dotR) > tol)) problems.push(`a dot radius != ${dotR}mm`);

    if (!bundle.dxf_text.startsWith("  0\nSECTION\n  2\nHEADER\n")) problems.push("DXF header missing");
    if (!bundle.dxf_text.endsWith("  0\nENDSEC\n  0\nEOF\n")) problems.push("DXF does not end with ENDSEC/EOF");
    const png = bundle.png_bytes;
    if (!(png?.length > 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47))
        problems.push("PNG magic missing");
    try {
        const json = JSON.parse(bundle.json_text) as {
            target?: {
                kind?: string;
                start_row?: number;
                circumference_squares?: number;
                axial_start_col?: number;
                dot_diameter_rel?: number;
            };
        };
        if (
            json.target?.kind !== "puzzlepole" ||
            json.target.start_row !== cfg.startRow ||
            json.target.circumference_squares !== cfg.circumferenceSquares ||
            json.target.axial_start_col !== cfg.axialStartCol ||
            json.target.dot_diameter_rel !== cfg.dotDiameterRel
        ) {
            problems.push(`json_text target does not echo the config: ${JSON.stringify(json.target)}`);
        }
    } catch (e) {
        problems.push(`json_text is not JSON: ${String(e)}`);
    }
    return problems;
}

/**
 * Checks that a rendered PuzzleBoard echoes its spec (origin, dot diameter) and draws its
 * edge dots at `dotDiameterRel` of the square side. Returns the problems (empty when fine).
 */
function checkPuzzleboardBundle(cfg: PuzzleboardConfig, bundle: GeneratedBundle): string[] {
    const problems: string[] = [];
    const dots = parsePrimitives(bundle.svg_text).filter(
        (p): p is Extract<Primitive, { kind: "circle" }> => p.kind === "circle",
    );
    if (dots.length === 0) problems.push("no edge dots drawn");
    const dotR = (cfg.dotDiameterRel * cfg.squareSizeMm) / 2;
    if (dots.some((d) => Math.abs(d.r - dotR) > 1e-3)) problems.push(`a dot radius != ${dotR}mm`);
    try {
        const json = JSON.parse(bundle.json_text) as {
            target?: { kind?: string; origin_row?: number; origin_col?: number; dot_diameter_rel?: number };
        };
        if (
            json.target?.kind !== "puzzle_board" ||
            json.target.origin_row !== cfg.originRow ||
            json.target.origin_col !== cfg.originCol ||
            json.target.dot_diameter_rel !== cfg.dotDiameterRel
        ) {
            problems.push(`json_text target does not echo the config: ${JSON.stringify(json.target)}`);
        }
    } catch (e) {
        problems.push(`json_text is not JSON: ${String(e)}`);
    }
    return problems;
}

// ── Part D — ring grid variants ─────────────────────────────────────────────

const RINGGRID_RECT: RingGridConfig = { ...DEFAULT_RINGGRID, ...RINGGRID_LATTICE_DEFAULTS.rect };

const RINGGRID_VARIANTS: { name: string; config: RingGridConfig }[] = [
    { name: "default-15x14-hex", config: DEFAULT_RINGGRID },
    { name: "hex-coded-extended", config: { ...DEFAULT_RINGGRID, profile: "extended" } },
    { name: "hex-coded-sparse-k3", config: { ...DEFAULT_RINGGRID, codePeriod: 3 } },
    { name: "rect-coded", config: RINGGRID_RECT },
    { name: "rect-coded-sparse-k2", config: { ...RINGGRID_RECT, codePeriod: 2 } },
    { name: "hex-plain-origin-dots", config: { ...DEFAULT_RINGGRID, marking: "plain", originDots: true } },
    { name: "hex-plain", config: { ...DEFAULT_RINGGRID, marking: "plain", originDots: false } },
    { name: "rect-plain-origin-dots", config: { ...RINGGRID_RECT, marking: "plain", originDots: true } },
    { name: "rect-plain", config: { ...RINGGRID_RECT, marking: "plain", originDots: false } },
];

interface DetectedMarker {
    id?: number;
    grid_coord?: [number, number];
    board_xy_mm?: [number, number];
}

/**
 * Print path of every ring-grid variant: build the spec with the worker's builder, render
 * SVG/PNG/DXF/JSON, rasterise to the PNG and detect with the spec's own detector.
 *
 * Margin: `fit_content` with a real margin, not the 0-margin board-size query
 * `ringgridTarget.ts::toRinggridBoardSizeOptions` uses — a 0 mm margin clips the outer ring
 * of every edge-column marker exactly at the page boundary, a rasterisation-edge effect,
 * not a detection-sensitivity one.
 *
 * Detector scale: the default `scale` window (14-66 px) is tuned for images at a much lower
 * resolution than this harness's 300 dpi, so each case brackets its own drawn marker
 * diameter (0.4x to 1.3x), the way a real caller sizes it to their capture setup. Do not
 * "fix" a future regression by widening this or dropping the exact-match assertions.
 *
 * Expectations: every marker the SVG draws (`<g id="m..">`) is detected exactly once. A
 * coded marker is identified by the id the SVG labels it with (`data-id`); the plain rings
 * of a sparse code carry none, and a plain target has no ids at all, so those are checked
 * by count and by distinct lattice coordinate. Origin dots fix the board frame, so
 * `board_xy_mm` must be present on every marker with them and absent without.
 */
async function runRinggridRoundTrips(
    ringgridMod: typeof RinggridModule,
    record: (line: string, ok: boolean) => void,
): Promise<void> {
    const optionsJson = JSON.stringify({
        page: { size: { kind: "fit_content" }, orientation: "portrait", margin_mm: 10 },
        include_scale_bar: false,
        png_dpi: 300,
    });

    for (const { name, config } of RINGGRID_VARIANTS) {
        const label = `ringgrid/${name}`;
        try {
            const targetJson = buildRinggridTarget(ringgridMod, config);
            const bundle = ringgridMod.render_target_bundle_json(targetJson, optionsJson) as GeneratedBundle;

            const missingChannels: string[] = [];
            if (!bundle.svg_text) missingChannels.push("svg_text");
            if (!bundle.dxf_text) missingChannels.push("dxf_text");
            if (!bundle.json_text) missingChannels.push("json_text");
            if (!(bundle.png_bytes?.length > 0)) missingChannels.push("png_bytes");
            if (missingChannels.length > 0) throw new Error(`empty output channel(s): ${missingChannels.join(", ")}`);

            const drawnMarkers = [...bundle.svg_text.matchAll(/<g id="m\d+"/g)].length;
            const drawnIds = [...bundle.svg_text.matchAll(/data-id="(\d+)"/g)].map((m) => Number(m[1]));
            if (drawnMarkers === 0) throw new Error("no markers found in rendered SVG — nothing to round-trip against");

            const png = PNG.sync.read(Buffer.from(bundle.png_bytes));
            const diameterPx = (ringgridDrawnMarkerDiameterMm(config) / 25.4) * ROUNDTRIP_DPI;

            const detector = new ringgridMod.RinggridDetector(targetJson);
            try {
                detector.update_config(
                    JSON.stringify({
                        scale: {
                            mode: "fixed",
                            diameter_min_px: Math.floor(diameterPx * 0.4),
                            diameter_max_px: Math.ceil(diameterPx * 1.3),
                        },
                    }),
                );
                const result = JSON.parse(detector.detect_rgba(new Uint8Array(png.data), png.width, png.height)) as {
                    detected_markers?: DetectedMarker[];
                };
                const detected = result.detected_markers ?? [];
                const detectedIds = detected.flatMap((m) => (typeof m.id === "number" ? [m.id] : []));

                const drawnSet = new Set(drawnIds);
                const detectedSet = new Set(detectedIds);
                const missing = drawnIds.filter((id) => !detectedSet.has(id));
                const extra = detectedIds.filter((id) => !drawnSet.has(id));
                const duplicateIds = detectedIds.length - detectedSet.size;
                const distinctCoords = new Set(detected.map((m) => JSON.stringify(m.grid_coord))).size;
                const framed = detected.filter((m) => m.board_xy_mm !== undefined).length;
                const expectFrame = config.marking === "plain" ? config.originDots : true;
                const frameOk = expectFrame ? framed === detected.length : framed === 0;

                const ok =
                    detected.length === drawnMarkers &&
                    distinctCoords === detected.length &&
                    missing.length === 0 &&
                    extra.length === 0 &&
                    duplicateIds === 0 &&
                    detectedIds.length === drawnIds.length &&
                    frameOk;
                record(
                    `${ok ? "PASS" : "FAIL"} ${label}: drawn=${drawnMarkers} (coded ${drawnIds.length}) detected=${detected.length} ` +
                        `(${((detected.length / drawnMarkers) * 100).toFixed(1)}%, coded ids ${detectedIds.length}) ` +
                        `missing=${missing.length} extra=${extra.length} duplicates=${duplicateIds} ` +
                        `distinctCoords=${distinctCoords} boardFrame=${framed}/${detected.length}${frameOk ? "" : " (unexpected)"}`,
                    ok,
                );
            } finally {
                detector.free();
            }
        } catch (e) {
            record(`FAIL ${label}: round trip threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }
}

/**
 * Ring grids on real pages: each must build and render at its own page size, and the two that
 * copy the parameters of a `target_preset_json` must rebuild exactly the library's spec (name
 * aside), so a changed library preset fails here.
 */
async function runRinggridPageChecks(
    ringgridMod: typeof RinggridModule,
    record: (line: string, ok: boolean) => void,
): Promise<void> {
    for (const { name, config, page: ownPage, libraryPreset } of RINGGRID_CASES) {
        const label = `ringgrid/page-${name}`;
        try {
            const targetJson = buildRinggridTarget(ringgridMod, config);
            const dims = resolvePageDimensions(ownPage);
            const bundle = ringgridMod.render_target_bundle_json(
                targetJson,
                JSON.stringify(toRinggridRenderOptions(ownPage)),
            ) as GeneratedBundle;
            const svgDims = parsePageDims(bundle.svg_text);
            const sizeOk = svgDims.widthMm === dims.widthMm && svgDims.heightMm === dims.heightMm;

            let parity = "";
            let parityOk = true;
            if (libraryPreset) {
                const strip = (json: string) => {
                    const spec = JSON.parse(ringgridMod.canonical_target_spec_json(json)) as Record<string, unknown>;
                    delete spec.name;
                    return JSON.stringify(spec);
                };
                parityOk = strip(targetJson) === strip(ringgridMod.target_preset_json(libraryPreset));
                parity = `, ${parityOk ? "equals" : "DIFFERS FROM"} target_preset_json("${libraryPreset}")`;
            }
            const ok = sizeOk && parityOk;
            record(
                `${ok ? "PASS" : "FAIL"} ${label}: renders on a ${svgDims.widthMm}x${svgDims.heightMm}mm page (expected ${dims.widthMm}x${dims.heightMm})${parity}`,
                ok,
            );
        } catch (e) {
            record(`FAIL ${label}: threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }
}

// ── ChArUco dictionaries from the library ───────────────────────────────────

/**
 * The generator's dictionary dropdown is `list_aruco_dictionaries()`. Every name it lists
 * must be accepted by the renderer (a 5 x 5 board needs 12 markers, which fits the smallest
 * pool, AprilTag 16h5's 30), get a human-readable label, and the 22 names the dropdown
 * offered before it read from the library must all still be there.
 */
function runDictionaryChecks(mod: typeof CalibTargetsModule, record: (line: string, ok: boolean) => void): void {
    const names = mod.list_aruco_dictionaries() as string[];
    const sorted = sortArucoDictionaries(names);
    const previouslyOffered = [
        ...[4, 5, 6, 7].flatMap((n) => [50, 100, 250, 1000].map((pool) => `DICT_${n}X${n}_${pool}`)),
        "DICT_APRILTAG_16h5",
        "DICT_APRILTAG_25h9",
        "DICT_APRILTAG_36h10",
        "DICT_APRILTAG_36h11",
        "DICT_ARUCO_MIP_36h12",
        "DICT_ARUCO_ORIGINAL",
    ];
    const missing = previouslyOffered.filter((name) => !names.includes(name));
    const unrendered: string[] = [];
    for (const name of names) {
        try {
            mod.render_target_bundle_json(
                toPrintableDocument(
                    {
                        targetType: "charuco",
                        config: {
                            rows: 5,
                            cols: 5,
                            squareSizeMm: 20,
                            markerSizeRel: 0.75,
                            dictionary: name,
                            borderBits: 1,
                            innerSquareRel: 0,
                        },
                    },
                    page(),
                ),
            );
        } catch (e) {
            unrendered.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
        }
    }
    const unlabelled = names.filter((name) => arucoDictionaryLabel(name) === name);
    const sortedOk = sorted.length === names.length && new Set(sorted).size === names.length;
    const ok = missing.length === 0 && unrendered.length === 0 && unlabelled.length === 0 && sortedOk;
    record(
        `${ok ? "PASS" : "FAIL"} charuco/dictionaries-from-library: ${names.length} listed, ${previouslyOffered.length} previously offered all present (missing ${missing.length}), ` +
            `all render (failures ${unrendered.length}${unrendered.length ? ` ${unrendered.join("; ")}` : ""}), all labelled (unlabelled ${unlabelled.length}), ` +
            `first/last in the dropdown: ${arucoDictionaryLabel(sorted[0] ?? "")} / ${arucoDictionaryLabel(sorted[sorted.length - 1] ?? "")}`,
        ok,
    );
}

// ── Part G — screen targets: render -> decode PNG -> detect ────────────────
//
// The Screen medium renders pixel-native, anti-aliased grayscale PNGs
// (`render_screen_target` / `render_fitted_screen_target_json`). Unlike Parts
// A-D there is no SVG to rasterise: the PNG the app saves is fed straight to the
// detector. The render goes through `renderScreenTargetWith` /
// `renderRinggridScreenWith` — the very functions the WASM worker calls — and
// the detector is configured from the REALISED geometry in the sidecar (board
// dimensions from `target`, the fitted ring-grid spec from `json_text`), not
// from what was requested.
async function runScreenRoundTrip(
    mod: typeof CalibTargetsModule,
    ringgridMod: typeof RinggridModule,
    record: (line: string, ok: boolean) => void,
): Promise<void> {
    console.log("\n--- Part G: screen target generation -> detection round trip ---\n");

    const screen: ScreenSettings = { widthPx: 1920, heightPx: 1080, pixelPitchMm: 0.2745, marginPx: null };
    const chessCfg = mod.default_chess_config();

    const calibCases: { name: string; target: TargetConfig }[] = [
        {
            name: "screen/chessboard-8x11-20mm",
            target: {
                targetType: "chessboard",
                config: { innerRows: 8, innerCols: 11, squareSizeMm: 20, innerSquareRel: 0 },
            },
        },
        {
            name: "screen/charuco-8x11-dict4x4_250",
            target: {
                targetType: "charuco",
                config: {
                    rows: 8,
                    cols: 11,
                    squareSizeMm: 20,
                    markerSizeRel: 0.75,
                    dictionary: "DICT_4X4_250",
                    borderBits: 1,
                    innerSquareRel: 0,
                },
            },
        },
        {
            // 9x12, not the app's 7x10 default: the detector's default decode
            // `min_window` is 7 corners per side, which a 7-row board (6 inner
            // corners) cannot supply — the same on paper (see the matrix above,
            // which starts at 8x8).
            name: "screen/puzzleboard-9x12-15mm",
            target: {
                targetType: "puzzleboard",
                config: { ...DEFAULT_PUZZLEBOARD, rows: 9, cols: 12, cellSizeMm: 15 },
            },
        },
    ];

    for (const c of calibCases) {
        try {
            const bundle = renderScreenTargetWith(mod, toScreenTargetSpec(c.target), toScreenOptions(screen));
            const meta = JSON.parse(bundle.json) as { target: Record<string, number | string> };
            const geom = geometryFromCalibSidecar(bundle.json);
            if (geom.kind !== "grid") throw new Error("expected grid geometry");
            const { width, height, gray } = decodeGray(bundle.png);
            // "Show fullscreen" paints the margin colour behind the image: white, as printed here.
            if (gray[0] !== 255) {
                record(`FAIL ${c.name}: corner pixel is ${gray[0]}, not the white margin colour`, false);
                continue;
            }
            if (width !== screen.widthPx || height !== screen.heightPx) {
                record(
                    `FAIL ${c.name}: PNG is ${width}x${height}, expected ${screen.widthPx}x${screen.heightPx}`,
                    false,
                );
                continue;
            }
            const head =
                `square=${geom.squareSizePx}px=${geom.squareSizeMm.toFixed(4)}mm (requested ${geom.requestedSquareSizeMm}mm), ` +
                `origin=[${geom.boardOriginPx.join(",")}]`;

            if (c.target.targetType === "chessboard") {
                const rows = meta.target.inner_rows as number;
                const cols = meta.target.inner_cols as number;
                const params = deepMerge(mod.default_chessboard_params(), { expected_rows: rows, expected_cols: cols });
                const result = mod.detect_chessboard(width, height, gray, chessCfg, params) as {
                    corners: unknown[];
                } | null;
                const got = result?.corners?.length ?? 0;
                const expected = rows * cols;
                record(
                    `${got === expected ? "PASS" : "FAIL"} ${c.name}: ${head}, corners=${got}/${expected}`,
                    got === expected,
                );
            } else if (c.target.targetType === "charuco") {
                const { ok, detail } = readCharuco(mod, bundle);
                record(`${ok ? "PASS" : "FAIL"} ${c.name}: ${head}, ${detail}`, ok);
            } else {
                const rows = meta.target.rows as number;
                const cols = meta.target.cols as number;
                const params = mod.default_puzzleboard_params(rows, cols);
                const result = mod.detect_puzzleboard(width, height, gray, chessCfg, params) as {
                    decode: { bit_error_rate: number; edges_matched: number; edges_observed: number };
                } | null;
                const d = result?.decode;
                const ok =
                    !!d && d.bit_error_rate === 0 && d.edges_matched === d.edges_observed && d.edges_observed > 0;
                record(
                    `${ok ? "PASS" : "FAIL"} ${c.name}: ${head}, bit_error_rate=${d?.bit_error_rate} edges=${d?.edges_matched}/${d?.edges_observed}`,
                    ok,
                );
            }
        } catch (e) {
            record(`FAIL ${c.name}: threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }

    runFillDisplay(mod, record);

    // Library errors must be catchable strings (the app shows them as validation errors).
    try {
        const tooSmall: TargetConfig = {
            targetType: "charuco",
            config: {
                rows: 12,
                cols: 10,
                squareSizeMm: 10,
                markerSizeRel: 0.75,
                dictionary: "DICT_4X4_50",
                borderBits: 1,
                innerSquareRel: 0,
            },
        };
        renderScreenTargetWith(mod, toScreenTargetSpec(tooSmall), toScreenOptions(screen));
        record(
            "FAIL screen/charuco-dictionary-too-small: render accepted 60 markers from a 50-marker dictionary",
            false,
        );
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        record(
            `${/markers/.test(msg) ? "PASS" : "FAIL"} screen/charuco-dictionary-too-small: library error surfaced: ${msg}`,
            /markers/.test(msg),
        );
    }

    // Ring grid (ringgrid module) through the worker's own code path: every variant, fitted to the display.
    // The last three set the generator's Ring diameter, coded and sparse.
    const withDiameter = (c: RingGridConfig, mm: number): RingGridConfig => ({
        ...c,
        ...ringgridDiameterFields(c, mm),
    });
    const screenVariants = [
        ...RINGGRID_VARIANTS,
        { name: "hex-coded-20mm", config: withDiameter(DEFAULT_RINGGRID, 20) },
        { name: "hex-coded-8mm", config: withDiameter(DEFAULT_RINGGRID, 8) },
        { name: "hex-coded-sparse-k3-8mm", config: withDiameter({ ...DEFAULT_RINGGRID, codePeriod: 3 }, 8) },
    ];
    for (const { name, config } of screenVariants) {
        const label = `screen/ringgrid-${name}`;
        try {
            const ringScreen: ScreenSettings = { ...screen, pixelPitchMm: 0.25 };
            const targetJson = buildRinggridTarget(ringgridMod, config);
            const bundle = renderRinggridScreenWith(
                ringgridMod,
                targetJson,
                JSON.stringify(toRinggridScreenOptions(config, ringScreen)),
            );
            const metadata = bundle.metadata as RinggridScreenMetadata;
            const geom = geometryFromRinggridMetadata(metadata);
            if (geom.kind !== "ringgrid") throw new Error("expected ringgrid geometry");
            const sidecar = JSON.parse(buildRinggridSidecar(metadata, bundle.json)) as {
                metadata: unknown;
                target: unknown;
            };
            if (!sidecar.metadata || !sidecar.target) throw new Error("sidecar is missing metadata or target");

            const img = PNG.sync.read(Buffer.from(bundle.png));
            if (img.width !== ringScreen.widthPx || img.height !== ringScreen.heightPx) {
                throw new Error(`PNG is ${img.width}x${img.height}`);
            }
            // "Show fullscreen" paints the margin colour behind the image: white, as printed here.
            if (img.data[0] !== 255) throw new Error(`corner pixel is ${img.data[0]}, not the white margin colour`);
            // The marker size the library drew must be the one requested (it never rescales the radii).
            const requestedMm = ringgridDrawnMarkerDiameterMm(config);
            if (Math.abs(geom.drawnMarkerDiameterMm - requestedMm) > 1e-3) {
                throw new Error(`drawn ${geom.drawnMarkerDiameterMm}mm != requested ${requestedMm}mm`);
            }

            // Detector built from the FITTED spec (`json_text`), sized from the drawn diameter in the sidecar.
            const detector = new ringgridMod.RinggridDetector(bundle.json);
            try {
                const d = geom.drawnMarkerDiameterPx;
                detector.update_config(
                    JSON.stringify({
                        scale: {
                            mode: "fixed",
                            diameter_min_px: Math.floor(d * 0.7),
                            diameter_max_px: Math.ceil(d * 1.3),
                        },
                    }),
                );
                const result = JSON.parse(detector.detect_rgba(new Uint8Array(img.data), img.width, img.height)) as {
                    detected_markers?: DetectedMarker[];
                };
                const markers = result.detected_markers ?? [];
                // A coded marker is keyed by its id, a plain one by its lattice coordinate.
                const keys = markers.map((m) =>
                    typeof m.id === "number" ? `id${m.id}` : JSON.stringify(m.grid_coord),
                );
                const unique = new Set(keys).size;
                const ratio = unique / geom.markerCount;
                // Coded markers carry their own ids, so reading them back is a hard requirement. A plain
                // ring has no id: the library's detector has to solve the lattice from the rings alone,
                // and at the ~45 px marker size of a screen target it does so unreliably (measured with
                // `ringgrid` 0.20: anywhere from ~0% to ~95% for the same geometry). The rendering is still
                // verified (size, margin colour, drawn diameter) and the ratio is reported, not asserted.
                const detectionRequired = config.marking === "coded";
                const ok = detectionRequired ? ratio >= 0.95 && unique === keys.length : true;
                record(
                    `${ok ? "PASS" : "FAIL"} ${label}: ${geom.rows}x${geom.columns} markers=${geom.markerCount}, ` +
                        `drawn=${geom.drawnMarkerDiameterPx}px=${geom.drawnMarkerDiameterMm}mm, detected=${unique} (${(ratio * 100).toFixed(1)}%, ` +
                        `${detectionRequired ? "need >=95%" : "informational for plain markers"}), duplicates=${keys.length - unique}`,
                    ok,
                );
            } finally {
                detector.free();
            }
        } catch (e) {
            record(`FAIL ${label}: threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }
}

/** The grayscale pixels of a screen target's PNG, as a detector takes them. */
function decodeGray(png: Uint8Array): Raster {
    const img = PNG.sync.read(Buffer.from(png));
    const gray = new Uint8Array(img.width * img.height);
    for (let i = 0; i < gray.length; i++) gray[i] = img.data[i * 4];
    return { width: img.width, height: img.height, gray };
}

/** Detects a rendered ChArUco screen target: `ok` when every corner and every decodable marker is read back. */
function readCharuco(
    mod: typeof CalibTargetsModule,
    bundle: { png: Uint8Array; json: string },
): { ok: boolean; detail: string } {
    const meta = JSON.parse(bundle.json) as { target: Record<string, number | string> };
    const { width, height, gray } = decodeGray(bundle.png);
    const rows = meta.target.rows as number;
    const cols = meta.target.cols as number;
    const dictionary = meta.target.dictionary as string;
    const params = mod.default_charuco_params(rows, cols, meta.target.marker_size_rel as number, dictionary) as {
        board: { border_bits: number };
    };
    params.board.border_bits = meta.target.border_bits as number;
    const result = mod.detect_charuco(width, height, gray, mod.default_chess_config(), params) as {
        corners: unknown[];
        markers: { id: number; rotation: number }[];
    } | null;
    const markers = result?.markers ?? [];
    // OpenCV ChArUco layout: marker cells are those with (row + col)
    // odd, ids running row-major from 0. The detector decodes a
    // marker only when all four corners of its cell are detected
    // inner corners, i.e. the cells off the board's outer ring —
    // (rows-2)*(cols-2)/2 of the rows*cols/2 printed markers. The
    // ids of exactly those cells are the ground truth.
    const expectedIds: number[] = [];
    let nextId = 0;
    for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
            if ((r + col) % 2 !== 1) continue;
            if (r >= 1 && r <= rows - 2 && col >= 1 && col <= cols - 2) expectedIds.push(nextId);
            nextId++;
        }
    }
    const expectedMarkers = expectedIds.length;
    const ids = markers.map((m) => m.id).sort((a, b) => a - b);
    const idsMatch = ids.length === expectedIds.length && ids.every((id, i) => id === expectedIds[i]);
    const badRotations = markers.filter((m) => m.rotation !== 0).length;
    const gotCorners = result?.corners?.length ?? 0;
    const expectedCorners = (rows - 1) * (cols - 1);
    const ok = idsMatch && badRotations === 0 && gotCorners === expectedCorners;
    return {
        ok,
        detail:
            `interior markers=${markers.length}/${expectedMarkers} (of ${Math.floor((rows * cols) / 2)} printed) ` +
            `idsMatch=${idsMatch} nonzeroRotations=${badRotations}, corners=${gotCorners}/${expectedCorners}`,
    };
}

/**
 * "Fill display" against the library: the filled grid keeps the square of the smallest board, and
 * one more row or column makes the library shrink it.
 */
function runFillDisplay(mod: typeof CalibTargetsModule, record: (line: string, ok: boolean) => void): void {
    const display: ScreenSettings = { widthPx: 1200, heightPx: 825, pixelPitchMm: 0.169, marginPx: null };
    const charuco = defaultConfigForType("charuco") as CharucoConfig;
    const cases: { name: string; target: SquareGridTarget; screen: ScreenSettings }[] = [
        {
            name: "chessboard-20mm",
            target: { targetType: "chessboard", config: defaultConfigForType("chessboard") as ChessboardConfig },
            screen: display,
        },
        { name: "charuco-20mm", target: { targetType: "charuco", config: charuco }, screen: display },
        {
            name: "charuco-10mm",
            target: { targetType: "charuco", config: { ...charuco, squareSizeMm: 10 } },
            screen: display,
        },
        {
            name: "charuco-20mm-margin-40px",
            target: { targetType: "charuco", config: charuco },
            screen: { ...display, marginPx: 40 },
        },
        {
            name: "puzzleboard-20mm",
            target: { targetType: "puzzleboard", config: { ...DEFAULT_PUZZLEBOARD, cellSizeMm: 20 } },
            screen: display,
        },
    ];

    for (const { name, target, screen } of cases) {
        const label = `screen/fill-${name}`;
        const render = (t: TargetConfig) => {
            const bundle = renderScreenTargetWith(mod, toScreenTargetSpec(t), toScreenOptions(screen));
            const geometry = geometryFromCalibSidecar(bundle.json);
            if (geometry.kind !== "grid") throw new Error("expected grid geometry");
            return { bundle, squarePx: geometry.squareSizePx };
        };
        try {
            const { squarePx } = render(smallestBoard(target));
            const { rows, cols } = filledGrid(target, screen, squarePx);
            const filled = render(withGrid(target, rows, cols));
            const taller = render(withGrid(target, rows + 1, cols)).squarePx;
            const wider = render(withGrid(target, rows, cols + 1)).squarePx;
            const read = target.targetType === "charuco" ? readCharuco(mod, filled.bundle) : undefined;
            const ok =
                filled.squarePx === squarePx &&
                taller < squarePx &&
                wider < squarePx &&
                (read === undefined || read.ok);
            record(
                `${ok ? "PASS" : "FAIL"} ${label}: ${rows}x${cols} squares of ${filled.squarePx}px (smallest board ${squarePx}px), ` +
                    `+1 row ${taller}px, +1 col ${wider}px${read ? `, ${read.detail}` : ""}`,
                ok,
            );
        } catch (e) {
            record(`FAIL ${label}: threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }
}

async function runHarness(mod: typeof CalibTargetsModule, ringgridMod: typeof RinggridModule): Promise<boolean> {
    const { defaultCircles } = await import("../src/components/targetgen/reducer.ts");
    const cases = buildCases(defaultCircles);

    let anyProblem = false;
    const summary: string[] = [];
    const record = (line: string, ok: boolean) => {
        console.log(line);
        summary.push(line);
        if (!ok) anyProblem = true;
    };

    // ── Part A — every configuration renders, at the right page size ───────
    console.log(`--- Part A: render + page-size check (${cases.length} cases) ---\n`);

    for (const c of cases) {
        try {
            const doc = toPrintableDocument(c.target, c.page);
            const bundle = mod.render_target_bundle_json(doc) as GeneratedBundle;

            const missing: string[] = [];
            if (!bundle.svg_text) missing.push("svg_text");
            if (!bundle.dxf_text) missing.push("dxf_text");
            if (!bundle.json_text) missing.push("json_text");
            if (!(bundle.png_bytes?.length > 0)) missing.push("png_bytes");
            if (missing.length > 0) {
                record(`FAIL ${c.name}: empty output channel(s): ${missing.join(", ")}`, false);
                continue;
            }

            const svgDims = parsePageDims(bundle.svg_text);
            const expectedDims = resolvePageDimensions(c.page);
            const dimsOk = svgDims.widthMm === expectedDims.widthMm && svgDims.heightMm === expectedDims.heightMm;
            if (!dimsOk) {
                record(
                    `FAIL ${c.name}: page size ${svgDims.widthMm}x${svgDims.heightMm}mm != expected ${expectedDims.widthMm}x${expectedDims.heightMm}mm`,
                    false,
                );
                continue;
            }

            let insetOk = true;
            let insetNote = "";
            const innerSquareRel = "innerSquareRel" in c.target.config ? c.target.config.innerSquareRel : undefined;
            if (typeof innerSquareRel === "number" && innerSquareRel > 0) {
                const zeroTarget = { ...c.target, config: { ...c.target.config, innerSquareRel: 0 } } as TargetConfig;
                const zeroDoc = toPrintableDocument(zeroTarget, c.page);
                const zeroBundle = mod.render_target_bundle_json(zeroDoc) as GeneratedBundle;
                const withInset = countRects(bundle.svg_text);
                const withoutInset = countRects(zeroBundle.svg_text);
                insetOk = withInset > withoutInset;
                insetNote = `, inset rects ${withInset} > ${withoutInset}: ${insetOk}`;
                if (!insetOk) {
                    record(
                        `FAIL ${c.name}: inner_square_rel=${innerSquareRel} did not add <rect> elements (${withInset} vs ${withoutInset})`,
                        false,
                    );
                    continue;
                }
            }

            let diameterNote = "";
            if (c.target.targetType === "markerboard") {
                const cfg = c.target.config;
                const expectedR = (cfg.circleDiameterRel * cfg.squareSizeMm) / 2;
                const radii = parsePrimitives(bundle.svg_text)
                    .filter((p) => p.kind === "circle")
                    .map((p) => p.r);
                const radiiOk = radii.length === 3 && radii.every((r) => Math.abs(r - expectedR) < 1e-3);
                if (!radiiOk) {
                    record(
                        `FAIL ${c.name}: printed disk radii [${radii.join(",")}] != circleDiameterRel*squareSizeMm/2 = ${expectedR}`,
                        false,
                    );
                    continue;
                }
                diameterNote = `, disk r=${expectedR}mm`;
            }

            let poleNote = "";
            if (c.target.targetType === "puzzlepole") {
                const cfg: PuzzlepoleConfig = c.target.config;
                const problems = checkPuzzlepoleBundle(cfg, bundle);
                if (problems.length > 0) {
                    record(`FAIL ${c.name}: ${problems.join("; ")}`, false);
                    continue;
                }
                const { widthMm, heightMm } = puzzlepoleBoardSizeMm(cfg);
                poleNote = `, strip ${widthMm}x${heightMm}mm = ${cfg.axialSquares} cols x (${cfg.circumferenceSquares}+2) rows x ${cfg.squareSizeMm}mm, DXF/PNG/JSON ok`;
            }

            // The optional master-pattern offset must change the printed code, not just the JSON.
            let offsetNote = "";
            if (c.target.targetType === "puzzleboard" || c.target.targetType === "puzzlepole") {
                const cfg = c.target.config;
                if (c.target.targetType === "puzzleboard") {
                    const problems = checkPuzzleboardBundle(c.target.config, bundle);
                    if (problems.length > 0) {
                        record(`FAIL ${c.name}: ${problems.join("; ")}`, false);
                        continue;
                    }
                }
                const atZero =
                    c.target.targetType === "puzzleboard"
                        ? { ...c.target.config, originRow: 0, originCol: 0 }
                        : { ...c.target.config, axialStartCol: 0 };
                const offset =
                    c.target.targetType === "puzzleboard"
                        ? c.target.config.originRow + c.target.config.originCol
                        : c.target.config.axialStartCol;
                if (offset > 0) {
                    const zeroBundle = mod.render_target_bundle_json(
                        toPrintableDocument(
                            { targetType: c.target.targetType, config: atZero } as TargetConfig,
                            c.page,
                        ),
                    ) as GeneratedBundle;
                    if (zeroBundle.svg_text === bundle.svg_text) {
                        record(
                            `FAIL ${c.name}: a master-pattern offset of ${offset} printed the same code as 0`,
                            false,
                        );
                        continue;
                    }
                    offsetNote = `, offset ${offset} changes the printed code, dots ${cfg.dotDiameterRel} of a square`;
                }
            }

            record(
                `PASS ${c.name}: renders at ${svgDims.widthMm}x${svgDims.heightMm}mm${insetNote}${diameterNote}${poleNote}${offsetNote}`,
                true,
            );
        } catch (e) {
            record(`FAIL ${c.name}: render threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }

    // ── Part B — round trip: render, rasterise, detect ─────────────────────
    console.log(`\n--- Part B: generation -> detection round trip (${ROUNDTRIP_DPI} DPI) ---\n`);

    for (const c of cases) {
        // No editor detector exists for PuzzlePole (generator only); its strip
        // geometry and output channels are asserted in Part A and Part F.
        if (c.target.targetType === "puzzlepole") continue;
        try {
            const doc = toPrintableDocument(c.target, c.page);
            const bundle = mod.render_target_bundle_json(doc) as GeneratedBundle;
            const { width, height, gray } = rasterizeGray(bundle.svg_text, ROUNDTRIP_DPI);
            const chessCfg = mod.default_chess_config();

            if (c.target.targetType === "chessboard") {
                const cfg: ChessboardConfig = c.target.config;
                const params = deepMerge(mod.default_chessboard_params(), {
                    expected_rows: cfg.innerRows,
                    expected_cols: cfg.innerCols,
                });
                const result = mod.detect_chessboard(width, height, gray, chessCfg, params) as {
                    corners: unknown[];
                } | null;
                const expected = cfg.innerRows * cfg.innerCols;
                const got = result?.corners?.length ?? 0;
                record(
                    `${got === expected ? "PASS" : "FAIL"} ${c.name}: corners=${got} expected=${expected}`,
                    got === expected,
                );
            } else if (c.target.targetType === "charuco") {
                const cfg: CharucoConfig = c.target.config;
                const params = mod.default_charuco_params(cfg.rows, cfg.cols, cfg.markerSizeRel, cfg.dictionary) as {
                    board: { border_bits: number };
                };
                // calib-targets 0.18 has no scan block: the detector reads the border ring from the board.
                params.board.border_bits = cfg.borderBits;
                const result = mod.detect_charuco(width, height, gray, chessCfg, params) as {
                    corners: unknown[];
                    markers: { id: number; rotation: number }[];
                } | null;

                const expectedCorners = (cfg.rows - 1) * (cfg.cols - 1);
                const gotCorners = result?.corners?.length ?? 0;
                const markers = result?.markers ?? [];
                const dictSize = dictionarySize(cfg.dictionary);
                const badRotations = markers.filter((m) => m.rotation !== 0);
                const ids = markers.map((m) => m.id);
                const uniqueIds = new Set(ids);
                const idsInRange = ids.every((id) => id >= 0 && id < dictSize);

                // Corner COMPLETENESS is a property of the detector, not of the
                // geometry this harness is here to check, and the two are worth
                // keeping apart. On a hard-edged synthetic render the ChESS
                // response at a board-boundary corner is weak enough to fall
                // under threshold: measured 34/35 on DICT_6X6 6x8 and 23/24 on
                // DICT_5X5 5x7, and anti-aliasing makes it worse, not better
                // (31/35 at 3x3 supersampling) — so it is not a rasteriser
                // artifact and not something generation can fix.
                //
                // What generation *does* control is asserted exactly below:
                // every marker upright, ids unique and inside the dictionary.
                // Those are the assertions that catch the bug class this file
                // exists for — a 180deg-rotated marker decodes cleanly as a
                // different id, so `rotation === 0` is the sharp test and a
                // corner count would pass either way.
                const cornerFloor = Math.floor(0.9 * expectedCorners);
                let ok = gotCorners >= cornerFloor;
                ok = ok && markers.length >= 1;
                ok = ok && badRotations.length === 0;
                ok = ok && uniqueIds.size === ids.length;
                ok = ok && idsInRange;

                record(
                    `${ok ? "PASS" : "FAIL"} ${c.name}: corners=${gotCorners} expected=${expectedCorners}, ` +
                        `(floor ${cornerFloor}), markers=${markers.length} ` +
                        `(rotations=${[...new Set(markers.map((m) => m.rotation))]}), ` +
                        `ids=[${ids.join(",")}] unique=${uniqueIds.size === ids.length} inRange(0..${dictSize})=${idsInRange}`,
                    ok,
                );
            } else if (c.target.targetType === "markerboard") {
                const cfg: MarkerBoardConfig = c.target.config;
                const params = mod.default_marker_board_params() as {
                    board: { rows: number; cols: number; circles: unknown[]; circle_diameter_rel: number };
                };
                params.board = {
                    rows: cfg.innerRows,
                    cols: cfg.innerCols,
                    circles: cfg.circles.map((circ) => toDetectorCircle(circ, true)),
                    // Since calib-targets 0.15 every circle-scorer radius is
                    // relative to the board's printed disk diameter.
                    circle_diameter_rel: cfg.circleDiameterRel,
                };
                const raw = mod.diagnose_marker_board(width, height, gray, chessCfg, params);
                const diag = unwrapMaps(raw) as {
                    result?: { corners: unknown[]; alignment?: { matrix: number[][] } } | null;
                    diagnostics: {
                        circle_candidates: unknown[];
                        circle_matches: unknown[];
                        alignment_inliers: number;
                        alignment_ambiguous: boolean;
                    };
                };

                const expectedCorners = cfg.innerRows * cfg.innerCols;
                const gotCorners = diag.result?.corners?.length ?? 0;
                const matrix = diag.result?.alignment?.matrix;
                const isIdentity =
                    JSON.stringify(matrix) ===
                    JSON.stringify([
                        [1, 0],
                        [0, 1],
                    ]);
                const candidates = diag.diagnostics?.circle_candidates?.length ?? 0;
                const matches = diag.diagnostics?.circle_matches?.length ?? 0;

                const inliers = diag.diagnostics?.alignment_inliers;
                const ambiguous = diag.diagnostics?.alignment_ambiguous;
                const ok =
                    diag.result != null &&
                    gotCorners === expectedCorners &&
                    candidates === 3 &&
                    matches === 3 &&
                    isIdentity &&
                    inliers === 3 &&
                    ambiguous === false;
                const detail =
                    `corners=${gotCorners} expected=${expectedCorners}, ` +
                    `circle_candidates=${candidates} circle_matches=${matches} alignment_inliers=${inliers} ambiguous=${ambiguous}, ` +
                    `alignment=${JSON.stringify(matrix)} identity=${isIdentity}`;

                if (c.knownIssue) {
                    if (ok) {
                        record(
                            `FAIL ${c.name}: ${detail}\n` +
                                `     This case is marked as a known issue, but it now PASSES. The upstream ` +
                                `behaviour changed — delete the knownIssue note and let the assertion stand.\n` +
                                `     Known issue was: ${c.knownIssue}`,
                            false,
                        );
                    } else {
                        record(`XFAIL ${c.name}: ${detail}\n     Known issue: ${c.knownIssue}`, true);
                    }
                } else {
                    record(`${ok ? "PASS" : "FAIL"} ${c.name}: ${detail}`, ok);
                }
            } else if (c.target.targetType === "puzzleboard") {
                const cfg: PuzzleboardConfig = c.target.config;
                const params = mod.default_puzzleboard_params(cfg.rows, cfg.cols);
                const result = mod.detect_puzzleboard(width, height, gray, chessCfg, params) as {
                    decode: {
                        bit_error_rate: number;
                        edges_matched: number;
                        edges_observed: number;
                        master_origin_row: number;
                        master_origin_col: number;
                    };
                } | null;
                const decode = result?.decode;
                // The detector reports the master-pattern position of the first interior corner, one
                // square in from the board's own origin — so the configured origin shifts it 1:1.
                const originOk =
                    decode?.master_origin_row === cfg.originRow + 1 && decode?.master_origin_col === cfg.originCol + 1;
                const ok =
                    !!decode &&
                    decode.bit_error_rate === 0 &&
                    decode.edges_matched === decode.edges_observed &&
                    originOk;
                record(
                    `${ok ? "PASS" : "FAIL"} ${c.name}: bit_error_rate=${decode?.bit_error_rate} edges_matched=${decode?.edges_matched}/${decode?.edges_observed}, ` +
                        `master_origin=(${decode?.master_origin_row},${decode?.master_origin_col}) expected (${cfg.originRow + 1},${cfg.originCol + 1})`,
                    ok,
                );
            } else {
                const exhaustive: never = c.target;
                throw new Error(`unhandled target type in round trip: ${JSON.stringify(exhaustive)}`);
            }
        } catch (e) {
            record(`FAIL ${c.name}: round trip threw: ${e instanceof Error ? e.message : String(e)}`, false);
        }
    }

    // ── Part C — mutation self-check ────────────────────────────────────────
    //
    // The round-trip assertion above only means something if it can actually
    // notice a broken axis mapping. Reintroduce the marker-board circle-axis
    // transposition bug this migration exists to prevent (see
    // `printableDocument.ts::toMarkerCircleSpec`) on the detector side only —
    // the printed board stays correct — and assert detection notices.
    //
    // Measured against the real module: the mutant still returns a clean
    // 3-of-3 circle match (corners=35, circle_candidates=3, circle_matches=3,
    // alignment_inliers=3) with nothing reporting an error, but
    // `alignment.matrix` becomes non-identity ([[-1,0],[0,-1]] on
    // calib-targets 0.15.1; [[0,1],[1,0]] before) instead of the identity the
    // correctly-transposed circles produce. That is the only signal distinguishing the two, so this
    // assertion is what actually validates Part B's markerboard checks.
    console.log("\n--- Part C: mutation self-check (marker-board circle axes) ---\n");
    try {
        const c = cases.find((k) => k.name === "markerboard/landscape-custom-margin")!;
        const cfg = c.target.config as MarkerBoardConfig;
        const doc = toPrintableDocument(c.target, c.page);
        const bundle = mod.render_target_bundle_json(doc) as GeneratedBundle;
        const { width, height, gray } = rasterizeGray(bundle.svg_text, ROUNDTRIP_DPI);
        const chessCfg = mod.default_chess_config();

        const params = mod.default_marker_board_params() as {
            board: { rows: number; cols: number; circles: unknown[] };
        };
        params.board = {
            rows: cfg.innerRows,
            cols: cfg.innerCols,
            // Untransposed: reintroduces the axis-swap bug on purpose.
            circles: cfg.circles.map((circ) => toDetectorCircle(circ, false)),
        };
        const raw = mod.diagnose_marker_board(width, height, gray, chessCfg, params);
        const diag = unwrapMaps(raw) as {
            result?: { corners: unknown[]; alignment?: { matrix: number[][] } } | null;
            diagnostics: { circle_candidates: unknown[]; circle_matches: unknown[]; alignment_inliers: number };
        };

        const gotCorners = diag.result?.corners?.length ?? 0;
        const matrix = diag.result?.alignment?.matrix;
        const isIdentity =
            JSON.stringify(matrix) ===
            JSON.stringify([
                [1, 0],
                [0, 1],
            ]);
        const candidates = diag.diagnostics?.circle_candidates?.length ?? 0;
        const matches = diag.diagnostics?.circle_matches?.length ?? 0;
        const inliers = diag.diagnostics?.alignment_inliers ?? 0;

        console.log(
            `mutant: corners=${gotCorners} alignment=${JSON.stringify(matrix)} ` +
                `circle_candidates=${candidates} circle_matches=${matches} alignment_inliers=${inliers}`,
        );

        if (isIdentity) {
            record(
                "FAIL mutation self-check: the untransposed mutant still produced the identity alignment matrix — " +
                    "the round-trip assertion in Part B has no teeth, because this is the only signal distinguishing " +
                    "a correct axis mapping from a broken one.",
                false,
            );
        } else {
            record(
                `PASS mutation self-check: the untransposed mutant is caught — alignment ${JSON.stringify(matrix)} != identity, ` +
                    `while corners/circle_candidates/circle_matches/alignment_inliers all still look clean (${gotCorners}/${candidates}/${matches}/${inliers}). ` +
                    "The round-trip assertion does distinguish a correct axis mapping from the bug this migration fixed.",
                true,
            );
        }
    } catch (e) {
        record(`FAIL mutation self-check: errored: ${e instanceof Error ? e.message : String(e)}`, false);
    }

    // ── Part E — ambiguous marker-board orientation ─────────────────────────
    //
    // calib-targets 0.15 resolves the board frame by hypothesis-and-verify over
    // the four rotations. When a second frame explains the circles as well as
    // the best one it returns NO result (`result` undefined, corners withheld)
    // and sets `diagnostics.alignment_ambiguous`. Build that case for real (all
    // three expected circles white, so no circle breaks the rotational
    // symmetry), assert the library really behaves that way, and assert the
    // worker's adapter turns it into a loud, readable error instead of the
    // "nothing detected" empty result it would otherwise collapse into.
    console.log("\n--- Part E: ambiguous marker-board orientation is surfaced ---\n");
    try {
        const c = cases.find((k) => k.name === "markerboard/basic-a4")!;
        const cfg = c.target.config as MarkerBoardConfig;
        const bundle = mod.render_target_bundle_json(toPrintableDocument(c.target, c.page)) as GeneratedBundle;
        const { width, height, gray } = rasterizeGray(bundle.svg_text, ROUNDTRIP_DPI);
        const params = mod.default_marker_board_params() as {
            board: { rows: number; cols: number; circles: unknown[] };
        };
        params.board = {
            rows: cfg.innerRows,
            cols: cfg.innerCols,
            circles: [
                { cell: { i: 2, j: 2 }, polarity: "white" },
                { cell: { i: 5, j: 3 }, polarity: "white" },
                { cell: { i: 3, j: 2 }, polarity: "black" },
            ],
        };
        const raw = unwrapMaps(
            mod.diagnose_marker_board(width, height, gray, mod.default_chess_config(), params),
        ) as MarkerBoardDiagnosis;
        const ambiguous = raw.diagnostics?.alignment_ambiguous === true;
        const noResult = raw.result == null;
        let message = "";
        try {
            adaptMarkerBoardDiagnosis(raw);
        } catch (e) {
            message = e instanceof Error ? e.message : String(e);
        }
        const ok = ambiguous && noResult && /Marker board orientation is ambiguous/.test(message);
        record(
            `${ok ? "PASS" : "FAIL"} markerboard/ambiguous-orientation: alignment_ambiguous=${ambiguous} result==null:${noResult} ` +
                `inliers=${raw.diagnostics?.alignment_inliers} runner_up=${raw.diagnostics?.alignment_runner_up_inliers}; worker error: "${message}"`,
            ok,
        );
    } catch (e) {
        record(`FAIL markerboard/ambiguous-orientation: errored: ${e instanceof Error ? e.message : String(e)}`, false);
    }

    // ── Part F — PuzzlePole periods and invalid configs ─────────────────────
    //
    // `puzzlepole_periods()` is the library's own table of strips that close
    // seamlessly. Assert that every entry really renders, that the app's
    // default and test strips sit on the table, and that an unsupported period is
    // rejected twice over: by the library (it throws) and by the app's own
    // validation rules with a readable message.
    console.log("\n--- Part F: PuzzlePole periods + invalid config ---\n");
    try {
        const periods = mod.puzzlepole_periods() as PuzzlepolePeriod[];
        const shapeOk =
            Array.isArray(periods) &&
            periods.length > 0 &&
            periods.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger));
        let rendered = 0;
        const failures: string[] = [];
        for (const [circumferenceSquares, startRow] of periods) {
            try {
                const cfg: PuzzlepoleConfig = {
                    ...DEFAULT_PUZZLEPOLE,
                    circumferenceSquares,
                    startRow,
                    axialSquares: 6,
                    squareSizeMm: 5,
                };
                const doc = toPrintableDocument(
                    { targetType: "puzzlepole", config: cfg },
                    page({ sizeKind: "custom", customWidthMm: 200, customHeightMm: 300 }),
                );
                const bundle = mod.render_target_bundle_json(doc) as GeneratedBundle;
                const problems = checkPuzzlepoleBundle(cfg, bundle);
                if (problems.length) failures.push(`${circumferenceSquares}@${startRow}: ${problems.join(", ")}`);
                else rendered++;
            } catch (e) {
                failures.push(`${circumferenceSquares}@${startRow}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        record(
            `${shapeOk && failures.length === 0 ? "PASS" : "FAIL"} puzzlepole/all-periods-render: ${rendered}/${periods.length} ` +
                `(circumferences ${[...new Set(periods.map((p) => p[0]))].join(",")})${failures.length ? `\n     ${failures.join("\n     ")}` : ""}`,
            shapeOk && failures.length === 0,
        );

        const configs = [DEFAULT_PUZZLEPOLE, ...PUZZLEPOLE_CASES.map(({ config }) => config)];
        const offTable = configs.flatMap((cfg) => puzzlepoleConfigErrors(cfg, periods));
        record(
            `${offTable.length === 0 ? "PASS" : "FAIL"} puzzlepole/defaults-on-table: default + ${PUZZLEPOLE_CASES.length} test strips are supported periods` +
                (offTable.length ? `: ${offTable.join(" | ")}` : ""),
            offTable.length === 0,
        );

        const bad: PuzzlepoleConfig = { ...DEFAULT_PUZZLEPOLE, circumferenceSquares: 25 };
        let libraryError = "";
        try {
            mod.render_target_bundle_json(toPrintableDocument({ targetType: "puzzlepole", config: bad }, page()));
        } catch (e) {
            libraryError = e instanceof Error ? e.message : String(e);
        }
        const appErrors = puzzlepoleConfigErrors(bad, periods);
        const rejectedOk =
            libraryError !== "" &&
            appErrors.length === 1 &&
            /25 squares around the circumference is not a PuzzlePole period/.test(appErrors[0]) &&
            /Supported: 12, 18, 24/.test(appErrors[0]);
        record(
            `${rejectedOk ? "PASS" : "FAIL"} puzzlepole/invalid-period-rejected: library throws "${libraryError}"; app validation: "${appErrors[0]}"`,
            rejectedOk,
        );
    } catch (e) {
        record(`FAIL puzzlepole/periods: errored: ${e instanceof Error ? e.message : String(e)}`, false);
    }

    // ── inner_square_rel bounds check ───────────────────────────────────────
    //
    // Pins that `inner_square_rel` is a live, validated field rather than one
    // silently dropped by the WASM boundary — a failure mode this library
    // family (serde-derived optional f64 fields) is prone to.
    console.log("\n--- inner_square_rel bounds check ---\n");
    try {
        mod.render_target_bundle_json({
            schema_version: 1,
            target: { kind: "chessboard", inner_rows: 4, inner_cols: 4, square_size_mm: 20, inner_square_rel: 1.0 },
            page: { size: { kind: "a4" }, orientation: "portrait", margin_mm: 10 },
            render: { debug_annotations: false, png_dpi: 150 },
        });
        record(
            "FAIL: render_target_bundle_json accepted inner_square_rel=1.0 (documented range is [0,1)) — the field may be silently ignored",
            false,
        );
    } catch (e) {
        record(`PASS: render_target_bundle_json rejected inner_square_rel=1.0 as expected: ${String(e)}`, true);
    }

    // ── Part D — ring grid: render -> rasterise(PNG) -> detect round trip ──
    //
    // Ring grid renders through @vitavision/ringgrid, a different WASM
    // module with a different target schema than calib-targets — it has no
    // `PrintableTargetDocument` representation, so it can't join the `Case`
    // matrix above. Each variant of the generator (lattice x marking, a sparse
    // code period, the extended codebook) is built by the worker's own
    // `buildRinggridTarget`, rendered through ringgrid's own SVG/PNG pair and read
    // back by its own detector.
    console.log("\n--- Part D: ring grid generation -> detection round trip ---\n");
    await runRinggridRoundTrips(ringgridMod, record);
    await runRinggridPageChecks(ringgridMod, record);
    runDictionaryChecks(mod, record);

    await runScreenRoundTrip(mod, ringgridMod, record);

    console.log("\n=== Summary ===");
    for (const line of summary) console.log(line);

    return !anyProblem;
}

async function main() {
    // Keep the event loop alive while the WASM modules initialise. Under bun
    // 1.4.2 the dynamic `import()` of the wasm-bindgen glue is not counted as a
    // pending handle, so a bare run intermittently exits with status 0 and NO
    // output before it gets past `mod.default()`. The timer is cleared in
    // `finally`.
    const keepAlive = setInterval(() => {}, 1 << 30);
    try {
        await runMain();
    } finally {
        clearInterval(keepAlive);
    }
}

async function runMain() {
    const mod = await import("@vitavision/calib-targets");
    await mod.default();

    const ringgridMod = await import("@vitavision/ringgrid");
    await ringgridMod.default();

    const ok = await runHarness(mod, ringgridMod);

    if (!ok) {
        console.log(
            "\nFAIL: one or more cases failed. This is a real disagreement between what " +
                "toPrintableDocument/render_target_bundle_json rendered and what the library's own detectors read back " +
                "(or a genuine WASM schema regression) — report it, do not adjust the expectation to hide it.",
        );
        process.exit(1);
    }

    console.log(
        "\nPASS: every case renders at the right page size and round-trips through the library's own detectors.",
    );
}

main().catch((e) => {
    console.error("\nFAIL:", e instanceof Error ? e.message : String(e));
    process.exit(1);
});
