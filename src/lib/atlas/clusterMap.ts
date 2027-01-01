/**
 * What the domain map and the family map share: clusters of pages, the links between them, which
 * links are drawn, and the geometry of a labelled circle.
 */
export type ClusterPageKind = "algorithm" | "model" | "concept";

export const CLUSTER_PAGE_KINDS: readonly ClusterPageKind[] = ["algorithm", "model", "concept"];

export interface ClusterPage {
    slug: string;
    title: string;
    kind: ClusterPageKind;
}

/** An unordered cluster pair, `a` before `b` in cluster order, with the edges crossing it. */
export interface ClusterLink {
    a: string;
    b: string;
    relations: number;
    prerequisites: number;
    count: number;
}

export const byTitle = (a: { title: string }, b: { title: string }) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

/**
 * Collects the links between clusters. `rank` orders the clusters; `add` returns the link it
 * counted into, and `null` for an edge within one cluster or with an end outside every cluster.
 */
export function linkCounter(clusterOf: ReadonlyMap<string, string>, rank: ReadonlyMap<string, number>) {
    const pairs = new Map<string, ClusterLink>();
    const within = new Map<string, number>();
    let across = 0;
    return {
        add(from: string, to: string, field: "relations" | "prerequisites"): ClusterLink | null {
            const ca = clusterOf.get(from);
            const cb = clusterOf.get(to);
            if (ca === undefined || cb === undefined) return null;
            if (ca === cb) {
                within.set(ca, (within.get(ca) ?? 0) + 1);
                return null;
            }
            across += 1;
            const [a, b] = rank.get(ca)! < rank.get(cb)! ? [ca, cb] : [cb, ca];
            const key = `${a} ${b}`;
            let link = pairs.get(key);
            if (!link) {
                link = { a, b, relations: 0, prerequisites: 0, count: 0 };
                pairs.set(key, link);
            }
            link[field] += 1;
            link.count += 1;
            return link;
        },
        /** Strongest first, ties in cluster order. */
        links: (): ClusterLink[] =>
            [...pairs.values()].sort(
                (x, y) => y.count - x.count || rank.get(x.a)! - rank.get(y.a)! || rank.get(x.b)! - rank.get(y.b)!,
            ),
        within,
        across: () => across,
    };
}

/** Median of the pair counts — the least weight a link needs to be drawn. */
export function linkThreshold(links: readonly Pick<ClusterLink, "count">[]): number {
    if (links.length === 0) return Infinity;
    const counts = links.map((l) => l.count).sort((x, y) => x - y);
    const mid = Math.floor(counts.length / 2);
    return counts.length % 2 === 1 ? counts[mid]! : (counts[mid - 1]! + counts[mid]!) / 2;
}

/**
 * Every pair at or above the median pair count, plus each cluster's strongest link, so no cluster
 * floats free of the rest. `links` must be strongest first; the order is kept.
 */
export function strongLinks<L extends ClusterLink>(clusterIds: readonly string[], links: readonly L[]): L[] {
    const threshold = linkThreshold(links);
    const keep = new Set<L>(links.filter((l) => l.count >= threshold));
    for (const id of clusterIds) {
        const strongest = links.find((l) => l.a === id || l.b === id);
        if (strongest) keep.add(strongest);
    }
    return links.filter((l) => keep.has(l));
}

// ── Labelled circles ─────────────────────────────────────────────────────────

export const CLUSTER_LABEL_GEOMETRY = {
    labelFontPx: 12,
    /** IBM Plex Mono advance width at `labelFontPx`. */
    labelCharPx: 12 * 0.6,
    /** From the circle's bottom to the label's top. */
    labelGap: 7,
    labelHeight: 14,
} as const;

const G = CLUSTER_LABEL_GEOMETRY;

export interface Circle {
    x: number;
    y: number;
    r: number;
}

export interface Rect {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

export const labelWidth = (label: string) => label.length * G.labelCharPx;

/**
 * Whether a cluster's name fits inside its circle, above the count: the name's line (its far
 * edge 13 px above the centre) must sit inside the circle with 5 px to spare on each side.
 * Otherwise the count stays inside and the name goes under the circle.
 */
export function labelInside(r: number, label: string): boolean {
    return r >= 28 && Math.sqrt(r * r - 13 * 13) - 5 >= labelWidth(label) / 2;
}

/** The rectangle under a circle that its name takes when the name does not fit inside. */
export function labelBox(node: Circle, label: string): Rect {
    const half = labelWidth(label) / 2;
    const top = node.y + node.r + G.labelGap;
    return { left: node.x - half, right: node.x + half, top, bottom: top + G.labelHeight };
}

/** The rectangle a cluster claims: its circle, and the name under it when that is outside. */
export function footprint(node: Circle, label: string): Rect {
    const circle = { left: node.x - node.r, right: node.x + node.r, top: node.y - node.r, bottom: node.y + node.r };
    if (labelInside(node.r, label)) return circle;
    const box = labelBox(node, label);
    return {
        left: Math.min(circle.left, box.left),
        right: Math.max(circle.right, box.right),
        top: circle.top,
        bottom: box.bottom,
    };
}

/** Park–Miller minimal standard generator: a fixed sequence per seed, the same on every engine. */
export function lcg(seed: number): () => number {
    let state = seed % 2147483647 || 1;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}
