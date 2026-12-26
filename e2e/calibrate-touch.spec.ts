import { expect, test } from "@playwright/test";

import { loadSample } from "./helpers/calibrate";

// The calibration page on a phone: one panel at a time, everything by tapping.

test.use({ viewport: { width: 390, height: 844 } });

test("result, photo and exclusion by tapping; a term is explained on tap", async ({ page }) => {
    await loadSample(page);
    const tab = (name: string) => page.getByRole("tab", { name });
    await expect(tab("Result")).toHaveAttribute("aria-selected", "true");

    await page.getByRole("button", { name: "About Coverage" }).tap();
    await expect(page.getByText("Share of the image's cells that hold a point.")).toBeVisible();
    await page.keyboard.press("Escape");

    await tab("Photos").tap();
    // Arrow keys move through the list and stay in it; a tap opens a photo.
    await page.getByRole("row", { name: /sample-01/ }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("row", { name: /sample-02/ })).toBeFocused();
    await expect(tab("Photos")).toHaveAttribute("aria-selected", "true");
    await page.getByRole("row", { name: /sample-02/ }).tap();
    await expect(tab("View")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "sample-02.png" })).toBeVisible();
    await page.getByRole("button", { name: "Exclude" }).tap();
    await expect(page.getByRole("status")).toHaveText(/from 11 photos$/);
    await page.getByRole("button", { name: "Next photo" }).tap();
    await expect(page.getByRole("heading", { name: "sample-03.png" })).toBeVisible();

    // Nothing is wider than the phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
