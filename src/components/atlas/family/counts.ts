import type { ClusterPageKind } from "../../../lib/atlas/clusterMap.ts";

const PLURAL = {
    page: "pages",
    family: "families",
    algorithm: "algorithms",
    model: "models",
    concept: "concepts",
    paper: "papers",
} as const;

/** "1 page", "6 pages". */
export function countLabel(count: number, noun: keyof typeof PLURAL): string {
    return `${count} ${count === 1 ? noun : PLURAL[noun]}`;
}

/** "5 algorithms", "1 concept": the kinds a family has. */
export function kindCounts({ byKind }: { byKind: Record<ClusterPageKind, number> }): string[] {
    return (["algorithm", "model", "concept"] as const)
        .filter((kind) => byKind[kind] > 0)
        .map((kind) => countLabel(byKind[kind], kind));
}
