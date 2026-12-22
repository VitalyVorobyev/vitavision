/**
 * Renders the synthetic sample images of the corrmatch and vision-metrology labs, and holds
 * the ground truth the tests compare the detectors with.
 *
 *   bun run scripts/generate-lab-samples.ts     # writes public/{parts,plate,laser}.png
 *
 * Every position is in pixel-centre coordinates: (0, 0) is the centre of the top-left pixel,
 * x runs right and y down. Angles are in degrees, clockwise on screen. The scenes are drawn from
 * signed distances with a seeded generator, so a run reproduces the committed files.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PNG } from "pngjs";

const WIDTH = 640;
const HEIGHT = 480;

interface Pose {
    /** Where the part's own origin (0, 0) lies. */
    x: number;
    y: number;
    angleDeg: number;
}

/** `parts.png`: one L-shaped bracket at six poses, the first one upright, between other parts. */
export const PARTS: readonly Pose[] = [
    { x: 108, y: 104, angleDeg: 0 },
    { x: 300.4, y: 112.7, angleDeg: 35 },
    { x: 508.2, y: 120.3, angleDeg: -70 },
    { x: 116.6, y: 352.5, angleDeg: 118 },
    { x: 330.3, y: 262.8, angleDeg: -152 },
    { x: 528.7, y: 352.1, angleDeg: 80 },
];

/** `plate.png`: the plate's pose, and the width of its slot across its long sides. */
export const PLATE = { pose: { x: 320, y: 240, angleDeg: -6 }, slotWidth: 56.4 } as const;

/** Rows of `laser.png` with no stripe: the shadow of the raised step. */
export const LASER_GAP = { first: 168, last: 187 } as const;

/** `laser.png`: x of the stripe centre in a row, or `null` in the gap. */
export function laserCentre(row: number): number | null {
    if (row >= LASER_GAP.first && row <= LASER_GAP.last) return null;
    if (row < LASER_GAP.first) return 236 + 0.06 * row;
    // The raised step, a chamfer back down, and the base with a shallow groove in it.
    if (row < 312) return 318 + 0.06 * row;
    if (row < 390) return 318 + 0.06 * row - (row - 312);
    const groove = 14 * Math.exp(-0.5 * ((row - 432) / 11) ** 2);
    return 240 + 0.06 * row - groove;
}

// ── Drawing ──────────────────────────────────────────────────────────────────

/** Width of the grey ramp across an edge, pixels: a slightly soft lens. */
const EDGE_RAMP = 1.6;

/** Fraction of a pixel inside a shape, from its signed distance (negative inside). */
const coverage = (distance: number): number => Math.min(1, Math.max(0, 0.5 - distance / EDGE_RAMP));

const circle = (x: number, y: number, cx: number, cy: number, r: number): number => Math.hypot(x - cx, y - cy) - r;

/** Signed distance to a rectangle of half-size `hx` × `hy` with corner radius `r`. */
function roundedRect(x: number, y: number, cx: number, cy: number, hx: number, hy: number, r: number): number {
    const dx = Math.abs(x - cx) - (hx - r);
    const dy = Math.abs(y - cy) - (hy - r);
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

/** An image point in the frame of a part at `pose`. */
function toPart(x: number, y: number, pose: Pose): [number, number] {
    const angle = (pose.angleDeg * Math.PI) / 180;
    const [dx, dy] = [x - pose.x, y - pose.y];
    return [dx * Math.cos(angle) + dy * Math.sin(angle), -dx * Math.sin(angle) + dy * Math.cos(angle)];
}

function bracket(x: number, y: number): number {
    const body = Math.min(roundedRect(x, y, -22, 0, 18, 38, 6), roundedRect(x, y, 0, 21, 40, 17, 6));
    return Math.max(body, -circle(x, y, -22, -18, 8), -circle(x, y, 22, 21, 7));
}

function partsScene(x: number, y: number): number {
    const brackets = PARTS.map((pose) => bracket(...toPart(x, y, pose)));
    const washer = Math.max(circle(x, y, 212, 226, 27), -circle(x, y, 212, 226, 13));
    const disc = circle(x, y, 420, 420, 24);
    const [bx, by] = toPart(x, y, { x: 424, y: 214, angleDeg: 62 });
    const bar = roundedRect(bx, by, 0, 0, 42, 9, 9);
    const [cx, cy] = toPart(x, y, { x: 246, y: 420, angleDeg: -18 });
    const block = roundedRect(cx, cy, 0, 0, 34, 20, 4);
    return 52 + 142 * coverage(Math.min(...brackets, washer, disc, bar, block));
}

function plateScene(x: number, y: number): number {
    const [px, py] = toPart(x, y, PLATE.pose);
    const plate = roundedRect(px, py, 0, 0, 236, 156, 26);
    const slot = roundedRect(px, py, 0, 0, PLATE.slotWidth / 2, 92, 12);
    const bores = [-1, 1].flatMap((side) => [
        circle(px, py, side * 132, 0, 46),
        circle(px, py, side * 196, -116, 13),
        circle(px, py, side * 196, 116, 13),
    ]);
    return 44 + 150 * coverage(Math.max(plate, ...[slot, ...bores].map((hole) => -hole)));
}

function laserScene(x: number, y: number): number {
    const centre = laserCentre(y);
    const surface = y > LASER_GAP.last && y < 351 ? 34 : 26;
    return surface + (centre === null ? 0 : 205 * Math.exp(-0.5 * ((x - centre) / 2.1) ** 2));
}

/** The scene with a tilt in the lighting and a little uniform noise, as 8-bit grey values. */
function render(scene: (x: number, y: number) => number): Uint8Array {
    let state = 0x5eed;
    const noise = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state / 2 ** 32) * 2 - 1;
    };
    const grey = new Uint8Array(WIDTH * HEIGHT);
    for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
            const light = 1 + 0.12 * (0.5 - x / WIDTH) + 0.06 * (0.5 - y / HEIGHT);
            grey[y * WIDTH + x] = Math.min(255, Math.round(scene(x, y) * light + 2 * noise()));
        }
    }
    return grey;
}

if (import.meta.main) {
    for (const [name, scene] of [
        ["parts", partsScene],
        ["plate", plateScene],
        ["laser", laserScene],
    ] as const) {
        const png = new PNG({ width: WIDTH, height: HEIGHT, colorType: 0, inputColorType: 0 });
        png.data = Buffer.from(render(scene));
        const file = fileURLToPath(new URL(`../public/${name}.png`, import.meta.url));
        writeFileSync(file, PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false }));
        console.log(`wrote ${file}`);
    }
}
