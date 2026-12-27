/**
 * The app's `RingGridConfig` / `PageConfig` (see `./types`) as the inputs of
 * `@vitavision/ringgrid`: the render options (`TargetRenderOptions`) consumed by
 * `render_target_bundle_json(target_json, options_json)` and
 * `target_page_size_mm(target_json, options_json)`, and the whole-number checks that
 * guard the target constructors.
 *
 * The TARGET SPEC itself is not built here. The library owns it: the worker calls
 * `coded_hex_target_json` / `coded_rect_target_json` / `plain_hex_target_json` /
 * `plain_rect_target_json` (see `buildRinggridTarget` in
 * `src/lib/wasm/worker/ringgrid.ts`), which validate the geometry and derive what the
 * app must not guess, such as the origin-dot radius. Nothing in the app draws or measures a
 * ring grid.
 *
 * This module is pure and dependency-free — it does not import the WASM package, so it can
 * be unit-tested and used from the harness (`scripts/test-target-generators.ts`) without
 * paying WASM init cost.
 *
 * The shapes below were verified against the real module by calling it and reading the
 * results, not inferred from field names or the `.d.ts`'s prose. In particular:
 *
 *   - `render_target_bundle_json` and `target_page_size_mm` both take TWO
 *     JSON STRING arguments (`target_json`, `options_json`) — unlike
 *     `@vitavision/calib-targets`'s single-object `render_target_bundle_json`.
 *     They use a different WASM module entirely (`getRinggridModule()`, not
 *     `getCalibModule()`), so the two families are not interchangeable.
 *   - The render-options schema is strict (`serde(deny_unknown_fields)`):
 *     passing an unrecognised top-level key throws `unknown field ...`. Only
 *     `page`, `include_scale_bar`, `png_dpi` are accepted.
 *   - `include_scale_bar` defaults to `true` on the library side. The app
 *     draws its own scale line (`svg/scaleLine.ts`), so every options object
 *     built here passes `include_scale_bar: false` to avoid a doubled bar.
 *   - `page.size.kind: "fit_content"` returns a SQUARE page sized
 *     `max(boardW, boardH) + 2 * margin_mm` on both axes — verified on wide,
 *     tall and square boards. That square is the library's real printed
 *     footprint for a ring grid.
 *   - The constructors take counts as unsigned integers: a fractional `rows` is truncated
 *     silently and a negative one traps the WASM module ("unreachable"), so counts are
 *     checked before the call (`ringgridCountErrors`). Everything else — marker overlap,
 *     a code band that does not fit, too few cells for the origin dots, more coded cells
 *     than the codebook holds — is rejected by the library with a readable message.
 */

import type { RingGridConfig, PageConfig } from "./types";

// ── coding ───────────────────────────────────────────────────────────────────

/** The marker choice the forms offer. A sparse grid is a coded one whose `codePeriod` is above 1. */
export type RingGridCoding = "coded" | "sparse" | "plain";

export const RINGGRID_CODING_OPTIONS: { value: RingGridCoding; label: string }[] = [
    { value: "coded", label: "Coded" },
    { value: "sparse", label: "Sparse" },
    { value: "plain", label: "Plain" },
];

/** The period "Sparse" starts from. */
export const SPARSE_CODE_PERIOD = 3;

export function ringgridCoding(c: Pick<RingGridConfig, "marking" | "codePeriod">): RingGridCoding {
    if (c.marking === "plain") return "plain";
    return c.codePeriod > 1 ? "sparse" : "coded";
}

/** The config fields that make a grid with `codePeriod` coded, sparse or plain. */
export function ringgridCodingFields(
    coding: RingGridCoding,
    codePeriod: number,
): Pick<RingGridConfig, "marking" | "codePeriod"> {
    switch (coding) {
        case "coded":
            return { marking: "coded", codePeriod: 1 };
        case "sparse":
            return { marking: "coded", codePeriod: codePeriod > 1 ? codePeriod : SPARSE_CODE_PERIOD };
        case "plain":
            return { marking: "plain", codePeriod };
    }
}

/**
 * Counts the constructors take as unsigned integers, checked before the call because the
 * library would truncate or trap on them rather than report. Empty when fine.
 */
export function ringgridCountErrors(c: RingGridConfig): string[] {
    const errors: string[] = [];
    const counts: [string, number][] = [
        ["Rows", c.rows],
        [c.lattice === "hex" ? "Long row cols" : "Cols", c.lattice === "hex" ? c.longRowCols : c.cols],
    ];
    if (c.marking === "coded") counts.push(["Code every", c.codePeriod]);
    for (const [label, n] of counts) {
        if (!Number.isInteger(n) || n < 1) errors.push(`${label} must be a whole number, 1 or more.`);
    }
    return errors;
}

// ── Render-options schema ────────────────────────────────────────────────────

export type RinggridPageSizeKind = "fit_content" | "a4" | "letter" | "custom";

export interface RinggridPageSize {
    kind: RinggridPageSizeKind;
    width_mm?: number;
    height_mm?: number;
}

export interface RinggridPageSpec {
    size: RinggridPageSize;
    orientation: "portrait" | "landscape";
    margin_mm: number;
}

export interface RinggridRenderOptions {
    page: RinggridPageSpec;
    include_scale_bar: boolean;
    png_dpi: number;
}

// ── mapping ──────────────────────────────────────────────────────────────────

export function toRinggridRenderOptions(page: PageConfig): RinggridRenderOptions {
    let size: RinggridPageSize;
    switch (page.sizeKind) {
        case "a4":
            size = { kind: "a4" };
            break;
        case "letter":
            size = { kind: "letter" };
            break;
        case "custom":
            // Pass the UNSWAPPED custom width/height, same convention as
            // `printableDocument.ts::toPageSpec` — the library applies the
            // landscape swap itself (verified above), so swapping here too
            // would double-apply it for a custom landscape page.
            size = { kind: "custom", width_mm: page.customWidthMm, height_mm: page.customHeightMm };
            break;
    }
    return {
        page: {
            size,
            orientation: page.orientation,
            margin_mm: page.marginMm,
        },
        // The app always draws its own scale line overlay — never the
        // library's — so this is unconditionally false regardless of
        // `page.showScaleLine` (that flag controls the app's own overlay in
        // `svg/index.ts` / `dxf/index.ts`).
        include_scale_bar: false,
        png_dpi: page.pngDpi,
    };
}

/**
 * Render options for asking the library a ring-grid target's true printed
 * footprint, independent of the app's page settings — used by the
 * board-dimension validation/preview path (`validation.ts`,
 * `TargetPreview.tsx`), not by the print/export path.
 *
 * `fit_content` with `margin_mm: 0` returns the bare board bounding square
 * (`max(boardW, boardH)`, no page padding) — the direct replacement for the
 * deleted TS fork's `markerBounds` + `markerOuterDrawRadius` bounding-box
 * math. `include_scale_bar` and `png_dpi` don't affect the returned size (verified
 * against the real module) but are set explicitly for schema clarity.
 */
export function toRinggridBoardSizeOptions(): RinggridRenderOptions {
    return {
        page: { size: { kind: "fit_content" }, orientation: "portrait", margin_mm: 0 },
        include_scale_bar: false,
        png_dpi: 300,
    };
}
