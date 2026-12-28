import { PUZZLE_DEFAULT_DOT_DIAMETER_REL } from "./puzzleboard/constants";
import { isSquareGrid, withGrid } from "./screenTarget";
import type {
    TargetGeneratorState,
    TargetGeneratorAction,
    ChessboardConfig,
    CharucoConfig,
    MarkerBoardConfig,
    RingGridConfig,
    RingGridLattice,
    PuzzleboardConfig,
    PuzzlepoleConfig,
    CircleSpec,
    ScreenSettings,
} from "./types";

/** Compute default circle triangle centered on the board. */
export function defaultCircles(innerRows: number, innerCols: number): [CircleSpec, CircleSpec, CircleSpec] {
    const totalRows = innerRows + 1;
    const totalCols = innerCols + 1;
    const ci = Math.floor((totalRows - 1) / 2);
    const cj = Math.floor((totalCols - 1) / 2);

    return [{ cell: { i: ci, j: cj } }, { cell: { i: ci + 1, j: cj } }, { cell: { i: ci + 1, j: cj + 1 } }];
}

/**
 * What switching to `lattice` changes. `screen` keeps the marker size the user chose, which the
 * default pitch may not leave room for, so the pitch follows it.
 */
export function ringgridLatticeFields(c: RingGridConfig, lattice: RingGridLattice, screen: boolean) {
    const defaults = RINGGRID_LATTICE_DEFAULTS[lattice];
    if (!screen) return defaults;
    const scale = c.markerOuterRadiusMm / DEFAULT_RINGGRID.markerOuterRadiusMm;
    return { ...defaults, pitchMm: defaults.pitchMm * scale };
}

const DEFAULT_CHESSBOARD: ChessboardConfig = {
    innerRows: 7,
    innerCols: 10,
    squareSizeMm: 20,
    innerSquareRel: 0,
};

const DEFAULT_CHARUCO: CharucoConfig = {
    rows: 8,
    cols: 11,
    squareSizeMm: 20,
    markerSizeRel: 0.75,
    dictionary: "DICT_4X4_250",
    borderBits: 1,
    innerSquareRel: 0,
};

const DEFAULT_MARKERBOARD: MarkerBoardConfig = {
    innerRows: 7,
    innerCols: 10,
    squareSizeMm: 20,
    circleDiameterRel: 0.5,
    circles: defaultCircles(7, 10),
    innerSquareRel: 0,
};

export const DEFAULT_RINGGRID: RingGridConfig = {
    lattice: "hex",
    marking: "coded",
    rows: 15,
    longRowCols: 14,
    cols: 12,
    pitchMm: 8.0,
    markerOuterRadiusMm: 5.6,
    markerInnerRadiusMm: 3.2,
    markerRingWidthMm: 0.8,
    profile: "baseline",
    codePeriod: 1,
    originDots: true,
};

/**
 * The grid a lattice starts from when the user switches to it. The two lattices space their
 * markers differently (a hex pitch is an axial step, a rect pitch the centre spacing), so
 * carrying one lattice's pitch over would overlap the markers the library then rejects, or
 * overrun the page. 14 mm is the pitch of the library's own `rect_24x24` preset.
 */
export const RINGGRID_LATTICE_DEFAULTS: Record<
    RingGridLattice,
    Pick<RingGridConfig, "lattice" | "rows" | "longRowCols" | "cols" | "pitchMm">
> = {
    hex: { lattice: "hex", rows: 15, longRowCols: 14, cols: 12, pitchMm: 8 },
    rect: { lattice: "rect", rows: 10, longRowCols: 14, cols: 12, pitchMm: 14 },
};

export const DEFAULT_PUZZLEBOARD: PuzzleboardConfig = {
    rows: 7,
    cols: 10,
    cellSizeMm: 15,
    originRow: 0,
    originCol: 0,
    dotDiameterRel: PUZZLE_DEFAULT_DOT_DIAMETER_REL,
};

// 12 pieces round at 10 mm is a ~38 mm cylinder and a 100 x 140 mm strip, so the
// default fits the generator's default (landscape A4) page. start_row 73 is the
// first period the library lists for 12.
export const DEFAULT_PUZZLEPOLE: PuzzlepoleConfig = {
    circumferenceSquares: 12,
    startRow: 73,
    axialSquares: 10,
    squareSizeMm: 10,
    axialStartCol: 0,
    dotDiameterRel: PUZZLE_DEFAULT_DOT_DIAMETER_REL,
};

export function defaultConfigForType(targetType: string) {
    switch (targetType) {
        case "chessboard":
            return { ...DEFAULT_CHESSBOARD };
        case "charuco":
            return { ...DEFAULT_CHARUCO };
        case "markerboard":
            return { ...DEFAULT_MARKERBOARD, circles: [...DEFAULT_MARKERBOARD.circles] };
        case "ringgrid":
            return { ...DEFAULT_RINGGRID };
        case "puzzleboard":
            return { ...DEFAULT_PUZZLEBOARD };
        case "puzzlepole":
            return { ...DEFAULT_PUZZLEPOLE };
        default:
            return { ...DEFAULT_CHESSBOARD };
    }
}

// pixelPitchMm has no honest prefill (the browser cannot know the panel's physical
// size); 0.25 mm is a placeholder in the range of common desktop monitors, and the
// UI tells the user to replace it from the display's spec sheet.
export const DEFAULT_SCREEN: ScreenSettings = {
    widthPx: 1920,
    heightPx: 1080,
    pixelPitchMm: 0.25,
    marginPx: null,
};

export const INITIAL_STATE: TargetGeneratorState = {
    target: { targetType: "chessboard", config: { ...DEFAULT_CHESSBOARD } },
    page: {
        sizeKind: "a4",
        customWidthMm: 210,
        customHeightMm: 297,
        orientation: "landscape",
        marginMm: 10,
        pngDpi: 300,
        showScaleLine: true,
    },
    medium: "print",
    screen: { ...DEFAULT_SCREEN },
    screenPrefilled: false,
    screenResult: null,
    previewSvg: "",
    validation: { errors: [], warnings: [] },
    configCache: {},
};

export function targetGeneratorReducer(
    state: TargetGeneratorState,
    action: TargetGeneratorAction,
): TargetGeneratorState {
    switch (action.type) {
        case "SET_TARGET_TYPE": {
            const cache = {
                ...state.configCache,
                [state.target.targetType]: state.target.config,
            };
            const config = cache[action.targetType] ?? defaultConfigForType(action.targetType);
            return {
                ...state,
                configCache: cache,
                target: { targetType: action.targetType, config } as TargetGeneratorState["target"],
            };
        }
        case "UPDATE_CONFIG": {
            const merged = { ...state.target.config, ...action.partial };

            // Auto-center circles when markerboard dimensions change
            if (state.target.targetType === "markerboard") {
                const prev = state.target.config;
                const next = merged as MarkerBoardConfig;
                const dimsChanged =
                    ("innerRows" in action.partial && action.partial.innerRows !== prev.innerRows) ||
                    ("innerCols" in action.partial && action.partial.innerCols !== prev.innerCols);
                if (dimsChanged && !("circles" in action.partial)) {
                    next.circles = defaultCircles(next.innerRows, next.innerCols);
                }
            }

            return {
                ...state,
                target: {
                    ...state.target,
                    config: merged,
                } as TargetGeneratorState["target"],
            };
        }
        case "SET_GRID": {
            const { target } = state;
            if (target.targetType !== action.targetType || !isSquareGrid(target)) return state;
            return { ...state, target: withGrid(target, action.rows, action.cols) };
        }
        case "LOAD_CONFIG":
            return {
                ...state,
                target: action.target,
                page: action.page,
            };
        case "UPDATE_PAGE":
            return {
                ...state,
                page: { ...state.page, ...action.partial },
            };
        case "SET_MEDIUM": {
            if (action.medium === state.medium) return state;
            // The display size is prefilled once, the first time Screen is chosen;
            // later visits keep whatever the user has typed.
            const px = action.medium === "screen" && !state.screenPrefilled ? action.displayPx : undefined;
            return {
                ...state,
                medium: action.medium,
                screenPrefilled: state.screenPrefilled || action.medium === "screen",
                screen: px ? { ...state.screen, widthPx: px.widthPx, heightPx: px.heightPx } : state.screen,
                // The two media have separate results and validation; drop the stale ones.
                screenResult: null,
                validation: { errors: [], warnings: [] },
            };
        }
        case "UPDATE_SCREEN":
            return { ...state, screen: { ...state.screen, ...action.partial } };
        case "SET_SCREEN_PREVIEW":
            return { ...state, screenResult: action.result, validation: action.validation };
        case "SET_PREVIEW":
            return {
                ...state,
                previewSvg: action.svg,
                validation: action.validation,
            };
    }
}
