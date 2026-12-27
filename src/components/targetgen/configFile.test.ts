import { describe, expect, it } from "vitest";
import { parseConfigFile } from "./configFile";
import { DEFAULT_RINGGRID, INITIAL_STATE } from "./reducer";
import { ringgridCoding } from "./ringgridTarget";

const { page } = INITIAL_STATE;

describe("parseConfigFile", () => {
    it("reads back what the JSON download writes", () => {
        const saved = { target: { targetType: "ringgrid" as const, config: DEFAULT_RINGGRID }, page };
        expect(parseConfigFile(JSON.stringify(saved))).toEqual(saved);
    });

    it("loads a ring grid saved before lattices, plain markers and code periods", () => {
        const old = {
            target: {
                targetType: "ringgrid",
                config: {
                    rows: 9,
                    longRowCols: 8,
                    pitchMm: 10,
                    markerOuterRadiusMm: 6.5,
                    markerInnerRadiusMm: 3,
                    markerRingWidthMm: 1,
                    profile: "baseline",
                },
            },
            page: { sizeKind: "a4", customWidthMm: 210, customHeightMm: 297, orientation: "landscape", marginMm: 10 },
        };
        const loaded = parseConfigFile(JSON.stringify(old));
        expect(loaded?.target.config).toEqual({
            ...old.target.config,
            lattice: "hex",
            marking: "coded",
            cols: DEFAULT_RINGGRID.cols,
            codePeriod: 1,
            originDots: true,
        });
        expect(loaded?.page).toEqual({ ...old.page, pngDpi: 300, showScaleLine: true });
    });

    it("keeps a sparse code saved as a code period", () => {
        const text = JSON.stringify({
            target: { targetType: "ringgrid", config: { ...DEFAULT_RINGGRID, codePeriod: 4 } },
            page,
        });
        const target = parseConfigFile(text)?.target;
        if (target?.targetType !== "ringgrid") throw new Error("expected a ring grid");
        expect(target.config.codePeriod).toBe(4);
        expect(ringgridCoding(target.config)).toBe("sparse");
    });

    it("refuses a file without a target or a page", () => {
        for (const file of [
            {},
            null,
            { target: { targetType: "chessboard" }, page },
            { target: INITIAL_STATE.target },
        ]) {
            expect(parseConfigFile(JSON.stringify(file))).toBeNull();
        }
        expect(() => parseConfigFile("not json")).toThrow();
    });
});
