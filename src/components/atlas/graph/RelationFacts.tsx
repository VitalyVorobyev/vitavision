// RelationFacts — the edges between a page and one other page, in words: what the relation is, its
// confidence when that is not high, and its caution.

import type { ReactNode } from "react";
import { EDGE_TYPES } from "../../../lib/atlas/edgeTypes.ts";
import type { NeighborLink } from "../../../lib/atlas/graphNeighbors.ts";
import { RelationSample } from "./RelationLine.tsx";

interface RelationNoteProps {
    confidence: NeighborLink["confidence"] | undefined;
    caution: string | undefined;
}

/** Confidence (when not high) and caution under a relation. */
export function RelationNote({ confidence, caution }: RelationNoteProps) {
    const doubt = confidence !== undefined && confidence !== "high";
    if (!doubt && !caution) return null;
    return (
        <p className="m-0 mt-0.5 text-[12px] leading-snug text-fg-muted">
            {doubt && <span className="font-medium">{confidence === "low" ? "Low" : "Medium"} confidence. </span>}
            {caution}
        </p>
    );
}

export interface RelationFactsProps {
    links: readonly NeighborLink[];
    /** The page the links are read from, when the reader does not see which it is. */
    subject?: string | undefined;
    /** The other page, after the phrase; left out where it stands on its own right below. */
    children?: ReactNode;
}

/** "extends <other page>", one line per edge. */
export function RelationFacts({ links, subject, children }: RelationFactsProps) {
    return links.map(({ type, direction, confidence, caution }) => (
        <div key={`${type} ${direction}`} className="grid grid-cols-[30px_minmax(0,1fr)] gap-x-2 text-[13px]">
            <span className="flex h-5 items-center">
                <RelationSample type={type} flipped={direction === "in"} />
            </span>
            <div className="min-w-0 leading-5">
                {subject && <span className="text-fg">{subject} </span>}
                <span className="text-fg-muted">{EDGE_TYPES[type].phrase[direction]}</span> {children}
                <RelationNote confidence={confidence} caution={caution} />
            </div>
        </div>
    ));
}
