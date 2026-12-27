import { describe, expect, it } from "vitest";
import { printDownloadBase } from "./downloadNames";
import { DEFAULT_RINGGRID, defaultConfigForType, RINGGRID_LATTICE_DEFAULTS } from "./reducer";
import type { TargetConfig } from "./types";

describe("printDownloadBase", () => {
    it.each([
        ["chessboard", "7x10"],
        ["charuco", "8x11"],
        ["markerboard", "7x10"],
        ["puzzleboard", "7x10"],
        ["puzzlepole", "12x10"],
    ] as const)("names a %s by its size", (targetType, dims) => {
        const target = { targetType, config: defaultConfigForType(targetType) } as TargetConfig;
        expect(printDownloadBase(target)).toBe(`vitavision_${targetType}_${dims}`);
    });

    it("counts a ring grid's columns by its own lattice", () => {
        const name = (config: typeof DEFAULT_RINGGRID) => printDownloadBase({ targetType: "ringgrid", config });
        expect(name(DEFAULT_RINGGRID)).toBe("vitavision_ringgrid_15x14");
        expect(name({ ...DEFAULT_RINGGRID, ...RINGGRID_LATTICE_DEFAULTS.rect })).toBe("vitavision_ringgrid_10x12");
    });
});
