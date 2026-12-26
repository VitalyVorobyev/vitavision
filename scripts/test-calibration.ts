/**
 * Calibration end to end, without a browser: the simulated sample views are rendered, the REAL
 * detectors find the target, the REAL solver calibrates, and the result is compared with the
 * camera that was simulated. Run for the page's own sample set and for each of the five targets.
 *
 * It also establishes what `src/lib/calibration/correspondences.ts` states about the detectors'
 * output (unit, frame, pixel convention), and what `tilt.ts` states about its threshold.
 *
 * A failure is a finding about the renderer, a detector or the solver. Do not widen a limit.
 *
 * Run: bun run scripts/test-calibration.ts
 */

import { PNG } from "pngjs";

import { DEFAULT_RINGGRID, defaultConfigForType } from "../src/components/targetgen/reducer";
import type { TargetConfig } from "../src/components/targetgen/types";
import { cameraModel, projectBoardPoint, type PlacedPose } from "../src/lib/camsim/camera";
import type { CameraTruth } from "../src/lib/camsim/truth";
import { correspondencesFrom, type PointPair } from "../src/lib/calibration/correspondences";
import { buildReport, compareWithTruth, type CalibrationReport } from "../src/lib/calibration/report";
import { SAMPLE_POSES, SAMPLE_TARGET, SAMPLE_TRUTH, sampleRequest } from "../src/lib/calibration/sample";
import { problemOf } from "../src/lib/calibration/session";
import { DEFAULT_SOLVE_OPTIONS, type SolveOptions } from "../src/lib/calibration/solver";
import { CALIBRATION_TARGET_KINDS, calibrationTargetOf, detectionFor } from "../src/lib/calibration/target";
import { WEAK_TILT_DEG } from "../src/lib/calibration/tilt";
import { createCameraSimulator } from "../src/lib/wasm/worker/camsim";
import { handleCalibTarget } from "../src/lib/wasm/worker/calibTargets";
import { handleCalibrateCamera } from "../src/lib/wasm/worker/calibration";
import { handlePuzzleboard } from "../src/lib/wasm/worker/puzzleboard";
import { handleRinggrid, handleRinggridTarget } from "../src/lib/wasm/worker/ringgrid";

const simulate = createCameraSimulator({
    async decodePng(png) {
        const img = PNG.sync.read(Buffer.from(png));
        const gray = new Uint8Array(img.width * img.height);
        for (let i = 0; i < gray.length; i++) gray[i] = img.data[i * 4]!;
        return { gray, width: img.width, height: img.height };
    },
    async encodePng(gray, width, height) {
        const png = new PNG({ width, height });
        for (let i = 0; i < gray.length; i++) {
            png.data[i * 4] = png.data[i * 4 + 1] = png.data[i * 4 + 2] = gray[i]!;
            png.data[i * 4 + 3] = 255;
        }
        return new Uint8Array(PNG.sync.write(png));
    },
});

let failures = 0;
function check(ok: boolean, what: string): void {
    if (ok) return;
    failures++;
    console.error(`  FAIL: ${what}`);
}

interface Detected {
    points: PointPair[];
    offBoard: number;
    truth: CameraTruth;
    detectMs: number;
}

/** Render sample view `index` of `target` and detect the target in it with the worker's handler. */
async function detectSample(target: TargetConfig, index: number): Promise<Detected> {
    const view = await simulate(sampleRequest(index, target));
    const image = PNG.sync.read(Buffer.from(view.png));
    const pixels = new Uint8Array(image.data);
    const calibrationTarget = calibrationTargetOf(target)!;
    const { kind } = calibrationTarget;
    const spec = target.targetType === "ringgrid" ? await handleRinggridTarget(target.config) : undefined;
    const { config } = detectionFor(calibrationTarget, spec);
    const t0 = performance.now();
    const result =
        kind === "ringgrid"
            ? await handleRinggrid(pixels, image.width, image.height, config)
            : kind === "puzzleboard"
              ? await handlePuzzleboard(pixels, image.width, image.height, config)
              : await handleCalibTarget(kind, pixels, image.width, image.height, config);
    const detectMs = performance.now() - t0;
    const { points, offBoard } = correspondencesFrom(calibrationTarget, result);
    return { points, offBoard, truth: view.truth, detectMs };
}

/**
 * What the detector's coordinates mean, against the simulated truth.
 *
 * - Unit and frame: with a target position, the point pairs' metres are the truth's millimetres in
 *   the same frame. Without one (chessboard, ring grid without origin) the frame is the view's own,
 *   so the distances between points must agree instead.
 * - Pixel convention: the truth is projected with integer coordinates at pixel centres. Averaged
 *   over all points a detector's own errors cancel, and a different convention would leave 0.5 px.
 */
function checkCoordinates(name: string, detected: Detected[], ownFrame: boolean): void {
    let [sx, sy, n, worstMm] = [0, 0, 0, 0];
    for (const { points, truth } of detected) {
        const projected = truth.points.map(([x, y]) => projectBoardPoint(truth.model, x, y)!);
        const [mx, my] = truth.masterOffsetMm;
        const pairs = points.map(({ imagePx: [u, v], targetM: [x, y] }) => {
            let nearest = 0;
            projected.forEach((p, i) => {
                const best = projected[nearest]!;
                if (Math.hypot(p[0] - u, p[1] - v) < Math.hypot(best[0] - u, best[1] - v)) nearest = i;
            });
            const p = projected[nearest]!;
            sx += u - p[0];
            sy += v - p[1];
            n++;
            return { found: [x * 1000 - mx, y * 1000 - my] as const, truth: truth.points[nearest]! };
        });
        pairs.forEach((a, i) => {
            const b = pairs[(i + 7) % pairs.length]!;
            const off = ownFrame
                ? Math.hypot(a.found[0] - b.found[0], a.found[1] - b.found[1]) -
                  Math.hypot(a.truth[0] - b.truth[0], a.truth[1] - b.truth[1])
                : Math.hypot(a.found[0] - a.truth[0], a.found[1] - a.truth[1]);
            worstMm = Math.max(worstMm, Math.abs(off));
        });
    }
    const [bx, by] = [sx / n, sy / n];
    console.log(
        `${name}: target ${ownFrame ? "distances" : "positions"} within ${worstMm.toExponential(1)} mm of the truth; ` +
            `mean image offset ${bx.toFixed(4)}, ${by.toFixed(4)} px over ${n} points`,
    );
    check(worstMm < 1e-3, `${name}: target coordinates are ${worstMm} mm off`);
    check(Math.abs(bx) < 0.05 && Math.abs(by) < 0.05, `${name}: image coordinates are ${bx}, ${by} px off`);
}

async function solve(views: PointPair[][], options: SolveOptions = DEFAULT_SOLVE_OPTIONS): Promise<CalibrationReport> {
    const { calibration, runtimeMs } = await handleCalibrateCamera({ views, options });
    const frame = { width: 1280, height: 960, orientation: 1 as const };
    const solved = views.map((_, i) => ({ id: String(i), frame }));
    return buildReport(calibration, solved, frame, options, runtimeMs);
}

function table(report: CalibrationReport): void {
    for (const r of compareWithTruth(report, SAMPLE_TRUTH)) {
        const d = r.name.startsWith("k") || r.name.startsWith("p") ? 5 : 3;
        console.log(
            `  ${r.name.padEnd(3)} truth ${r.truth.toFixed(d).padStart(9)}  estimate ${r.value.toFixed(d).padStart(9)}` +
                `  sigma ${r.sigma?.toFixed(d)}  error ${r.error.toFixed(d).padStart(8)}  = ${r.errorSigmas?.toFixed(2)} sigma`,
        );
        check(r.errorSigmas !== null && Math.abs(r.errorSigmas) <= 3, `${r.name} is ${r.errorSigmas} sigma off`);
        // Three sigma say little when sigma is large, as one wrong point makes it.
        if (d === 3) check(r.sigma! < 1, `sigma of ${r.name} is ${r.sigma} px`);
    }
    const { mean_reproj_error: mean } = report.calibration;
    check(
        Math.abs(mean - report.meanPx) < 1e-9,
        `the library's mean error is ${mean}, the residuals give ${report.meanPx}`,
    );
}

async function calibrate(name: string, target: TargetConfig, viewCount: number): Promise<void> {
    const detected: Detected[] = [];
    for (let i = 0; i < viewCount; i++) detected.push(await detectSample(target, i));
    checkCoordinates(name, detected, target.targetType === "chessboard");

    const report = await solve(detected.map((d) => d.points));
    const ms = detected.map((d) => d.detectMs);
    const u = report.calibration.uncertainty;
    console.log(
        `${name}: ${viewCount} views, ${detected.map((d) => `${d.points.length}/${d.truth.points.length}`).join(" ")}` +
            `, ${detected.reduce((sum, d) => sum + d.offBoard, 0)} off the board`,
    );
    table(report);
    console.log(
        `  rms ${report.rmsPx.toFixed(3)} px, mean ${report.meanPx.toFixed(3)} px, per view ${report.views.map((v) => v.rmsPx.toFixed(2)).join(" ")}` +
            `, effective tilt ${report.effectiveTiltDeg.toFixed(1)}, coverage ${(100 * report.coverage.share).toFixed(0)} %, ` +
            `view scatter ${u.status === "available" ? u.view_scatter : "-"}, detect ${Math.round(ms.reduce((a, b) => a + b) / ms.length)} ms a view, solve ${Math.round(report.runtimeMs)} ms`,
    );
}

/** The point pairs of a 10 x 7 board seen at `poses`, projected with `k1` and moved by Gaussian noise. */
function projectedViews(poses: readonly PlacedPose[], k1: number, noisePx: number): PointPair[][] {
    let state = 20261226;
    const uniform = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state + 0.5) / 2 ** 32;
    };
    const gauss = () => noisePx * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
    return poses.map((pose) => {
        const model = cameraModel({ sizeMm: [220, 160], centreMm: [110, 80] }, pose, k1);
        return Array.from({ length: 70 }, (_, i): PointPair => {
            const [x, y] = [20 * ((i % 10) + 1), 20 * (Math.floor(i / 10) + 1)];
            const [u, v] = projectBoardPoint(model, x, y)!;
            return { imagePx: [u + gauss(), v + gauss()], targetM: [x / 1000, y / 1000, 0] };
        });
    });
}

/** Twelve views tilted by `deg` all round, over the whole image. */
const tiltedAllRound = (deg: number): PlacedPose[] =>
    Array.from({ length: 12 }, (_, i) => {
        const phi = (2 * Math.PI * i) / 12;
        const offsetPct: [number, number] = [i % 2 ? 15 : -15, i % 4 < 2 ? 12 : -12];
        return { tiltXDeg: deg * Math.cos(phi), tiltYDeg: deg * Math.sin(phi), rollDeg: 0, fillPct: 50, offsetPct };
    });

const sigmaOf = (report: CalibrationReport, name: string) => report.parameters.find((p) => p.name === name)!.sigma!;
const valueOf = (report: CalibrationReport, name: string) => report.parameters.find((p) => p.name === name)!.value;

/** `WEAK_TILT_DEG` is where the focal length's sigma is about twice what 20 degrees give. */
async function checkTiltThreshold(): Promise<void> {
    const sigmas: string[] = [];
    let at20 = 0;
    let atLimit = 0;
    for (const deg of [20, WEAK_TILT_DEG, 6]) {
        const report = await solve(projectedViews(tiltedAllRound(deg), -0.1, 0.1));
        const sigma = sigmaOf(report, "fx");
        sigmas.push(`${deg} deg ${sigma.toFixed(2)} px (effective ${report.effectiveTiltDeg.toFixed(1)})`);
        if (deg === 20) at20 = sigma;
        if (deg === WEAK_TILT_DEG) atLimit = sigma;
        check(Math.abs(report.effectiveTiltDeg - deg) < 0.5, `effective tilt ${report.effectiveTiltDeg} for ${deg}`);
        if (deg !== WEAK_TILT_DEG) check(report.weakTilt === deg < WEAK_TILT_DEG, `weakTilt at ${deg} degrees`);
    }
    console.log(`tilt: sigma of fx at ${sigmas.join(", ")}`);
    check(
        atLimit / at20 > 1.8 && atLimit / at20 < 2.8,
        `sigma grows ${atLimit / at20} times from 20 degrees to the limit`,
    );

    // The library refuses both sets with the same message.
    const problemWith = async (poses: readonly PlacedPose[], k1: number) => {
        const views = projectedViews(poses, k1, 0.1);
        const refused = await solve(views).then(
            () => null,
            (error: unknown) => problemOf(error, views, { width: 1280, height: 960, orientation: 1 }),
        );
        return refused?.kind;
    };
    const parallel = await problemWith(tiltedAllRound(0), -0.1);
    check(parallel === "too-little-tilt", `views facing the camera: ${parallel}`);
    const few = await problemWith(SAMPLE_POSES.slice(0, 4), -0.12);
    check(few === "undetermined", `the first four sample views, 20 degrees: ${few}`);
}

/** The options do what the page says of them. */
async function checkOptions(): Promise<void> {
    const views = projectedViews(tiltedAllRound(20), -0.1, 0.1);
    const onlyK1 = await solve(views, { distortion: ["k1"], robustScalePx: null });
    check(Math.abs(valueOf(onlyK1, "k1") + 0.1) < 3 * sigmaOf(onlyK1, "k1"), "k1 alone is found");
    for (const name of ["k2", "k3", "p1", "p2"]) check(valueOf(onlyK1, name) === 0, `${name} is held at zero`);
    const none = await solve(projectedViews(tiltedAllRound(20), 0, 0.1), { distortion: [], robustScalePx: null });
    check(valueOf(none, "k1") === 0, "k1 is held at zero");

    views[3]![5]!.imagePx[0] += 12;
    const [plain, robust] = [
        await solve(views, { ...DEFAULT_SOLVE_OPTIONS, robustScalePx: null }),
        await solve(views, DEFAULT_SOLVE_OPTIONS),
    ];
    const error = (r: CalibrationReport) => Math.abs(valueOf(r, "fx") - SAMPLE_TRUTH.fx);
    console.log(
        `one corner 12 px off: fx error ${error(plain).toFixed(2)} px with least squares, ${error(robust).toFixed(2)} px with the robust loss`,
    );
    check(robust.views[3]!.outlier, "the view with the wrong corner is flagged");
    check(sigmaOf(robust, "fx") < sigmaOf(plain, "fx"), "the robust loss bounds a wrong corner");
}

await calibrate("sample set (ChArUco)", SAMPLE_TARGET, SAMPLE_POSES.length);
for (const kind of CALIBRATION_TARGET_KINDS) {
    await calibrate(kind, { targetType: kind, config: defaultConfigForType(kind) } as TargetConfig, 8);
}
{
    // A plain ring grid without origin dots: the detector labels its lattice but gives no position.
    const config = { ...DEFAULT_RINGGRID, marking: "plain", originDots: false } as const;
    const detected = [await detectSample({ targetType: "ringgrid", config }, 0)];
    check(detected[0]!.points.length > 150, `${detected[0]!.points.length} markers of a plain ring grid`);
    checkCoordinates("ringgrid, plain, no origin", detected, true);
}
await checkTiltThreshold();
await checkOptions();
console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
