import { describe, expect, it } from "vitest";
import { atlasFamilies, familyOfPage } from "../../src/generated/families.ts";
import { familiesModule, loadFamilies } from "./families.ts";

describe("families build", () => {
    it("emits the families in order with a page → family lookup", () => {
        const text = familiesModule([{ id: "one", label: "One", domain: "features", pages: ["b", "a"] }]);
        expect(text).toContain('"id": "one"');
        expect(text).toContain('"b": "one",\n  "a": "one"');
    });

    it("has a generated file that matches content/families.yaml", () => {
        const families = loadFamilies();
        expect(atlasFamilies).toEqual(families);
        for (const f of families) for (const slug of f.pages) expect(familyOfPage[slug]).toBe(f.id);
    });
});
