/**
 * Layout of the family map. The families of one domain are flowed into a block (the domain's
 * region); the blocks are packed into a landscape area, so neither circles, labels nor regions can
 * overlap. A seeded search over the block order, each block's column count and the order inside a
 * block shortens the drawn links. Same input, same picture, on every engine.
 */
import { CLUSTER_LABEL_GEOMETRY, footprint, labelWidth, lcg, type ClusterLink } from "./clusterMap.ts";
import { domainLabel } from "./domainOptions.ts";

export const FAMILY_MAP_GEOMETRY = {
    ...CLUSTER_LABEL_GEOMETRY,
    maxWidth: 1200,
    maxHeight: 760,
    /** Radii of the largest family to try, until the map fits `maxHeight`; others scale by √count. */
    maxRadii: [52, 46, 40, 34, 28],
    minRadius: 12,
    /** Between the footprints of one region. */
    gap: 14,
    regionPad: 10,
    /** Height of a region's domain name, inside the region at its top. */
    regionHeader: 20,
    regionGap: 12,
    margin: 8,
} as const;

const G = FAMILY_MAP_GEOMETRY;

export interface PlacedFamily {
    id: string;
    /** Circle centre. The name is inside the circle or under it (`labelInside`). */
    x: number;
    y: number;
    r: number;
}

/** A domain's rounded box: top-left corner and size; the domain name goes in its header. */
export interface FamilyRegion {
    domain: string;
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface FamilyMapLayout {
    width: number;
    height: number;
    nodes: PlacedFamily[];
    regions: FamilyRegion[];
}

interface Item {
    id: string;
    label: string;
    r: number;
    /** Footprint: width, and depth below the circle centre. */
    w: number;
    below: number;
}

/** Families are indices into `items`; `order`, `cols` and `members` are what the search changes. */
interface State {
    order: number[];
    cols: number[];
    members: number[][];
}

interface Block {
    w: number;
    h: number;
    /** Circle centres relative to the block's corner, as `[item, x, y]`. */
    at: [number, number, number][];
}

function block(items: readonly Item[], members: readonly number[], cols: number, header: number): Block {
    const rows: number[][] = [];
    for (let i = 0; i < members.length; i += cols) rows.push(members.slice(i, i + cols));
    const rowWidth = (row: number[]) => row.reduce((sum, m) => sum + items[m]!.w, G.gap * (row.length - 1));
    const inner = Math.max(header, ...rows.map(rowWidth));
    const at: Block["at"] = [];
    let y = G.regionPad + G.regionHeader;
    for (const row of rows) {
        const r = Math.max(...row.map((m) => items[m]!.r));
        let x = G.regionPad + (inner - rowWidth(row)) / 2;
        for (const m of row) {
            at.push([m, x + items[m]!.w / 2, y + r]);
            x += items[m]!.w + G.gap;
        }
        y += r + Math.max(...row.map((m) => items[m]!.below)) + G.gap;
    }
    return { w: inner + 2 * G.regionPad, h: y - G.gap + G.regionPad, at };
}

/** Places the blocks in order, each as high and then as far left as it fits. */
function pack(blocks: readonly Block[]): { x: number; y: number }[] {
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const { w, h } of blocks) {
        let bestX = 0;
        let bestY = Infinity;
        const attempt = (x: number) => {
            if (x > 0 && x + w > G.maxWidth - 2 * G.margin) return;
            let y = 0;
            for (const p of placed) {
                if (x < p.x + p.w + G.regionGap && p.x < x + w + G.regionGap) y = Math.max(y, p.y + p.h + G.regionGap);
            }
            if (y < bestY || (y === bestY && x < bestX)) {
                bestX = x;
                bestY = y;
            }
        };
        attempt(0);
        for (const p of placed) {
            attempt(p.x + p.w + G.regionGap);
            attempt(p.x);
        }
        placed.push({ x: bestX, y: bestY, w, h });
    }
    return placed;
}

/** Drawn links that pass under a circle other than their own two. */
function linksUnder(
    items: readonly Item[],
    links: Problem["links"],
    nodes: readonly { x: number; y: number }[],
): number {
    let hits = 0;
    for (const { i, j } of links) {
        const p = nodes[i]!;
        const q = nodes[j]!;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len2 = dx * dx + dy * dy || 1;
        for (let k = 0; k < nodes.length; k++) {
            if (k === i || k === j) continue;
            const m = nodes[k]!;
            const t = Math.max(0, Math.min(1, ((m.x - p.x) * dx + (m.y - p.y) * dy) / len2));
            const ex = m.x - p.x - t * dx;
            const ey = m.y - p.y - t * dy;
            if (ex * ex + ey * ey < items[k]!.r * items[k]!.r) hits += 1;
        }
    }
    return hits;
}

const RESTARTS = 2;
const STEPS = 1500;
/** Score of one link passing under a third circle, in the units of the mean link length. */
const UNDER_COST = 8;

interface Problem {
    items: Item[];
    domains: string[];
    links: { i: number; j: number; w: number }[];
    /** Blocks already built, by domain, column count and member order. */
    built: Map<string, Block>;
}

function arrange({ items, domains, links, built }: Problem, state: State) {
    const blocks = state.order.map((d) => {
        const members = state.members[d]!;
        const key = `${d} ${state.cols[d]} ${members.join()}`;
        let b = built.get(key);
        if (!b) {
            b = block(items, members, state.cols[d]!, labelWidth(domainLabel(domains[d]!)));
            built.set(key, b);
        }
        return b;
    });
    const corners = pack(blocks);
    const nodes: { x: number; y: number }[] = Array.from({ length: items.length }, () => ({ x: 0, y: 0 }));
    let width = 0;
    let height = 0;
    blocks.forEach((b, k) => {
        const c = corners[k]!;
        width = Math.max(width, c.x + b.w);
        height = Math.max(height, c.y + b.h);
        for (const [m, x, y] of b.at) nodes[m] = { x: c.x + x, y: c.y + y };
    });
    let length = 0;
    for (const { i, j, w } of links) {
        const dx = nodes[i]!.x - nodes[j]!.x;
        const dy = nodes[i]!.y - nodes[j]!.y;
        length += w * Math.sqrt(dx * dx + dy * dy);
    }
    const overflow = Math.max(0, height + 2 * G.margin - G.maxHeight);
    const score = length + 0.2 * height + 50 * overflow + UNDER_COST * linksUnder(items, links, nodes);
    return { blocks, corners, nodes, width, height, score };
}

/** One random change: swap or move a block, reshape one, or swap two families of one domain. */
function mutate(state: State, random: () => number): State {
    const order = [...state.order];
    const cols = [...state.cols];
    const members = [...state.members];
    const pick = (n: number) => Math.floor(random() * n);
    const move = pick(4);
    if (move === 0) {
        const i = pick(order.length);
        const j = pick(order.length);
        [order[i], order[j]] = [order[j]!, order[i]!];
    } else if (move === 1) {
        const [d] = order.splice(pick(order.length), 1);
        order.splice(pick(order.length + 1), 0, d!);
    } else {
        const d = pick(members.length);
        const own = [...members[d]!];
        if (move === 2) cols[d] = 1 + pick(own.length);
        else {
            const i = pick(own.length);
            const j = pick(own.length);
            [own[i], own[j]] = [own[j]!, own[i]!];
            members[d] = own;
        }
    }
    return { order, cols, members };
}

function search(problem: Problem, members: number[][]) {
    let best: ReturnType<typeof arrange> | null = null;
    for (let restart = 0; restart < RESTARTS; restart++) {
        const random = lcg(restart + 1);
        let state: State = {
            order: members.map((_, d) => d),
            cols: members.map((m) => Math.ceil(Math.sqrt(m.length))),
            members,
        };
        let current = arrange(problem, state);
        for (let step = 0; step < STEPS; step++) {
            const next = mutate(state, random);
            const result = arrange(problem, next);
            // Threshold accepting: a slightly worse layout is taken early on, never at the end.
            if (result.score < current.score + 60 * (1 - step / STEPS)) {
                state = next;
                current = result;
                if (!best || current.score < best.score) best = current;
            }
        }
        if (!best || current.score < best.score) best = current;
    }
    return best!;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function layoutFamilyMap(
    data: { families: readonly { id: string; label: string; domain: string; total: number }[] },
    drawn: readonly Pick<ClusterLink, "a" | "b" | "count">[],
): FamilyMapLayout {
    const families = data.families;
    if (families.length === 0) return { width: 0, height: 0, nodes: [], regions: [] };
    const index = new Map(families.map((f, i) => [f.id, i]));
    const domains = [...new Set(families.map((f) => f.domain))];
    const members = domains.map((d) => families.flatMap((f, i) => (f.domain === d ? [i] : [])));
    const total = drawn.reduce((sum, l) => sum + l.count, 0);
    const links = drawn.flatMap((l) => {
        const i = index.get(l.a);
        const j = index.get(l.b);
        return i === undefined || j === undefined ? [] : [{ i, j, w: l.count / total }];
    });
    const largest = Math.max(1, ...families.map((f) => f.total));

    let items: Item[] = [];
    let found: ReturnType<typeof arrange> | null = null;
    for (const maxRadius of G.maxRadii) {
        items = families.map(({ id, label, total: count }) => {
            const r = Math.max(G.minRadius, maxRadius * Math.sqrt(count / largest));
            const box = footprint({ x: 0, y: 0, r }, label);
            return { id, label, r, w: box.right - box.left, below: box.bottom };
        });
        found = search({ items, domains, links, built: new Map() }, members);
        if (found.height + 2 * G.margin <= G.maxHeight) break;
    }
    const { blocks, corners, nodes, width, height } = found!;
    const regions = blocks.map((b, k): FamilyRegion => {
        const domain = families[b.at[0]![0]]!.domain;
        return {
            domain,
            label: domainLabel(domain),
            x: round1(corners[k]!.x + G.margin),
            y: round1(corners[k]!.y + G.margin),
            width: round1(b.w),
            height: round1(b.h),
        };
    });
    return {
        width: Math.ceil(width + 2 * G.margin),
        height: Math.ceil(height + 2 * G.margin),
        nodes: items.map(({ id, r }, i) => ({
            id,
            x: round1(nodes[i]!.x + G.margin),
            y: round1(nodes[i]!.y + G.margin),
            r: round1(r),
        })),
        regions,
    };
}
