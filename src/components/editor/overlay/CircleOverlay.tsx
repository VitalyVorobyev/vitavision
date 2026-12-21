import { useMemo, useState } from "react";
import { EllipseSet, PointSet, type EllipseSetItem, type MarkerShape, type PointSetItem } from "@vitavision/stage2d";

import type { CircleFeature } from "../../../store/editor/useEditorStore";

/** A small centre dot: a disc of radius 1.5 screen px (the stage's own `dot` is 2.5). */
const CENTRE_DOT: MarkerShape = {
    paint: "disc",
    size: 1.5,
    path: (x, y) => `M${x} ${y}h0`,
};
const MARKERS = { "centre-dot": CENTRE_DOT } as const;

interface CircleOverlayProps {
    circles: readonly CircleFeature[];
    selectedIds: readonly string[];
    /** Prefix of the hit-test layer id (`<prefix>-circles`). */
    layerIdPrefix: string;
}

/**
 * Detected circles: a thin outline at the detected radius and a small dot at the centre, both in
 * the stage's `feature` role. A circle is picked anywhere on or inside its outline (the centre
 * point's pick radius is the circle's radius), so the editor's hit-test selects it from the ring
 * as well as from the centre.
 */
export default function CircleOverlay({ circles, selectedIds, layerIdPrefix }: CircleOverlayProps) {
    const outlines = useMemo<EllipseSetItem[]>(
        () => circles.map((c) => ({ id: c.id, x: c.x, y: c.y, rx: c.radius, ry: c.radius, angle: 0 })),
        [circles],
    );
    const centres = useMemo<PointSetItem[]>(
        () => circles.map((c) => ({ id: c.id, x: c.x, y: c.y, pickRadius: c.radius })),
        [circles],
    );
    const [hovered, setHovered] = useState<string | number | null>(null);

    if (circles.length === 0) return null;
    return (
        <>
            <EllipseSet items={outlines} hoveredId={hovered} selectedIds={selectedIds} pickable={false} />
            <PointSet
                items={centres}
                kind="centre-dot"
                markers={MARKERS}
                labels={false}
                hoveredId={hovered}
                selectedIds={selectedIds}
                onHoverChange={setHovered}
                layerId={`${layerIdPrefix}-circles`}
                label="Circles"
            />
        </>
    );
}
