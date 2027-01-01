import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "./atlasFamilies";
import { layoutTimeline, type TimelineLayout, type TimelineNode } from "./timelineLayout";

const SIZE = { nodeWidth: 100, nodeHeight: 40 };
const node = (id: string, year?: number, extra: Partial<TimelineNode> = {}): TimelineNode => ({
    id,
    title: id,
    year,
    kind: "algorithm",
    ...extra,
});
const edge = (from: string, to: string) => ({ from, to, type: "extended_by" });

const overlapping = (layout: TimelineLayout, { nodeWidth, nodeHeight } = SIZE) =>
    layout.nodes.flatMap((a, i) =>
        layout.nodes
            .slice(i + 1)
            .filter((b) => Math.abs(a.x - b.x) < nodeWidth && Math.abs(a.y - b.y) < nodeHeight)
            .map((b) => `${a.id}/${b.id}`),
    );

describe("layoutTimeline", () => {
    const nodes = [
        node("late", 2020),
        node("early", 1990),
        node("next", 1991),
        node("undated"),
        node("concept", 2005, { kind: "concept" }),
        node("basis", 1980, { foundation: true }),
    ];
    const layout = layoutTimeline(nodes, [edge("early", "late"), edge("basis", "ghost")], SIZE);
    const at = (id: string) => layout.nodes.find((n) => n.id === id)!;

    it("puts undated nodes, foundations and concepts in a leading column", () => {
        expect([at("undated").x, at("concept").x, at("basis").x]).toEqual([0, 0, 0]);
        expect(layout.foundation).toEqual({ x: 0, width: 100 });
    });

    it("orders the years and collapses the empty ones", () => {
        expect(layout.ticks.map((t) => [t.year, t.gapBefore])).toEqual([
            [1990, false],
            [1991, false],
            [2020, true],
        ]);
        expect(at("early").x).toBeGreaterThan(100);
        expect(at("next").x - at("early").x).toBe(124);
        expect(at("late").x - at("next").x).toBe(148);
        expect(layout.width).toBe(at("late").x + 100);
        expect(layout.ticks[0]!.x).toBe(at("early").x + 50);
    });

    it("has no leading column when everything is dated", () => {
        const dated = layoutTimeline([node("a", 2000)], [], SIZE);
        expect(dated.foundation).toBeNull();
        expect(dated.nodes).toEqual([{ id: "a", x: 0, y: 0, lane: 0 }]);
    });

    it("stacks one year in separate lanes and keeps linked nodes level", () => {
        const two = layoutTimeline(
            [node("a", 2000), node("b", 2000), node("c", 2001), node("d", 2001)],
            [edge("a", "d"), edge("b", "c")],
            SIZE,
        );
        const lane = (id: string) => two.nodes.find((n) => n.id === id)!.lane;
        expect(overlapping(two)).toEqual([]);
        expect(lane("a")).toBe(lane("d"));
        expect(lane("b")).toBe(lane("c"));
        expect(two.height).toBe(92);
    });

    it("does not depend on the input order", () => {
        const edges = [edge("early", "late"), edge("basis", "next")];
        expect(layoutTimeline([...nodes].reverse(), [...edges].reverse(), SIZE)).toEqual(
            layoutTimeline(nodes, edges, SIZE),
        );
    });

    it("lays out a lineage of 40 papers with shared years, no two boxes overlapping", () => {
        const many = Array.from({ length: 40 }, (_, i) => node(`p${i}`, 2000 + Math.floor(i / 4)));
        const chain = many.slice(1).map((n, i) => edge(n.id, many[Math.floor(i / 2)]!.id));
        const result = layoutTimeline(many, chain, SIZE);
        expect(result.nodes).toHaveLength(40);
        expect(overlapping(result)).toEqual([]);
    });

    it("is empty for no nodes", () => {
        expect(layoutTimeline([], [], SIZE)).toEqual({ width: 0, height: 0, nodes: [], ticks: [], foundation: null });
    });

    it("lays out every published family", () => {
        const map = atlasFamilyMap();
        for (const { id } of map.data.families) {
            const view = map.view(id)!;
            const result = layoutTimeline(view.nodes, view.edges, SIZE);
            expect(result.nodes).toHaveLength(view.nodes.length);
            expect(overlapping(result)).toEqual([]);
            const leading = view.nodes.filter((n) => n.kind === "concept").map((n) => n.id);
            expect(result.nodes.filter((n) => leading.includes(n.id)).every((n) => n.x === 0)).toBe(true);
        }
    });
});
