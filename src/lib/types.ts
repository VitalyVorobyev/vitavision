/**
 * Shared type definitions for CV algorithm results and configurations.
 *
 * These types describe the shapes of WASM detection results consumed by
 * adapters, overlays, and UI components. Previously they also described
 * server API contracts — the backend has been removed; all processing
 * is now client-side via WASM.
 */

import type { PositionCovariance } from "./covariance";

export type StorageMode = "r2" | "local";
export type ConfidenceLevel = "low" | "medium" | "high";
export type CalibrationTargetAlgorithm = "chessboard" | "charuco" | "markerboard";
export type CalibrationTargetKind = "chessboard" | "charuco" | "checkerboard_marker";
export type DictionaryName =
    | "DICT_4X4_1000"
    | "DICT_4X4_100"
    | "DICT_4X4_250"
    | "DICT_4X4_50"
    | "DICT_5X5_1000"
    | "DICT_5X5_100"
    | "DICT_5X5_250"
    | "DICT_5X5_50"
    | "DICT_6X6_1000"
    | "DICT_6X6_100"
    | "DICT_6X6_250"
    | "DICT_6X6_50"
    | "DICT_7X7_1000"
    | "DICT_7X7_100"
    | "DICT_7X7_250"
    | "DICT_7X7_50"
    | "DICT_APRILTAG_16h5"
    | "DICT_APRILTAG_25h9"
    | "DICT_APRILTAG_36h10"
    | "DICT_APRILTAG_36h11"
    | "DICT_ARUCO_MIP_36h12"
    | "DICT_ARUCO_ORIGINAL";

// ── Chess Corners ───────────────────────────────────────────────────────────

export interface ChessCornerAxis {
    angle_rad: number;
    angle_deg: number;
    /**
     * Standard error of the axis fit in radians (chess-corners `fit_std_error`; called `sigma`
     * before 2.0): a fit-quality score, lower is cleaner, pi means no information. It is not
     * a calibrated 1-sigma bound on the angle.
     */
    fit_std_error_rad: number;
    direction: { dx: number; dy: number };
}

export interface ChessCornerFeature {
    id: string;
    x: number;
    y: number;
    x_norm: number;
    y_norm: number;
    response: number;
    // chess-corners 1.x dropped `contrast` and `fit_rms` from the detection
    // output (stride 9 → 7); the corner prefilter is now a gate on the axes'
    // fit standard error, exposed as `fit_std_error_rad` below.
    axes: [ChessCornerAxis, ChessCornerAxis];
    confidence: number;
    confidence_level: ConfidenceLevel;
    /**
     * Position covariance, px² (`ChessDetector.positionCovariance()`); present only under the
     * `propagated` uncertainty and for a corner the library reports one for.
     */
    covariance?: PositionCovariance | undefined;
}

export interface ChessCornersResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    image_width: number;
    image_height: number;
    frame: {
        name: "image_px_center";
        origin: "top_left";
        x_axis: "right";
        y_axis: "down";
        units: "pixels";
    };
    summary: {
        count: number;
        response_min: number | null;
        response_max: number | null;
        response_mean: number | null;
        confidence_min: number | null;
        confidence_max: number | null;
        /** Median 1σ major semi-axis of the corners' position covariance, px; null without one. */
        median_sigma_px: number | null;
        /** Image noise σ in grey levels the covariance was propagated from (`noiseSigma()`); null without one. */
        noise_sigma: number | null;
        runtime_ms: number;
    };
    corners: ChessCornerFeature[];
}

// ── Calibration Targets ─────────────────────────────────────────────────────

export interface FramePoint {
    x: number;
    y: number;
}

/**
 * A marker-board circle in **library** coordinates, as sent to and returned by
 * `@vitavision/calib-targets`.
 *
 * Per the calib-targets workspace convention ("i right, j down"), `i` is the
 * COLUMN and `j` is the ROW — the transpose of how this app talks about board
 * cells everywhere a user can see them. Config that a user types lives in
 * `MarkerCircleCell` below and is transposed at the library boundary; this
 * type is only for payloads crossing that boundary.
 */
export interface MarkerCircleSpec {
    /** Column index (x), counting from the left. */
    i: number;
    /** Row index (y), counting from the top. */
    j: number;
    polarity: "white" | "black";
}

/**
 * A marker-board circle in **app** coordinates: plain row and column, matching
 * the "Row"/"Col" fields the target generator has always shown.
 *
 * Both the generator and the detector express user-entered cells this way, so
 * the same three cells typed into either form mean the same three squares.
 * They did not before: the detector form exposed the library's raw `i`/`j`
 * while the generator wrote row/col, so identical input described cells
 * mirrored about the diagonal. The detector absorbed that silently — a clean
 * 3-of-3 circle match with a grid alignment matrix of [[0,1],[1,0]] instead of
 * the identity, i.e. a board frame reflected about the diagonal.
 */
export interface MarkerCircleCell {
    row: number;
    col: number;
    polarity: "white" | "black";
}

export interface CalibrationCorner {
    id: string;
    x: number;
    y: number;
    x_norm: number;
    y_norm: number;
    score: number;
    grid: { i: number; j: number } | null;
    corner_id: number | null;
    target_position: FramePoint | null;
    /** `position_covariance`, px²; present only when the front-end's `uncertainty` is on and the image's noise is known. */
    covariance?: PositionCovariance | undefined;
}

export interface CalibrationMarker {
    id: number;
    grid_cell: { gx: number; gy: number };
    rotation: number;
    hamming: number;
    score: number;
    border_score: number;
    code: number;
    inverted: boolean;
    corners_rect: FramePoint[];
    corners_img: FramePoint[] | null;
}

export interface CalibrationCircleCandidate {
    center_img: FramePoint;
    cell: { i: number; j: number };
    polarity: "white" | "black";
    score: number;
    contrast: number;
}

export interface CalibrationCircleMatch {
    expected: {
        cell: { i: number; j: number };
        polarity: "white" | "black";
    };
    matched_index: number | null;
    offset_cells: { di: number; dj: number } | null;
}

/**
 * `quality` of a calib-targets detection (`DetectionQuality`, calib-targets-core 0.18): how
 * well the delivered corners are localized. The covariance figures are null unless the
 * ChESS front-end computes position covariances (`chess.uncertainty`, off by default).
 */
export interface CalibrationDetectionQuality {
    noise_sigma: number | null;
    covariance_coverage: number;
    median_sigma_px: number | null;
    p95_sigma_px: number | null;
    /** Corners with enough grid neighbours for the leave-one-out prediction. */
    local_residual_count: number;
    /** RMS of each corner's distance from the position its grid neighbours predict, px. */
    local_residual_rms_px: number | null;
    variance_factor_count: number;
    variance_factor: number | null;
}

/**
 * What a calib-targets run called the library with and what the library returned, as plain JSON
 * (`unwrapMaps`), before any adaptation. The worker attaches it to its result as `raw`.
 */
export interface CalibRawRun {
    /** The document the detector ran with, completed from the library defaults; for a sweep, `sweep: true` and the configs tried. */
    config: Record<string, unknown>;
    /** The library's detection, or null when nothing was found. */
    result: unknown;
    /** The library's diagnostics, for a detector the editor runs through `diagnose_*`. */
    diagnostics?: unknown;
}

export interface CalibrationTargetResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    algorithm: CalibrationTargetAlgorithm;
    image_width: number;
    image_height: number;
    frame: {
        name: "image_px_center";
        origin: "top_left";
        x_axis: "right";
        y_axis: "down";
        units: "pixels";
    };
    summary: {
        corner_count: number;
        marker_count: number | null;
        circle_candidate_count: number | null;
        circle_match_count: number | null;
        alignment_inliers: number | null;
        /** Circles consistent with the best *competing* board frame (marker board only). */
        alignment_runner_up_inliers: number | null;
        runtime_ms: number;
    };
    detection: {
        kind: CalibrationTargetKind;
        corners: CalibrationCorner[];
    };
    markers: CalibrationMarker[] | null;
    alignment: {
        transform: { a: number; b: number; c: number; d: number };
        translation: [number, number];
    } | null;
    circle_candidates: CalibrationCircleCandidate[] | null;
    circle_matches: CalibrationCircleMatch[] | null;
    /** Null when nothing was detected. */
    quality: CalibrationDetectionQuality | null;
    /** Grid cell size in pixels (median edge length of the labelled grid); only the chessboard detector reports it. */
    cell_size: number | null;
}

// ── Ringgrid ────────────────────────────────────────────────────────────────

export interface RinggridEllipse {
    cx: number;
    cy: number;
    a: number;
    b: number;
    angle: number;
}

/**
 * `diagnostics.markers[i].decode` of `detect_with_diagnostics` (ringgrid 0.20 `DecodeMetrics`).
 * It carries no codeword distance or margin.
 */
export interface RinggridDecodeMetrics {
    observed_word: number;
    best_id: number;
    /**
     * Rotation of the printed code in sectors of 16, in `[0, 16)`, with a sub-sector fraction:
     * sector `j` starts at parametric angle `(j + rotation) · 2π/16` on the outer ellipse, from its major axis.
     */
    rotation: number;
}

/** The slice of `diagnostics.markers[i].fit` the editor keeps. */
export interface RinggridFitMetrics {
    rms_residual_outer: number | null;
    rms_residual_inner: number | null;
    ransac_inlier_ratio_outer: number | null;
    ransac_inlier_ratio_inner: number | null;
    h_reproj_err_px: number | null;
}

/** `diagnostics.ransac`: the board homography fit, present when one was fitted. */
export interface RinggridRansacStats {
    n_candidates: number;
    n_inliers: number;
    threshold_px: number;
    mean_err_px: number;
    p95_err_px: number;
}

/** The frame of the markers' lattice coordinates; absent when no marker was labelled. */
export interface RinggridBoardFrame {
    /**
     * `absolute`: anchored on the board's origin cell by the codes or the origin dots.
     * `relative_canonical`: a plain board whose origin was not resolved. Its coordinates are fixed only up to
     * the lattice's symmetry, and its markers have no `board_xy_mm`.
     */
    kind: "absolute" | "relative_canonical";
    /** Every target cell was found. */
    complete: boolean;
}

export interface RinggridDetectedMarker {
    /** Identified codeword id; null when the marker was not identified or carries no code. */
    id: number | null;
    confidence: number;
    center: FramePoint;
    ellipse_outer: RinggridEllipse;
    ellipse_inner: RinggridEllipse;
    /** Null for a marker labelled without reading its code (e.g. added by completion). */
    decode: RinggridDecodeMetrics | null;
    fit: RinggridFitMetrics | null;
    /** Lattice cell: `(q, r)` on a hex board, `(col, row)` on a rect one. Null for an unlabelled marker. */
    grid_coord: { i: number; j: number } | null;
    board_xy_mm: FramePoint | null;
}

export interface RinggridDetectResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    image_width: number;
    image_height: number;
    summary: {
        marker_count: number;
        /** Markers whose code was read (a `decode` block). */
        decoded_count: number;
        ransac: RinggridRansacStats | null;
        board_frame: RinggridBoardFrame | null;
        runtime_ms: number;
    };
    markers: RinggridDetectedMarker[];
}

// ── Puzzleboard ─────────────────────────────────────────────────────────────

export interface PuzzleBoardSpec {
    rows: number;
    cols: number;
    cell_size: number;
    origin_row: number;
    origin_col: number;
}

export type PuzzleBoardSearchMode = { kind: "full" } | { kind: "fixed_board" };

export interface PuzzleBoardDecodeConfig {
    min_window: number;
    min_bit_confidence: number;
    max_bit_error_rate: number;
    search_all_components: boolean;
    sample_radius_rel: number;
    search_mode: PuzzleBoardSearchMode;
}

export interface PuzzleBoardParams {
    chessboard: Record<string, unknown>;
    board: PuzzleBoardSpec;
    decode: PuzzleBoardDecodeConfig;
}

export interface GridTransform {
    a: number;
    b: number;
    c: number;
    d: number;
}

export interface GridAlignment {
    transform: GridTransform;
    translation: [number, number];
}

export interface PuzzleBoardDecodeInfo {
    edges_observed: number;
    edges_matched: number;
    mean_confidence: number;
    bit_error_rate: number;
    master_origin_row: number;
    master_origin_col: number;
}

export interface PuzzleBoardObservedEdge {
    row: number;
    col: number;
    orientation: "horizontal" | "vertical";
    bit: 0 | 1;
    confidence: number;
}

export interface PuzzleBoardLabeledCorner {
    id: string;
    x: number;
    y: number;
    score: number;
    grid: { i: number; j: number } | null;
    master_id: number | null;
    target_position: FramePoint | null;
    /** As on `CalibrationCorner`. */
    covariance?: PositionCovariance | undefined;
}

export interface PuzzleBoardDetectResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    image_width: number;
    image_height: number;
    frame: {
        name: "image_px_center";
        origin: "top_left";
        x_axis: "right";
        y_axis: "down";
        units: "pixels";
    };
    summary: {
        corner_count: number;
        mean_confidence: number;
        bit_error_rate: number;
        master_origin: [number, number];
        runtime_ms: number;
    };
    detection: {
        kind: "puzzleboard";
        corners: PuzzleBoardLabeledCorner[];
    };
    alignment: GridAlignment;
    decode: PuzzleBoardDecodeInfo;
    observed_edges: PuzzleBoardObservedEdge[];
    /** Null when nothing was detected. */
    quality: CalibrationDetectionQuality | null;
}

// ── PuzzlePole ──────────────────────────────────────────────────────────────

/** `PuzzlePoleSpec`: which strip of the master pattern is wrapped round the cylinder. */
export interface PuzzlePoleSpec {
    circumference_squares: number;
    start_row: number;
    axial_start_col: number;
    axial_squares: number;
    cell_size_mm: number;
}

export interface PuzzlePoleCorner {
    id: string;
    /** Detector frame: the centre of pixel `i` at `i`, as calib-targets reports it. */
    x: number;
    y: number;
    score: number;
    /** `grid {u, v}`: `i` runs along the axis, `j` round the circumference. */
    grid: { i: number; j: number } | null;
    /** The corner's id on the pole (`j * axial corner columns + i`). */
    master_id: number | null;
    /** `surface_position`: the corner on the unrolled strip, mm (axial, around). */
    surface_position: FramePoint | null;
    /** `object_position`: the corner on the cylinder, mm, in the pole's frame. */
    object_position: [number, number, number] | null;
    /** As on `CalibrationCorner`. */
    covariance?: PositionCovariance | undefined;
}

export interface PuzzlePoleDecodeInfo {
    edges_observed: number;
    edges_matched: number;
    mean_confidence: number;
    bit_error_rate: number;
}

export interface PuzzlePoleDetectResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    image_width: number;
    image_height: number;
    frame: {
        name: "image_px_center";
        origin: "top_left";
        x_axis: "right";
        y_axis: "down";
        units: "pixels";
    };
    summary: {
        corner_count: number;
        /** Distinct circumference rows (`grid.v`) with a decoded corner. */
        rings_seen: number;
        runtime_ms: number;
    };
    detection: { kind: "puzzlepole"; corners: PuzzlePoleCorner[] };
    /** Null when no pole was decoded. */
    decode: PuzzlePoleDecodeInfo | null;
    /** The pole the detection was decoded against; null when none was. */
    spec: PuzzlePoleSpec | null;
    /** Null when nothing was detected. */
    quality: CalibrationDetectionQuality | null;
}

// ── Radsym ──────────────────────────────────────────────────────────────────

/** One circle of `detect_circles_detailed_with`. */
export interface RadsymCircle {
    id: string;
    x: number;
    y: number;
    radius: number;
    /** Support score in [0, 1]: ringness × coverage, roughly the visible fraction of the circle. */
    score: number;
    ringness: number;
    coverage: number;
    /** Estimated error of the centre along each axis, px; `null` when unknown. */
    center_sigma: number | null;
    /** Estimated error of the radius, px; `null` when unknown. */
    radius_sigma: number | null;
}

export interface RadsymResult {
    status: "success";
    key: string;
    storage_mode: StorageMode;
    image_width: number;
    image_height: number;
    frame: {
        name: "image_px_center";
        origin: "top_left";
        x_axis: "right";
        y_axis: "down";
        units: "pixels";
    };
    summary: {
        count: number;
        /** Median `center_sigma` of the circles that have one. */
        median_sigma_px: number | null;
        runtime_ms: number;
    };
    circles: RadsymCircle[];
}

// ── Algorithms that read a drawn region ─────────────────────────────────────

/** A block of whole pixels: columns `x … x + width - 1`, rows `y … y + height - 1`. */
export interface BoxRegion {
    shape: "box";
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A directed segment, in pixel-centre coordinates. */
export interface LineRegion {
    shape: "line";
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

/** The part of the image the user points an algorithm at. */
export type RunRegion = BoxRegion | LineRegion;

/*
 * The results below are the packages' own JSON documents (positions in pixel-centre coordinates,
 * angles clockwise on screen) with the run time added.
 */

/** One match of `match_region_json` (@vitavision/corrmatch). */
export interface TemplateMatch {
    /** The centre of the template on the match; the template turns about it. */
    center_x: number;
    center_y: number;
    angle_deg: number;
    /** Size of the object relative to the template. */
    scale: number;
    /** ZNCC in [-1, 1], or minus the mean squared difference. */
    score: number;
}

export interface TemplateMatchResult {
    /** Best first. */
    matches: TemplateMatch[];
    template_width: number;
    template_height: number;
    runtime_ms: number;
}

/** One match of `shape_match` (@vitavision/vision-metrology). */
export interface ShapeMatch {
    /** Where the model's origin lands. */
    x: number;
    y: number;
    angle_deg: number;
    /** Present only when a scale range was searched. */
    scale?: number | undefined;
    score: number;
    /** The model's edge points on the match: an unordered set, not an outline to join up. */
    contour: Array<[number, number]>;
}

export interface ShapeMatchResult {
    model: { points: number; origin: [number, number] };
    /** Best first. */
    matches: ShapeMatch[];
    /** The taught region. */
    region: BoxRegion;
    runtime_ms: number;
}

/** One edge of `caliper` (@vitavision/vision-metrology). */
export interface CaliperEdge {
    x: number;
    y: number;
    /** Distance along the line from its start, px. */
    distance: number;
    /** Absolute derivative response, grey levels per px. */
    amplitude: number;
    polarity: "rising" | "falling";
}

export interface CaliperResult {
    /** The measured rectangle: start and end of one long side, then end and start of the other. */
    corners: [[number, number], [number, number], [number, number], [number, number]];
    edges: CaliperEdge[];
    /** Neighbouring edges of opposite polarity, whatever the edge filters say. */
    pairs: Array<{ first: CaliperEdge; second: CaliperEdge; width: number }>;
    /** Why there are no edges (`RejectReason` in snake case); null when there are some. */
    rejected: string | null;
    runtime_ms: number;
}

/** One scan of `laser_stripe` (@vitavision/vision-metrology); the numbers are null when not valid. */
export interface LaserSample {
    /** The row (axis `rows`) or the column (axis `columns`). */
    scan: number;
    center: number | null;
    width: number | null;
    valid: boolean;
}

export interface LaserStripeResult {
    axis: "rows" | "columns";
    scan_count: number;
    valid_count: number;
    mean_width: number | null;
    samples: LaserSample[];
    runtime_ms: number;
}
