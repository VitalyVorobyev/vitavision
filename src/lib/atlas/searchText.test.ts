import { describe, expect, it } from "vitest";
import { normalizeSearchText, searchHaystack } from "./searchText.ts";

describe("normalizeSearchText", () => {
    it("lowercases and strips diacritics", () => {
        expect(normalizeSearchText("Hervé Jégou")).toBe("herve jegou");
        expect(normalizeSearchText("Piotr DOLLÁR")).toBe("piotr dollar");
    });
});

describe("searchHaystack", () => {
    it("normalizes each field and keeps them apart", () => {
        const haystack = searchHaystack(["Deep Residual", "CVPR"]);
        expect(haystack.includes("deep residual")).toBe(true);
        expect(haystack.includes("cvpr")).toBe(true);
        expect(haystack.includes("residual cvpr")).toBe(false);
    });
});
