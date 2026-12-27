import { expect, test, type Page } from "@playwright/test";

import { canvas, runAlgorithm } from "./helpers/editor";
import { pageErrors } from "./helpers/pageErrors";

// The addresses of the labs' run pages: old /editor links land on the lab of their algorithm with
// the sample and config kept, a lab page opens its run page, and an unknown lab has none.

const algorithm = (page: Page) => page.getByRole("combobox", { name: "Algorithm" });
const uncertainty = (page: Page) => page.getByRole("switch", { name: "Uncertainty" });
const query = (page: Page) => new URL(page.url()).searchParams;
const pathname = (page: Page) => new URL(page.url()).pathname;

test("an old /editor link opens the algorithm's lab with its sample and config", async ({ page }) => {
    const errors = pageErrors(page);

    // A link as the page itself writes it, for a changed setting.
    await page.goto("/labs/calib-targets/run?algo=charuco&sample=charuco");
    await expect(canvas(page)).toBeVisible();
    await uncertainty(page).click();
    await expect.poll(() => query(page).get("config")).not.toBeNull();
    const config = query(page).get("config")!;

    await page.goto("/about");
    await page.goto(`/editor?${new URLSearchParams({ algo: "charuco", sample: "charuco", config, lab: "ringgrid" })}`);
    await expect(canvas(page)).toBeVisible();
    expect(pathname(page)).toBe("/labs/calib-targets/run");
    expect(Object.fromEntries(query(page))).toEqual({ algo: "charuco", sample: "charuco", config });
    await expect(algorithm(page)).toHaveText("ChArUco");
    await expect(uncertainty(page)).toBeChecked();

    // The redirect replaced the old address in the history.
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    expect(errors).toEqual([]);
});

test("/editor with only a lab or a sample, and with nothing", async ({ page }) => {
    await page.goto("/editor?lab=vision-metrology");
    await expect(page).toHaveURL(/\/labs\/vision-metrology\/run/);

    await page.goto("/editor?sample=laser");
    await expect(canvas(page)).toBeVisible();
    expect(pathname(page)).toBe("/labs/vision-metrology/run");
    await expect(algorithm(page)).toHaveText("Laser Stripe");

    for (const address of ["/editor", "/editor?algo=nope"]) {
        await page.goto(address);
        await expect(page).toHaveURL(/\/labs$/);
        await expect(page.getByRole("heading", { level: 1, name: "Labs" })).toBeVisible();
    }
});

test("a direct request to a run page works with and without a trailing slash", async ({ page }) => {
    for (const path of ["/labs/ringgrid/run", "/labs/ringgrid/run/"]) {
        await page.goto(`${path}?algo=ringgrid&sample=ringgrid`);
        await expect(canvas(page)).toBeVisible();
        await expect(page).toHaveTitle(/^ringgrid – run/);
        await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    }
});

test("no run page for an unknown lab or a lab without algorithms", async ({ page }) => {
    for (const lab of ["nope", "lab-ui"]) {
        await page.goto(`/labs/${lab}/run`);
        await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
    }
});

test("a lab page's button opens its run page, ready to run", async ({ page }) => {
    await page.goto("/labs/chess-corners");
    await page.getByRole("link", { name: "Open in the workbench" }).click();
    await expect(page).toHaveURL(/\/labs\/chess-corners\/run\?algo=chess-corners&sample=chessboard/);
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Labs" })).toBeVisible();
    await runAlgorithm(page, "ChESS Corners");
});
