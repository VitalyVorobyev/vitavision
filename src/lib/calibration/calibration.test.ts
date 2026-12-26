import { describe, expect, it } from "vitest";

import { CHESSBOARD_DEFAULT_PARAMS } from "../../components/editor/algorithms/calibrationTargets/chessboard/config";
import { editorDetectionFor } from "../../components/targetgen/editorHandoff";
import { defaultConfigForType } from "../../components/targetgen/reducer";
import type { TargetConfig } from "../../components/targetgen/types";
import { cameraModel, projectBoardPoint, rotationMatrix, type Mat3, type PlacedPose } from "../camsim/camera";
import { correspondencesFrom, nearlyCollinear, type PointPair } from "./correspondences";
import { mapPoint, withOrientation, type ImageFrame, type Orientation } from "./orientation";
import { coverageOf, outlierViews } from "./report";
import {
    classifyViews,
    newView,
    problemOf,
    readinessProblem,
    solverViews,
    type CalibrationView,
    type Detection,
} from "./session";
import { SAMPLE_POSES } from "./sample";
import { DEFAULT_SOLVE_OPTIONS, solverConfig } from "./solver";
import { CALIBRATION_TARGET_KINDS, calibrationTargetOf, defaultCalibrationTarget, detectionFor } from "./target";
import { effectiveTiltDeg, tiltDeg, type Quaternion } from "./tilt";

const corner = (x: number, y: number, target: [number, number] | null, grid: [number, number] | null = null) => ({
    x,
    y,
    grid: grid && { i: grid[0], j: grid[1] },
    target_position: target && { x: target[0], y: target[1] },
});
const board = (...corners: unknown[]) => ({ detection: { corners } });

describe("target settings", () => {
    it.each(CALIBRATION_TARGET_KINDS)("%s: from the generator's config to the detector the editor uses", (kind) => {
        const target = defaultCalibrationTarget(kind);
        const spec = JSON.stringify({ coding: { kind: "coded16" } });
        expect(detectionFor(target, spec).algorithmId).toBe(kind);
    });

    it.each([
        ["chessboard", "params"],
        ["charuco", "chessboard"],
        ["markerboard", "chessboard"],
        ["puzzleboard", "chessboard"],
    ] as const)("%s: corners are found with the library's own parameters, not the editor's", (kind, gridFinder) => {
        const { config } = detectionFor(defaultCalibrationTarget(kind));
        expect(config[gridFinder]).toEqual(CHESSBOARD_DEFAULT_PARAMS);
        // The rest is the editor's.
        const printed = { targetType: kind, config: defaultConfigForType(kind) } as TargetConfig;
        const editor = editorDetectionFor(printed).config;
        expect({ ...config, [gridFinder]: null }).toEqual({ ...editor, [gridFinder]: null });
    });

    it("the stated numbers reach the detector config; a PuzzlePole is no planar target", () => {
        const { config } = detectionFor({
            kind: "charuco",
            config: {
                rows: 5,
                cols: 7,
                squareSizeMm: 30,
                markerSizeRel: 0.6,
                dictionary: "DICT_5X5_100",
                borderBits: 2,
            },
        });
        expect(config.board).toMatchObject({ rows: 5, cols: 7, cell_size: 30, marker_size_rel: 0.6, border_bits: 2 });
        const pole = { targetType: "puzzlepole", config: defaultConfigForType("puzzlepole") } as TargetConfig;
        expect(calibrationTargetOf(pole)).toBeNull();
    });
});

describe("correspondences", () => {
    it("a chessboard corner's position comes from its grid label and the square size, in metres", () => {
        const target = { kind: "chessboard", config: { squareSizeMm: 25 } } as const;
        const { points } = correspondencesFrom(target, board(corner(10, 20, null, [3, 2]), corner(1, 1, null)));
        expect(points).toEqual([{ imagePx: [10, 20], targetM: [0.075, 0.05, 0] }]);
    });

    it("corners the stated board does not have are left out and counted", () => {
        const config = { rows: 7, cols: 10, cellSizeMm: 15, originRow: 2, originCol: 4 };
        const result = board(
            corner(1, 1, [75, 45]), // inner corner (1, 1)
            corner(2, 2, [195, 120]), // the last one, (9, 6)
            corner(3, 3, [60, 75]), // on the outline
            corner(4, 4, [210, 75]),
        );
        const { points, offBoard } = correspondencesFrom({ kind: "puzzleboard", config }, result);
        expect(points.map((p) => p.targetM)).toEqual([
            [0.075, 0.045, 0],
            [0.195, 0.12, 0],
        ]);
        expect(offBoard).toBe(2);
    });

    it("a ring grid without an origin is placed by its lattice", () => {
        const target = defaultCalibrationTarget("ringgrid");
        if (target.kind !== "ringgrid") throw new Error("unreachable");
        const marker = (i: number, j: number) => ({ center: { x: i, y: j }, grid_coord: { i, j }, board_xy_mm: null });
        const markers = [marker(0, 0), marker(1, 0), marker(0, 1)];
        const summary = { board_frame: { kind: "relative_canonical", complete: false } };
        const { points } = correspondencesFrom(target, { markers, summary });
        // Neighbours on the hex lattice are all √3 pitches (8 mm) apart.
        const distance = (a: PointPair, b: PointPair) =>
            Math.hypot(a.targetM[0] - b.targetM[0], a.targetM[1] - b.targetM[1]);
        expect(distance(points[0]!, points[1]!)).toBeCloseTo(0.008 * Math.sqrt(3), 12);
        expect(distance(points[0]!, points[2]!)).toBeCloseTo(0.008 * Math.sqrt(3), 12);
        expect(distance(points[1]!, points[2]!)).toBeCloseTo(0.008 * Math.sqrt(3), 12);
        // An absolute frame without a position means the marker was not identified.
        const absolute = { markers, summary: { board_frame: { kind: "absolute", complete: false } } };
        expect(correspondencesFrom(target, absolute).points).toHaveLength(0);
    });

    it("points on a line, with or without one beside it, do not fix a homography", () => {
        const at = (x: number, y: number): PointPair => ({ imagePx: [x, y], targetM: [x, y, 0] });
        const line = Array.from({ length: 9 }, (_, i) => at(i, 2 * i));
        expect(nearlyCollinear(line)).toBe(true);
        expect(nearlyCollinear([at(5, 0), ...line])).toBe(true);
        expect(nearlyCollinear([...line, at(5, 0), at(6, 0)])).toBe(false);
    });
});

describe("orientation", () => {
    const upright: ImageFrame = { width: 400, height: 300, orientation: 1 };
    const all = [1, 2, 3, 4, 5, 6, 7, 8] as const;

    it("a half turn moves a point to the opposite side, a quarter turn swaps the axes", () => {
        expect(mapPoint(upright, withOrientation(upright, 3), [10, 20])).toEqual([389, 279]);
        // Orientation 6: the stored top-left pixel is shown at the top right.
        const portrait = withOrientation(upright, 6);
        expect([portrait.width, portrait.height]).toEqual([300, 400]);
        expect(mapPoint(upright, portrait, [0, 0])).toEqual([299, 0]);
        expect(mapPoint(upright, withOrientation(upright, 8), [0, 0])).toEqual([0, 399]);
    });

    it("every pair of orientations maps there and back", () => {
        for (const a of all) {
            for (const b of all) {
                const [from, to] = [withOrientation(upright, a), withOrientation(upright, b)];
                expect(mapPoint(to, from, mapPoint(from, to, [17.25, 41.5]))).toEqual([17.25, 41.5]);
            }
        }
    });
});

/** The quaternion of a rotation matrix (short of a half turn, where w is 0). */
function quaternion(tiltXDeg: number, tiltYDeg: number, rollDeg = 0): Quaternion {
    const m: Mat3 = rotationMatrix({ tiltXDeg, tiltYDeg, rollDeg });
    const w = Math.sqrt(1 + m[0] + m[4] + m[8]) / 2;
    return [(m[7] - m[5]) / (4 * w), (m[2] - m[6]) / (4 * w), (m[3] - m[1]) / (4 * w), w];
}

describe("effective tilt", () => {
    /** Views tilted by `deg` about axes spread evenly over the full turn. */
    const allRound = (deg: number, n: number) =>
        Array.from({ length: n }, (_, i): Quaternion => {
            const [half, phi] = [(deg * Math.PI) / 360, (2 * Math.PI * i) / n];
            return [Math.sin(half) * Math.cos(phi), Math.sin(half) * Math.sin(phi), 0, Math.cos(half)];
        });

    it("is the tilt itself for views tilted evenly all round, however many", () => {
        expect(tiltDeg(quaternion(25, 0, 140))).toBeCloseTo(25, 9);
        for (const deg of [5, 12, 30]) {
            for (const n of [6, 13]) expect(effectiveTiltDeg(allRound(deg, n))).toBeCloseTo(deg, 6);
        }
    });

    it("is zero when the tilts cannot tell the focal length", () => {
        expect(effectiveTiltDeg(Array.from({ length: 8 }, () => quaternion(0, 0)))).toBeCloseTo(0, 3);
        expect(effectiveTiltDeg(Array.from({ length: 8 }, () => quaternion(25, 0)))).toBeLessThan(1);
        // By one angle to either side of one axis: fx, fy and the tilt trade off.
        expect(effectiveTiltDeg(Array.from({ length: 8 }, (_, i) => quaternion(i % 2 ? 25 : -25, 0)))).toBeLessThan(1);
    });

    it("is lowered by views that face the camera, and does not depend on roll", () => {
        const flat = Array.from({ length: 6 }, () => quaternion(0, 0));
        const mixed = effectiveTiltDeg([...allRound(25, 6), ...flat]);
        expect(mixed).toBeGreaterThan(15);
        expect(mixed).toBeLessThan(25);
        const rolled = [45, 135, -135, -45].map((roll) => quaternion(20, 0, roll));
        expect(effectiveTiltDeg(rolled)).toBeCloseTo(20, 6);
    });
});

describe("report rules", () => {
    it("coverage counts pixel-centre points in 8 x 6 cells, 6 x 8 for a portrait image", () => {
        const full = coverageOf(
            [
                [-0.4, -0.4],
                [799.4, 599.4],
                [99.4, 0],
                [99.6, 0],
            ],
            800,
            600,
        );
        expect([full.cols, full.rows]).toEqual([8, 6]);
        expect([full.counts[0], full.counts[1], full.counts[47]]).toEqual([2, 1, 1]);
        expect(full.share).toBeCloseTo(3 / 48, 12);
        expect(coverageOf([], 600, 800)).toMatchObject({ cols: 6, rows: 8, share: 0 });
    });

    it("flags a view far above the others, not the largest of a tight set, and none of a few", () => {
        expect(outlierViews([0.13, 0.17, 0.14, 0.2, 0.1, 0.08, 0.11, 1.29])).toEqual([
            ...Array<boolean>(7).fill(false),
            true,
        ]);
        expect(outlierViews([0.1, 0.1, 0.1, 0.1, 0.1, 0.13])).not.toContain(true);
        expect(outlierViews([0.1, 0.1, 5])).not.toContain(true);
    });
});

describe("solver config", () => {
    const defaults = {
        camera: { model: { projection: "pinhole", distortion: "brown_conrady5", sensor: "identity" }, fix: {} },
        intrinsics_init: { iterations: 2, fix_k3: true },
        optimize: { reprojection_loss: { kind: "none" }, fix_poses: [] },
        solver: { backend: "factrs", max_iters: 120, verbosity: 0 },
    } as const;

    it("fixes the terms that are not estimated, at zero, and keeps the rest of the defaults", () => {
        const config = solverConfig(structuredClone(defaults) as never, { distortion: ["k1"], robustScalePx: null });
        expect(config.camera!.fix!.distortion).toEqual(["k2", "k3", "p1", "p2"]);
        expect(config.intrinsics_init).toEqual({ iterations: 2, fix_k3: true, hold_fixed_k1_k2: true });
        expect(config.optimize.reprojection_loss).toEqual({ kind: "none" });
        expect(config.solver).toEqual(defaults.solver);
        const robust = solverConfig(structuredClone(defaults) as never, DEFAULT_SOLVE_OPTIONS);
        expect(robust.optimize.reprojection_loss).toEqual({ kind: "huber", scale: 1 });
        expect(robust.camera!.fix!.distortion).toEqual(["k3"]);
    });
});

describe("session", () => {
    const grid: PointPair[] = Array.from({ length: 12 }, (_, i) => ({
        imagePx: [10 * (i % 4), 10 * Math.floor(i / 4)],
        targetM: [i % 4, Math.floor(i / 4), 0],
    }));
    const done = (points = grid, offBoard = 0): Detection => ({ state: "done", points, offBoard });
    let next = 0;
    const view = (patch: Partial<CalibrationView> = {}, o: Orientation = 1, size = [400, 300]): CalibrationView => ({
        ...newView({ id: `v${next++}`, name: "photo", src: "blob:x", source: "upload" }),
        frame: { width: size[0]!, height: size[1]!, orientation: o },
        detection: done(),
        ...patch,
    });

    it("gives each unusable view its own reason", () => {
        const { views } = classifyViews([
            view(),
            view({ detection: done([]) }),
            view({ detection: done([], 40) }),
            view({ detection: done(grid.slice(0, 5)) }),
            view({ detection: done(Array.from({ length: 9 }, (_, i) => ({ imagePx: [i, i], targetM: [i, 0, 0] }))) }),
            view({ detection: { state: "failed", reason: { kind: "cannot-decode" } }, frame: null }),
            view({ detection: { state: "queued" } }),
            view({ excluded: true, detection: done([]) }),
        ]);
        expect(views.map((v) => v.reason?.kind ?? v.status)).toEqual([
            "detected",
            "no-target",
            "other-target",
            "too-few-points",
            "points-on-a-line",
            "cannot-decode",
            "queued",
            "excluded",
        ]);
    });

    it("the commonest size wins; excluding views can turn the majority", () => {
        const small = [view({}, 1, [200, 150]), view({}, 1, [200, 150])];
        const large = [view(), view(), view()];
        const first = classifyViews([...small, ...large]);
        expect(first.frame).toEqual({ width: 400, height: 300, orientation: 1 });
        expect(first.views[0]!.reason).toEqual({
            kind: "size-differs",
            width: 200,
            height: 150,
            expectedWidth: 400,
            expectedHeight: 300,
        });
        const second = classifyViews([...small, large[0]!, ...large.slice(1).map((v) => ({ ...v, excluded: true }))]);
        expect(second.frame!.width).toBe(200);
        expect(second.views.map((v) => v.status)).toEqual(["detected", "detected", "unusable", "excluded", "excluded"]);
        // A view without the target has no say.
        const blank = [view({ detection: done([]) }), view({ detection: done([]) })];
        expect(classifyViews([...blank, small[0]!]).frame!.width).toBe(200);
    });

    it("photos of one camera held differently go together, in the frame of most of them", () => {
        const { views, frame } = classifyViews([
            view({}, 6, [300, 400]),
            view({}, 6, [300, 400]),
            view({}, 1),
            view({}, 3),
            view({}, 1, [300, 400]), // stored upright: really another size
        ]);
        expect(frame).toEqual({ width: 300, height: 400, orientation: 6 });
        expect(views.map((v) => v.status)).toEqual(["detected", "detected", "detected", "detected", "unusable"]);
        const input = solverViews(views, frame!);
        expect(input).toHaveLength(4);
        expect(input[0]!.points[1]!.imagePx).toEqual([10, 0]);
        // The point at (10, 0) of the landscape photo, a quarter turn clockwise.
        expect(input[2]!.points[1]!.imagePx).toEqual([299, 10]);
        expect(input[3]!.points[1]!.imagePx).toEqual([0, 389]);
    });

    it("needs three usable views, and passes an unexpected failure on", () => {
        const { views } = classifyViews([view(), view(), view({ excluded: true })]);
        expect(readinessProblem(views)).toEqual({ kind: "too-few-views", usable: 2, needed: 3 });
        expect(readinessProblem(classifyViews([view(), view(), view()]).views)).toBeNull();
        const frame: ImageFrame = { width: 400, height: 300, orientation: 1 };
        expect(problemOf(new Error("boom"), [], frame)).toEqual({ kind: "solver-failed", message: "boom" });
    });

    it("blames the tilt for a refused set only when it is low", () => {
        const refused = new Error("the 3 views do not determine the camera intrinsics: no solution");
        const frame: ImageFrame = { width: 1280, height: 960, orientation: 1 };
        const seen = (pose: PlacedPose): PointPair[] => {
            const model = cameraModel({ sizeMm: [220, 160], centreMm: [110, 80] }, pose, -0.12);
            return Array.from({ length: 70 }, (_, i) => {
                const [x, y] = [20 * ((i % 10) + 1), 20 * (Math.floor(i / 10) + 1)];
                return { imagePx: projectBoardPoint(model, x, y)!, targetM: [x / 1000, y / 1000, 0] };
            });
        };
        const kindOf = (poses: readonly PlacedPose[]) => problemOf(refused, poses.map(seen), frame).kind;
        // The library refuses these at 20 degrees; about one axis, 25 degrees determine nothing.
        expect(kindOf(SAMPLE_POSES.slice(0, 3))).toBe("undetermined");
        expect(kindOf(SAMPLE_POSES.slice(0, 4))).toBe("undetermined");
        const turned = (pose: Partial<PlacedPose>) => SAMPLE_POSES.map((p) => ({ ...p, rollDeg: 0, ...pose }));
        expect(kindOf(turned({ tiltXDeg: 0, tiltYDeg: 0 }))).toBe("too-little-tilt");
        expect(kindOf(turned({ tiltXDeg: 25, tiltYDeg: 0 }))).toBe("too-little-tilt");
    });
});
