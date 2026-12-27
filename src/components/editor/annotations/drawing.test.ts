import { describe, expect, it } from "vitest";

import type { LineFeature } from "../../../store/editor/useEditorStore";
import { movedLineEnd, movedRegion, regionFromDrag } from "./drawing";

describe("regionFromDrag", () => {
    it("makes a box from either diagonal of the drag, with its top-left corner as x, y", () => {
        const box = { type: "bbox", source: "manual", x: 150, y: 30, width: 300, height: 70, rotation: 0 };
        expect(regionFromDrag("box", { x: 150, y: 100 }, { x: 450, y: 30 })).toMatchObject(box);
        expect(regionFromDrag("box", { x: 450, y: 30 }, { x: 150, y: 100 })).toMatchObject(box);
    });

    it("keeps the direction of a line", () => {
        expect(regionFromDrag("line", { x: 30, y: 2 }, { x: 1, y: 2.5 })).toMatchObject({
            type: "line",
            points: [30, 2, 1, 2.5],
        });
    });
});

describe("movedRegion", () => {
    const delta = { x: 40, y: 30 };

    it("moves a box by its corner and leaves its size and rotation", () => {
        const box = regionFromDrag("box", { x: 450, y: 330 }, { x: 600, y: 430 });
        const turned = { ...box, rotation: 20 };
        expect(movedRegion(turned, delta)).toEqual({ ...turned, x: 490, y: 360 });
    });

    it("moves both ends of a line", () => {
        expect(movedRegion(regionFromDrag("line", { x: 0, y: 0 }, { x: 10, y: 0 }), delta)).toMatchObject({
            points: [40, 30, 50, 30],
        });
    });
});

describe("movedLineEnd", () => {
    it("moves the one end and leaves the other", () => {
        const line: LineFeature = { id: "l", type: "line", source: "manual", points: [0, 0, 10, 0] };
        expect(movedLineEnd(line, 0, { x: 1, y: 2 }).points).toEqual([1, 2, 10, 0]);
        expect(movedLineEnd(line, 1, { x: 1, y: 2 }).points).toEqual([0, 0, 11, 2]);
    });
});
