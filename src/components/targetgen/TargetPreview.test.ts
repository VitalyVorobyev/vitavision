import { describe, expect, it } from "vitest";

import { computeBoardDims } from "./preview/boardDims";
import { markerboardCellAt, moveNearestCircle } from "./previewInteractions";
import { INITIAL_STATE } from "./reducer";
import type { MarkerBoardConfig } from "./types";

const PAGE = { widthMm: 297, heightMm: 210 };
const CONFIG: MarkerBoardConfig = {
    innerRows: 7,
    innerCols: 10,
    squareSizeMm: 20,
    circleDiameterRel: 0.5,
    circles: [{ cell: { i: 3, j: 4 } }, { cell: { i: 3, j: 5 } }, { cell: { i: 4, j: 5 } }],
    innerSquareRel: 0,
};

describe("markerboardCellAt", () => {
    // 11 x 8 squares of 20 mm centred on A4 landscape: the board starts at (38.5, 25).
    it("names the cell under a point on the page", () => {
        expect(markerboardCellAt(CONFIG, PAGE, { x: 38.6, y: 25.1 })).toEqual({ i: 0, j: 0 });
        expect(markerboardCellAt(CONFIG, PAGE, { x: 58.4, y: 45.1 })).toEqual({ i: 1, j: 0 });
        expect(markerboardCellAt(CONFIG, PAGE, { x: 258.4, y: 184.9 })).toEqual({ i: 7, j: 10 });
    });

    it("is null off the board", () => {
        expect(markerboardCellAt(CONFIG, PAGE, { x: 38.4, y: 100 })).toBeNull();
        expect(markerboardCellAt(CONFIG, PAGE, { x: 258.6, y: 100 })).toBeNull();
        expect(markerboardCellAt(CONFIG, PAGE, { x: 100, y: 24.9 })).toBeNull();
        expect(markerboardCellAt(CONFIG, PAGE, { x: 100, y: 185.1 })).toBeNull();
    });
});

describe("moveNearestCircle", () => {
    it("moves only the nearest circle", () => {
        expect(moveNearestCircle(CONFIG.circles, { i: 6, j: 6 })).toEqual([
            { cell: { i: 3, j: 4 } },
            { cell: { i: 3, j: 5 } },
            { cell: { i: 6, j: 6 } },
        ]);
    });

    it("takes the first of two equally near circles", () => {
        expect(moveNearestCircle(CONFIG.circles, { i: 4, j: 4 })?.[0]).toEqual({ cell: { i: 4, j: 4 } });
    });

    it("changes nothing on a cell that already has a circle", () => {
        expect(moveNearestCircle(CONFIG.circles, { i: 3, j: 5 })).toBeNull();
    });
});

describe("computeBoardDims", () => {
    it("counts squares, one more than the inner corners", () => {
        const target = { targetType: "markerboard" as const, config: CONFIG };
        expect(computeBoardDims({ ...INITIAL_STATE, target })).toEqual({ w: 220, h: 160 });
    });
});
