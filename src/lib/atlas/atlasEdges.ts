/**
 * The authored edges of the content graph: prerequisites and typed relations, each once, in the
 * direction its author wrote it.
 */
import type { RelationType, TypedRelation } from "./contentGraphTypes.ts";

export type EdgeType = RelationType | "prerequisite";

/** `from` is the authoring page: it requires `to`, or `from` → `type` → `to` (e.g. `extended_by`). */
export interface AtlasEdge {
    from: string;
    to: string;
    type: EdgeType;
    confidence?: TypedRelation["confidence"];
    caution?: string;
}

export interface EdgeSource<R> {
    prerequisites: readonly string[];
    relations: readonly R[];
}

const SYMMETRIC: ReadonlySet<EdgeType> = new Set<EdgeType>([
    "alternative_formulation_of",
    "parallel_foundation_with",
    "compared_with",
]);

/** Visits every forward entry once, skipping mirrored ones; `relation` is `null` for a prerequisite. */
export function forEachForwardEdge<R extends { target: string; mirrored?: boolean | undefined }>(
    forward: Readonly<Record<string, EdgeSource<R>>>,
    visit: (from: string, to: string, relation: R | null) => void,
): void {
    for (const [slug, edges] of Object.entries(forward)) {
        for (const target of edges.prerequisites) visit(slug, target, null);
        for (const relation of edges.relations) if (!relation.mirrored) visit(slug, relation.target, relation);
    }
}

/**
 * The forward edges as a list. A symmetric relation authored on both pages is kept once. Targets
 * are not checked: the caller drops the ones it has no page for.
 */
export function atlasEdges(forward: Readonly<Record<string, EdgeSource<TypedRelation>>>): AtlasEdge[] {
    const edges: AtlasEdge[] = [];
    const seen = new Set<string>();
    forEachForwardEdge(forward, (from, to, relation) => {
        if (!relation) {
            edges.push({ from, to, type: "prerequisite" });
            return;
        }
        const { type, confidence, caution } = relation;
        if (SYMMETRIC.has(type)) {
            const key = `${type} ${from < to ? `${from} ${to}` : `${to} ${from}`}`;
            if (seen.has(key)) return;
            seen.add(key);
        }
        edges.push({ from, to, type, confidence, ...(caution === undefined ? {} : { caution }) });
    });
    return edges;
}
