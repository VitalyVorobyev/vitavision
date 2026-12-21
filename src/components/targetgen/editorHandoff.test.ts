import { describe, expect, it } from "vitest";

import { editorDetectionFor } from "./editorHandoff";
import { defaultConfigForType } from "./reducer";
import type { TargetConfig } from "./types";
import { supportsCameraView } from "../../lib/camsim/targetGeometry";

const target = (targetType: string, config: Record<string, unknown> = {}) =>
    ({ targetType, config: { ...defaultConfigForType(targetType), ...config } }) as TargetConfig;

describe("editorDetectionFor", () => {
    it("carries the ChArUco board", () => {
        const d = editorDetectionFor(target("charuco"));
        expect(d.algorithmId).toBe("charuco");
        expect(d.config.board).toEqual({
            rows: 8,
            cols: 11,
            cell_size: 20,
            marker_size_rel: 0.75,
            dictionary: "DICT_4X4_250",
            marker_layout: "opencv_charuco",
            border_bits: 1,
        });
    });

    it("transposes marker-board circle cells to the library's i-right, j-down and sets cell_size", () => {
        const d = editorDetectionFor(target("markerboard"));
        const board = d.config.board as { rows: number; cols: number; cell_size: number; circles: unknown[] };
        expect(board).toMatchObject({ rows: 7, cols: 10, cell_size: 20 });
        // generator default circles: (row 3, col 5), (4, 5), (4, 6)
        expect(board.circles).toEqual([
            { cell: { i: 5, j: 3 }, polarity: "white" },
            { cell: { i: 5, j: 4 }, polarity: "black" },
            { cell: { i: 6, j: 4 }, polarity: "white" },
        ]);
    });

    it("carries the PuzzleBoard size and master origin", () => {
        const d = editorDetectionFor(target("puzzleboard", { originRow: 3, originCol: 5 }));
        expect(d.config.board).toEqual({ rows: 7, cols: 10, cell_size: 15, origin_row: 3, origin_col: 5 });
    });

    it("takes the ring-grid target spec as the board, naming the base codebook", () => {
        const spec = { schema: "ringgrid.target.v6", coding: { kind: "coded16", ring_width_mm: 0.8 } };
        const d = editorDetectionFor(target("ringgrid"), JSON.stringify(spec));
        expect(d.config.board).toEqual({ ...spec, coding: { ...spec.coding, codebook_profile: "base" } });
        expect(() => editorDetectionFor(target("ringgrid"))).toThrow();
    });

    it("supports every planar kind and not PuzzlePole", () => {
        for (const kind of ["chessboard", "charuco", "markerboard", "puzzleboard", "ringgrid"])
            expect(supportsCameraView(target(kind))).toBe(true);
        expect(supportsCameraView(target("puzzlepole"))).toBe(false);
    });
});
