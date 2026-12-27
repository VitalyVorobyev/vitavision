import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ringgridCoding, ringgridCodingFields, ringgridCountErrors, SPARSE_CODE_PERIOD } from "./ringgridTarget";
import { DEFAULT_RINGGRID, RINGGRID_LATTICE_DEFAULTS } from "./reducer";
import { buildRinggridTarget } from "../../lib/wasm/worker/ringgrid";
import type { RingGridConfig } from "./types";

// The real library, loaded in-process (see dxf/dxf.test.ts for why `initSync`): these tests
// call the same constructors the worker does, so a changed signature or a rejection that
// moved fails here instead of in the browser.
const ringgrid = await import("@vitavision/ringgrid");
ringgrid.initSync({
    module: readFileSync(
        resolve(import.meta.dirname, "../../../node_modules/@vitavision/ringgrid/ringgrid_wasm_bg.wasm"),
    ),
});

interface BuiltSpec {
    lattice: { kind: string; rows: number; cols?: number; long_row_cols?: number; pitch_mm: number };
    coding: { kind: string; ring_width_mm?: number; code_period?: number; codebook_profile?: string };
    fiducials?: { dot_radius_mm: number };
}

const build = (over: Partial<RingGridConfig>): BuiltSpec =>
    JSON.parse(buildRinggridTarget(ringgrid, { ...DEFAULT_RINGGRID, ...over })) as BuiltSpec;

describe("buildRinggridTarget", () => {
    it("builds a coded hex target by default", () => {
        const spec = build({});
        expect(spec.lattice).toEqual({ kind: "hex", rows: 15, long_row_cols: 14, pitch_mm: 8 });
        expect(spec.coding).toEqual({ kind: "coded16", ring_width_mm: 0.8 });
        expect(spec.fiducials).toBeUndefined();
    });

    it("builds a coded rect target and carries code_period only when it is above 1", () => {
        const rect = { ...RINGGRID_LATTICE_DEFAULTS.rect, markerOuterRadiusMm: 5.6 };
        expect(build(rect).lattice).toMatchObject({ kind: "rect", rows: 10, cols: 12, pitch_mm: 14 });
        expect(build(rect).coding.code_period).toBeUndefined();
        expect(build({ ...rect, codePeriod: 3 }).coding.code_period).toBe(3);
    });

    it("builds plain targets, with the library's origin dots only when asked", () => {
        const plainHex = build({ marking: "plain", originDots: true });
        expect(plainHex.coding).toEqual({ kind: "plain" });
        expect(plainHex.fiducials?.dot_radius_mm).toBeGreaterThan(0);
        expect(build({ marking: "plain", originDots: false }).fiducials).toBeUndefined();
        expect(build({ ...RINGGRID_LATTICE_DEFAULTS.rect, marking: "plain" }).lattice.kind).toBe("rect");
    });

    it("sets the extended codebook profile on a coded target", () => {
        expect(build({ profile: "extended" }).coding.codebook_profile).toBe("extended");
        expect(build({ profile: "baseline" }).coding.codebook_profile).toBeUndefined();
        // Same spec as the base profile apart from the profile itself.
        expect(build({ profile: "extended" }).lattice).toEqual(build({}).lattice);
        expect(build({ profile: "extended" }).coding.code_period).toBeUndefined();
        expect(build({ profile: "extended", codePeriod: 3 }).coding.code_period).toBe(3);
    });

    it("counts coded cells against the extended codebook when that profile is chosen", () => {
        // 34 x 38 = 1275 coded cells: past the base codebook's 893, within the extended one's 2180.
        const big = { rows: 34, longRowCols: 38, pitchMm: 3.5, markerOuterRadiusMm: 2.5, markerInnerRadiusMm: 1.1 };
        expect(() => build({ ...big, profile: "baseline" })).toThrow(/embedded codebook holds only 893/);
        expect(build({ ...big, profile: "extended" }).coding.codebook_profile).toBe("extended");
        expect(() => build({ ...big, rows: 80, longRowCols: 80, profile: "extended" })).toThrow(
            /embedded codebook holds only/,
        );
    });

    it("surfaces the library's own rejection of an invalid spec", () => {
        expect(() => build({ ...RINGGRID_LATTICE_DEFAULTS.rect, pitchMm: 8 })).toThrow(
            /ring outer diameter .* must be smaller than minimum center spacing/,
        );
        expect(() => build({ marking: "plain", originDots: true, rows: 2 })).toThrow(
            /too small for an origin-dot triad/,
        );
        expect(() => build({ rows: 60, longRowCols: 60 })).toThrow(/embedded codebook holds only/);
        expect(() => build({ rows: 60, longRowCols: 60, codePeriod: 2 })).not.toThrow();
    });

    it("refuses a count the library would truncate or trap on, before calling it", () => {
        expect(() => build({ rows: -3 })).toThrow(/Rows must be a whole number/);
        expect(() => build({ rows: 2.5 })).toThrow(/Rows must be a whole number/);
    });
});

describe("coded, sparse and plain markers", () => {
    it("reads sparse from a code period above 1", () => {
        expect(ringgridCoding({ marking: "coded", codePeriod: 1 })).toBe("coded");
        expect(ringgridCoding({ marking: "coded", codePeriod: 2 })).toBe("sparse");
        expect(ringgridCoding({ marking: "plain", codePeriod: 5 })).toBe("plain");
    });

    it("sparse starts at the default period and keeps one already set", () => {
        expect(ringgridCodingFields("sparse", 1)).toEqual({ marking: "coded", codePeriod: SPARSE_CODE_PERIOD });
        expect(ringgridCodingFields("sparse", 5)).toEqual({ marking: "coded", codePeriod: 5 });
    });

    it("coded codes every cell; plain keeps the period for a return to sparse", () => {
        expect(ringgridCodingFields("coded", 5)).toEqual({ marking: "coded", codePeriod: 1 });
        expect(ringgridCodingFields("plain", 5)).toEqual({ marking: "plain", codePeriod: 5 });
    });

    it.each(["coded", "sparse", "plain"] as const)("%s survives the round trip", (coding) => {
        expect(ringgridCoding(ringgridCodingFields(coding, 1))).toBe(coding);
    });
});

describe("ringgridCountErrors", () => {
    it("checks the column count of the chosen lattice and the code period of coded markers only", () => {
        expect(ringgridCountErrors(DEFAULT_RINGGRID)).toEqual([]);
        expect(ringgridCountErrors({ ...DEFAULT_RINGGRID, lattice: "rect", cols: 0 })).toEqual([
            "Cols must be a whole number, 1 or more.",
        ]);
        expect(ringgridCountErrors({ ...DEFAULT_RINGGRID, cols: 0 })).toEqual([]);
        expect(ringgridCountErrors({ ...DEFAULT_RINGGRID, codePeriod: 0 })).toHaveLength(1);
        expect(ringgridCountErrors({ ...DEFAULT_RINGGRID, marking: "plain", codePeriod: 0 })).toEqual([]);
    });
});
