import { defineConfig, devices } from "@playwright/test";

const CI = Boolean(process.env.CI);

// Browser suites against the production build, served by `vite preview` exactly as the
// prerendered pages ship. Build first: `bun run build`.
//
// Three projects:
//
//   screens    Screenshot suites: the main routes (screens.spec.ts) and the run-page canvas
//              after each algorithm (editor-visual.spec.ts). Opt-in, not a CI gate.
//                bun run test:screens                      # compare
//                bun run test:screens --update-snapshots   # capture
//              The baseline lives in e2e/.screens/ and is not committed: capture it before a
//              change and compare after it on the same machine, so a toolchain upgrade or a
//              renderer migration must not move a pixel. Reduced motion is emulated, so
//              entrance animations render settled.
//
//   e2e        Behavioural specs: the run pages of the labs (editor-algorithms, editor-drawing,
//              editor-regions, targetgen-camera-view) and the links to them (lab-run), the target
//              generator (targetgen, targetgen-preview), the calibration page on its sample set
//              (calibrate), the Atlas narrative reading strip (narrative-strip), the Atlas Graph
//              view and a paper's lineage (atlas-graph), the filters of People, Papers and Narratives
//              with an author's topics and citations (people-papers), a tab left open across a deploy
//              (stale-chunk) and the private blog drafts (private-drafts). The editor specs assert on
//              exported feature data and on-screen readouts, never on pixels or renderer
//              internals, so the same specs pass before and after a canvas-renderer change.
//                bun run test:e2e
//              A CI gate (job `e2e`), so the runs must agree between macOS and Linux.
//
//   e2e-touch  The touch variant of the editor specs (editor-touch): a tablet-sized,
//              touch-primary viewport, where the run page switches to its touch layout; and the
//              calibration page and the target generator on a phone (calibrate-touch, targetgen-touch); and the
//              family map of the Atlas by tap (atlas-graph-touch); and an author's topics on a phone
//              (people-papers-touch).
//              Run by `bun run test:e2e` as well.
export default defineConfig({
    testDir: "./e2e",
    snapshotPathTemplate: "{testDir}/.screens/{arg}{ext}",
    fullyParallel: false,
    workers: 1,
    // A run that produces an algorithm's result has up to 90 s for it (helpers/editor.ts), and the
    // CI runner renders in software: these limits only decide how long a failure takes.
    timeout: 120_000,
    forbidOnly: CI,
    reporter: CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
    expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled" } },
    use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        baseURL: "http://127.0.0.1:4174",
        contextOptions: { reducedMotion: "reduce" },
        trace: CI ? "retain-on-failure" : "off",
    },
    projects: [
        {
            name: "screens",
            testMatch: ["screens.spec.ts", "editor-visual.spec.ts"],
        },
        {
            name: "e2e",
            testMatch: [
                "editor-algorithms.spec.ts",
                "editor-drawing.spec.ts",
                "editor-regions.spec.ts",
                "lab-run.spec.ts",
                "targetgen.spec.ts",
                "targetgen-preview.spec.ts",
                "targetgen-camera-view.spec.ts",
                "calibrate.spec.ts",
                "narrative-strip.spec.ts",
                "atlas-graph.spec.ts",
                "people-papers.spec.ts",
                "stale-chunk.spec.ts",
                "private-drafts.spec.ts",
            ],
        },
        {
            name: "e2e-touch",
            testMatch: [
                "editor-touch.spec.ts",
                "calibrate-touch.spec.ts",
                "targetgen-touch.spec.ts",
                "atlas-graph-touch.spec.ts",
                "people-papers-touch.spec.ts",
            ],
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width: 1024, height: 768 },
                isMobile: true,
                hasTouch: true,
                baseURL: "http://127.0.0.1:4174",
                contextOptions: { reducedMotion: "reduce" },
            },
        },
    ],
    webServer: {
        command: "bunx vite preview --port 4174 --strictPort --host 127.0.0.1",
        url: "http://127.0.0.1:4174",
        reuseExistingServer: false,
    },
});
