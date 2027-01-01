// RelationLine — one line of the Atlas graph in the style of its edge type (lib/atlas/edgeTypes.ts):
// the arrowheads an <svg> defines once, a path that uses them, and the short sample of the legend.

import { EDGE_TYPES, EDGE_TYPE_ORDER, type EdgeLineStyle, type EdgeType } from "../../../lib/atlas/edgeTypes.ts";

const HEAD_PATH = "M1,1 L9,5 L1,9";

/** `<marker>`s for the types with an arrowhead. `id` keeps two charts on one page apart. */
export function RelationMarkers({ id }: { id: string }) {
    return (
        <defs>
            {EDGE_TYPE_ORDER.map((type) => {
                const { head, color } = EDGE_TYPES[type].line;
                return (
                    head && (
                        <marker
                            key={type}
                            id={`${id}-${type}`}
                            viewBox="0 0 10 10"
                            refX="9"
                            refY="5"
                            markerWidth="10"
                            markerHeight="10"
                            markerUnits="userSpaceOnUse"
                            orient="auto-start-reverse"
                        >
                            <HeadShape head={head} color={color} />
                        </marker>
                    )
                );
            })}
        </defs>
    );
}

function HeadShape({ head, color }: { head: NonNullable<EdgeLineStyle["head"]>; color: string }) {
    return (
        <path
            d={head === "open" ? HEAD_PATH : `${HEAD_PATH} Z`}
            fill={head === "filled" ? color : head === "hollow" ? "var(--surface)" : "none"}
            stroke={color}
            strokeWidth={1.4}
            strokeLinejoin="round"
        />
    );
}

export interface RelationPathProps {
    type: EdgeType;
    d: string;
    /** The `id` of the `RelationMarkers` in the same `<svg>`. */
    markers: string;
    /** `d` runs from the edge's `to` to its `from`. */
    reversed?: boolean;
    opacity?: number;
}

export function RelationPath({ type, d, markers, reversed = false, opacity = 1 }: RelationPathProps) {
    const { color, width, dash, double, head, headAt = "to" } = EDGE_TYPES[type].line;
    const atEnd = (headAt === "to") !== reversed;
    return (
        <g data-edge={type} fill="none" strokeLinecap="round" opacity={opacity} className="transition-opacity">
            <path
                d={d}
                stroke={color}
                strokeWidth={width}
                strokeDasharray={dash}
                {...(head && { [atEnd ? "markerEnd" : "markerStart"]: `url(#${markers}-${type})` })}
            />
            {double && <path d={d} stroke="var(--surface)" strokeWidth={width - 2.6} strokeLinecap="butt" />}
        </g>
    );
}

/** The line alone, for the filter and beside a relation's name. */
export function RelationSample({ type, flipped = false }: { type: EdgeType; flipped?: boolean }) {
    const { color, width, dash, double, head, headAt = "to" } = EDGE_TYPES[type].line;
    const right = (headAt === "to") !== flipped;
    return (
        <svg
            width="30"
            height="10"
            viewBox="0 0 30 10"
            aria-hidden="true"
            className={right ? "shrink-0" : "shrink-0 -scale-x-100"}
        >
            <g fill="none" strokeLinecap="round">
                <path d={`M2,5 H${head ? 21 : 28}`} stroke={color} strokeWidth={width} strokeDasharray={dash} />
                {double && <path d="M2,5 H28" stroke="var(--surface)" strokeWidth={width - 2.6} strokeLinecap="butt" />}
            </g>
            {head && (
                <g transform="translate(20 0)">
                    <HeadShape head={head} color={color} />
                </g>
            )}
        </svg>
    );
}
