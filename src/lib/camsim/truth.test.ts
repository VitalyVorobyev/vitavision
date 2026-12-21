import { describe, expect, it } from "vitest";

import { cameraModel, projectBoardPoint } from "./camera";
import { boardGeometry, ringgridMarkersFromDxf } from "./targetGeometry";
import { makeTruth, truthError, truthSummary, type CameraTruth } from "./truth";
import { INITIAL_STATE, defaultConfigForType } from "../../components/targetgen/reducer";
import type { TargetConfig } from "../../components/targetgen/types";

const page = INITIAL_STATE.page; // A4 landscape
const pose = { tiltXDeg: 25, tiltYDeg: -20, rollDeg: 8, fillPct: 70 };

function truthFor(target: TargetConfig, dxf?: string): CameraTruth {
    const g = boardGeometry(target, page, dxf);
    return makeTruth(g.kind, cameraModel(g, pose, -0.1), g.points, g.masterOffsetMm);
}
const at = (truth: CameraTruth, [x, y]: [number, number]) => projectBoardPoint(truth.model, x, y)!;

describe("board geometry", () => {
    it("centres a 7 × 10 chessboard of 20 mm squares on landscape A4", () => {
        const g = boardGeometry(
            { targetType: "chessboard", config: defaultConfigForType("chessboard") } as TargetConfig,
            page,
        );
        expect(g.boardOriginMm).toEqual([38.5, 25]);
        expect(g.sizeMm).toEqual([220, 160]);
        expect(g.points).toHaveLength(70);
        expect(g.points[0]).toEqual([20, 20]);
    });

    it("puts a PuzzleBoard's board frame at its master origin offset", () => {
        const config = { ...defaultConfigForType("puzzleboard"), originRow: 3, originCol: 5 };
        const g = boardGeometry({ targetType: "puzzleboard", config } as TargetConfig, page);
        expect(g.masterOffsetMm).toEqual([75, 45]);
        expect(g.points).toHaveLength(6 * 9);
    });

    it("reads ring-grid marker centres from the DXF rings layer, y flipped, once per marker", () => {
        const circle = (layer: string, x: number, y: number, r: number) =>
            ["0", "CIRCLE", "8", layer, "10", String(x), "20", String(y), "30", "0.0", "40", String(r)].join("\n");
        const dxf = [
            circle("rings", 0, 0, 5.6),
            circle("rings", 0, 0, 3.2),
            circle("rings", 14, -12, 6),
            circle("rings", 14, -12, 2.8),
            circle("fiducials", 7, -6, 0.8),
            "0",
            "EOF",
        ].join("\n");
        expect(ringgridMarkersFromDxf(dxf)).toEqual([
            [0, 0],
            [14, 12],
        ]);
    });
});

describe("truth pairing", () => {
    it("pairs chessboard corners by the nearest projected corner (pixel-centre output)", () => {
        const truth = truthFor({
            targetType: "chessboard",
            config: defaultConfigForType("chessboard"),
        } as TargetConfig);
        const corners = truth.points.slice(0, 10).map((p, i) => {
            const [x, y] = at(truth, p);
            return { x: x + (i === 3 ? 0.6 : 0.1), y, target_position: null };
        });
        const e = truthError(truth, { detection: { corners } });
        expect(e.matched).toBe(10);
        expect(e.expected).toBe(70);
        expect(e.errorsPx[0]).toBeCloseTo(0.1, 9);
        expect(e.errorsPx.at(-1)).toBeCloseTo(0.6, 9);
        const rows = truthSummary(truth, "chessboard", { detection: { corners } });
        expect(rows.map((r) => [r.label, r.value])).toEqual([
            ["Truth matched", "10 / 70"],
            ["Truth median", "0.10 px"],
            ["Truth max", "0.60 px"],
        ]);
    });

    it("pairs ChArUco corners by target position; a position off the board is not matched", () => {
        const truth = truthFor({ targetType: "charuco", config: defaultConfigForType("charuco") } as TargetConfig);
        const [x, y] = at(truth, [40, 20]);
        const corners = [
            { x: x + 0.2, y, target_position: { x: 40, y: 20 } },
            { x, y, target_position: { x: 999, y: 20 } },
        ];
        const e = truthError(truth, { detection: { corners } });
        expect(e.matched).toBe(1);
        expect(e.errorsPx).toHaveLength(1);
        expect(e.errorsPx[0]).toBeCloseTo(0.2, 9);
    });

    it("takes the master offset out before comparing", () => {
        const config = { ...defaultConfigForType("puzzleboard"), originRow: 3, originCol: 5 };
        const truth = truthFor({ targetType: "puzzleboard", config } as TargetConfig);
        const [x, y] = at(truth, [15, 30]);
        const corners = [{ x, y, target_position: { x: 15 + 75, y: 30 + 45 } }];
        const e = truthError(truth, { detection: { corners } });
        expect(e.matched).toBe(1);
        expect(e.errorsPx[0]).toBeCloseTo(0, 9);
    });

    it("pairs ring-grid markers by board_xy_mm", () => {
        const circle = (x: number, y: number) =>
            ["0", "CIRCLE", "8", "rings", "10", String(x), "20", String(y), "40", "5.6"].join("\n");
        const dxf = [circle(0, 0), circle(13.856407, 0), circle(6.928203, -12), "0", "EOF"].join("\n");
        const truth = truthFor(
            { targetType: "ringgrid", config: defaultConfigForType("ringgrid") } as TargetConfig,
            dxf,
        );
        const [x, y] = at(truth, [13.856407, 0]);
        const e = truthError(truth, { markers: [{ center: { x, y: y - 0.3 }, board_xy_mm: { x: 13.856407, y: 0 } }] });
        expect(e).toMatchObject({ matched: 1, expected: 3 });
        expect(e.errorsPx[0]).toBeCloseTo(0.3, 6);
    });

    it("gives no rows for another algorithm", () => {
        const truth = truthFor({
            targetType: "chessboard",
            config: defaultConfigForType("chessboard"),
        } as TargetConfig);
        expect(truthSummary(truth, "chess-corners", { detection: { corners: [] } })).toEqual([]);
        expect(truthSummary(truth, "chessboard", { detection: { corners: [] } })).toEqual([
            { label: "Truth matched", value: "0 / 70" },
        ]);
    });
});
