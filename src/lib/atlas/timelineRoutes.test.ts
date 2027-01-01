import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "./atlasFamilies";
import { layoutTimeline, type TimelineEdge, type TimelineNode } from "./timelineLayout";
import { routeTimeline } from "./timelineRoutes";

const SIZE = { nodeWidth: 100, nodeHeight: 40, rowGap: 36 };
const node = (id: string, year?: number): TimelineNode => ({ id, title: id, year, kind: "algorithm" });
const edge = (from: string, to: string): TimelineEdge => ({ from, to, type: "extended_by" });

const draw = (nodes: TimelineNode[], edges: TimelineEdge[]) => {
    const layout = layoutTimeline(nodes, edges, { ...SIZE, columnGap: 44 });
    return { layout, routes: routeTimeline(layout, edges, SIZE) };
};

/** Heights of the straight stretches of a path, with the x each ends at. */
const stretches = (d: string) =>
    [...d.matchAll(/ ([\d.-]+)H([\d.-]+)/g)].map((m) => ({ y: Number(m[1]), x: Number(m[2]) }));

describe("routeTimeline", () => {
    it("starts and ends at the facing sides of the two boxes", () => {
        const { routes } = draw([node("a", 2000), node("b", 2001)], [edge("a", "b")]);
        expect(routes[0]!.d).toMatch(/^M100 20C.* 144 20$/);
        expect(routes[0]!.reversed).toBe(false);
    });

    it("says when the path runs against the edge", () => {
        const { routes } = draw([node("a", 2000), node("b", 2001)], [edge("b", "a")]);
        expect(routes[0]!.reversed).toBe(true);
    });

    it("joins two boxes of one column on their right side", () => {
        const { routes } = draw([node("a", 2000), node("b", 2000)], [edge("a", "b")]);
        expect(routes[0]!.d).toMatch(/^M100 .* 100 [\d.]+$/);
    });

    it("leaves out an edge with an unknown end or from a box to itself", () => {
        expect(draw([node("a", 2000)], [edge("a", "a"), edge("a", "ghost")]).routes).toEqual([]);
    });

    it("spreads the ends of several edges on one side", () => {
        const { routes } = draw([node("a", 2000), node("b", 2001), node("c", 2001)], [edge("a", "b"), edge("a", "c")]);
        expect(new Set(routes.map((r) => r.d.split("C")[0])).size).toBe(2);
    });

    it("never passes a line through a box, in any family of the Atlas", () => {
        const map = atlasFamilyMap();
        for (const { id } of map.data.families) {
            const view = map.view(id)!;
            const size = { nodeWidth: 164, nodeHeight: 56, rowGap: 36 };
            const layout = layoutTimeline(view.nodes, view.edges, { ...size, columnGap: 44 });
            const routes = routeTimeline(layout, view.edges, size);
            expect(routes, id).toHaveLength(view.edges.length);
            for (const { d } of routes) {
                for (const { x, y } of stretches(d)) {
                    const hit = layout.nodes.some(
                        (n) => n.x === x - size.nodeWidth && y > n.y && y < n.y + size.nodeHeight,
                    );
                    expect(hit, `${id}: ${d}`).toBe(false);
                }
            }
        }
    });
});
