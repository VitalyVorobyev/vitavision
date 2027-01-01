// Theming of the narrative map: the colour and dash of an edge type, the colour of an area.
// Where the cards go is `arrangeLens.ts`. No React, no DOM.

import type { NarrativeEdgeType } from "../content/schema.ts";
import { graphRelColor, type GraphRelKey } from "../graph/graphTheme.ts";

// ── Edge type → theme token ─────────────────────────────────────────────────

/**
 * The four narrative edge types mapped onto the site's existing `--graph-rel-*`
 * tokens. Single source of truth — the canvas, the legend, and the mobile view
 * all read from here.
 */
export const NARRATIVE_EDGE_REL: Record<NarrativeEdgeType, GraphRelKey> = {
    prerequisite: "prerequisites",
    evolution: "extended_by",
    bridge: "feeds_into",
    contrast: "compared_with",
};

export const NARRATIVE_EDGE_LABEL: Record<NarrativeEdgeType, string> = {
    prerequisite: "Prerequisite",
    evolution: "Evolution",
    bridge: "Bridge",
    contrast: "Contrast",
};

/**
 * Stroke dash per edge type. `prerequisite` and `bridge` resolve to the same
 * `--graph-rel-*` hue in both themes, so the dash pattern (not colour alone)
 * is what keeps the four types distinguishable.
 */
export const NARRATIVE_EDGE_DASH: Record<NarrativeEdgeType, string | undefined> = {
    prerequisite: undefined,
    evolution: undefined,
    bridge: "5 4",
    contrast: "1.5 4",
};

/** Resolved `var(--graph-rel-*)` colour for a narrative edge type. */
export function narrativeEdgeColor(type: NarrativeEdgeType): string {
    return graphRelColor(NARRATIVE_EDGE_REL[type]);
}

// ── Area palette ────────────────────────────────────────────────────────────

// Narrative `areas` are author-defined ids with no design tokens of their own,
// so colour is assigned positionally: stable per narrative, distinct enough in
// both themes at mid lightness.
const AREA_HUES = [199, 265, 32, 152, 340, 88, 222, 12];

/** Deterministic colour for an area id, given the narrative's ordered area list. */
export function areaColor(areaIds: readonly string[], areaId: string): string {
    const i = areaIds.indexOf(areaId);
    const hue = AREA_HUES[(i < 0 ? 0 : i) % AREA_HUES.length];
    return `hsl(${hue} 62% 48%)`;
}
