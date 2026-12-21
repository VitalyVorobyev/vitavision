// domainMap.ts — the whole Atlas as one cluster per domain: page counts by kind, the links that
// cross between domains, which of those links the map draws, and a deterministic layout.
//
// Pure: inputs are the generated index entries and the content graph's forward edges, so the
// aggregation is unit-tested on fixtures and memoised once for the real data (`atlasDomainMap`).
//
// Domain rule: a page belongs to its frontmatter `domain` — a single value, required on every
// published page by the validator (`scripts/validate/rules/domain.ts`). Drafts and pages without a
// domain are left out. An edge is one authored forward entry: a `prerequisites` item or a
// `relations[]` entry that is not `mirrored` (a mirrored symmetric entry repeats one authored on the
// other page, so it is not counted twice). Edges are undirected for the map.

import { domainOrder } from "../../components/algorithms/domainLabels.ts";
import { domainLabel } from "./domainOptions.ts";

export type DomainPageKind = "algorithm" | "model" | "concept";

export const DOMAIN_PAGE_KINDS: readonly DomainPageKind[] = ["algorithm", "model", "concept"];

/** What the aggregation reads from an index entry. */
export interface DomainPageInput {
    slug: string;
    kind: DomainPageKind;
    frontmatter: { title: string; domain?: string | undefined; draft?: boolean | undefined };
}

/** What the aggregation reads from the content graph: authored forward edges per slug. */
export interface DomainEdgeInput {
    prerequisites: readonly string[];
    relations: readonly { target: string; mirrored?: boolean | undefined }[];
}

export interface DomainPage {
    slug: string;
    title: string;
    kind: DomainPageKind;
}

export interface DomainCluster {
    domain: string;
    label: string;
    total: number;
    byKind: Record<DomainPageKind, number>;
    /** Sorted by title. */
    pages: DomainPage[];
}

/** An unordered domain pair, `a` before `b` in cluster order, with the edges crossing it. */
export interface DomainLink {
    a: string;
    b: string;
    relations: number;
    prerequisites: number;
    count: number;
}

export interface DomainMapData {
    /** Largest first; ties in the Atlas's canonical domain order. */
    clusters: DomainCluster[];
    /** Every pair with at least one crossing edge, strongest first. */
    links: DomainLink[];
    /** Edges whose ends share a domain. */
    within: number;
    /** Edges whose ends are in different domains (the sum of `links[].count`). */
    across: number;
}

const byTitle = (a: { title: string }, b: { title: string }) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

function canonicalRank(domain: string): number {
    const i = (domainOrder as readonly string[]).indexOf(domain);
    return i === -1 ? domainOrder.length : i;
}

export function aggregateDomains(
    pages: readonly DomainPageInput[],
    forward: Readonly<Record<string, DomainEdgeInput>>,
): DomainMapData {
    const domainOf = new Map<string, string>();
    const clusters = new Map<string, DomainCluster>();
    for (const page of pages) {
        const { domain, draft, title } = page.frontmatter;
        if (draft || !domain) continue;
        domainOf.set(page.slug, domain);
        let cluster = clusters.get(domain);
        if (!cluster) {
            cluster = {
                domain,
                label: domainLabel(domain),
                total: 0,
                byKind: { algorithm: 0, model: 0, concept: 0 },
                pages: [],
            };
            clusters.set(domain, cluster);
        }
        cluster.total += 1;
        cluster.byKind[page.kind] += 1;
        cluster.pages.push({ slug: page.slug, title, kind: page.kind });
    }

    const ordered = [...clusters.values()].sort(
        (x, y) =>
            y.total - x.total || canonicalRank(x.domain) - canonicalRank(y.domain) || x.domain.localeCompare(y.domain),
    );
    for (const cluster of ordered) cluster.pages.sort(byTitle);
    const rank = new Map(ordered.map((c, i) => [c.domain, i]));

    const pairs = new Map<string, DomainLink>();
    let within = 0;
    let across = 0;
    const count = (from: string, to: string, field: "relations" | "prerequisites") => {
        const da = domainOf.get(from);
        const db = domainOf.get(to);
        if (!da || !db) return;
        if (da === db) {
            within += 1;
            return;
        }
        across += 1;
        const [a, b] = rank.get(da)! < rank.get(db)! ? [da, db] : [db, da];
        const key = `${a} ${b}`;
        const link = pairs.get(key) ?? { a, b, relations: 0, prerequisites: 0, count: 0 };
        link[field] += 1;
        link.count += 1;
        pairs.set(key, link);
    };
    for (const [slug, edges] of Object.entries(forward)) {
        for (const target of edges.prerequisites) count(slug, target, "prerequisites");
        for (const rel of edges.relations) if (!rel.mirrored) count(slug, rel.target, "relations");
    }

    const links = [...pairs.values()].sort(
        (x, y) => y.count - x.count || rank.get(x.a)! - rank.get(y.a)! || rank.get(x.b)! - rank.get(y.b)!,
    );
    return { clusters: ordered, links, within, across };
}

/** Median of the pair counts — the least weight a link needs to be drawn. */
export function linkThreshold(links: readonly DomainLink[]): number {
    if (links.length === 0) return Infinity;
    const counts = links.map((l) => l.count).sort((x, y) => x - y);
    const mid = Math.floor(counts.length / 2);
    return counts.length % 2 === 1 ? counts[mid]! : (counts[mid - 1]! + counts[mid]!) / 2;
}

/**
 * The links the map draws: every pair at or above the median pair count, plus each domain's
 * strongest link, so no cluster floats free of the rest. Strongest first.
 */
export function drawnLinks(data: Pick<DomainMapData, "clusters" | "links">): DomainLink[] {
    const threshold = linkThreshold(data.links);
    const keep = new Set<DomainLink>(data.links.filter((l) => l.count >= threshold));
    for (const { domain } of data.clusters) {
        // `links` is strongest first, so the first link touching a domain is its strongest.
        const strongest = data.links.find((l) => l.a === domain || l.b === domain);
        if (strongest) keep.add(strongest);
    }
    return data.links.filter((l) => keep.has(l));
}

/** A cluster's pages bucketed by kind (algorithm, model, concept), empty kinds left out. */
export function pagesByKind(cluster: DomainCluster): { kind: DomainPageKind; pages: DomainPage[] }[] {
    return DOMAIN_PAGE_KINDS.map((kind) => ({ kind, pages: cluster.pages.filter((p) => p.kind === kind) })).filter(
        (group) => group.pages.length > 0,
    );
}

// ── Layout ───────────────────────────────────────────────────────────────────

/** Geometry shared with the renderer. */
export const DOMAIN_MAP_GEOMETRY = {
    /** Radius of the largest cluster; the others scale by √count so area follows page count. */
    maxRadius: 100,
    labelFontPx: 12,
    /** IBM Plex Mono advance width at `labelFontPx`. */
    labelCharPx: 12 * 0.6,
    /** From the circle's bottom to the label's top. */
    labelGap: 7,
    labelHeight: 14,
    /** Clear space kept around every cluster's footprint (circle + label). */
    pad: 10,
    margin: 8,
} as const;

const G = DOMAIN_MAP_GEOMETRY;

export interface PlacedCluster {
    domain: string;
    x: number;
    y: number;
    r: number;
}

export interface DomainMapLayout {
    width: number;
    height: number;
    nodes: PlacedCluster[];
}

const labelWidth = (label: string) => label.length * G.labelCharPx;

/**
 * Whether a cluster's name fits inside its circle, above the count: the name's line (its far
 * edge 13 px above the centre) must sit inside the circle with 5 px to spare on each side.
 * Otherwise the count stays inside and the name goes under the circle.
 */
export function labelInside(r: number, label: string): boolean {
    return r >= 28 && Math.sqrt(r * r - 13 * 13) - 5 >= labelWidth(label) / 2;
}

/** The rectangle under a circle that its name takes when the name does not fit inside. */
function labelBox(node: PlacedCluster, label: string) {
    const half = labelWidth(label) / 2;
    const top = node.y + node.r + G.labelGap;
    return { left: node.x - half, right: node.x + half, top, bottom: top + G.labelHeight };
}

/** The rectangle a cluster claims: its circle, and the name under it when that is outside. */
export function footprint(node: PlacedCluster, label: string) {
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

const round1 = (v: number) => Math.round(v * 10) / 10;

const REPULSION = 400;
const GRAVITY = 0.05;
const SPRING = 0.06;
/** Width over height the layout is shaped for: the map's area beside the side panel. */
const DEFAULT_ASPECT = 1.9;
/** Starting configurations tried; the best-scoring result is kept. */
const STARTS = 48;

interface Sim {
    nodes: PlacedCluster[];
    labels: string[];
    springs: { i: number; j: number; w: number }[];
    /** Per cluster, fixed for the run: its footprint's half-width and depth below the centre, and its outside name's half-width (0 when the name is inside). */
    extents: { half: number; below: number; nameHalf: number }[];
}

function extentsOf(nodes: readonly PlacedCluster[], labels: readonly string[]): Sim["extents"] {
    return nodes.map((node, i) => {
        const f = footprint({ ...node, x: 0, y: 0 }, labels[i]!);
        const inside = labelInside(node.r, labels[i]!);
        return { half: f.right, below: f.bottom, nameHalf: inside ? 0 : labelWidth(labels[i]!) / 2 };
    });
}

/** Park–Miller minimal standard generator: a fixed sequence per seed, the same on every engine. */
function lcg(seed: number): () => number {
    let state = seed % 2147483647 || 1;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}

/**
 * A drawn link must not pass under a third cluster, nor through the name set under one: push that
 * cluster off the segment (and the segment's ends the other way, half as far each).
 */
function clearLinks({ nodes, springs, extents }: Sim, strength: number) {
    for (const { i, j } of springs) {
        const p = nodes[i]!;
        const q = nodes[j]!;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        /** Moves cluster `m` so the obstacle centred at (cx, cy) clears the segment by `clear`. */
        const pushOff = (m: PlacedCluster, cx: number, cy: number, clear: number) => {
            const t = ((cx - p.x) * dx + (cy - p.y) * dy) / (len * len);
            if (t <= 0 || t >= 1) return;
            const off = (cx - p.x) * nx + (cy - p.y) * ny;
            if (Math.abs(off) >= clear) return;
            // On the line exactly: step to the segment's left.
            const side = off < 0 ? -1 : 1;
            const push = (side * clear - off) * strength;
            m.x += nx * push;
            m.y += ny * push;
            p.x -= (nx * push) / 2;
            p.y -= (ny * push) / 2;
            q.x -= (nx * push) / 2;
            q.y -= (ny * push) / 2;
        };
        nodes.forEach((m, k) => {
            if (k === i || k === j) return;
            pushOff(m, m.x, m.y, m.r + G.pad + 4);
            const nameHalf = extents[k]!.nameHalf;
            if (nameHalf > 0) {
                const hh = G.labelHeight / 2;
                pushOff(m, m.x, m.y + m.r + G.labelGap + hh, Math.abs(nx) * nameHalf + Math.abs(ny) * hh + 3);
            }
        });
    }
}

/** Push overlapping footprints apart along the axis of least overlap, the smaller cluster moving further. */
function separate({ nodes, extents }: Sim) {
    for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
            const p = nodes[i]!;
            const q = nodes[j]!;
            const ep = extents[i]!;
            const eq = extents[j]!;
            const ox = Math.min(p.x + ep.half, q.x + eq.half) - Math.max(p.x - ep.half, q.x - eq.half) + G.pad;
            const oy = Math.min(p.y + ep.below, q.y + eq.below) - Math.max(p.y - p.r, q.y - q.r) + G.pad;
            if (ox <= 0 || oy <= 0) continue;
            const share = (q.r * q.r) / (p.r * p.r + q.r * q.r);
            if (ox < oy) {
                const s = q.x >= p.x ? 1 : -1;
                p.x -= s * ox * share;
                q.x += s * ox * (1 - share);
            } else {
                const s = q.y >= p.y ? 1 : -1;
                p.y -= s * oy * share;
                q.y += s * oy * (1 - share);
            }
        }
    }
}

function simulate(sim: Sim, aspect: number, steps: number) {
    const { nodes, springs } = sim;
    const n = nodes.length;
    for (let step = 0; step < steps; step++) {
        const alpha = 1 - step / steps;
        for (const { i, j, w } of springs) {
            const p = nodes[i]!;
            const q = nodes[j]!;
            const dx = q.x - p.x;
            const dy = q.y - p.y;
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            const f = ((d - (p.r + q.r + 40)) / d) * SPRING * w * alpha;
            p.x += dx * f;
            p.y += dy * f;
            q.x -= dx * f;
            q.y -= dy * f;
        }
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const p = nodes[i]!;
                const q = nodes[j]!;
                const dx = q.x - p.x;
                const dy = q.y - p.y;
                const f = (REPULSION * alpha) / Math.max(dx * dx + dy * dy, 1);
                p.x -= dx * f;
                p.y -= dy * f;
                q.x += dx * f;
                q.y += dy * f;
            }
        }
        let cx = 0;
        let cy = 0;
        for (const p of nodes) {
            cx += p.x / n;
            cy += p.y / n;
        }
        for (const p of nodes) {
            p.x -= (p.x - cx) * GRAVITY * alpha;
            p.y -= (p.y - cy) * GRAVITY * aspect * aspect * alpha;
        }
        clearLinks(sim, 0.3 + 0.7 * alpha);
        separate(sim);
    }
    for (let pass = 0; pass < 20; pass++) {
        clearLinks(sim, 0.3);
        separate(sim);
    }
}

function bounds({ nodes, labels }: Sim) {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    nodes.forEach((node, i) => {
        const f = footprint(node, labels[i]!);
        left = Math.min(left, f.left);
        top = Math.min(top, f.top);
        right = Math.max(right, f.right);
        bottom = Math.max(bottom, f.bottom);
    });
    return { left, top, width: right - left, height: bottom - top };
}

function properlyCross(a: PlacedCluster, b: PlacedCluster, c: PlacedCluster, d: PlacedCluster): boolean {
    const side = (p: PlacedCluster, q: PlacedCluster, r: PlacedCluster) =>
        Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether the segment p→q passes through the rectangle (Liang–Barsky clipping). */
function segmentHitsBox(
    p: PlacedCluster,
    q: PlacedCluster,
    box: { left: number; right: number; top: number; bottom: number },
): boolean {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    let t0 = 0;
    let t1 = 1;
    const edges: [number, number][] = [
        [-dx, p.x - box.left],
        [dx, box.right - p.x],
        [-dy, p.y - box.top],
        [dy, box.bottom - p.y],
    ];
    for (const [den, num] of edges) {
        if (den === 0) {
            if (num < 0) return false;
            continue;
        }
        const t = num / den;
        if (den < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
        if (t0 > t1) return false;
    }
    return true;
}

export interface LayoutQuality {
    /** Pairs of drawn links that cross. */
    crossings: number;
    /** (link, name under a third cluster) pairs where the link passes through the name. */
    labelHits: number;
    /** Links that pass through the name under one of their own clusters. */
    ownLabelHits: number;
    /** (link, third cluster) pairs where the link passes under the cluster's circle. */
    linksUnder: number;
    /** Pairs of clusters whose footprints (circle plus outside name) overlap. */
    overlaps: number;
    /** Share of the target-aspect bounding box the footprints cover. */
    fill: number;
}

function quality(sim: Sim, aspect: number): LayoutQuality {
    const { nodes, springs, labels } = sim;
    let labelHits = 0;
    let ownLabelHits = 0;
    let linksUnder = 0;
    for (const { i, j } of springs) {
        const p = nodes[i]!;
        const q = nodes[j]!;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len2 = dx * dx + dy * dy || 1;
        nodes.forEach((node, k) => {
            const hit = !labelInside(node.r, labels[k]!) && segmentHitsBox(p, q, labelBox(node, labels[k]!));
            if (k === i || k === j) {
                if (hit) ownLabelHits += 1;
                return;
            }
            if (hit) labelHits += 1;
            const t = Math.max(0, Math.min(1, ((node.x - p.x) * dx + (node.y - p.y) * dy) / len2));
            const ex = node.x - (p.x + t * dx);
            const ey = node.y - (p.y + t * dy);
            if (ex * ex + ey * ey < node.r * node.r) linksUnder += 1;
        });
    }
    let crossings = 0;
    for (let s = 0; s < springs.length; s++) {
        for (let t = s + 1; t < springs.length; t++) {
            const e = springs[s]!;
            const f = springs[t]!;
            if (e.i === f.i || e.i === f.j || e.j === f.i || e.j === f.j) continue;
            if (properlyCross(nodes[e.i]!, nodes[e.j]!, nodes[f.i]!, nodes[f.j]!)) crossings += 1;
        }
    }
    const boxes = nodes.map((node, i) => footprint(node, labels[i]!));
    let overlaps = 0;
    for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
            const u = boxes[i]!;
            const v = boxes[j]!;
            if (
                Math.min(u.right, v.right) > Math.max(u.left, v.left) &&
                Math.min(u.bottom, v.bottom) > Math.max(u.top, v.top)
            ) {
                overlaps += 1;
            }
        }
    }
    const { width, height } = bounds(sim);
    const area = boxes.reduce((sum, f) => sum + (f.right - f.left) * (f.bottom - f.top), 0);
    const fill = area / (Math.max(width, height * aspect) * Math.max(height, width / aspect));
    return { crossings, labelHits, ownLabelHits, linksUnder, overlaps, fill };
}

/**
 * Lower is better. A link through another cluster's name reads as a link to it, so it costs
 * three crossings; a link through its own cluster's name costs one, as does a crossing; then how
 * little of the box is filled.
 */
function score(q: LayoutQuality): number {
    return q.crossings + 3 * q.labelHits + q.ownLabelHits + 10 * (q.linksUnder + q.overlaps) + 6 * (1 - q.fill);
}

function springsFor(data: Pick<DomainMapData, "clusters">, drawn: readonly DomainLink[]): Sim["springs"] {
    const index = new Map(data.clusters.map((c, i) => [c.domain, i]));
    const maxCount = Math.max(1, ...drawn.map((l) => l.count));
    return drawn.flatMap((l) => {
        const i = index.get(l.a);
        const j = index.get(l.b);
        return i === undefined || j === undefined ? [] : [{ i, j, w: l.count / maxCount }];
    });
}

/** How readable a finished layout is (for tests and tuning). */
export function layoutQuality(
    data: Pick<DomainMapData, "clusters">,
    drawn: readonly DomainLink[],
    layout: DomainMapLayout,
    aspect = DEFAULT_ASPECT,
): LayoutQuality {
    const at = new Map(layout.nodes.map((n) => [n.domain, n]));
    const nodes = data.clusters.map((c) => at.get(c.domain)!);
    const labels = data.clusters.map((c) => c.label);
    return quality({ nodes, labels, springs: springsFor(data, drawn), extents: extentsOf(nodes, labels) }, aspect);
}

/**
 * Force layout, run from a fixed set of starting configurations (a seeded generator — the same
 * starts every time) and scored; the best result is kept. Same data, same picture, on every
 * engine. Each drawn link pulls its clusters together in proportion to its count, all clusters
 * repel, a gravity wider than tall shapes the map for a landscape viewport, no drawn link passes
 * under a third cluster, and footprints (circle plus label) never overlap.
 */
export function layoutDomainMap(
    data: Pick<DomainMapData, "clusters">,
    drawn: readonly DomainLink[],
    {
        aspect = DEFAULT_ASPECT,
        steps = 150,
        starts = STARTS,
    }: { aspect?: number; steps?: number; starts?: number } = {},
): DomainMapLayout {
    const n = data.clusters.length;
    if (n === 0) return { width: 0, height: 0, nodes: [] };
    const scale = G.maxRadius / Math.sqrt(Math.max(...data.clusters.map((c) => c.total)));
    const springs = springsFor(data, drawn);
    const labels = data.clusters.map((c) => c.label);
    const spread = 160 * Math.sqrt(n);

    let best: { sim: Sim; score: number } | null = null;
    for (let start = 0; start < starts; start++) {
        const random = lcg(start + 1);
        const nodes = data.clusters.map((c) => ({
            domain: c.domain,
            x: random() * spread * aspect,
            y: random() * spread,
            r: Math.sqrt(c.total) * scale,
        }));
        const sim: Sim = { nodes, labels, springs, extents: extentsOf(nodes, labels) };
        simulate(sim, aspect, steps);
        const value = score(quality(sim, aspect));
        if (best === null || value < best.score) best = { sim, score: value };
    }

    const { left, top, width, height } = bounds(best!.sim);
    return {
        width: Math.ceil(width + 2 * G.margin),
        height: Math.ceil(height + 2 * G.margin),
        nodes: best!.sim.nodes.map((node) => ({
            domain: node.domain,
            x: round1(node.x - left + G.margin),
            y: round1(node.y - top + G.margin),
            r: round1(node.r),
        })),
    };
}
