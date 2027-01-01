import { useId } from "react";
import type { CSSProperties } from "react";
import type { AtlasEdge } from "../../../lib/atlas/atlasEdges.ts";
import { edgePhrase } from "../../../lib/atlas/edgeTypes.ts";
import type { FamilyViewNode } from "../../../lib/atlas/familyView.ts";
import { KIND_ACCENT, KIND_LABEL } from "../../../lib/atlas/graphLayout.ts";
import { RelationMarkers, RelationPath } from "../graph/RelationLine.tsx";
import { useEmphasis } from "../graph/useEmphasis.ts";
import { TimelineChart } from "../timeline/TimelineChart.tsx";
import { timelineBoxClass, type TimelineStatus } from "../timeline/timelineBox.ts";

const EDGE_OPACITY: Record<TimelineStatus, number> = { active: 1, near: 1, idle: 0.75, off: 0.12 };

interface FamilyTimelineProps {
    label: string;
    nodes: FamilyViewNode[];
    edges: AtlasEdge[];
    /** Of the types switched off: drawn only for the page picked out or selected. */
    hiddenEdges: AtlasEdge[];
    selected: string | null;
    onSelect: (slug: string | null) => void;
}

/** A family's pages on the time axis; a click or tap selects one, hover and focus pick it out. */
export function FamilyTimeline({ label, nodes, edges, hiddenEdges, selected, onSelect }: FamilyTimelineProps) {
    const markers = useId();
    const emphasis = useEmphasis();
    const titles = new Map(nodes.map((n) => [n.id, n.title]));

    const renderNode = (node: FamilyViewNode, status: TimelineStatus, style: CSSProperties) => {
        const hover = emphasis.itemProps(node.id);
        return (
            <button
                key={node.id}
                type="button"
                {...hover}
                onClick={(e) => {
                    hover.onClick(e);
                    emphasis.clear();
                    onSelect(node.id === selected ? null : node.id);
                }}
                aria-pressed={node.id === selected}
                aria-label={[node.title, KIND_LABEL[node.kind], node.year].filter(Boolean).join(", ")}
                title={node.title}
                data-status={status}
                className={`${timelineBoxClass(status, node.id === selected)} pl-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal`}
                style={style}
            >
                <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[3px]"
                    style={{ background: KIND_ACCENT[node.kind] }}
                />
                <span className="line-clamp-3">{node.title}</span>
            </button>
        );
    };

    return (
        <>
            <TimelineChart
                label={label}
                nodes={nodes}
                edges={edges}
                moreEdges={hiddenEdges}
                nodeWidth={164}
                nodeHeight={56}
                rowGap={36}
                active={emphasis.active ?? selected}
                inView={selected}
                className="min-h-0 flex-1"
                defs={<RelationMarkers id={markers} />}
                renderNode={renderNode}
                renderEdge={({ edge, d, reversed }, status) => (
                    <RelationPath
                        key={`${edge.from} ${edge.type} ${edge.to}`}
                        type={edge.type}
                        d={d}
                        reversed={reversed}
                        markers={markers}
                        opacity={EDGE_OPACITY[status]}
                    />
                )}
                onBackground={() => {
                    emphasis.clear();
                    if (selected !== null) onSelect(null);
                }}
            />
            <ul className="sr-only" aria-label="Relations between the pages">
                {edges.map((edge) => (
                    <li key={`${edge.from} ${edge.type} ${edge.to}`}>
                        {titles.get(edge.from)} {edgePhrase(edge, edge.from)} {titles.get(edge.to)}
                    </li>
                ))}
            </ul>
        </>
    );
}
