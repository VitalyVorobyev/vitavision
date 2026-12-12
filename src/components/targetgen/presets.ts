import type { TargetType, TargetConfig, PageConfig } from "./types";
import { defaultCircles, DEFAULT_RINGGRID, DEFAULT_PUZZLEBOARD, DEFAULT_PUZZLEPOLE } from "./reducer";

export interface Preset {
    id: string;
    label: string;
    description: string;
    targetType: TargetType;
    target: TargetConfig;
    page: PageConfig;
}

const A4_LANDSCAPE: PageConfig = {
    sizeKind: "a4",
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: "landscape",
    marginMm: 10,
    pngDpi: 300,
    showScaleLine: true,
};

const LETTER_LANDSCAPE: PageConfig = {
    sizeKind: "letter",
    customWidthMm: 215.9,
    customHeightMm: 279.4,
    orientation: "landscape",
    marginMm: 10,
    pngDpi: 300,
    showScaleLine: true,
};

// ── Chessboard presets ───────────────────────────────────────────────────────

export const CHESSBOARD_PRESETS: Preset[] = [
    {
        id: "chess-camera-cal",
        label: "Camera Calibration",
        description: "Standard 7x10 board for OpenCV-style calibration",
        targetType: "chessboard",
        target: {
            targetType: "chessboard",
            config: { innerRows: 7, innerCols: 10, squareSizeMm: 20, innerSquareRel: 0 },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "chess-robotics",
        label: "Robotics",
        description: "Large 5x7 board with 30 mm squares for robotic arm calibration",
        targetType: "chessboard",
        target: {
            targetType: "chessboard",
            config: { innerRows: 5, innerCols: 7, squareSizeMm: 30, innerSquareRel: 0 },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "chess-industrial",
        label: "Industrial QC",
        description: "Dense 9x13 board for high-precision measurement",
        targetType: "chessboard",
        target: {
            targetType: "chessboard",
            config: { innerRows: 9, innerCols: 13, squareSizeMm: 15, innerSquareRel: 0 },
        },
        page: A4_LANDSCAPE,
    },
];

// ── ChArUco presets ──────────────────────────────────────────────────────────

export const CHARUCO_PRESETS: Preset[] = [
    {
        id: "charuco-camera-cal",
        label: "Camera Calibration",
        description: "8x11 board with 4x4 dictionary for general calibration",
        targetType: "charuco",
        target: {
            targetType: "charuco",
            config: {
                rows: 8,
                cols: 11,
                squareSizeMm: 20,
                markerSizeRel: 0.75,
                dictionary: "DICT_4X4_250",
                borderBits: 1,
                innerSquareRel: 0,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "charuco-robotics",
        label: "Robotics",
        description: "6x8 board with large squares and AprilTag dictionary",
        targetType: "charuco",
        target: {
            targetType: "charuco",
            config: {
                rows: 6,
                cols: 8,
                squareSizeMm: 30,
                markerSizeRel: 0.7,
                dictionary: "DICT_APRILTAG_36h11",
                borderBits: 1,
                innerSquareRel: 0,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "charuco-industrial",
        label: "Industrial QC",
        description: "Dense 10x14 board with 6x6 dictionary for precision",
        targetType: "charuco",
        target: {
            targetType: "charuco",
            config: {
                rows: 10,
                cols: 14,
                squareSizeMm: 15,
                markerSizeRel: 0.8,
                dictionary: "DICT_6X6_250",
                borderBits: 1,
                innerSquareRel: 0,
            },
        },
        page: A4_LANDSCAPE,
    },
];

// ── Marker Board presets ─────────────────────────────────────────────────────

export const MARKERBOARD_PRESETS: Preset[] = [
    {
        id: "marker-camera-cal",
        label: "Camera Calibration",
        description: "Standard 7x10 board with default circle markers",
        targetType: "markerboard",
        target: {
            targetType: "markerboard",
            config: {
                innerRows: 7,
                innerCols: 10,
                squareSizeMm: 20,
                circleDiameterRel: 0.5,
                circles: defaultCircles(7, 10),
                innerSquareRel: 0,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "marker-robotics",
        label: "Robotics",
        description: "Large 5x7 board with prominent circle markers",
        targetType: "markerboard",
        target: {
            targetType: "markerboard",
            config: {
                innerRows: 5,
                innerCols: 7,
                squareSizeMm: 30,
                circleDiameterRel: 0.6,
                circles: defaultCircles(5, 7),
                innerSquareRel: 0,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "marker-letter",
        label: "Letter Paper",
        description: "US Letter sized 6x9 board for North American paper",
        targetType: "markerboard",
        target: {
            targetType: "markerboard",
            config: {
                innerRows: 6,
                innerCols: 9,
                squareSizeMm: 20,
                circleDiameterRel: 0.5,
                circles: defaultCircles(6, 9),
                innerSquareRel: 0,
            },
        },
        page: LETTER_LANDSCAPE,
    },
];

// ── Ring Grid presets ───────────────────────────────────────────────────────

export const RINGGRID_PRESETS: Preset[] = [
    {
        id: "ringgrid-200mm",
        label: "200mm Hex Grid",
        description: "Standard 15×14 hex grid at 8 mm pitch (~200 mm board)",
        targetType: "ringgrid",
        target: { targetType: "ringgrid", config: { ...DEFAULT_RINGGRID } },
        page: A4_LANDSCAPE,
    },
    {
        id: "ringgrid-compact",
        label: "Compact Grid",
        description: "9×8 grid at 10 mm pitch for smaller setups",
        targetType: "ringgrid",
        target: {
            targetType: "ringgrid",
            config: {
                ...DEFAULT_RINGGRID,
                rows: 9,
                longRowCols: 8,
                pitchMm: 10,
                markerOuterRadiusMm: 6.5,
                markerInnerRadiusMm: 3.0,
                markerRingWidthMm: 1.0,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "ringgrid-large",
        label: "Large Grid (Extended)",
        description: "20×18 grid at 6 mm pitch with extended codebook",
        targetType: "ringgrid",
        target: {
            targetType: "ringgrid",
            config: {
                ...DEFAULT_RINGGRID,
                rows: 34,
                longRowCols: 38,
                pitchMm: 3.5,
                markerOuterRadiusMm: 2.5,
                markerInnerRadiusMm: 1.1,
                markerRingWidthMm: 0.4,
                profile: "extended",
            },
        },
        page: A4_LANDSCAPE,
    },
    // The two built-in presets of `@vitavision/ringgrid` (`target_preset_json`), as the config
    // fields that rebuild them. `scripts/test-target-generators.ts` pins both to the library's
    // output, so a changed preset upstream fails there rather than drifting here.
    {
        id: "ringgrid-library-default-hex",
        label: "Library default hex",
        description: "The library's default_hex preset: 15×14 coded hex grid at 8 mm pitch (~200 mm board)",
        targetType: "ringgrid",
        target: {
            targetType: "ringgrid",
            config: {
                ...DEFAULT_RINGGRID,
                markerOuterRadiusMm: 4.8,
                markerInnerRadiusMm: 3.2,
                markerRingWidthMm: 1.152,
            },
        },
        page: A4_LANDSCAPE,
    },
    {
        id: "ringgrid-library-rect-24x24",
        label: "24×24 plain rect",
        description: "The library's rect_24x24 preset: plain 24×24 square lattice with origin dots, on a 360 mm sheet",
        targetType: "ringgrid",
        target: {
            targetType: "ringgrid",
            config: {
                ...DEFAULT_RINGGRID,
                lattice: "rect",
                marking: "plain",
                rows: 24,
                cols: 24,
                pitchMm: 14,
                markerOuterRadiusMm: 5.6,
                markerInnerRadiusMm: 2.8,
                originDots: true,
            },
        },
        page: { ...A4_LANDSCAPE, sizeKind: "custom", customWidthMm: 360, customHeightMm: 360 },
    },
];

// ── PuzzleBoard presets ──────────────────────────────────────────────────────

export const PUZZLEBOARD_PRESETS: Preset[] = [
    {
        id: "puzzleboard-default",
        label: "Default 7×10",
        description: "Standard 7×10 board with 15 mm cells",
        targetType: "puzzleboard",
        target: { targetType: "puzzleboard", config: { ...DEFAULT_PUZZLEBOARD } },
        page: A4_LANDSCAPE,
    },
];

// ── PuzzlePole presets ───────────────────────────────────────────────────────

const A4_PORTRAIT: PageConfig = { ...A4_LANDSCAPE, orientation: "portrait" };

export const PUZZLEPOLE_PRESETS: Preset[] = [
    {
        id: "puzzlepole-small",
        label: "Small pole",
        description: "12 squares round at 10 mm: a ~38 mm cylinder, 100 x 140 mm strip",
        targetType: "puzzlepole",
        target: { targetType: "puzzlepole", config: { ...DEFAULT_PUZZLEPOLE } },
        page: A4_LANDSCAPE,
    },
    {
        id: "puzzlepole-medium",
        label: "Medium pole",
        description: "24 squares round at 10 mm: a ~76 mm cylinder, 80 x 260 mm strip (A4 portrait)",
        targetType: "puzzlepole",
        target: {
            targetType: "puzzlepole",
            config: { ...DEFAULT_PUZZLEPOLE, circumferenceSquares: 24, startRow: 75, axialSquares: 8 },
        },
        page: A4_PORTRAIT,
    },
];

export function presetsForType(targetType: TargetType): Preset[] {
    switch (targetType) {
        case "chessboard":
            return CHESSBOARD_PRESETS;
        case "charuco":
            return CHARUCO_PRESETS;
        case "markerboard":
            return MARKERBOARD_PRESETS;
        case "ringgrid":
            return RINGGRID_PRESETS;
        case "puzzleboard":
            return PUZZLEBOARD_PRESETS;
        case "puzzlepole":
            return PUZZLEPOLE_PRESETS;
    }
}
