import { expect, test, type Page } from "@playwright/test";

import { pageErrors } from "./helpers/pageErrors";

// The target generator's controls: everything fits a 1440 x 900 window, a closed hint stays closed,
// and the ring grid's Screen controls do what they say.

const PRINT_TYPES = ["Chessboard", "ChArUco", "Marker board", "Ring grid", "PuzzleBoard", "PuzzlePole"];
const SCREEN_TYPES = ["Chessboard", "ChArUco", "Ring grid", "PuzzleBoard"];

const medium = (page: Page, name: "Print" | "Screen") =>
    page.getByRole("radiogroup", { name: "Medium" }).getByText(name);
const type = (page: Page, name: string) =>
    page.getByRole("group", { name: "Target type" }).getByRole("button", { name });
const settings = (page: Page) => page.getByRole("complementary", { name: "Settings" });
/** The fitted marker count; NaN while it is not known. */
const markerCount = async (page: Page) =>
    Number(await settings(page).getByRole("group", { name: "Marker count" }).getByRole("status").innerText());
const downloads = (page: Page, name: string) => settings(page).getByRole("button", { name });

async function closeHints(page: Page) {
    const close = page.getByRole("button", { name: /^Close hint/ });
    while ((await close.count()) > 0) await close.first().click();
}

async function expectNoScroll(page: Page, label: string) {
    for (const name of ["Target", "Settings"]) {
        const { content, room } = await page
            .getByRole("complementary", { name, exact: true })
            .evaluate((el) => ({ content: el.scrollHeight, room: el.clientHeight }));
        expect(content, `${label}: the ${name} column needs ${content} of ${room} px`).toBeLessThanOrEqual(room);
    }
}

test("every target type fits the window in both media", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/tools/target-generator");
    for (const name of PRINT_TYPES) {
        await type(page, name).click();
        await expect(downloads(page, "Download all (ZIP)")).toBeEnabled({ timeout: 30_000 });
        await expectNoScroll(page, `${name}, Print`);
    }
    await type(page, "Chessboard").click();
    await medium(page, "Screen").click();
    await expect(type(page, "Marker board")).toBeDisabled();
    await expect(type(page, "PuzzlePole")).toBeDisabled();
    for (const name of SCREEN_TYPES) {
        await type(page, name).click();
        await expect(settings(page).getByRole("heading", { name, exact: true })).toBeVisible();
        await expect(downloads(page, "Download PNG + JSON")).toBeEnabled({ timeout: 30_000 });
        await expect(settings(page).getByRole("heading", { name: "Drawn geometry" })).toBeVisible();
        await closeHints(page);
        await expectNoScroll(page, `${name}, Screen`);
    }
    expect(errors).toEqual([]);
});

test("a closed hint stays closed after a reload", async ({ page }) => {
    const title = page.getByText("Show the PNG at 100 %", { exact: true });
    await page.goto("/tools/target-generator");
    await medium(page, "Screen").click();
    await page.getByRole("button", { name: "Close hint: Show the PNG at 100 %" }).click();
    await expect(title).toHaveCount(0);

    await page.reload();
    await medium(page, "Screen").click();
    // Another hint is open, so this one is absent because it was closed.
    await expect(page.getByText("Calibrate with these values")).toBeVisible({ timeout: 30_000 });
    await expect(title).toHaveCount(0);
});

test("in Screen a smaller ring fits more markers, and a sparse code more still", async ({ page }) => {
    await page.goto("/tools/target-generator");
    await medium(page, "Screen").click();
    await type(page, "Ring grid").click();
    await expect.poll(() => markerCount(page), { timeout: 30_000 }).toBeGreaterThan(0);
    const full = await markerCount(page);

    const diameter = settings(page).getByRole("spinbutton", { name: "Ring diameter" });
    await expect(diameter).toHaveValue("12");
    await diameter.fill("0.5");
    await expect(diameter).toHaveValue("0.5");
    await diameter.fill("6");
    await diameter.press("Enter");
    await expect.poll(() => markerCount(page)).toBeGreaterThan(full);
    const halved = await markerCount(page);
    await expect(settings(page).getByRole("spinbutton", { name: "Pitch", exact: true })).toHaveValue("4");
    await expect(settings(page).getByRole("spinbutton", { name: "Rows", exact: true })).toHaveCount(0);

    await settings(page).getByRole("radiogroup", { name: "Markers" }).getByText("Sparse").click();
    await expect(settings(page).getByRole("spinbutton", { name: "Code every" })).toHaveValue("3");
    await expect.poll(() => markerCount(page)).toBeGreaterThan(halved);
});

test("the pixel pitch is typed in µm with at most two decimals", async ({ page }) => {
    await page.goto("/tools/target-generator");
    await medium(page, "Screen").click();
    const pitch = settings(page).getByRole("spinbutton", { name: "Pixel pitch" });
    await expect(pitch).toHaveValue("250");
    await pitch.fill("276.854");
    await pitch.blur();
    await expect(pitch).toHaveValue("276.85");
});
