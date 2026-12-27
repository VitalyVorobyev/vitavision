import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { exportFeatures, ofType, openEditor, pickTool, runAlgorithm, viewActualSize } from "./helpers/editor";

// The algorithms that run on a hand-drawn region (template and shape matching, the caliper): the
// region a sample starts with, what happens when it is deleted, and a region drawn by hand on a
// sample and on an uploaded image. Geometry is drawn at "Actual size (100%)" and results are read
// from the app's own export, one image pixel being one page pixel. The scenes and their truth are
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
});

const chooseAlgorithm = async (page: Page, name: string) => {
    await page.getByRole("combobox", { name: "Algorithm" }).click();
    await page.getByRole("option", { name }).click();
};
const exportedRegion = async (page: Page, type: "bbox" | "line") =>
    ofType(await exportFeatures(page), type)[0] as unknown as {
        x: number;
        y: number;
        width: number;
        height: number;
        points: number[];
    };
const near = (actual: number[], expected: number[], tolerance: number) =>
    actual.forEach((v, i) =>
        expect(Math.abs(v - expected[i]!), `[${i}]: ${v} vs ${expected[i]}`).toBeLessThanOrEqual(tolerance),
    );

test("a region belongs to its algorithm: another one shows its own or none, and going back restores it", async ({
    page,
}) => {
    await openEditor(page, { algo: "shape-match", sample: "parts" });
    await expect(regionRow(page)).toHaveText("Part96 × 96 px");
    const tools = page.getByRole("toolbar", { name: "Canvas tools" });
    await expect(tools.getByRole("button", { name: "Draw a box" })).toBeVisible();

    await chooseAlgorithm(page, "Caliper");
    await expect(tools.getByRole("button", { name: "Draw a line" })).toBeVisible();
    await expect(tools.getByRole("button", { name: "Draw a box" })).toHaveCount(0);
    await expect(regionRow(page).getByRole("button", { name: "Draw a line" })).toBeVisible();
    await expect(page.getByText("No features yet")).toBeVisible();

    await chooseAlgorithm(page, "Laser Stripe");
    await expect(tools).toHaveCount(0);
    await expect(regionRow(page)).toHaveCount(0);
    await expect(page.getByText("No features yet")).toBeVisible();
    await expect(runButton(page)).toBeEnabled();

    await chooseAlgorithm(page, "Shape Match");
    await expect(regionRow(page)).toHaveText("Part96 × 96 px");
    await runAlgorithm(page, "Shape Match");
});

test("a box: drawn with the tool in place of the last one, moved, resized, deleted", async ({ page }) => {
    await openEditor(page, { algo: "shape-match", sample: "parts" });
    const { at } = await viewActualSize(page);

    await pickTool(page, "region");
    await drag(page, at(200, 200), at(320, 280));
    // One region, selected, with the tool put down.
    await expect(page.getByTestId("tool-select")).toHaveAttribute("aria-pressed", "true");
    expect(await exportFeatures(page)).toHaveLength(1);
    const drawn = await exportedRegion(page, "bbox");
    near([drawn.x, drawn.y, drawn.width, drawn.height], [200, 200, 120, 80], 1);

    // A slip of the pointer draws nothing and leaves the box.
    await pickTool(page, "region");
    await drag(page, at(400, 300), at(404, 306));
    await expect(regionRow(page)).toHaveText(/^Part12[01] × 8[01] px$/);
    await pickTool(page, "select");

    await drag(page, at(240, 230), at(280, 260));
    const moved = await exportedRegion(page, "bbox");
    near([moved.x, moved.y, moved.width, moved.height], [240, 230, 120, 80], 1);

    // By the handle at its lower right corner.
    await drag(page, at(360, 310), at(390, 330));
    const resized = await exportedRegion(page, "bbox");
    near([resized.x, resized.y, resized.width, resized.height], [240, 230, 150, 100], 2);

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("No features yet")).toBeVisible();
    await expect(regionRow(page).getByRole("button", { name: "Draw a box" })).toBeVisible();
});

test("a line: selected, moved, and changed by its ends", async ({ page }) => {
    await openEditor(page, { algo: "caliper", sample: "plate" });
    const { at } = await viewActualSize(page);
    await pickTool(page, "region");
    await drag(page, at(200, 300), at(400, 300));

    const card = page.getByText("Selected", { exact: true });
    await expect(card).toBeVisible();
    const empty = at(420, 100);
    await page.mouse.click(empty.x, empty.y);
    await expect(card).toBeHidden();
    const onLine = at(260, 300);
    await page.mouse.click(onLine.x, onLine.y);
    await expect(card).toBeVisible();

    await drag(page, onLine, { x: onLine.x + 40, y: onLine.y + 30 });
    near((await exportedRegion(page, "line")).points, [240, 330, 440, 330], 1);

    await drag(page, at(440, 330), at(440, 230));
    near((await exportedRegion(page, "line")).points, [240, 330, 440, 230], 2);

    // A double-click on the line does not give it a third point.
    const middle = at(340, 280);
    await page.mouse.dblclick(middle.x, middle.y);
    expect((await exportedRegion(page, "line")).points).toHaveLength(4);
});

test("edited settings and the chosen algorithm survive a run", async ({ page }) => {
    await openEditor(page, { algo: "charuco", sample: "charuco" });
    await chooseAlgorithm(page, "Chessboard");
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
    await openEditor(page, { algo: "caliper", sample: "plate" });
    await expect(regionRow(page)).toContainText("px");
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
