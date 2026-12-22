import { beforeEach, describe, expect, it, vi } from "vitest";

import { handleCalibTarget } from "../calibTargets";
import { handleChessCorners } from "../chessCorners";
import { handleRadsym, handleRadsymHeatmap } from "../radsym";
import { handleRinggrid } from "../ringgrid";

/*
 * The handlers hand the stored config to WASM and complete it from the library's own
 * defaults. These tests run them against stand-in modules and look at what reaches the
 * module; scripts/test-wasm-schemas.ts runs the same paths against the real ones.
 */

const mocks = vi.hoisted(() => ({
    chess: {
        fromJson: vi.fn(),
        withConfig: vi.fn(),
        cfgFree: vi.fn(),
        detectorFree: vi.fn(),
    },
    radsym: { withConfigJson: vi.fn(), free: vi.fn(), detect: vi.fn(), heatmap: vi.fn() },
    ringgrid: { withConfig: vi.fn(), free: vi.fn() },
    calib: {
        detectChessboard: vi.fn(),
        detectCharuco: vi.fn(),
        diagnoseMarkerBoard: vi.fn(),
        defaultCharucoParams: vi.fn(),
        chessboardBest: vi.fn((..._args: unknown[]): unknown => null),
        charucoBest: vi.fn((..._args: unknown[]): unknown => null),
        markerBoardBest: vi.fn((..._args: unknown[]): unknown => null),
        // What `detect_charuco` returns: calib-targets 0.18 returns null when no board is found.
        charucoResult: vi.fn((): unknown => ({ corners: [], markers: [], alignment: null })),
    },
}));

vi.mock("../modules", () => ({
    getChessModule: () =>
        Promise.resolve({
            DetectorConfig: {
                fromJson: (json: string) => {
                    mocks.chess.fromJson(json);
                    return { free: mocks.chess.cfgFree };
                },
            },
            ChessDetector: {
                withConfig: (cfg: unknown) => {
                    mocks.chess.withConfig(cfg);
                    return {
                        detect_rgba: () => new Float32Array(0),
                        positionCovariance: () => new Float32Array(0),
                        noiseSigma: () => undefined,
                        free: mocks.chess.detectorFree,
                    };
                },
            },
        }),
    getRadsymModule: () =>
        Promise.resolve({
            default_config_json: () =>
                JSON.stringify({
                    radii: [3, 5],
                    polarity: "Both",
                    radius_hint: 10,
                    advanced: { refinement: { max_iterations: 10, convergence_tol: 0.1, max_center_drift: 0.5 } },
                }),
            RadSymProcessor: {
                with_config_json: (json: string) => {
                    mocks.radsym.withConfigJson(json);
                    return {
                        detect_circles_detailed_with: (...args: unknown[]) => {
                            mocks.radsym.detect(...args);
                            return new Float32Array(0);
                        },
                        response_heatmap: (...args: unknown[]) => {
                            mocks.radsym.heatmap(...args);
                            return new Uint8Array(0);
                        },
                        free: mocks.radsym.free,
                    };
                },
            },
        }),
    getRinggridModule: () =>
        Promise.resolve({
            default_board_json: () =>
                JSON.stringify({ schema: "ringgrid.target.v6", lattice: { kind: "hex", rows: 15 } }),
            default_config_json: (board: string) =>
                JSON.stringify({
                    derived_from: (JSON.parse(board) as { lattice: unknown }).lattice,
                    scale: { mode: "fixed", diameter_min_px: 14, diameter_max_px: 66 },
                    min_confidence: 0.03,
                }),
            RinggridDetector: {
                with_config: (board: string, config: string) => {
                    mocks.ringgrid.withConfig(board, config);
                    return {
                        detect_with_diagnostics_rgba: () =>
                            JSON.stringify({ result: { detected_markers: [] }, diagnostics: { markers: [] } }),
                        free: mocks.ringgrid.free,
                    };
                },
            },
        }),
    getCalibModule: () =>
        Promise.resolve({
            rgba_to_gray: () => new Uint8Array(1),
            default_chess_config: () => ({
                threshold: 15,
                refiner: null,
                strategy: { chess: { ring: "canonical", center_of_mass: { radius: 2 } } },
            }),
            default_chessboard_params: () => ({ min_labeled_corners: 8, max_components: 3, min_corner_strength: 33 }),
            default_marker_board_params: () => ({
                board: { rows: 6, cols: 8, circles: [] },
                circle_score: { patch_size: 64 },
            }),
            default_charuco_params: (...args: unknown[]) => {
                mocks.calib.defaultCharucoParams(...args);
                return { px_per_square: 60, inset_frac: 0.06, board: {} };
            },
            detect_chessboard: (...args: unknown[]) => {
                mocks.calib.detectChessboard(...args);
                return null;
            },
            detect_charuco: (...args: unknown[]) => {
                mocks.calib.detectCharuco(...args);
                return mocks.calib.charucoResult();
            },
            chessboard_sweep_default: () => [{ min_corner_strength: 33 }, { min_corner_strength: 20 }],
            // As the real one: only part of the board is an argument, the rest is a placeholder.
            charuco_sweep_for_board: (rows: number, cols: number) => [
                { board: { rows, cols, cell_size: 1 }, chess: { threshold: 15, uncertainty: "off" } },
            ],
            marker_board_sweep_for_board: (board: unknown) => [{ board, chess: { threshold: 15, uncertainty: "off" } }],
            detect_chessboard_best: mocks.calib.chessboardBest,
            detect_charuco_best: mocks.calib.charucoBest,
            detect_marker_board_best: mocks.calib.markerBoardBest,
            diagnose_marker_board: (...args: unknown[]) => {
                mocks.calib.diagnoseMarkerBoard(...args);
                return { result: null };
            },
        }),
}));

const pixels = new Uint8Array(4);

beforeEach(() => vi.clearAllMocks());

describe("handleChessCorners", () => {
    it("builds the detector config from the stored document and frees it afterwards", async () => {
        const config = {
            threshold: 40,
            upscale: { fixed: 2 },
            multiscale: { pyramid: { levels: 4, min_size: 128, refinement_radius: 3 } },
        };
        await handleChessCorners(pixels, 1, 1, config);
        expect(JSON.parse(mocks.chess.fromJson.mock.calls[0]![0] as string)).toEqual(config);
        expect(mocks.chess.cfgFree).toHaveBeenCalledTimes(1);
        expect(mocks.chess.detectorFree).toHaveBeenCalledTimes(1);
    });

    it("frees the config even when the library rejects it", async () => {
        mocks.chess.withConfig.mockImplementationOnce(() => {
            throw new Error("upscale factor must be 2, 3 or 4");
        });
        await expect(handleChessCorners(pixels, 1, 1, { upscale: { fixed: 7 } })).rejects.toThrow(/upscale/);
        expect(mocks.chess.cfgFree).toHaveBeenCalledTimes(1);
    });
});

describe("handleRadsym", () => {
    const config = { algorithm: "rsd_fused", config: { radii: [5, 6, 7], polarity: "Dark" } };
    // The library defaults, the document over them, the derived hint and the refinement without its centre step.
    const sent = {
        radii: [5, 6, 7],
        polarity: "Dark",
        radius_hint: 6,
        advanced: { refinement: { max_iterations: 10, convergence_tol: 0.1, max_center_drift: 1e-6 } },
    };

    it("builds the processor from the defaults and the document, and detects with the chosen algorithm", async () => {
        await handleRadsym(pixels, 2, 2, config);
        expect(JSON.parse(mocks.radsym.withConfigJson.mock.calls[0]![0] as string)).toEqual(sent);
        expect(mocks.radsym.detect).toHaveBeenCalledWith(pixels, 2, 2, "rsd_fused");
        expect(mocks.radsym.free).toHaveBeenCalledTimes(1);
    });

    it("computes the heatmap from the same config and algorithm", async () => {
        await handleRadsymHeatmap(pixels, 2, 2, { ...config, colormap: "jet" });
        expect(JSON.parse(mocks.radsym.withConfigJson.mock.calls[0]![0] as string)).toEqual(sent);
        expect(mocks.radsym.heatmap).toHaveBeenCalledWith(pixels, 2, 2, "rsd_fused", "jet");
    });

    it("defaults the algorithm to frst", async () => {
        await handleRadsym(pixels, 2, 2, { config: {} });
        expect(mocks.radsym.detect).toHaveBeenCalledWith(pixels, 2, 2, "frst");
    });
});

describe("handleRinggrid", () => {
    it("passes the board whole and merges the config over the defaults derived from that board", async () => {
        const board = { schema: "ringgrid.target.v6", lattice: { kind: "rect", rows: 3, cols: 4, pitch_mm: 9 } };
        await handleRinggrid(pixels, 1, 1, { board, config: { min_confidence: 0.2 } });
        const [boardJson, configJson] = mocks.ringgrid.withConfig.mock.calls[0] as [string, string];
        // A default hex lattice merged into this rect one would leave `long_row_cols` behind.
        expect(JSON.parse(boardJson)).toEqual(board);
        expect(JSON.parse(configJson)).toEqual({
            derived_from: board.lattice,
            scale: { mode: "fixed", diameter_min_px: 14, diameter_max_px: 66 },
            min_confidence: 0.2,
        });
        expect(mocks.ringgrid.free).toHaveBeenCalledTimes(1);
    });

    it("replaces the default scale with a stored one instead of merging the variants", async () => {
        await handleRinggrid(pixels, 1, 1, { config: { scale: { mode: "adaptive", hint_diameter_px: null } } });
        const [, configJson] = mocks.ringgrid.withConfig.mock.calls[0] as [string, string];
        // Merged, `adaptive` would keep `diameter_*_px`, which the strict 0.20 JSON config rejects.
        expect((JSON.parse(configJson) as { scale: unknown }).scale).toEqual({
            mode: "adaptive",
            hint_diameter_px: null,
        });
    });

    it("falls back to the library's default board", async () => {
        await handleRinggrid(pixels, 1, 1, {});
        const [boardJson] = mocks.ringgrid.withConfig.mock.calls[0] as [string, string];
        expect((JSON.parse(boardJson) as { lattice: { rows: number } }).lattice.rows).toBe(15);
    });
});

describe("handleCalibTarget with the sweep on", () => {
    const uncertainty = { propagated: { noise: "estimate" } };

    it("chessboard: runs the presets with the user's whole front-end", async () => {
        const config = { sweep: true, chess: { threshold: 20, uncertainty }, params: { min_corner_strength: 1 } };
        const result = await handleCalibTarget("chessboard", pixels, 1, 1, config);
        const [, , , chess, configs] = mocks.calib.chessboardBest.mock.calls[0]!;
        expect(chess).toMatchObject({ threshold: 20, uncertainty });
        expect(configs).toEqual([{ min_corner_strength: 33 }, { min_corner_strength: 20 }]);
        expect(mocks.calib.detectChessboard).not.toHaveBeenCalled();
        expect(result.raw).toEqual({ config: { sweep: true, chess, configs }, result: null });
    });

    it("charuco: the presets get the user's board and uncertainty; a miss is an empty result", async () => {
        const board = { rows: 6, cols: 9, cell_size: 4.8, marker_size_rel: 0.7, dictionary: "DICT_5X5_250" };
        const config = { sweep: true, board, chess: { threshold: 99, uncertainty } };
        const result = await handleCalibTarget("charuco", pixels, 1, 1, config);
        const configs = [{ board, chess: { threshold: 15, uncertainty } }];
        expect(mocks.calib.charucoBest.mock.calls[0]![3]).toEqual(configs);
        expect(mocks.calib.detectCharuco).not.toHaveBeenCalled();
        expect(result.summary.corner_count).toBe(0);
        expect(result.raw).toEqual({ config: { sweep: true, configs }, result: null });
    });

    it("markerboard: no diagnostics, so no circles and no inliers rather than zero of them", async () => {
        const corner = { position: [1, 2], grid: { u: 0, v: 0 }, id: 0, score: 1 };
        mocks.calib.markerBoardBest.mockReturnValueOnce({ corners: [corner], alignment: null, quality: null });
        const board = { rows: 22, cols: 22, circles: [] };
        const result = await handleCalibTarget("markerboard", pixels, 1, 1, { sweep: true, board, chess: {} });
        expect(result.detection.corners).toHaveLength(1);
        expect(result).toMatchObject({ circle_candidates: null, circle_matches: null });
        expect(result.summary).toMatchObject({ circle_match_count: null, alignment_inliers: null });
        expect(result.raw).not.toHaveProperty("diagnostics");
        expect(mocks.calib.diagnoseMarkerBoard).not.toHaveBeenCalled();
    });

    it("the key never reaches a single run", async () => {
        const board = { rows: 6, cols: 9, cell_size: 4.8, marker_size_rel: 0.7, dictionary: "DICT_5X5_250" };
        await handleCalibTarget("charuco", pixels, 1, 1, { sweep: false, board });
        expect(mocks.calib.detectCharuco.mock.calls[0]![4]).not.toHaveProperty("sweep");
    });
});

describe("handleCalibTarget", () => {
    it("chessboard: completes { chess, params } and swaps a tagged variant instead of uniting two", async () => {
        const config = {
            chess: { threshold: 20, refiner: { saddle_point: { radius: 3 } }, strategy: { radon: { ray_radius: 4 } } },
            params: { min_corner_strength: 15 },
        };
        await handleCalibTarget("chessboard", pixels, 1, 1, config);
        const [, , , chess, params] = mocks.calib.detectChessboard.mock.calls[0] as unknown[];
        // `strategy` is `chess | radon`, `refiner` is `null | saddle_point`: each is replaced, never merged.
        expect(chess).toEqual({
            threshold: 20,
            refiner: { saddle_point: { radius: 3 } },
            strategy: { radon: { ray_radius: 4 } },
        });
        expect(params).toEqual({ min_labeled_corners: 8, max_components: 3, min_corner_strength: 15 });
    });

    it("charuco: asks for the defaults of the configured board, and carries the front-end in the params", async () => {
        const config = {
            board: { rows: 6, cols: 9, cell_size: 4.8, marker_size_rel: 0.7, dictionary: "DICT_5X5_250" },
            px_per_square: 40,
            inset_frac: 0.1,
        };
        await handleCalibTarget("charuco", pixels, 1, 1, config);
        expect(mocks.calib.defaultCharucoParams).toHaveBeenCalledWith(6, 9, 0.7, "DICT_5X5_250");
        const [, , , chess, params] = mocks.calib.detectCharuco.mock.calls[0] as [
            unknown,
            unknown,
            unknown,
            unknown,
            Record<string, unknown>,
        ];
        expect(chess).toBeNull();
        expect(params.px_per_square).toBe(40);
        // The library defaults for this board underneath, the edit on top.
        expect(params.inset_frac).toBe(0.1);
    });

    it("charuco: a board that is not found (null from the library) is an empty result, not an error", async () => {
        mocks.calib.charucoResult.mockReturnValueOnce(null);
        const board = { rows: 6, cols: 9, cell_size: 4.8, marker_size_rel: 0.7, dictionary: "DICT_5X5_250" };
        const result = await handleCalibTarget("charuco", pixels, 1, 1, { board });
        expect(result.summary.corner_count).toBe(0);
        expect(result.detection.corners).toEqual([]);
        expect(result.markers).toBeNull();
    });

    it("charuco: says what is missing when the config has no board", async () => {
        await expect(handleCalibTarget("charuco", pixels, 1, 1, {})).rejects.toThrow(/charuco config.board/);
    });

    it("markerboard: merges over the library defaults and sends no separate front-end", async () => {
        const config = {
            board: { rows: 22, cols: 22, circles: [{ cell: { i: 1, j: 2 }, polarity: "white" }] },
            circle_score: { patch_size: 32 },
        };
        await handleCalibTarget("markerboard", pixels, 1, 1, config);
        const [, , , chess, params] = mocks.calib.diagnoseMarkerBoard.mock.calls[0] as [
            unknown,
            unknown,
            unknown,
            unknown,
            Record<string, unknown>,
        ];
        expect(chess).toBeNull();
        expect(params).toEqual(config);
    });
});
