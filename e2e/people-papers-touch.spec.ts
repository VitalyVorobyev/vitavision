import { expect, test } from "@playwright/test";

// A phone: there is no hover, so the first tap on a mark of an author's topics names the paper and
// the second one opens it.

test.use({ viewport: { width: 390, height: 844 } });

test("topics over the years by tap, without a sideways scroll", async ({ page }) => {
    await page.goto("/atlas?view=people&q=Richard%20Hartley");
    await page.getByRole("link", { name: "Richard Hartley" }).tap();
    const topics = page.getByRole("region", { name: "Topics over the years" });
    const mark = topics.locator('a[href^="/papers/"]').first();
    const size = (await mark.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(40);

    const author = page.url();
    await mark.tap();
    const title = (await mark.getAttribute("aria-label"))!.replace(/, \d{4}$/, "");
    await expect(topics.getByText(title)).toBeVisible();
    expect(page.url()).toBe(author);
    await mark.tap();
    await expect(page).toHaveURL(/\/papers\//);
    await page.goBack();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
