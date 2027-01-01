/**
 * The eight edge types of the Atlas graph — the seven relation types and prerequisites: how each
 * is named from both of its ends, and how its line is drawn. The one definition behind the graph,
 * the family view, the legend, the paths and the relation lists of the Atlas pages.
 */
import type { AtlasEdge, EdgeType } from "./atlasEdges.ts";

export type { EdgeType };

/** `out`: seen from the page that authored the edge (`edge.from`); `in`: from the other page. */
export type EdgeDirection = "out" | "in";

export interface EdgeLineStyle {
    color: string;
    width: number;
    /** SVG dash pattern, for round line caps; solid without one. */
    dash?: string;
    /** Two parallel lines. */
    double?: boolean;
    /** Shape of the arrowhead; none for a symmetric type. */
    head?: "filled" | "hollow" | "open";
    /** The end of the authored edge the head sits at. Default `to`. */
    headAt?: "from" | "to";
}

export interface EdgeTypeSpec {
    /** In the legend and the filter. */
    label: string;
    /** Heading of a list of such pages: "Extended by", "Extends". */
    heading: Record<EdgeDirection, string>;
    /** Between two titles: "A is extended by B", "B extends A". */
    phrase: Record<EdgeDirection, string>;
    line: EdgeLineStyle;
}

const same = (text: string): Record<EdgeDirection, string> => ({ out: text, in: text });

const LINEAGE = "var(--graph-rel-lineage)";
const PRACTICE = "var(--graph-rel-practice)";

/** In the order the legend, the filter and the lists use. */
export const EDGE_TYPES: Record<EdgeType, EdgeTypeSpec> = {
    generalized_by: {
        label: "Generalised by",
        heading: { out: "Generalised by", in: "Generalises" },
        phrase: { out: "is generalised by", in: "generalises" },
        line: { color: LINEAGE, width: 1.8, head: "hollow" },
    },
    alternative_formulation_of: {
        label: "Alternative formulation",
        heading: same("Alternative formulation of"),
        phrase: same("is an alternative formulation of"),
        line: { color: LINEAGE, width: 2.4, dash: "0.1 5" },
    },
    parallel_foundation_with: {
        label: "Parallel foundation",
        heading: same("Parallel foundation with"),
        phrase: same("is a parallel foundation with"),
        line: { color: LINEAGE, width: 4.4, double: true },
    },
    extended_by: {
        label: "Extended by",
        heading: { out: "Extended by", in: "Extends" },
        phrase: { out: "is extended by", in: "extends" },
        line: { color: LINEAGE, width: 1.8, head: "filled" },
    },
    compared_with: {
        label: "Compared with",
        heading: same("Compared with"),
        phrase: same("is compared with"),
        line: { color: PRACTICE, width: 1.6, dash: "4 5" },
    },
    feeds_into: {
        label: "Feeds into",
        heading: { out: "Feeds into", in: "Fed by" },
        phrase: { out: "feeds into", in: "is fed by" },
        line: { color: PRACTICE, width: 1.6, dash: "10 5", head: "filled" },
    },
    learned_alternative_of: {
        label: "Learned alternative",
        heading: { out: "Learned alternative of", in: "Has learned alternative" },
        phrase: { out: "is a learned alternative of", in: "has the learned alternative" },
        line: { color: "var(--graph-rel-learn)", width: 1.6, dash: "9 5 0.1 5", head: "filled" },
    },
    prerequisite: {
        label: "Prerequisite",
        heading: { out: "Prerequisite", in: "Used by" },
        phrase: { out: "has the prerequisite", in: "is a prerequisite of" },
        // Drawn from the prerequisite to the page that needs it, as time runs.
        line: { color: "var(--graph-rel-prereq)", width: 1.1, head: "open", headAt: "from" },
    },
};

export const EDGE_TYPE_ORDER = Object.keys(EDGE_TYPES) as EdgeType[];

export function isEdgeType(value: string): value is EdgeType {
    return Object.hasOwn(EDGE_TYPES, value);
}

/** `edge` read from `page`, one of its two ends. */
export function edgeDirection(edge: Pick<AtlasEdge, "from">, page: string): EdgeDirection {
    return edge.from === page ? "out" : "in";
}

/** The verb of "`page` … the other end". */
export function edgePhrase(edge: Pick<AtlasEdge, "from" | "type">, page: string): string {
    return EDGE_TYPES[edge.type].phrase[edgeDirection(edge, page)];
}
