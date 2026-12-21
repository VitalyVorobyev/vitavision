/**
 * The editor algorithm and config that detect a generated target: the editor's own starting
 * config for that detector with the board replaced by the one the generator describes, so the
 * detector looks for exactly the printed board.
 *
 * Board conventions (checked by a real detection of the simulated image of each kind, see
 * `scripts/test-wasm-schemas.ts`):
 * - ChArUco and PuzzleBoard `rows` / `cols` are square counts, as in the generator;
 * - the marker board counts inner corners, as the generator does, and takes `cell_size` so its
 *   corners carry board-frame `target_position`s; its circle cells are "i right, j down", the
 *   transpose of the generator's (row, col) — the same swap `printableDocument.ts` makes;
 * - the ring grid takes the library-built target spec itself.
 */

import type { ConfigDocument } from "../editor/algorithms/types";
import { initialConfig as chessboardInitial } from "../editor/algorithms/calibrationTargets/chessboard/config";
import { initialConfig as charucoInitial } from "../editor/algorithms/calibrationTargets/charuco/config";
import { initialConfig as markerboardInitial } from "../editor/algorithms/calibrationTargets/markerboard/config";
import { initialConfig as puzzleboardInitial } from "../editor/algorithms/puzzleboard/config";
import { initialConfig as ringgridInitial } from "../editor/algorithms/ringgrid/config";
import { mergeConfig } from "../../lib/wasm/worker/util";
import type { TargetConfig } from "./types";

export interface EditorDetection {
    algorithmId: string;
    config: ConfigDocument;
}

/**
 * The detector for `target`. `ringgridTargetJson` is the library-built `ringgrid.target.v6`
 * spec (`ringgridTargetJsonWasm`), required for a ring grid.
 */
export function editorDetectionFor(target: TargetConfig, ringgridTargetJson?: string): EditorDetection {
    switch (target.targetType) {
        case "chessboard":
            return { algorithmId: "chessboard", config: structuredClone(chessboardInitial) };
        case "charuco": {
            const c = target.config;
            return {
                algorithmId: "charuco",
                config: mergeConfig(charucoInitial, {
                    board: {
                        rows: c.rows,
                        cols: c.cols,
                        cell_size: c.squareSizeMm,
                        marker_size_rel: c.markerSizeRel,
                        dictionary: c.dictionary,
                        marker_layout: "opencv_charuco",
                        border_bits: c.borderBits,
                    },
                }),
            };
        }
        case "markerboard": {
            const c = target.config;
            const circles = c.circles.map((circle) => ({
                cell: { i: circle.cell.j, j: circle.cell.i },
                // The generator's parity rule (printableDocument.ts): white when row + col is even.
                polarity: (circle.cell.i + circle.cell.j) % 2 === 0 ? "white" : "black",
            }));
            return {
                algorithmId: "markerboard",
                config: {
                    ...structuredClone(markerboardInitial),
                    board: {
                        rows: c.innerRows,
                        cols: c.innerCols,
                        circles,
                        circle_diameter_rel: c.circleDiameterRel,
                        cell_size: c.squareSizeMm,
                    },
                },
            };
        }
        case "puzzleboard": {
            const c = target.config;
            return {
                algorithmId: "puzzleboard",
                config: mergeConfig(puzzleboardInitial, {
                    board: {
                        rows: c.rows,
                        cols: c.cols,
                        cell_size: c.cellSizeMm,
                        origin_row: c.originRow,
                        origin_col: c.originCol,
                    },
                }),
            };
        }
        case "ringgrid": {
            if (ringgridTargetJson === undefined) throw new Error("a ring grid needs its library-built target spec");
            const board = JSON.parse(ringgridTargetJson) as { coding?: Record<string, unknown> };
            // The form shows which codebook is chosen; the library leaves the base one implicit.
            if (board.coding && typeof board.coding.kind === "string" && board.coding.kind.startsWith("coded")) {
                board.coding.codebook_profile ??= "base";
            }
            return {
                algorithmId: "ringgrid",
                config: {
                    board,
                    config: structuredClone(ringgridInitial.config) as ConfigDocument,
                },
            };
        }
        case "puzzlepole":
            throw new Error("PuzzlePole has no planar detector for the camera view");
    }
}
