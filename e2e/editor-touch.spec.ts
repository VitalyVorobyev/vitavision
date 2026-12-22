import { expect, test, type Page } from "@playwright/test";

import {
    exportFeatures,
    openEditor,
    pickTool,
    runAlgorithm,
    viewActualSize,
    type ExportedFeature,
} from "./helpers/editor";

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

    test("a tap with the point tool adds a point, a tap with Select selects it", async ({ page }) => {
        await openEditor(page, { sample: "chessboard" });
        const { at } = await viewActualSize(page);

        await pickTool(page, "point");
        const pointAt = at(300, 200);
        await page.touchscreen.tap(pointAt.x, pointAt.y);

        await page.getByRole("radio", { name: "Features" }).click();
        const features: ExportedFeature[] = await exportFeatures(page);
        expect(features).toHaveLength(1);
        const [point] = features as [ExportedFeature];
        expect(point.type).toBe("point");
        expect(Math.abs((point["x"] as number) - 300)).toBeLessThanOrEqual(1);
        expect(Math.abs((point["y"] as number) - 200)).toBeLessThanOrEqual(1);

        // Switching tools clears the selection; a tap on the point selects it again.
        await pickTool(page, "select");
        await expect(page.getByText("Selected", { exact: true })).toBeHidden();
        await page.touchscreen.tap(pointAt.x, pointAt.y);
        await expect(page.getByText("Selected", { exact: true })).toBeVisible();
    });
});
