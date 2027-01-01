import { describe, expect, it } from "vitest";
import type { Box } from "../graph/edgeGeometry.ts";
import { narrativeLoaders } from "../../generated/narrative-loaders.ts";
import {
    CARD_W,
    LEGIBLE_PX,
    MIN_LEGIBLE_SCALE,
    TITLE_FONT,
    arrangeLens,
    lensRows,
    type NarrativeMap,
} from "./arrangeLens.ts";

/** The map's canvas on a 1440 × 900 screen. */
const CANVAS = { w: 840, h: 702 };
const lens = (coords: Record<string, [number, number]>, id = "overview") => ({ id, title: id, coords });

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function overlaps(map: NarrativeMap): number {
    const labels = map.edges.flatMap(({ label }) =>
        label ? [{ x: label.x - label.w / 2, y: label.y - label.h / 2, w: label.w, h: label.h }] : [],
    );
    const boxes = [...Object.values(map.cards), ...labels];
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => overlap(a, b))).length;
}

/** Reading order: lines from top to bottom, each from left to right. */
const reading = (map: NarrativeMap, ids: string[]) =>
    [...ids].sort((a, b) => map.cards[a]!.y - map.cards[b]!.y || map.cards[a]!.x - map.cards[b]!.x);

describe("lensRows", () => {
    it("joins rows nudged by less than a card, and orders each from left to right", () => {
        const rows = lensRows({ a: [2, 0], b: [0, 0.3], c: [1, 1] });
        expect(rows.map((row) => row.map((s) => s.id))).toEqual([["b", "a"], ["c"]]);
    });
});

describe("arrangeLens", () => {
    it("closes up the empty columns of a sparse row", () => {
        const map = arrangeLens(lens({ a: [0, 0], b: [40, 0] }), [{ from: "a", to: "b" }], CANVAS);
        expect(map.cards.b!.x - map.cards.a!.x).toBeLessThan(3 * CARD_W);
        expect(map.scale).toBeGreaterThan(1);
    });

    it("wraps a row too long for the canvas and keeps its order", () => {
        const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
        const coords = Object.fromEntries(ids.map((id, i) => [id, [i * 1.3, 0] as [number, number]]));
        const links = ids.slice(1).map((to, i) => ({ from: ids[i]!, to }));
        const map = arrangeLens(lens(coords), links, CANVAS);
        expect(new Set(Object.values(map.cards).map((c) => c.y)).size).toBeGreaterThan(1);
        expect(reading(map, ids)).toEqual(ids);
        expect(map.scale * TITLE_FONT).toBeGreaterThanOrEqual(LEGIBLE_PX);
    });

    it("cuts a timeline into periods, the earlier to the left", () => {
        const map = arrangeLens(lens({ a: [0, 0], b: [1, 1], c: [9, 0], d: [10, 1] }, "timeline"), [], CANVAS);
        expect(map.periods.length).toBeGreaterThan(1);
        expect(map.cards.a!.x).toBeLessThan(map.cards.d!.x);
        expect(map.periods[0]!.to).toBeLessThan(map.periods.at(-1)!.from);
    });

    it("stays legible and grows taller when the canvas is too small", () => {
        const coords = Object.fromEntries(
            Array.from({ length: 24 }, (_, i) => [`s${i}`, [i % 6, Math.floor(i / 6)] as [number, number]]),
        );
        const map = arrangeLens(lens(coords), [], { w: 500, h: 420 });
        expect(map.scale).toBeLessThan(MIN_LEGIBLE_SCALE);
        expect(map.width * MIN_LEGIBLE_SCALE).toBeLessThanOrEqual(500);
        expect(overlaps(map)).toBe(0);
    });

    it("returns an empty map for a lens without stops", () => {
        expect(arrangeLens(lens({}), [], CANVAS).cards).toEqual({});
    });
});

// Every published narrative: a new one that does not fit is found here.
describe.each(Object.entries(narrativeLoaders))("%s", (_slug, load) => {
    it("is legible as a whole in every lens at 1440 px, with its rows in order and nothing covered", async () => {
        const { narrative } = await load();
        for (const each of narrative.lenses) {
            const map = arrangeLens(each, narrative.edges, CANVAS);
            const where = `lens ${each.id}`;
            expect(Object.keys(map.cards).sort(), where).toEqual(Object.keys(each.coords).sort());
            expect(map.scale * TITLE_FONT, where).toBeGreaterThanOrEqual(LEGIBLE_PX - 0.01);
            expect(overlaps(map), where).toBe(0);
            if (each.id === "timeline") continue;
            for (const row of lensRows(each.coords)) {
                const ids = row.map((s) => s.id);
                expect(reading(map, ids), where).toEqual(ids);
            }
        }
    });
});
