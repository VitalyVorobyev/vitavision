import { describe, expect, it } from "vitest";

import { sweepConfigs, sweepOn, withoutSweep, withSweep } from "../sweep";

describe("the stored sweep key", () => {
    const document = { board: { rows: 5 }, chess: {} };

    it("is there only while the sweep is on", () => {
        expect(withSweep(document, true)).toEqual({ ...document, sweep: true });
        expect(withSweep({ ...document, sweep: true }, false)).toEqual(document);
        expect("sweep" in withSweep({ ...document, sweep: true }, false)).toBe(false);
    });

    it("is on only for `true`", () => {
        expect(sweepOn({ sweep: true })).toBe(true);
        for (const config of [{}, { sweep: false }, { sweep: "yes" }]) expect(sweepOn(config)).toBe(false);
    });

    it("is left out of the library's document, whatever it holds", () => {
        expect(withoutSweep(document)).toBe(document);
        expect(withoutSweep({ ...document, sweep: true })).toEqual(document);
        expect(withoutSweep({ ...document, sweep: false })).toEqual(document);
    });
});

describe("sweepConfigs", () => {
    it("puts the user's target and uncertainty into every preset and keeps the rest of it", () => {
        const presets = [
            { board: { rows: 5, cell_size: 1 }, chess: { threshold: 15, uncertainty: "off" }, px_per_square: 60 },
            { board: { rows: 5, cell_size: 1 }, chess: { threshold: 8, uncertainty: "off" }, px_per_square: 40 },
        ];
        const board = { rows: 5, cell_size: 4.8 };
        const uncertainty = { propagated: { noise: "estimate" } };
        const params = { board, chess: { threshold: 99, uncertainty }, px_per_square: 10 };
        expect(sweepConfigs(presets, "board", params)).toEqual([
            { board, chess: { threshold: 15, uncertainty }, px_per_square: 60 },
            { board, chess: { threshold: 8, uncertainty }, px_per_square: 40 },
        ]);
        expect(presets[0]!.board.cell_size).toBe(1);
    });
});
