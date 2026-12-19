/**
 * The Atlas side of a paper's lineage: the typed relations of the pages built on it, labelled
 * as the Atlas page sidebar labels them (`buildRelationDisplay`, `SECTION_ORDER`).
 */
import { contentGraph as defaultContentGraph } from "../../generated/content-graph.ts";
import type { ContentGraph } from "../../generated/content-graph.ts";
import { SECTION_ORDER, buildRelationDisplay, type DisplayRelation } from "./relationDisplay.ts";

export interface LineageRelation {
    target: string;
    title: string;
    path: string;
    /** Shown only when not `high`, as the Atlas sidebar does. */
    confidence: DisplayRelation["confidence"];
}

export interface LineageRelationGroup {
    /** The sidebar's label: "Generalised by", "Extends", "Compared with"… */
    label: string;
    relations: LineageRelation[];
}

export interface PageLineage {
    slug: string;
    title: string;
    groups: LineageRelationGroup[];
}

/** Each primary page's typed relations (published targets only), grouped in the sidebar's
 *  order; pages with none are left out. */
export function primaryPagesLineage(
    primarySlugs: readonly string[],
    graph: ContentGraph = defaultContentGraph,
): PageLineage[] {
    return primarySlugs.flatMap((slug) => {
        const node = graph.nodes[slug];
        if (!node) return [];
        const { grouped } = buildRelationDisplay(slug, { showDrafts: false, graph });
        const groups = SECTION_ORDER.flatMap((label) => {
            const seen = new Set<string>();
            const relations = (grouped.get(label) ?? []).flatMap((rel) => {
                const target = graph.nodes[rel.target];
                // A symmetric relation authored on both pages arrives twice.
                if (!target || seen.has(rel.target)) return [];
                seen.add(rel.target);
                return [{ target: rel.target, title: target.title, path: target.path, confidence: rel.confidence }];
            });
            return relations.length > 0 ? [{ label, relations }] : [];
        });
        return groups.length > 0 ? [{ slug, title: node.title, groups }] : [];
    });
}
