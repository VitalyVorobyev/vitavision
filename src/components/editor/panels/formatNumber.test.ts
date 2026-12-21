import { describe, expect, it } from "vitest";

import { fmtScore } from "./formatNumber";

describe("fmtScore", () => {
    it("keeps a small confidence readable", () => {
        expect(fmtScore(0.03813003)).toBe("0.038");
        expect(fmtScore(0.4009991)).toBe("0.401");
    });

    it("keeps one decimal for a response of 1 or more", () => {
        expect(fmtScore(888.43)).toBe("888.4");
        expect(fmtScore(1)).toBe("1.0");
    });
});
