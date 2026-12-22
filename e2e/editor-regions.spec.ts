import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { exportFeatures, ofType, openEditor, runAlgorithm, viewActualSize } from "./helpers/editor";

// The algorithms that run on a hand-drawn region (template and shape matching, the caliper): the
// region a sample starts with, what happens when it is deleted, and a region drawn by hand on a
// sample and on an uploaded image. Geometry is drawn at "Actual size (100%)" and results are read
// from the app's own export, as in editor-drawing.spec.ts. The scenes and their truth are
// scripts/generate-lab-samples.ts.

const PLATE_FILE = fileURLToPath(new URL("../public/plate.png", import.meta.url));

/** The panel's row for the region the next run reads. */
const regionRow = (page: Page) => page.getByTestId("run-region");
const runButton = (page: Page) => page.getByRole("button", { name: "Run Algorithm" });

type Pt = { x: number; y: number };

async function drag(page: Page, from: Pt, to: Pt): Promise<void> {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
}

test("a sample starts with its region, and a deleted one stays deleted", async ({ page }) => {
    await openEditor(page, { algo: "template-match", sample: "parts" });
    await expect(regionRow(page)).toHaveText("Template96 × 96 px");
    await expect(runButton(page)).toBeEnabled();

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(regionRow(page).getByRole("button", { name: "Draw a box" })).toBeVisible();
    await expect(runButton(page)).toBeDisabled();

    // Leaving the Configure view and coming back mounts the panel again.
    await page.getByRole("radio", { name: "Results" }).click();
    await page.getByRole("radio", { name: "Configure" }).click();
    await expect(regionRow(page).getByRole("button", { name: "Draw a box" })).toBeVisible();

    // Another algorithm starts with its own region on the same image.
    await page.getByRole("combobox", { name: "Algorithm" }).click();
    await page.getByRole("option", { name: "Shape Match" }).click();
    await expect(regionRow(page)).toHaveText("Part96 × 96 px");
});

test("edited settings and the chosen algorithm survive a run", async ({ page }) => {
    await openEditor(page, { algo: "charuco", sample: "charuco" });
    await page.getByRole("combobox", { name: "Algorithm" }).click();
    await page.getByRole("option", { name: "Chessboard" }).click();
    await page.getByRole("switch", { name: "Uncertainty" }).click();
    await runAlgorithm(page, "Chessboard");

    await page.getByRole("radio", { name: "Configure" }).click();
    await expect(page.getByRole("combobox", { name: "Algorithm" })).toHaveText("Chessboard");
    await expect(page.getByRole("switch", { name: "Uncertainty" })).toBeChecked();
});

test("a box drawn from the panel's button is the template of the next run", async ({ page }) => {
    await openEditor(page, { algo: "template-match", sample: "parts" });
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const { at } = await viewActualSize(page);

    await regionRow(page).getByRole("button", { name: "Draw a box" }).click();
    // Around the washer at (212, 226).
    await drag(page, at(178, 192), at(246, 260));
    await expect(regionRow(page)).toHaveText("Template68 × 68 px");
    await runAlgorithm(page, "Template Match");

    // The drawn box, then the one washer: only a match carries a label, its score.
    const boxes = ofType(await exportFeatures(page), "bbox");
    expect(boxes.map((f) => [f["label"], f["width"]])).toEqual([
        [undefined, 68],
        ["1.00", 68],
    ]);
});

test("moving the region and running again keeps using it", async ({ page }) => {
    await openEditor(page, { algo: "caliper", sample: "plate" });
    await runAlgorithm(page, "Caliper");
    await expect(page.getByText("56.39 px", { exact: true }).first()).toBeVisible();

    // The line stays selected after a run; drag it down the slot, whose sides are parallel.
    const { at } = await viewActualSize(page);
    const grab = at(320, 240);
    await drag(page, grab, { x: grab.x + 4, y: grab.y + 40 });
    await page.getByRole("radio", { name: "Configure" }).click();
    await runAlgorithm(page, "Caliper");

    const features = await exportFeatures(page);
    const [drawn, width] = ofType(features, "line") as unknown as [
        { points: number[] },
        { points: number[]; label: string },
    ];
    expect(drawn.points[1]).toBeGreaterThan(280);
    expect(width.points[1]).toBeGreaterThan(275);
    expect(Math.abs(Number.parseFloat(width.label) - 56.4)).toBeLessThan(0.1);
});

test("an uploaded image starts without a region; a line drawn on it is measured", async ({ page }) => {
    await openEditor(page, { algo: "caliper", sample: "parts" });
    const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: "Open image…" }).click(),
    ]);
    await chooser.setFiles(PLATE_FILE);
    await expect(page.getByText("plate.png").first()).toBeVisible();
    await expect(regionRow(page).getByRole("button", { name: "Draw a line" })).toBeVisible();
    await expect(runButton(page)).toBeDisabled();

    const { at } = await viewActualSize(page);
    await regionRow(page).getByRole("button", { name: "Draw a line" }).click();
    // Through the centre of the left bore: its diameter is 92 px.
    const [cx, cy] = [320 - 132 * Math.cos(Math.PI / 30), 240 + 132 * Math.sin(Math.PI / 30)];
    await drag(page, at(cx - 60, cy), at(cx + 60, cy));
    await runAlgorithm(page, "Caliper");

    const features = await exportFeatures(page);
    expect(ofType(features, "point")).toHaveLength(2);
    const [, width] = ofType(features, "line");
    // The strip averages over the bore's curvature, which pulls both edges in a little.
    expect(Math.abs(Number.parseFloat(width?.["label"] as string) - 92)).toBeLessThan(1);
});
