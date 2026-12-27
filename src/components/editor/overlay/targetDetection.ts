import {
    edgeBitsFromPuzzleboard,
    isLatticeKind,
    type TargetCircle,
    type TargetCorner,
    type TargetDetection,
    type TargetKind,
    type TargetMarker,
    type TargetRing,
} from "@vitavision/overlays";

import type { PuzzleBoardDetectResult } from "../../../lib/types";
import type {
    ArUcoMarkerFeature,
    BBoxFeature,
    DirectedPointFeature,
    Feature,
    LabeledPointFeature,
    LineFeature,
    OverlayToggles,
    PointFeature,
    PolylineFeature,
    RingMarkerFeature,
} from "../../../store/editor/useEditorStore";

/*
 * The one place that turns what the editor stores (features, in the detector's own pixel frame)
 * into what `@vitavision/overlays` draws (a `TargetDetection`). Every id is the feature's id, so
 * a hit or hover on the overlay maps straight back to the feature.
 */

const DEG_TO_RAD = Math.PI / 180;

/** What each algorithm detects, so the overlay knows whether to join corners into a lattice. */
const ALGORITHM_KINDS: Readonly<Record<string, TargetKind>> = {
    "chess-corners": "corners",
    chessboard: "chessboard",
    charuco: "charuco",
    markerboard: "markerboard",
    ringgrid: "ringgrid",
    radsym: "corners",
    puzzleboard: "puzzleboard",
    // The overlay has no pole kind: a pole is drawn as a PuzzleBoard lattice, without edge bits
    // (as @vitavision/overlays' own calib-targets mapping draws it).
    puzzlepole: "puzzleboard",
};

/** The detection kind of an algorithm's features: loose corners for one that finds no calibration target. */
export function detectionKindOf(algorithmId: string | undefined): TargetKind {
    return (algorithmId ? ALGORITHM_KINDS[algorithmId] : undefined) ?? "corners";
}

/** Whether an algorithm's overlay draws lattice edges (the Grid edges toggle means something). */
export function hasLatticeOverlay(algorithmId: string | undefined): boolean {
    return isLatticeKind(detectionKindOf(algorithmId));
}

/** The overlay toggles that change what an algorithm's overlay draws. */
export function overlayTogglesOf(algorithmId: string | undefined): (keyof OverlayToggles)[] {
    if (hasLatticeOverlay(algorithmId)) return ["edges", "labels"];
    return detectionKindOf(algorithmId) === "ringgrid" ? ["labels"] : [];
}

/** A box, line or polyline an algorithm made: `MeasurementOverlay` draws these. */
export type MeasurementFeature = BBoxFeature | LineFeature | PolylineFeature;

export function isMeasurementFeature(feature: Feature): feature is MeasurementFeature {
    return feature.type === "bbox" || feature.type === "line" || feature.type === "polyline";
}

function directedCorner(feature: DirectedPointFeature): TargetCorner {
    const [first, second] = feature.axes;
    return {
        id: feature.id,
        x: feature.x,
        y: feature.y,
        score: feature.score,
        angle: Math.atan2(first.dy, first.dx),
        angle2: Math.atan2(second.dy, second.dx),
        label: feature.label,
    };
}

function gridCorner(feature: PointFeature | LabeledPointFeature): TargetCorner {
    const labeled = feature.type === "labeled_point";
    const grid = labeled ? feature.gridIndex : feature.meta?.grid;
    return {
        id: feature.id,
        x: feature.x,
        y: feature.y,
        score: labeled ? feature.score : feature.meta?.score,
        i: grid?.i,
        j: grid?.j,
        // A board labels its corners by lattice index; a loose point keeps the label it was given.
        label: grid ? undefined : feature.label,
    };
}

/** A marker board's matched or candidate circle: a `point` feature that carries a printed polarity. */
function isCircleFeature(feature: Feature): feature is PointFeature {
    return (
        feature.type === "point" && (feature.meta?.kind === "circle_match" || feature.meta?.kind === "circle_candidate")
    );
}

function circleOf(feature: PointFeature): TargetCircle {
    const grid = feature.meta?.grid;
    return {
        id: feature.id,
        x: feature.x,
        y: feature.y,
        polarity: feature.meta?.polarity === "black" ? "black" : "white",
        i: grid?.i,
        j: grid?.j,
    };
}

function markerOf(feature: ArUcoMarkerFeature): TargetMarker {
    const markerId = feature.meta?.markerId;
    return { id: feature.id, corners: feature.corners, label: markerId == null ? undefined : String(markerId) };
}

/** A ring's id, or its lattice cell when it has none (a plain ring carries no code). */
function ringLabel({ meta }: RingMarkerFeature): string | undefined {
    if (meta?.markerId != null) return String(meta.markerId);
    return meta?.grid ? `${meta.grid.i},${meta.grid.j}` : undefined;
}

function ringOf(feature: RingMarkerFeature): TargetRing {
    const { outerEllipse: outer, innerEllipse: inner } = feature;
    return {
        id: feature.id,
        x: feature.x,
        y: feature.y,
        outer: { rx: outer.a, ry: outer.b, angle: outer.angleDeg * DEG_TO_RAD },
        inner: { rx: inner.a, ry: inner.b, angle: inner.angleDeg * DEG_TO_RAD },
        label: ringLabel(feature),
    };
}

/**
 * The detection an algorithm's features make.
 *
 * @param algorithmId - The algorithm that produced the features.
 * @param features - The features to draw (already filtered to the visible ones); `circle` features
 *   are ignored: `CircleOverlay` draws them at their radius.
 * @param result - The algorithm's last result, when the features come from that run. PuzzleBoard
 *   needs it for the decoded edge bits, which no feature carries.
 * @returns The detection `TargetOverlay` takes. Every id is a feature id.
 */
export function toTargetDetection(
    algorithmId: string,
    features: readonly Feature[],
    result?: unknown,
): TargetDetection {
    const corners: TargetCorner[] = [];
    const markers: TargetMarker[] = [];
    const circles: TargetCircle[] = [];
    const rings: TargetRing[] = [];

    for (const feature of features) {
        switch (feature.type) {
            case "directed_point":
                corners.push(directedCorner(feature));
                break;
            case "labeled_point":
                corners.push(gridCorner(feature));
                break;
            case "point":
                if (isCircleFeature(feature)) circles.push(circleOf(feature));
                else corners.push(gridCorner(feature));
                break;
            case "aruco_marker":
                markers.push(markerOf(feature));
                break;
            case "ring_marker":
                rings.push(ringOf(feature));
                break;
            default:
                break;
        }
    }

    const detection: TargetDetection = { kind: detectionKindOf(algorithmId) };
    if (corners.length > 0) detection.corners = corners;
    if (markers.length > 0) detection.markers = markers;
    if (circles.length > 0) detection.circles = circles;
    if (rings.length > 0) detection.rings = rings;

    if (algorithmId === "puzzleboard" && result) {
        const puzzle = result as PuzzleBoardDetectResult;
        const edgeBits = edgeBitsFromPuzzleboard(puzzle.observed_edges, corners, puzzle.alignment);
        if (edgeBits.length > 0) detection.edgeBits = edgeBits;
    }
    return detection;
}

/** The detections of a feature list: one per algorithm that produced features. */
export function detectionGroups(
    features: readonly Feature[],
    lastResult: { algorithmId: string; result: unknown } | null,
): { algorithmId: string; features: Feature[]; result: unknown }[] {
    const byAlgorithm = new Map<string, Feature[]>();
    for (const feature of features) {
        if (feature.algorithmId === undefined) continue;
        const group = byAlgorithm.get(feature.algorithmId);
        if (group) group.push(feature);
        else byAlgorithm.set(feature.algorithmId, [feature]);
    }
    return [...byAlgorithm].map(([algorithmId, group]) => ({
        algorithmId,
        features: group,
        result: lastResult?.algorithmId === algorithmId ? lastResult.result : undefined,
    }));
}
