import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PNG } from "pngjs";

import { pageErrors } from "./helpers/pageErrors";

// The target generator's preview: zoom in both media, the pixel view of a screen target against
// the downloaded PNG, and moving a marker board's circles with a click but not with a drag.

const preview = (page: Page, medium: "Print" | "Screen") =>
    page.getByRole("application", { name: `${medium} preview` });

/** The zoom the toolbar reports, in percent; it reads "Fit" on a fitted view. */
const zoomLabel = (stage: Locator) => stage.locator("button[aria-haspopup=menu]");

async function openScreen(page: Page): Promise<Locator> {
    await page.getByRole("radiogroup", { name: "Medium" }).getByRole("radio", { name: "Screen" }).click();
    const stage = preview(page, "Screen");
    await expect(stage).toBeVisible({ timeout: 30_000 });
    return stage;
}

/** One figure of the readout: a term followed by its value. */
async function reading(stage: Locator, term: string): Promise<number> {
    const value = stage.locator("dt", { hasText: new RegExp(`^${term}$`) }).locator("xpath=following-sibling::dd");
    return Number(await value.innerText());
}

test("zoom in changes the reported scale in both media", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/tools/target-generator");

    for (const medium of ["Print", "Screen"] as const) {
        const stage = medium === "Screen" ? await openScreen(page) : preview(page, "Print");
        await expect(zoomLabel(stage)).toHaveText("Fit");
        const zoomIn = stage.getByRole("button", { name: "Zoom in" });
        await zoomIn.click();
        await expect(zoomLabel(stage)).toHaveText(/^\d+%$/);
        const before = Number.parseInt(await zoomLabel(stage).innerText());
        await zoomIn.click();
        await expect.poll(async () => Number.parseInt(await zoomLabel(stage).innerText())).toBeGreaterThan(before);
        await stage.getByRole("button", { name: "Fit to window" }).click();
        await expect(zoomLabel(stage)).toHaveText("Fit");
    }
    expect(errors).toEqual([]);
});

test("Pixels shows the gray values of the downloaded PNG", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/tools/target-generator");
    const stage = await openScreen(page);
    await page
        .getByText(/^ring grid$/i)
        .first()
        .click();

    const pixels = stage.getByRole("button", { name: "Pixels" });
    await expect(pixels).toHaveAttribute("aria-pressed", "false");
    // The rings replace the chessboard once they are rendered; the button aims at a ring from then on.
    await expect(async () => {
        if ((await pixels.getAttribute("aria-pressed")) === "true") await pixels.click();
        await pixels.click();
        await expect(pixels).toHaveAttribute("aria-pressed", "true");
        const box = (await stage.boundingBox())!;
        const grays = new Set<number>();
        for (let step = -4; step <= 4; step++) {
            await page.mouse.move(box.x + box.width / 2 + step * 32, box.y + box.height / 2);
            grays.add(await reading(stage, "Gray"));
        }
        // An edge: ink, paper and something between.
        expect([...grays].some((gray) => gray > 0 && gray < 255)).toBe(true);
    }).toPass({ timeout: 30_000 });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "PNG", exact: true }).click();
    const png = PNG.sync.read(await readFile(await (await download).path()));

    const box = (await stage.boundingBox())!;
    for (let row = -3; row <= 3; row++) {
        for (let column = -6; column <= 6; column++) {
            await page.mouse.move(box.x + box.width / 2 + column * 32, box.y + box.height / 2 + row * 32);
            const [x, y, gray] = [await reading(stage, "x"), await reading(stage, "y"), await reading(stage, "Gray")];
            expect(gray, `pixel ${x}, ${y}`).toBe(png.data[4 * (y * png.width + x)]);
        }
    }

    await pixels.click();
    await expect(zoomLabel(stage)).toHaveText("Fit");
    expect(errors).toEqual([]);
});

test("a click on a marker-board cell moves a circle, a drag pans", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/tools/target-generator");
    await page
        .getByText(/^marker board$/i)
        .first()
        .click();
    const stage = preview(page, "Print");
    const sheet = stage.locator("svg[width$=mm]");
    const circles = stage.locator("svg[width$=mm] circle");
    await expect(circles).toHaveCount(3);
    const centres = () =>
        circles.evaluateAll((nodes) => nodes.map((c) => `${c.getAttribute("cx")},${c.getAttribute("cy")}`));
    const before = await centres();

    // The board's top-left square, the first one drawn on the page's own rectangle. No circle starts there.
    const first = (await sheet.locator("rect").nth(1).boundingBox())!;
    const target = { x: first.x + first.width * 0.9, y: first.y + first.height * 0.9 };

    const sheetBefore = (await sheet.boundingBox())!;
    await stage.getByRole("button", { name: "Zoom in" }).click();
    await stage.getByRole("button", { name: "Zoom in" }).click();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(sheetBefore.width);
    const zoomed = (await sheet.boundingBox())!;
    const box = (await stage.boundingBox())!;
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + 60, middle.y + 40, { steps: 6 });
    await page.mouse.up();
    const panned = (await sheet.boundingBox())!;
    expect([panned.x - zoomed.x, panned.y - zoomed.y]).toEqual([60, 40]);
    expect(await centres()).toEqual(before);

    await stage.getByRole("button", { name: "Fit to window" }).click();
    await expect(zoomLabel(stage)).toHaveText("Fit");
    await page.mouse.click(target.x, target.y);
    await expect.poll(centres).not.toEqual(before);
    const after = await centres();
    expect(after.filter((centre) => !before.includes(centre))).toHaveLength(1);
    // The circle that moved is centred in the clicked square.
    const boxes = await circles.evaluateAll((nodes) =>
        nodes.map((c) => c.getBoundingClientRect()).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })),
    );
    const centre = { x: first.x + first.width / 2, y: first.y + first.height / 2 };
    expect(Math.min(...boxes.map((c) => Math.hypot(c.x - centre.x, c.y - centre.y)))).toBeLessThan(1);
    expect(errors).toEqual([]);
});

test("Fill display sets the largest ChArUco grid for another display, without a warning", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/tools/target-generator");
    const settings = page.getByRole("complementary", { name: "Settings" });
    const field = (name: string) => settings.getByRole("spinbutton", { name, exact: true });
    const fill = settings.getByRole("button", { name: "Fill display" });
    const drawn = settings.getByRole("group", { name: "Drawn square" }).getByRole("status");

    await page.getByRole("group", { name: "Target type" }).getByRole("button", { name: "ChArUco" }).click();
    await expect(settings.getByRole("heading", { name: "ChArUco" })).toBeVisible();
    await expect(fill).toHaveCount(0);
    await openScreen(page);
    for (const [name, value] of [
        ["Width", "1200"],
        ["Height", "825"],
        ["Pixel pitch", "169"],
    ] as const) {
        await field(name).fill(value);
        await field(name).blur();
    }
    // The default 8 x 11 board does not fit at 20 mm, so its squares shrink.
    await expect(drawn).toHaveText(/^102 px/);
    await expect(settings.getByRole("button", { name: "Show fullscreen" })).toHaveAttribute(
        "title",
        /the target 1200 × 825 px: shown 1:1 and centred/,
    );
    await expect(settings.getByText("Fullscreen will blur the pattern")).toHaveCount(0);

    await fill.click();
    await expect(field("Rows")).toHaveValue("6");
    await expect(field("Cols")).toHaveValue("10");
    await expect(field("Square size")).toHaveValue("20");
    await expect(drawn).toHaveText(/^118 px/);
    expect(errors).toEqual([]);
});
