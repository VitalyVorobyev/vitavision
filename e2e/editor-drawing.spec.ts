import { expect, test } from "@playwright/test";

import {
    canvas,
    exportFeatures,
    openEditor,
    readPixelReadout,
    runAlgorithm,
    viewActualSize,
    zoomReadout,
} from "./helpers/editor";

// The canvas of a run page, renderer-agnostic: selecting a result, and the view (zoom, pan, fit).
// Drawing and editing a region is in editor-regions.spec.ts.
//
// Every test works at "Actual size (100%)", where one image pixel is one page pixel. The stage centres
// the image there and puts the centre of pixel i at coordinate i, so `at(x, y)` (from
// `viewActualSize`) is read back from the app's pixel readout rather than assumed. The viewport must
// stay 1440x900 (playwright.config.ts).

test("a click selects a result, a click beside it deselects, and there is nothing to draw with", async ({ page }) => {
    await openEditor(page, { sample: "chessboard", algo: "chess-corners" });
    await runAlgorithm(page, "ChESS Corners");
    const corner = (await exportFeatures(page))[40] as unknown as { x: number; y: number };
    const { at } = await viewActualSize(page);
    const card = page.getByText("Selected", { exact: true });
    const position = page.locator("dt", { hasText: "Position" }).locator("xpath=following-sibling::dd[1]");

    const p = at(corner.x, corner.y);
    await page.mouse.click(p.x, p.y);
    await expect(position).toHaveText(`${corner.x.toFixed(2)}, ${corner.y.toFixed(2)}`);
    // A result is not the user's to delete.
    await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);

    const empty = at(20, 20);
    await page.mouse.click(empty.x, empty.y);
    await expect(card).toBeHidden();

    await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toHaveCount(0);
    await page.getByRole("button", { name: "Layers" }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: "Detected features" })).toBeVisible();
    await expect(page.getByRole("menuitemcheckbox", { name: /Template|Part|Line/ })).toHaveCount(0);
    await expect(canvas(page)).toBeVisible();
});

test("wheel zooms about the cursor, right-drag pans, fit and 1:1 reset the view", async ({ page }) => {
    await openEditor(page, { sample: "chessboard" });
    const { at } = await viewActualSize(page);
    const zoomText = zoomReadout(page);
    const pixelReadout = page.getByTestId("editor-pixel-readout");
    // The image centre: zooming about it moves no image edge, so the view is not clamped and the point stays put.
    // On a whole page pixel, because a wheel event reports its position in whole pixels.
    const centre = at(512, 288);
    const probe = { x: Math.round(centre.x), y: Math.round(centre.y) };

    await test.step("1:1 maps the pointer to image pixels", async () => {
        const p = at(300, 200);
        await page.mouse.move(p.x, p.y);
        await expect(pixelReadout).toContainText("X: 300.00");
        await expect(pixelReadout).toContainText("Y: 200.00");
    });

    await test.step("wheel zooms in and out, keeping the image point under the cursor", async () => {
        await page.mouse.move(probe.x, probe.y);
        const before = await readPixelReadout(page);

        await page.mouse.wheel(0, -600);
        await expect(async () => {
            const percent = Number.parseInt((await zoomText.textContent()) ?? "0", 10);
            expect(percent).toBeGreaterThan(200);
        }).toPass();
        await page.mouse.move(probe.x + 1, probe.y);
        await page.mouse.move(probe.x, probe.y);
        const after = await readPixelReadout(page);
        expect(Math.abs(after.x - before.x), "image x under the cursor").toBeLessThan(0.05);
        expect(Math.abs(after.y - before.y), "image y under the cursor").toBeLessThan(0.05);
    });

    await test.step("right-drag pans by the drag vector", async () => {
        // Zoomed in, the image is larger than the canvas, so there is room to pan (at 1:1 it fits and is held centred).
        const start = probe;
        await page.mouse.move(start.x, start.y);
        const before = await readPixelReadout(page);
        await page.mouse.down({ button: "right" });
        await page.mouse.move(start.x + 60, start.y + 40, { steps: 6 });
        await page.mouse.up({ button: "right" });

        // The image moved +60,+40 under the cursor: the same screen point reads less, by the drag over the scale.
        await page.mouse.move(start.x + 1, start.y);
        await page.mouse.move(start.x, start.y);
        const after = await readPixelReadout(page);
        const scale = Number.parseInt((await zoomText.textContent()) ?? "100", 10) / 100;
        expect(before.x - after.x, "image x moved under the cursor").toBeCloseTo(60 / scale, 0);
        expect(before.y - after.y, "image y moved under the cursor").toBeCloseTo(40 / scale, 0);
    });

    await test.step("fit to window, the zoom buttons and 1:1", async () => {
        const percent = async () => Number.parseInt((await zoomText.textContent()) ?? "0", 10);
        await page.getByRole("button", { name: "Fit to window" }).click();
        await expect(zoomText).toHaveText("Fit");

        await page.getByRole("button", { name: "Zoom in" }).click();
        await expect(zoomText).not.toHaveText("Fit");
        const zoomedIn = await percent();
        await page.getByRole("button", { name: "Zoom out" }).click();
        await expect(async () => expect(await percent()).toBeLessThan(zoomedIn)).toPass();

        await page.getByRole("button", { name: "Actual size (100%)" }).click();
        await expect(zoomText).toHaveText("100%");
    });
});
