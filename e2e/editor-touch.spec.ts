import { expect, test, type Page } from "@playwright/test";

import { exportFeatures, openEditor, runAlgorithm, viewActualSize } from "./helpers/editor";

// Touch variant of the editor specs, renderer-agnostic. Runs in the `e2e-touch` project
// (playwright.config.ts): a 1024x768 touch-primary viewport, where the editor switches to
// its touch-tablet layout (horizontal tool strip, tabbed right panel, tap instead of click).
// Selection is observed through the Selected card in the Features tab; positions come from
// the app's own JSON export. Nothing depends on the canvas renderer.

type Pt = { x: number; y: number };

/** One finger, pressed at `from`, moved to `to` and lifted. Playwright's `touchscreen` only taps. */
async function fingerDrag(page: Page, from: Pt, to: Pt): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const steps = 8;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const touchPoints = [{ x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y) }];
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
}

test.describe("editor on touch", () => {
    for (const { algo, title, sample, draw, from, to, count } of [
        // The first bracket, and the slot of the plate.
        {
            algo: "template-match",
            title: "Template Match",
            sample: "parts",
            draw: "Draw a box",
            from: [60, 56],
            to: [156, 152],
            count: 6,
        },
        {
            algo: "shape-match",
            title: "Shape Match",
            sample: "parts",
            draw: "Draw a box",
            from: [60, 56],
            to: [156, 152],
            count: 6,
        },
        {
            algo: "caliper",
            title: "Caliper",
            sample: "plate",
            draw: "Draw a line",
            from: [258, 246],
            to: [382, 233],
            count: 1,
        },
    ] as const) {
        test(`a region drawn with a finger is what ${algo} runs on`, async ({ page }) => {
            await openEditor(page, { sample, algo });
            await expect(page.getByTestId("run-region")).toContainText("px");
            await page.getByRole("radio", { name: "Features" }).click();
            await page.getByRole("button", { name: "Delete", exact: true }).click();
            const { at } = await viewActualSize(page);

            await page.getByRole("radio", { name: "Configure" }).click();
            await page.getByTestId("run-region").getByRole("button", { name: draw }).click();
            await fingerDrag(page, at(...from), at(...to));
            await expect(page.getByTestId("run-region")).toContainText("px");
            await runAlgorithm(page, title);

            await page.getByRole("radio", { name: "Features" }).click();
            // Matches and widths carry a label (their score, their length); the drawn region has none.
            const labelled = (await exportFeatures(page)).filter((f) => f["label"] !== undefined);
            expect(labelled).toHaveLength(count);
        });
    }

    test("tapping a detected corner selects it", async ({ page }) => {
        await openEditor(page, { sample: "chessboard", algo: "chess-corners" });
        await runAlgorithm(page, "ChESS Corners");

        const featuresTab = page.getByRole("radio", { name: "Features" });
        await featuresTab.click();
        // 1:1, with `at` mapping image coordinates to page positions (the stage centres the image there).
        const { at } = await viewActualSize(page);

        const corners = await exportFeatures(page);

        // The run selects the first corner. Pick the corner nearest to (250, 250) in the image:
        // inside the visible canvas at 1:1 and clear of the corner overlays.
        const positions = corners.map((f) => ({ x: f["x"] as number, y: f["y"] as number }));
        const distance = (p: { x: number; y: number }) => Math.hypot(p.x - 250, p.y - 250);
        const first = positions[0] as { x: number; y: number };
        const target = positions
            .slice(1)
            .reduce((best, p) => (distance(p) < distance(best) ? p : best), positions[1] as { x: number; y: number });
        expect(target).not.toEqual(first);

        const position = page.locator("dt", { hasText: "Position" }).locator("xpath=following-sibling::dd[1]");
        await expect(position).toBeVisible();
        const readPosition = async () => {
            const text = (await position.textContent()) ?? "";
            const [x, y] = text.split(",").map((v) => Number(v.trim()));
            return { x: x as number, y: y as number };
        };
        const selectedBefore = await readPosition();
        expect(Math.hypot(selectedBefore.x - first.x, selectedBefore.y - first.y)).toBeLessThan(0.01);

        const tapAt = at(target.x, target.y);
        await page.touchscreen.tap(tapAt.x, tapAt.y);
        await expect(async () => {
            const selected = await readPosition();
            expect(Math.hypot(selected.x - target.x, selected.y - target.y)).toBeLessThan(0.01);
        }).toPass();
    });

    test("a finger moves a selected region, pans from anything else, and a tap selects", async ({ page }) => {
        await openEditor(page, { sample: "parts", algo: "shape-match" });
        const { at } = await viewActualSize(page);
        await page.getByRole("radio", { name: "Features" }).click();
        const box = async () => {
            const [region] = await exportFeatures(page);
            return { x: region?.["x"] as number, y: region?.["y"] as number };
        };
        // The sample's region is selected on arrival; its centre is (108, 104).
        const start = await box();
        await fingerDrag(page, at(108, 104), at(148, 134));
        const moved = await box();
        expect(Math.abs(moved.x - start.x - 40)).toBeLessThanOrEqual(2);
        expect(Math.abs(moved.y - start.y - 30)).toBeLessThanOrEqual(2);

        const card = page.getByText("Selected", { exact: true });
        const empty = at(320, 40);
        await page.touchscreen.tap(empty.x, empty.y);
        await expect(card).toBeHidden();
        await fingerDrag(page, at(148, 134), at(178, 154));
        expect(await box()).toEqual(moved);
    });
});

test("a finger beside the end of a selected line takes that end", async ({ page }) => {
    await openEditor(page, { sample: "plate", algo: "caliper" });
    const { at } = await viewActualSize(page);
    await page.getByRole("radio", { name: "Features" }).click();
    const points = async () => (await exportFeatures(page))[0]?.["points"] as [number, number, number, number];
    const [x0, y0, x1, y1] = await points();
    await fingerDrag(page, at(x1 + 7, y1 + 5), at(x1 + 7, y1 + 45));
    const [x2, y2, x3, y3] = await points();
    expect([x2, y2]).toEqual([x0, y0]);
    // The end moves with the finger, or jumps under it: at most the 7 and 5 px it was missed by.
    expect(Math.abs(x3 - x1)).toBeLessThanOrEqual(8);
    expect(Math.abs(y3 - y1 - 40)).toBeLessThanOrEqual(6);
});

for (const [orientation, viewport] of [
    ["landscape", { width: 1024, height: 768 }],
    ["portrait", { width: 768, height: 1024 }],
] as const) {
    test(`${orientation}: the tools are finger-sized and only there for a region`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await openEditor(page, { sample: "plate", algo: "caliper" });
        await expect(page.getByTestId("run-region")).toContainText("px");
        for (const id of ["tool-select", "tool-region"]) {
            const size = await page.getByTestId(id).boundingBox();
            expect(Math.min(size?.width ?? 0, size?.height ?? 0)).toBeGreaterThanOrEqual(44);
        }
        await openEditor(page, { sample: "laser", algo: "laser-stripe" });
        await expect(page.getByRole("button", { name: "Run Algorithm" })).toBeEnabled();
        await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toHaveCount(0);
    });
}
