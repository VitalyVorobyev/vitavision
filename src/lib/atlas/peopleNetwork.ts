/**
 * Pure logic for the People co-author network (`components/people/network/**`).
 *
 * Kept dependency-free from React so it can be exercised directly in tests:
 * era filtering, alias resolution, search matching, focus-ring placement and
 * the greedy label-collision layout used by both the overview ("top 20" /
 * "all" labels) and the focused view (every co-author labelled).
 *
 * The focus-ring math and label-collision approach mirror the approved
 * design mockup (`mockgen.ts`, function `peopleNetwork`) — see comments below
 * for where behaviour intentionally matches it.
 */

import type { ScholarlyGroup, ScholarlyIndex, ScholarlyNetworkNode } from "./scholarlyTypes.ts";
import type { AuthorsIndex } from "../../generated/authors-index.ts";
import type { ViewportBounds } from "../graph/useViewport.ts";
import { GROUPS } from "./scholarlyGroups.ts";

/** Community → colour, derived from `GROUPS` (single source of truth for the palette). */
export const GROUP_COLOR: Record<ScholarlyGroup, string> = Object.fromEntries(
    GROUPS.map((g) => [g.group, g.color]),
) as Record<ScholarlyGroup, string>;

// ── Alias resolution ─────────────────────────────────────────────────────────

/**
 * Follows `aliases[id] -> canonicalId` until a fixed point, guarding against
 * a (should-never-happen) cycle. Returns `id` unchanged when it isn't an alias.
 */
export function resolveAuthorId(id: string, aliases: Record<string, string>): string {
    let current = id;
    const seen = new Set<string>();
    for (;;) {
        const next = aliases[current];
        if (!next || seen.has(current)) return current;
        seen.add(current);
        current = next;
    }
}

// ── Era filter ───────────────────────────────────────────────────────────────

export type Era = "all" | "pre2000" | "2000-2011" | "2012plus";

export const ERA_OPTIONS: { value: Era; label: string }[] = [
    { value: "all", label: "All years" },
    { value: "pre2000", label: "Before 2000" },
    { value: "2000-2011", label: "2000–2011" },
    { value: "2012plus", label: "2012 onward" },
];

/** Whether an author's `[firstYear, lastYear]` span intersects the given era. */
export function eraIntersects(era: Era, firstYear: number, lastYear: number): boolean {
    switch (era) {
        case "all":
            return true;
        case "pre2000":
            return firstYear < 2000;
        case "2000-2011":
            return firstYear <= 2011 && lastYear >= 2000;
        case "2012plus":
            return lastYear >= 2012;
    }
}

// ── Label mode ───────────────────────────────────────────────────────────────

export type LabelMode = "top20" | "all" | "none";

export const LABEL_MODE_OPTIONS: { value: LabelMode; label: string }[] = [
    { value: "top20", label: "Top 20" },
    { value: "all", label: "All" },
    { value: "none", label: "None" },
];

const OVERVIEW_LABEL_COUNT = 20;

// ── Search matching ──────────────────────────────────────────────────────────

/** Lowercase, diacritic-stripped comparison key (accent-insensitive matching). */
function normalizeSearchText(s: string): string {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function matchesQuery(name: string, query: string): boolean {
    const q = normalizeSearchText(query.trim());
    if (!q) return false;
    return normalizeSearchText(name).includes(q);
}

export interface PersonSearchResult {
    id: string;
    name: string;
    pageCount: number;
}

/**
 * Matches the "Find a person" combobox query against every author present in
 * the network (i.e. `scholarly.authors`, which excludes authors with zero
 * Atlas-page contribution), sorted by page count then name, capped to `limit`.
 */
export function searchPeople(
    query: string,
    authorsIdx: Pick<AuthorsIndex, "authors">,
    scholarly: Pick<ScholarlyIndex, "authors">,
    limit = 8,
): PersonSearchResult[] {
    if (!query.trim()) return [];
    const out: PersonSearchResult[] = [];
    for (const [id, ref] of Object.entries(authorsIdx.authors)) {
        const person = scholarly.authors[id];
        if (!person) continue;
        if (!matchesQuery(ref.name, query)) continue;
        out.push({ id, name: ref.name, pageCount: person.pageCount });
    }
    out.sort((a, b) => b.pageCount - a.pageCount || a.name.localeCompare(b.name));
    return out.slice(0, limit);
}

// ── Node sizing / colour ─────────────────────────────────────────────────────

/** Radius (content px) for a node with the given Atlas page count. */
export function nodeRadius(pageCount: number): number {
    return 2.5 + Math.sqrt(Math.max(0, pageCount)) * 1.25;
}

// ── Co-author ties & focus rings ─────────────────────────────────────────────

export interface CoauthorTie {
    id: string;
    shared: number;
}

/** Co-authors of `focusId`, sorted by shared-paper count desc (ties by id for determinism). */
export function coauthorTies(coauthorPapers: ScholarlyIndex["coauthorPapers"], focusId: string): CoauthorTie[] {
    const map = coauthorPapers[focusId] ?? {};
    return Object.entries(map)
        .map(([id, papers]) => ({ id, shared: papers.length }))
        .sort((a, b) => b.shared - a.shared || a.id.localeCompare(b.id));
}

/** Base ring radius (content px) for a tie strength, before the tie-count scale
 *  and minimum-arc-spacing bump in `computeRingLayout` — closer ring = more shared papers. */
export function ringRadius(shared: number): number {
    return shared >= 3 ? 70 : shared === 2 ? 110 : 150;
}

/**
 * Scale factor applied to every ring's base radius so a high-degree focus
 * (dozens of ties) gets visibly bigger rings than a low-degree one, per
 * `ringRadius ∝ max(1, sqrt(n/16))` — 16 ties is roughly where the base
 * radii already give comfortable spacing, so the scale is a no-op at and
 * below that and grows past it.
 */
export function ringRadiusScale(tieCount: number): number {
    return Math.max(1, Math.sqrt(tieCount / 16));
}

/**
 * Minimum straight-line spacing (content px) kept between adjacent same-ring
 * node centers, regardless of tie count. Sized for a name-length label at a
 * TYPICAL zoomed-out focus scale (content-space label sizes scale with
 * `contentPerScreenPx`, which this ring-layout math can't see — it runs
 * before the camera fit exists — so this is a fixed, generously-sized
 * estimate rather than an exact figure). Reduces, but doesn't eliminate,
 * label crowding on the very densest rings (dozens of ties) squeezed onto a
 * narrow (phone) canvas — `PeopleNetwork` also shrinks the label BUDGET on
 * phones for the same reason.
 */
const MIN_RING_ARC_SPACING = 70;

/** Radius that gives `count` evenly-spaced points at least `MIN_RING_ARC_SPACING` apart. */
function ringRadiusForSpacing(baseRadius: number, count: number, scale: number): number {
    const scaled = baseRadius * scale;
    if (count <= 1) return scaled;
    const neededForSpacing = (count * MIN_RING_ARC_SPACING) / (2 * Math.PI);
    return Math.max(scaled, neededForSpacing);
}

export interface FocusPosition {
    x: number;
    y: number;
}

/** Angle (radians) of the `i`th of `n` ring slots, used by `computeRingLayout`. */
function ringAngle(index: number, total: number): number {
    return (index / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2 + 0.2;
}

export interface RingSlot {
    /** Offset from the focus node (NOT an absolute position). */
    x: number;
    y: number;
    angle: number;
    radius: number;
}

/**
 * Lays out every tie on one of three concentric rings by tie strength
 * (>=3 / 2 / 1 shared papers), each ring's radius scaled by tie count (see
 * `ringRadiusScale`) and bumped further if needed so same-ring neighbors
 * keep `MIN_RING_ARC_SPACING` apart — so a 40-tie focus gets visibly bigger,
 * roomier rings than a 5-tie one instead of everyone crowding the same fixed
 * radii. Positions/angles are computed independently per ring (not by global
 * index across all ties), so each ring's own members are evenly spread
 * around their own full circle. Offsets are relative to the focus node —
 * `computeFocusPositions` adds the focus node's own coordinate.
 *
 * (A per-tier angular phase offset — staggering which direction each ring
 * starts from — was tried here to reduce inner/outer-ring label proximity,
 * but measured net WORSE on the real dataset: it cleared some overlaps at
 * the cost of introducing new ones elsewhere, including on the desktop/16-tie
 * case that was previously clean. Left out; see the label-budget reduction
 * in `PeopleNetwork.tsx` for phone's mitigation instead.)
 */
export function computeRingLayout(ties: CoauthorTie[]): Map<string, RingSlot> {
    const scale = ringRadiusScale(ties.length);
    const tiers: [number, CoauthorTie[]][] = [
        [ringRadius(3), ties.filter((t) => t.shared >= 3)],
        [ringRadius(2), ties.filter((t) => t.shared === 2)],
        [ringRadius(1), ties.filter((t) => t.shared === 1)],
    ];

    const out = new Map<string, RingSlot>();
    for (const [baseRadius, tierTies] of tiers) {
        const radius = ringRadiusForSpacing(baseRadius, tierTies.length, scale);
        tierTies.forEach((tie, i) => {
            const angle = ringAngle(i, tierTies.length);
            out.set(tie.id, {
                x: Math.cos(angle) * radius * 1.25,
                y: Math.sin(angle) * radius,
                angle,
                radius,
            });
        });
    }
    return out;
}

/**
 * Positions `focusId` and its co-authors: the focus node keeps its real
 * network coordinate, co-authors fan out on rings sized by tie strength AND
 * tie count (see `computeRingLayout`), everyone else is left unpositioned
 * here (the caller falls back to the node's own `x`/`y`). Matches the ring
 * fan-out in the approved mockup (`mockgen.ts` `peopleNetwork`).
 */
export function computeFocusPositions(
    nodes: ScholarlyNetworkNode[],
    ties: CoauthorTie[],
    focusId: string,
): Map<string, FocusPosition> {
    const overrides = new Map<string, FocusPosition>();
    const focusNode = nodes.find((n) => n.id === focusId);
    if (!focusNode) return overrides;

    overrides.set(focusId, { x: focusNode.x, y: focusNode.y });

    for (const [id, slot] of computeRingLayout(ties)) {
        overrides.set(id, { x: focusNode.x + slot.x, y: focusNode.y + slot.y });
    }

    return overrides;
}

/** Content-space box the camera should fit around a focused person (before ring padding). */
export function focusBounds(nodes: ScholarlyNetworkNode[], focusId: string, halfExtent = 220): ViewportBounds | null {
    const focusNode = nodes.find((n) => n.id === focusId);
    if (!focusNode) return null;
    return {
        minX: focusNode.x - halfExtent,
        minY: focusNode.y - halfExtent,
        maxX: focusNode.x + halfExtent,
        maxY: focusNode.y + halfExtent,
    };
}

/**
 * Half-extent the camera fit should use for a focused person — grows with
 * the actual ring layout (see `computeRingLayout`) so a high-degree focus's
 * bigger rings still fit the frame, instead of a fixed box that only suited
 * the base (un-scaled) ring radii. `+90` leaves headroom for ring labels,
 * which sit just outside their node.
 */
export function focusHalfExtent(ties: CoauthorTie[], base = 220): number {
    let maxAbsX = 0;
    let maxAbsY = 0;
    for (const slot of computeRingLayout(ties).values()) {
        maxAbsX = Math.max(maxAbsX, Math.abs(slot.x));
        maxAbsY = Math.max(maxAbsY, Math.abs(slot.y));
    }
    return Math.max(base, maxAbsX + 90, maxAbsY + 90);
}

/**
 * Biases the camera-fit box away from whichever fixed-position overlay would
 * otherwise sit on top of it, by extending the box on the far side (adding
 * "phantom" empty content space there) before it's centered by
 * `useViewport`'s fit math. Centering a box that's bigger on one side pushes
 * the REAL content toward the opposite side — e.g. extending `maxY` moves
 * real content up. Applied only to the box fed to the camera fit; label
 * placement keeps using the unbiased box so labels never drift into the
 * phantom region (which is exactly where the overlay ends up on screen).
 *
 * Overview: the minimap (top-left) and legend (bottom-left) both sit on the
 * left edge, so content is pushed right. Focused: the details card sits
 * bottom-center on phones (a sheet) or top-right on desktop, so content is
 * pushed up (phone) or left (desktop).
 */
export function cameraFitBounds(cameraBounds: ViewportBounds, isPhone: boolean, focused: boolean): ViewportBounds {
    const w = cameraBounds.maxX - cameraBounds.minX;
    const h = cameraBounds.maxY - cameraBounds.minY;
    if (!focused) {
        return { ...cameraBounds, minX: cameraBounds.minX - w * 0.3 };
    }
    if (isPhone) {
        return { ...cameraBounds, maxY: cameraBounds.maxY + h * 0.5 };
    }
    return { ...cameraBounds, maxX: cameraBounds.maxX + w * 0.3 };
}

// ── Label layout ─────────────────────────────────────────────────────────────

export interface LabelCandidate {
    id: string;
    x: number;
    y: number;
    radius: number;
    text: string;
    /** Desired on-screen size in px — text is rendered screen-constant (divided by the
     *  live zoom scale), so this is NOT a content-space unit; see `layoutLabels`'s
     *  `contentPerScreenPx` param for how it's converted for collision math. */
    fontSize: number;
    /** The focus node and its labelled co-authors: rendered bold, and may move one placed
     *  label aside to find room (see `layoutLabels`). Still hidden when no position works. */
    mandatory?: boolean;
}

export interface PlacedLabel {
    id: string;
    x: number;
    y: number;
    text: string;
    /** Same screen-px value as the candidate's `fontSize` — the renderer divides by the
     *  live zoom scale so text stays a constant size on screen at any zoom level. */
    fontSize: number;
    mandatory: boolean;
}

/** An axis-aligned box `[minX, minY, maxX, maxY]`. */
export type Box = [number, number, number, number];

/**
 * Width in screen px of `text` set at `fontSize` px and `weight` in the labels' font. The
 * People network passes a canvas `measureText` over the rendered font; tests and the first
 * paint before the webfont loads fall back to `estimateTextWidth`.
 */
export type MeasureText = (text: string, fontSize: number, weight: number) => number;

// Per-character width as a multiple of font size — a deliberately generous
// estimate (real IBM Plex Sans glyphs average narrower) used until the real
// font can be measured: overestimating wastes a little placement margin,
// underestimating lets two labels render close enough to visually touch.
const CHAR_WIDTH_FACTOR = 0.62;

export const estimateTextWidth: MeasureText = (text, fontSize) => text.length * fontSize * CHAR_WIDTH_FACTOR;

/** Font weight a label renders at (NetworkNodes): ties and the focus bold, context labels medium. */
export function labelWeight(mandatory: boolean): number {
    return mandatory ? 600 : 500;
}

// A label's box around its glyphs, in screen px: ascent / descent in em, and a pad that
// covers the 3.5 px surface-coloured halo (1.75 px each side) plus a hairline of air.
const LABEL_ASCENT_EM = 0.8;
const LABEL_DESCENT_EM = 0.25;
const LABEL_PAD_PX = 2.5;
/** Screen px between a node's circle and the nearest edge of its label. */
const LABEL_NODE_GAP_PX = 3;
/** Rings of positions tried around a node: tier k sits k × 0.6 label-heights further out. */
const LABEL_TIERS = 3;

function boxesOverlap(a: Box, b: Box): boolean {
    return !(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]);
}

/** A label's box size in content units: measured width and font height, plus the pad. */
function labelSize(
    text: string,
    fontSize: number,
    mandatory: boolean,
    contentPerScreenPx: number,
    measure: MeasureText,
): { w: number; h: number } {
    const screenW = measure(text, fontSize, labelWeight(mandatory)) + 2 * LABEL_PAD_PX;
    const screenH = fontSize * (LABEL_ASCENT_EM + LABEL_DESCENT_EM) + 2 * LABEL_PAD_PX;
    return { w: screenW * contentPerScreenPx, h: screenH * contentPerScreenPx };
}

/** The text anchor (left end of the baseline) for a label whose box starts at `box`. */
function anchorOfBox(box: Box, fontSize: number, contentPerScreenPx: number): { x: number; y: number } {
    return {
        x: box[0] + LABEL_PAD_PX * contentPerScreenPx,
        y: box[1] + (LABEL_PAD_PX + fontSize * LABEL_ASCENT_EM) * contentPerScreenPx,
    };
}

/** The box (content units) a placed label occupies — the solver's own collision box. */
export function placedLabelBox(
    label: Pick<PlacedLabel, "x" | "y" | "text" | "fontSize" | "mandatory">,
    contentPerScreenPx = 1,
    measure: MeasureText = estimateTextWidth,
): Box {
    const { w, h } = labelSize(label.text, label.fontSize, label.mandatory, contentPerScreenPx, measure);
    const minX = label.x - LABEL_PAD_PX * contentPerScreenPx;
    const minY = label.y - (LABEL_PAD_PX + label.fontSize * LABEL_ASCENT_EM) * contentPerScreenPx;
    return [minX, minY, minX + w, minY + h];
}

const DIAG = Math.SQRT1_2;
/** Unit directions around a node: right, left, below, above, then the diagonals. */
const DIRECTIONS: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [DIAG, -DIAG],
    [DIAG, DIAG],
    [-DIAG, -DIAG],
    [-DIAG, DIAG],
];

/**
 * Candidate boxes for a label of size `w × h` around a node, nearest first. Each box touches
 * the circle of radius `reach` (node radius plus the gap, pushed out tier by tier) at one of
 * eight directions; within a tier the directions are tried in order of how closely they point
 * along `outward` (away from the crowd), right first when there is no outward direction.
 */
function labelPositions(
    cx: number,
    cy: number,
    reach: number,
    w: number,
    h: number,
    outward: { x: number; y: number } | null,
): Box[] {
    const dirs =
        outward === null
            ? DIRECTIONS
            : [...DIRECTIONS]
                  .map((d, i) => ({ d, i, score: -(d[0] * outward.x + d[1] * outward.y) }))
                  .sort((a, b) => a.score - b.score || a.i - b.i)
                  .map((e) => e.d);
    const boxes: Box[] = [];
    for (let tier = 0; tier < LABEL_TIERS; tier++) {
        const d = reach + tier * h * 0.6;
        for (const [ux, uy] of dirs) {
            // The box sits on the side the direction points to, its near edge(s) at distance d.
            const px = cx + ux * d;
            const py = cy + uy * d;
            const minX = ux > 0.1 ? px : ux < -0.1 ? px - w : px - w / 2;
            const minY = uy > 0.1 ? py : uy < -0.1 ? py - h : py - h / 2;
            boxes.push([minX, minY, minX + w, minY + h]);
        }
    }
    return boxes;
}

/**
 * Label placement aware of each label's measured size. Candidates come in priority order
 * (the focus node, then its co-authors by tie strength, then context labels by page count);
 * each tries a ring of positions around its node — eight directions, three distances; right of
 * the node first, or, given an `origin` (the focused person), pointing away from it first so
 * a co-author ring labels outwards — and takes the first that stays inside `canvas`
 * and clear of the `reserved` overlay boxes, every labelled node's circle and every label
 * already placed. A `mandatory` candidate that finds no free position gets one repair step:
 * a single placed label that blocks one of its positions moves to another free position of
 * its own, if it has one. A candidate that still cannot be placed is hidden, so no two shown
 * labels ever overlap and a lower-priority label is the one that gives way.
 *
 * `contentPerScreenPx` (content units per screen px, i.e. `1 / scale`) converts the labels'
 * screen-constant sizes into `canvas`'s coordinate space; `measure` gives the real text width.
 */
export function layoutLabels(
    candidates: LabelCandidate[],
    canvas: ViewportBounds,
    reserved: Box[] = [],
    contentPerScreenPx = 1,
    { measure = estimateTextWidth, origin }: { measure?: MeasureText; origin?: { x: number; y: number } } = {},
): PlacedLabel[] {
    const nodeBoxes = candidates.map((c): Box => [c.x - c.radius, c.y - c.radius, c.x + c.radius, c.y + c.radius]);

    const inCanvas = (b: Box) =>
        b[0] >= canvas.minX && b[2] <= canvas.maxX && b[1] >= canvas.minY && b[3] <= canvas.maxY;
    /** Clear of the frame, the overlays and every labelled node but the candidate's own. */
    const fixedFree = (b: Box, own: number) =>
        inCanvas(b) &&
        !reserved.some((r) => boxesOverlap(b, r)) &&
        !nodeBoxes.some((n, i) => i !== own && boxesOverlap(b, n));

    interface Slot {
        index: number;
        positions: Box[];
        box: Box;
    }
    const placed: Slot[] = [];
    const freeOfPlaced = (b: Box, except?: Slot) => !placed.some((p) => p !== except && boxesOverlap(b, p.box));

    candidates.forEach((c, index) => {
        const { w, h } = labelSize(c.text, c.fontSize, Boolean(c.mandatory), contentPerScreenPx, measure);
        const len = origin ? Math.hypot(c.x - origin.x, c.y - origin.y) : 0;
        const outward = origin && len > 1e-6 ? { x: (c.x - origin.x) / len, y: (c.y - origin.y) / len } : null;
        const reach = c.radius + LABEL_NODE_GAP_PX * contentPerScreenPx;
        const positions = labelPositions(c.x, c.y, reach, w, h, outward).filter((b) => fixedFree(b, index));

        const free = positions.find((b) => freeOfPlaced(b));
        if (free) {
            placed.push({ index, positions, box: free });
            return;
        }
        if (!c.mandatory) return;

        // Repair: make room by moving the one label that blocks a position, if it can go elsewhere.
        for (const b of positions) {
            const blockers = placed.filter((p) => boxesOverlap(b, p.box));
            const blocker = blockers.length === 1 ? blockers[0] : undefined;
            if (!blocker) continue;
            const alt = blocker.positions.find(
                (q) => q !== blocker.box && !boxesOverlap(q, b) && freeOfPlaced(q, blocker),
            );
            if (!alt) continue;
            blocker.box = alt;
            placed.push({ index, positions, box: b });
            return;
        }
    });

    return placed
        .sort((a, b) => a.index - b.index)
        .map(({ index, box }) => {
            const c = candidates[index]!;
            const { x, y } = anchorOfBox(box, c.fontSize, contentPerScreenPx);
            return { id: c.id, x, y, text: c.text, fontSize: c.fontSize, mandatory: Boolean(c.mandatory) };
        });
}

/** The camera `useViewport.fitBounds` sets to frame `box` (plus `padding`) in a `vp`-sized viewport. */
export function fitCamera(
    box: ViewportBounds,
    vp: { w: number; h: number },
    padding: number,
    minScale: number,
    maxScale: number,
): { x: number; y: number; scale: number } {
    const minX = box.minX - padding;
    const minY = box.minY - padding;
    const bboxW = box.maxX - box.minX + 2 * padding;
    const bboxH = box.maxY - box.minY + 2 * padding;
    const scale = Math.min(maxScale, Math.max(minScale, Math.min(vp.w / bboxW, vp.h / bboxH)));
    return { x: (vp.w - bboxW * scale) / 2 - minX * scale, y: (vp.h - bboxH * scale) / 2 - minY * scale, scale };
}

export interface LabelFrame {
    /** Where labels may go: the visible viewport under the fitted camera, inset a little. */
    canvas: ViewportBounds;
    /** The overlays (legend, minimap, zoom controls, details card) as content-space boxes. */
    reserved: Box[];
    /** Content units per screen px at the fitted camera — labels render screen-constant. */
    contentPerScreenPx: number;
}

/**
 * The label solver's frame for a camera fitted to `fitBox`: the viewport in content units
 * and the overlays' rendered rects (`overlays`, screen px relative to the viewport) mapped
 * into the same space, so labels are laid out at the size they will render and never under
 * an overlay or past the edge.
 */
export function labelFrame(
    fitBox: ViewportBounds,
    vp: { w: number; h: number },
    overlays: readonly Box[],
    camera: { padding: number; minScale: number; maxScale: number },
    marginPx = 10,
): LabelFrame {
    if (vp.w === 0 || vp.h === 0) return { canvas: fitBox, reserved: [], contentPerScreenPx: 1 };
    const { x, y, scale } = fitCamera(fitBox, vp, camera.padding, camera.minScale, camera.maxScale);
    const toContent = (b: Box): Box => [(b[0] - x) / scale, (b[1] - y) / scale, (b[2] - x) / scale, (b[3] - y) / scale];
    const [minX, minY, maxX, maxY] = toContent([marginPx, marginPx, vp.w - marginPx, vp.h - marginPx]);
    return { canvas: { minX, minY, maxX, maxY }, reserved: overlays.map(toContent), contentPerScreenPx: 1 / scale };
}

export interface LabelPerson {
    id: string;
    name: string;
    pageCount: number;
    x: number;
    y: number;
}

/** Overview label candidates — top `limit` by page count (or all / none per `labelMode`). */
export function selectOverviewLabelCandidates(
    people: LabelPerson[],
    labelMode: LabelMode,
    limit = OVERVIEW_LABEL_COUNT,
): LabelCandidate[] {
    if (labelMode === "none") return [];
    const sorted = [...people].sort((a, b) => b.pageCount - a.pageCount || a.name.localeCompare(b.name));
    const chosen = labelMode === "all" ? sorted : sorted.slice(0, limit);
    return chosen.map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        radius: nodeRadius(p.pageCount),
        text: p.name,
        fontSize: 11.5,
        mandatory: false,
    }));
}

/** Default cap on mandatory tie labels (the focus node's own label counts against it too). */
export const FOCUS_LABEL_BUDGET = 16;

/**
 * Splits ties into `labelled` (always the focus node's co-authors with >= 2
 * shared papers, plus as many single-paper ties — in ring order, i.e. the
 * same order `coauthorTies` sorts them in — as fit under `budget` total
 * mandatory labels including the focus node's own) and `unlabelled` (the
 * rest — still drawn on the ring, just not labelled by default; shown on
 * hover/tap instead so a 40-tie focus doesn't force-label every single one).
 */
export function splitFocusTieLabels(
    ties: CoauthorTie[],
    budget = FOCUS_LABEL_BUDGET,
): { labelled: CoauthorTie[]; unlabelled: CoauthorTie[] } {
    const strong = ties.filter((t) => t.shared >= 2);
    const weak = ties.filter((t) => t.shared < 2);
    const remaining = budget - 1 - strong.length; // -1 for the focus node's own label
    // Evenly-spaced picks across the weak ring (not a contiguous prefix) —
    // ring order is preserved (indices are strictly increasing), but a
    // prefix would bunch every labelled single-paper tie into one narrow
    // arc, right where the ring's own spacing math assumed they'd be spread
    // across the FULL circle, and they'd collide with each other again.
    const weakLabelled =
        remaining > 0 && weak.length > 0
            ? Array.from(
                  new Set(
                      Array.from({ length: Math.min(remaining, weak.length) }, (_, k) =>
                          Math.floor((k * weak.length) / Math.min(remaining, weak.length)),
                      ),
                  ),
              ).flatMap((i) => {
                  const t = weak[i];
                  return t ? [t] : []; // indices are < weak.length by construction
              })
            : [];
    const labelled = [...strong, ...weakLabelled];
    const labelledIds = new Set(labelled.map((t) => t.id));
    return { labelled, unlabelled: ties.filter((t) => !labelledIds.has(t.id)) };
}

export interface FocusLabelSelection {
    candidates: LabelCandidate[];
    /** Ties left unlabelled by the budget — still on the ring, revealed on hover/tap. */
    unlabelledTies: CoauthorTie[];
}

/**
 * Focus label candidates: the focus node and its strongest co-authors are
 * mandatory (see `splitFocusTieLabels` for the budget), plus a handful of
 * additional high-page-count people as optional context labels (capped by
 * `labelMode`).
 */
export function selectFocusLabelCandidates(
    people: LabelPerson[],
    focusId: string,
    ties: CoauthorTie[],
    labelMode: LabelMode,
    extraLimit = 8,
    budget = FOCUS_LABEL_BUDGET,
): FocusLabelSelection {
    const byId = new Map(people.map((p) => [p.id, p]));
    const tieIds = new Set(ties.map((t) => t.id));
    const out: LabelCandidate[] = [];

    const focusPerson = byId.get(focusId);
    if (focusPerson) {
        out.push({
            id: focusId,
            x: focusPerson.x,
            y: focusPerson.y,
            radius: nodeRadius(focusPerson.pageCount),
            text: focusPerson.name,
            fontSize: 14,
            mandatory: true,
        });
    }

    const { labelled, unlabelled } = splitFocusTieLabels(ties, budget);
    for (const tie of labelled) {
        const p = byId.get(tie.id);
        if (!p) continue;
        out.push({
            id: p.id,
            x: p.x,
            y: p.y,
            radius: nodeRadius(p.pageCount),
            text: p.name,
            fontSize: 12.5,
            mandatory: true,
        });
    }

    if (labelMode !== "none") {
        const rest = people
            .filter((p) => p.id !== focusId && !tieIds.has(p.id))
            .sort((a, b) => b.pageCount - a.pageCount || a.name.localeCompare(b.name));
        const cap = labelMode === "all" ? 40 : extraLimit;
        for (const p of rest.slice(0, cap)) {
            out.push({
                id: p.id,
                x: p.x,
                y: p.y,
                radius: nodeRadius(p.pageCount),
                text: p.name,
                fontSize: 11.5,
                mandatory: false,
            });
        }
    }

    return { candidates: out, unlabelledTies: unlabelled };
}

/**
 * Best-effort anchor for an on-demand single label — the hover/tap reveal for a tie the
 * layout left unlabelled. Tries the same positions as `layoutLabels` against the
 * already-placed labels (so it won't cover one) but always returns a position — the nearest
 * one when every position is taken — since the reader asked to see this name.
 */
export function hoverLabelAnchor(
    node: { id: string; x: number; y: number; radius: number; name: string },
    existing: PlacedLabel[],
    contentPerScreenPx = 1,
    fontSize = 12.5,
    measure: MeasureText = estimateTextWidth,
): PlacedLabel {
    const { w, h } = labelSize(node.name, fontSize, true, contentPerScreenPx, measure);
    const reach = node.radius + LABEL_NODE_GAP_PX * contentPerScreenPx;
    const positions = labelPositions(node.x, node.y, reach, w, h, null);
    const existingBoxes = existing.map((p) => placedLabelBox(p, contentPerScreenPx, measure));
    const box = positions.find((b) => !existingBoxes.some((q) => boxesOverlap(b, q))) ?? positions[0]!;
    const { x, y } = anchorOfBox(box, fontSize, contentPerScreenPx);
    return { id: node.id, x, y, text: node.name, fontSize, mandatory: true };
}
