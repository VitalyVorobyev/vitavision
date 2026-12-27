// Domain types for the editor store. Kept free of any import from
// useEditorStore.ts (or anything that imports it) to avoid import cycles —
// this module is the leaf that everything else in the store depends on.

import type { PositionCovariance } from "../../lib/covariance";

/** What a press on the canvas does: pick a feature, or draw the region the selected algorithm reads. */
export type ToolType = "SELECT" | "REGION";
export type FeatureType =
    | "point"
    | "line"
    | "polyline"
    | "bbox"
    | "directed_point"
    | "ring_marker"
    | "aruco_marker"
    | "circle"
    | "labeled_point";
/** `manual`: the region the user draws. `algorithm`: a run's result. */
export type FeatureSource = "manual" | "algorithm";
export type SampleId =
    | "chessboard"
    | "charuco"
    | "markerboard"
    | "ringgrid"
    | "ringgrid-plain"
    | "puzzleboard"
    | "puzzlepole"
    | "parts"
    | "plate"
    | "laser"
    | "upload";

export interface Point2D {
    x: number;
    y: number;
}

export interface GridCoords {
    i: number;
    j: number;
}

export interface GridCell {
    gx: number;
    gy: number;
}

export interface CellOffset {
    di: number;
    dj: number;
}

export interface FeatureMeta {
    kind?: string | undefined;
    score?: number | undefined;
    grid?: GridCoords | undefined;
    gridCell?: GridCell | undefined;
    cornerId?: number | null | undefined;
    markerId?: number | null | undefined;
    targetPosition?: Point2D | null | undefined;
    rotation?: number | undefined;
    hamming?: number | undefined;
    borderScore?: number | undefined;
    code?: number | undefined;
    inverted?: boolean | undefined;
    polarity?: string | undefined;
    contrast?: number | undefined;
    offsetCells?: CellOffset | null | undefined;
    ringness?: number | undefined;
    coverage?: number | undefined;
    /** A measured width in px: between a caliper's edge pair, or of a laser stripe. */
    width?: number | undefined;
}

export interface BaseFeature {
    id: string;
    type: FeatureType;
    source: FeatureSource;
    algorithmId?: string | undefined;
    runId?: string | undefined;
    color?: string | undefined;
    label?: string | undefined;
    meta?: FeatureMeta | undefined;
}

export interface PointFeature extends BaseFeature {
    type: "point";
    x: number;
    y: number;
    angle?: number | undefined;
    /** Position covariance, px² (a board detector's corner with Uncertainty on). */
    covariance?: PositionCovariance | undefined;
}

export interface LineFeature extends BaseFeature {
    type: "line";
    points: [number, number, number, number];
}

export interface PolylineFeature extends BaseFeature {
    type: "polyline";
    points: number[];
}

export interface BBoxFeature extends BaseFeature {
    type: "bbox";
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    /** Points detected on the part in the box, `[x0, y0, x1, y1, …]`, in no particular order. */
    contour?: number[] | undefined;
}

export interface DirectedAxis {
    dx: number;
    dy: number;
    sigmaRad?: number | undefined;
    angleRad?: number | undefined;
}

export interface DirectedPointFeature extends BaseFeature {
    type: "directed_point";
    x: number;
    y: number;
    axes: [DirectedAxis, DirectedAxis];
    score: number;
    contrast?: number | undefined;
    fitRms?: number | undefined;
    /** Position covariance, px² (chess-corners under the `propagated` uncertainty). */
    covariance?: PositionCovariance | undefined;
}

export interface RingMarkerEllipse {
    cx: number;
    cy: number;
    a: number;
    b: number;
    angleDeg: number;
}

export interface RingMarkerFeature extends BaseFeature {
    type: "ring_marker";
    x: number;
    y: number;
    outerEllipse: RingMarkerEllipse;
    innerEllipse: RingMarkerEllipse;
}

export interface ArUcoMarkerFeature extends BaseFeature {
    type: "aruco_marker";
    x: number;
    y: number;
    corners: [number, number, number, number, number, number, number, number];
}

export interface CircleFeature extends BaseFeature {
    type: "circle";
    x: number;
    y: number;
    radius: number;
    score?: number | undefined;
    /** Estimated error of the centre along each axis, px (radsym). */
    centerSigma?: number | undefined;
    /** Estimated error of the radius, px (radsym). */
    radiusSigma?: number | undefined;
}

export interface LabeledPointFeature extends BaseFeature {
    type: "labeled_point";
    x: number;
    y: number;
    score: number;
    gridIndex: { i: number; j: number };
    masterId: number;
    targetPosMm?: { x: number; y: number } | undefined;
    /** Position covariance, px² (a board detector's corner with Uncertainty on). */
    covariance?: PositionCovariance | undefined;
}

export type Feature =
    | PointFeature
    | LineFeature
    | PolylineFeature
    | BBoxFeature
    | DirectedPointFeature
    | RingMarkerFeature
    | ArUcoMarkerFeature
    | CircleFeature
    | LabeledPointFeature;

/** The box or line an algorithm runs on. */
export type RegionFeature = BBoxFeature | LineFeature;

/** A detected corner whose run computed its position covariance. */
export type CornerWithCovariance = (PointFeature | DirectedPointFeature | LabeledPointFeature) & {
    covariance: PositionCovariance;
};

export interface GalleryImage {
    id: string;
    src: string;
    name: string;
    sampleId: SampleId;
    /** The titles of the algorithms the image is for (`ALGORITHM_MANIFEST`). */
    recommendedAlgorithms?: string[];
}

// --- Panel mode, run history, overlay visibility ---

export type PanelMode = "configure" | "results";

/** An algorithm's edited config and the sample it was edited for; on another sample its own defaults apply. */
export interface AlgorithmConfigEntry {
    value: unknown;
    sampleId: SampleId;
}

/**
 * The canvas layers the Layers menu switches: the `image` itself, the `features` a detector found,
 * the drawn `region`, and the target's `algorithmOverlay` (lattice edges and labels).
 */
export type OverlayVisibilityKey = "image" | "features" | "region" | "algorithmOverlay" | "uncertainty";

export interface OverlayToggles {
    edges: boolean;
    labels: boolean;
}

export interface RunSummaryEntry {
    label: string;
    value: string;
}

export interface RunHistoryEntry {
    runId: string;
    algorithmId: string;
    algorithmTitle: string;
    summary: RunSummaryEntry[];
    featureCount: number;
    timestamp: number;
}
