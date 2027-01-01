import { describe, expect, it } from "vitest";
import { ANY_YEAR, formatYearRange, inYears, parseYears } from "./yearRange.ts";

describe("year range", () => {
    it("round-trips closed and open ranges", () => {
        for (const raw of ["1995-2005", "1995-", "-2005", ""]) expect(formatYearRange(parseYears(raw))).toBe(raw);
    });

    it("turns a reversed range round and ignores anything else", () => {
        expect(parseYears("2005-1995")).toEqual({ from: 1995, to: 2005 });
        for (const raw of [null, "-", "95-05", "2005", "abc"]) expect(parseYears(raw)).toEqual(ANY_YEAR);
    });

    it("includes both ends", () => {
        const range = { from: 1995, to: 2005 };
        expect([1994, 1995, 2005, 2006].map((y) => inYears(range, y))).toEqual([false, true, true, false]);
        expect(inYears(ANY_YEAR, 1800)).toBe(true);
    });
});
