import { describe, expect, it } from "vitest";
import { algorithmPages } from "../../generated/content-index";
import { contentGraph } from "../../generated/content-graph";
import { GG, computeLayout, layoutBounds, resolveInitialSlug, type Layout } from "./graphLayout";
import { getNeighbors, groupNeighbors, type NeighborGroup, type NeighborLane } from "./graphNeighbors";

const group = (lane: NeighborLane, count: number): NeighborGroup => ({
    type: "compared_with",
    direction: "out",
    lane,
    neighbors: Array.from({ length: count }, (_, i) => ({
        slug: `${lane}${i}`,
        links: [{ type: "compared_with", direction: "out" }],
    })),
});

function overlaps({ positions, cx, cy }: Layout): number {
    const boxes = [
        { x: cx - GG.centerW / 2, y: cy - GG.centerH / 2, w: GG.centerW, h: GG.centerH },
        ...positions.map(({ x, y }) => ({ x, y, w: GG.nodeW, h: GG.nodeH })),
    ];
    let hits = 0;
    boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) {
            if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) hits += 1;
        }
    });
    return hits;
}

describe("computeLayout", () => {
    it("puts each lane on its side of the centre card", () => {
        const layout = computeLayout([group("west", 1), group("east", 1), group("north", 1), group("south", 1)]);
        const at = (slug: string) => layout.positions.find((p) => p.slug === slug)!;
        expect(at("west0").x + GG.nodeW).toBeLessThan(layout.cx - GG.centerW / 2);
        expect(at("east0").x).toBeGreaterThan(layout.cx + GG.centerW / 2);
        expect(at("north0").y + GG.nodeH).toBeLessThan(layout.cy - GG.centerH / 2);
        expect(at("south0").y).toBeGreaterThan(layout.cy + GG.centerH / 2);
    });

    it("wraps a long side lane into at most three columns", () => {
        const columns = (count: number) =>
            new Set(computeLayout([group("east", count)]).positions.map((p) => p.x)).size;
        expect(columns(6)).toBe(1);
        expect(columns(7)).toBe(2);
        expect(columns(45)).toBe(3);
    });

    it("never overlaps two cards, for any page of the Atlas", () => {
        for (const slug of Object.keys(contentGraph.nodes)) {
            const layout = computeLayout(groupNeighbors(getNeighbors(slug)!));
            expect(overlaps(layout), slug).toBe(0);
            const bounds = layoutBounds(layout);
            expect(Math.min(bounds.minX, bounds.minY), slug).toBeGreaterThanOrEqual(0);
            expect(bounds.maxX, slug).toBeLessThanOrEqual(layout.canvasW);
            expect(bounds.maxY, slug).toBeLessThanOrEqual(layout.canvasH);
        }
    });

    it("runs the edge of a far card between the near ones", () => {
        const layout = computeLayout([group("east", 7)]);
        const far = layout.positions.find((p) => p.slug === "east6")!;
        const near = layout.positions.filter((p) => p !== far);
        // The straight stretch past the first column is the `L` segment.
        const y = Number(/L[\d.]+ ([\d.]+)/.exec(far.path)![1]);
        expect(near.some((p) => y > p.y && y < p.y + GG.nodeH)).toBe(false);
    });
});

describe("layoutBounds", () => {
    it("is the centre card alone without neighbours", () => {
        const layout = computeLayout([]);
        expect(layoutBounds(layout)).toEqual({
            minX: layout.cx - GG.centerW / 2,
            minY: layout.cy - GG.centerH / 2,
            maxX: layout.cx + GG.centerW / 2,
            maxY: layout.cy + GG.centerH / 2,
        });
    });
});

describe("resolveInitialSlug", () => {
    it("returns the requested slug when the graph has it", () => {
        expect(resolveInitialSlug("fpn")).toBe("fpn");
    });

    it("falls back to an algorithm page for an unknown slug and for none", () => {
        for (const slug of ["does-not-exist", "constructor", undefined]) {
            expect(algorithmPages.some((p) => p.slug === resolveInitialSlug(slug))).toBe(true);
        }
    });
});
