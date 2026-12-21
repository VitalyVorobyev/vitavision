import { expect, test, type Page } from "@playwright/test";

// The Atlas Graph view with no page focused is the domain map: one cluster per domain. Selecting
// a domain (`?domain=`) lists its pages; a page opens the focused graph (`?focus=`), whose Map
// control returns to the map with that page's domain selected.

const map = (page: Page) => page.getByRole("navigation", { name: "Domain map" });

test("map → domain → page in the focused graph → back to the map", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/atlas?view=graph");
    const clusters = map(page).locator("svg a");
    await expect(clusters).toHaveCount(12);

    await map(page).locator('svg a[aria-label^="Calibration,"]').click();
    await expect(page).toHaveURL(/\/atlas\?view=graph&domain=calibration$/);
    const panel = map(page).locator("aside");
    await expect(panel.getByRole("heading", { level: 2, name: "Calibration" })).toBeVisible();

    // The selection is in the URL, so it survives a reload.
    await page.reload();
    await expect(panel.getByRole("heading", { level: 2, name: "Calibration" })).toBeVisible();

    await panel.getByRole("link", { name: "Zhang's Planar Camera Calibration" }).click();
    await expect(page).toHaveURL(/\/atlas\?view=graph&focus=zhang-planar-calibration$/);
    await expect(page.getByRole("link", { name: "Open Zhang's Planar Camera Calibration" })).toBeVisible();

    await page.getByRole("link", { name: "Map" }).click();
    await expect(page).toHaveURL(/\/atlas\?view=graph&domain=calibration$/);
    await expect(panel.getByRole("heading", { level: 2, name: "Calibration" })).toBeVisible();

    // Escape clears the selection.
    await map(page).locator('svg a[aria-label^="Calibration,"]').focus();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/atlas\?view=graph$/);

    expect(errors).toEqual([]);
});

test("a link with a focus opens the focused graph as before", async ({ page }) => {
    await page.goto("/atlas?view=graph&focus=homography");
    await expect(page.getByRole("link", { name: "Open Homography" })).toBeVisible();
    await expect(map(page)).toHaveCount(0);
});

test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("stacked domains: tap a domain, open a page, return to the map; targets are ≥ 40 px", async ({ page }) => {
        await page.goto("/atlas?view=graph");
        await expect(map(page).locator("svg")).toHaveCount(0);

        const depth = map(page).getByRole("link", { name: /^Depth, \d+ pages$/ });
        expect((await depth.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await depth.tap();
        await expect(page).toHaveURL(/\/atlas\?view=graph&domain=depth$/);
        await expect(depth).toHaveAttribute("aria-current", "true");

        await map(page).getByRole("link", { name: "MiDaS" }).tap();
        await expect(page).toHaveURL(/\/atlas\?view=graph&focus=midas$/);

        const back = page.getByRole("link", { name: "Map" });
        expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await back.tap();
        await expect(page).toHaveURL(/\/atlas\?view=graph&domain=depth$/);
        await expect(map(page).getByRole("link", { name: "MiDaS" })).toBeVisible();
    });
});
