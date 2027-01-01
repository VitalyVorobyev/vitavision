// Graph canvas theme tokens — extracted from GraphExplorer.tsx.
//
// Maps the narrative edge keys / entry kinds to the `--graph-*` CSS custom properties defined in
// the site's stylesheet. The Atlas relation types have their own definition: lib/atlas/edgeTypes.ts.

export type GraphRelKey = "prerequisites" | "compared_with" | "extended_by" | "feeds_into";

/** relation key → `--graph-rel-*` custom property name (without `var()`). */
export const GRAPH_REL_COLOR_VAR: Record<GraphRelKey, string> = {
    prerequisites: "--graph-rel-prereq",
    compared_with: "--graph-rel-compare",
    extended_by: "--graph-rel-extend",
    feeds_into: "--graph-rel-flow",
};

/** Resolved `var(--graph-rel-*)` color string for a relation key. */
export function graphRelColor(rel: GraphRelKey): string {
    return `var(${GRAPH_REL_COLOR_VAR[rel]})`;
}

export type GraphKind = "algorithm" | "model" | "concept";

/** entry kind → `--graph-kind-accent-*` custom property name. */
const GRAPH_KIND_ACCENT_VAR: Record<GraphKind, string> = {
    algorithm: "--graph-kind-accent-algorithm",
    model: "--graph-kind-accent-model",
    concept: "--graph-kind-accent-concept",
};

/** Resolved `var(--graph-kind-accent-*)` color string for an entry kind. */
export function graphKindAccent(kind: GraphKind): string {
    return `var(${GRAPH_KIND_ACCENT_VAR[kind]})`;
}

/** Radial-gradient background for the whiteboard canvas, using `--graph-canvas-*` tokens. */
export const GRAPH_CANVAS_GRADIENT =
    "radial-gradient(ellipse at center, var(--graph-canvas-from) 0%, var(--graph-canvas-mid) 70%, var(--graph-canvas-to) 100%)";

/** Background fill for edge-label pills, using the `--graph-pill-bg` token. */
export const GRAPH_PILL_BG = "var(--graph-pill-bg)";
