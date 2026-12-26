/**
 * The printed target as the calibration needs it: the numbers a user states about each kind, and
 * the detector they configure. The generator's configs hold the same numbers plus print details.
 */

import { editorDetectionFor, type EditorDetection } from "../../components/targetgen/editorHandoff";
import { defaultConfigForType } from "../../components/targetgen/reducer";
import type {
    CharucoConfig,
    ChessboardConfig,
    MarkerBoardConfig,
    PuzzleboardConfig,
    RingGridConfig,
    TargetConfig,
} from "../../components/targetgen/types";

/**
 * One of the five planar targets, in millimetres. The field names are the generator's.
 *
 * A chessboard needs its square size only: its detector takes no board size and labels whatever
 * grid it finds.
 */
export type CalibrationTarget =
    | { kind: "chessboard"; config: Pick<ChessboardConfig, "squareSizeMm"> }
    | { kind: "charuco"; config: Omit<CharucoConfig, "innerSquareRel"> }
    | { kind: "markerboard"; config: Omit<MarkerBoardConfig, "innerSquareRel"> }
    | { kind: "puzzleboard"; config: Omit<PuzzleboardConfig, "dotDiameterRel"> }
    | { kind: "ringgrid"; config: RingGridConfig };

export type CalibrationTargetKind = CalibrationTarget["kind"];

export const CALIBRATION_TARGET_KINDS: readonly CalibrationTargetKind[] = [
    "chessboard",
    "charuco",
    "markerboard",
    "puzzleboard",
    "ringgrid",
];

/** The calibration target of a generator config; null for a PuzzlePole, which is not planar. */
export function calibrationTargetOf(target: TargetConfig): CalibrationTarget | null {
    switch (target.targetType) {
        case "chessboard":
            return { kind: "chessboard", config: { squareSizeMm: target.config.squareSizeMm } };
        case "charuco": {
            const { innerSquareRel: _print, ...config } = target.config;
            return { kind: "charuco", config };
        }
        case "markerboard": {
            const { innerSquareRel: _print, ...config } = target.config;
            return { kind: "markerboard", config };
        }
        case "puzzleboard": {
            const { dotDiameterRel: _print, ...config } = target.config;
            return { kind: "puzzleboard", config };
        }
        case "ringgrid":
            return { kind: "ringgrid", config: target.config };
        case "puzzlepole":
            return null;
    }
}

/** The generator's default target of a kind, as a starting point for the form. */
export function defaultCalibrationTarget(kind: CalibrationTargetKind): CalibrationTarget {
    const target = { targetType: kind, config: defaultConfigForType(kind) } as TargetConfig;
    return calibrationTargetOf(target)!;
}

/**
 * The detector and its config: the editor's (`editorDetectionFor`), so both pages detect alike.
 * `ringgridTargetJson` is the library-built spec, required for a ring grid.
 */
export function detectionFor(target: CalibrationTarget, ringgridTargetJson?: string): EditorDetection {
    // The generator's print-only fields do not reach a detector config; their defaults fill the type.
    const config = { ...defaultConfigForType(target.kind), ...target.config };
    return editorDetectionFor({ targetType: target.kind, config } as TargetConfig, ringgridTargetJson);
}
