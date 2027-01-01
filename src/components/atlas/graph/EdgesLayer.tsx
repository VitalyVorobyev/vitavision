// EdgesLayer — SVG overlay drawing the edge from the centre card to every neighbour.

import { useId } from "react";
import type { Layout } from "../../../lib/atlas/graphLayout.ts";
import { RelationMarkers, RelationPath } from "./RelationLine.tsx";

export interface EdgesLayerProps {
    layout: Layout;
    /** The neighbour picked out. */
    active: string | null;
}

export function EdgesLayer({ layout, active }: EdgesLayerProps) {
    const markers = useId();
    return (
        <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            width={layout.canvasW}
            height={layout.canvasH}
            viewBox={`0 0 ${layout.canvasW} ${layout.canvasH}`}
        >
            <RelationMarkers id={markers} />
            {layout.positions.map(({ slug, links, path }) => (
                <RelationPath
                    key={slug}
                    type={links[0]!.type}
                    d={path}
                    reversed={links[0]!.direction === "in"}
                    markers={markers}
                    opacity={active === null ? 0.8 : active === slug ? 1 : 0.15}
                />
            ))}
        </svg>
    );
}
