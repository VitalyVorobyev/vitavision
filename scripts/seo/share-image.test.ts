// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createShareImageRenderer, fitTitle, readTokens, wrapText } from "./share-image.ts";

/** Every character half an em wide. */
const measure = (line: string, size: number) => (line.length * size) / 2;

describe("wrapText", () => {
    it("fills each line before starting the next", () => {
        expect(wrapText("aa bb cc dd", 5, (line) => line.length)).toEqual(["aa bb", "cc dd"]);
    });
});

describe("fitTitle", () => {
    it("keeps the largest size for a short title", () => {
        expect(fitTitle("Harris", measure)).toEqual({ size: 80, lines: ["Harris"] });
    });

    it("shrinks a title until it fits three lines", () => {
        const { size, lines } = fitTitle("word ".repeat(19), measure);
        expect(size).toBeLessThan(80);
        expect(lines).toHaveLength(3);
    });

    it("refuses a title that does not fit at any size", () => {
        expect(() => fitTitle("word ".repeat(60), measure)).toThrow(/does not fit/);
    });
});

describe("readTokens", () => {
    it("reads one rule of the stylesheet", () => {
        const css = "\n:root {\n  --fg: #000;\n}\n\n.dark {\n  --fg: #fff;\n  --line: #222;\n}\n";
        expect(readTokens(css, ".dark")).toEqual({ fg: "#fff", line: "#222" });
    });
});

describe("createShareImageRenderer", () => {
    it("draws a 1200x630 PNG from the installed fonts and tokens", async () => {
        const png = Buffer.from((await createShareImageRenderer())({ title: "π0 & Heikkilä–Silvén", kicker: "Model" }));
        expect(png.toString("latin1", 1, 4)).toBe("PNG");
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    });
});
