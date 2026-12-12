import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Vite drops an `@import` that follows any other rule (`@source`, `@plugin`, `@theme`, …), silently:
// the build passes and every custom property the imported file defines is gone from the bundle.
describe("src/index.css", () => {
    it("places every @import before the first non-import rule", () => {
        const css = readFileSync(resolve(__dirname, "../index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        // Rule starts only: an `@` inside an import path (`@vitavision/ui`) is not an at-rule.
        const rules = [...css.matchAll(/^[ \t]*(@[a-z-]+|[^\s@{};][^{};]*\{)/gm)].map((m) => m[1]);
        const firstOther = rules.findIndex((rule) => rule !== "@import");
        const lastImport = rules.lastIndexOf("@import");
        expect(lastImport).toBeGreaterThanOrEqual(0);
        expect(firstOther).toBeGreaterThan(lastImport);
    });
});
