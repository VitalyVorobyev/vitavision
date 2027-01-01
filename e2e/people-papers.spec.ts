import { expect, test, type Page } from "@playwright/test";

import { pageErrors } from "./helpers/pageErrors";

// The filters of the People, Papers and Narratives views, each held by its URL; the topics and the
// citation lists of an author's page; the narratives with stops in common.

const rows = (page: Page) => page.locator("tbody tr");
const filter = (page: Page, name: string) => page.getByRole("combobox", { name });
async function choose(page: Page, name: string, option: string) {
    await filter(page, name).click();
    await page.getByRole("option", { name: option, exact: true }).click();
}

test("papers by family and by years", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/atlas?view=papers");
    await choose(page, "Family", "Hand-eye calibration");
    await expect(page).toHaveURL(/\?view=papers&family=hand-eye$/);
    await expect(page.getByRole("link", { name: /Hand\/Eye Calibration/i }).first()).toBeVisible();
    const all = await rows(page).count();

    await choose(page, "To year", "1995");
    await expect(page).toHaveURL(/&family=hand-eye&years=-1995$/);
    await expect.poll(() => rows(page).count()).toBeLessThan(all);
    // The other end offers no later year.
    await filter(page, "From year").click();
    await expect(page.getByRole("option").nth(1)).toHaveText("1995");
    await page.keyboard.press("Escape");

    await page.reload();
    await expect(filter(page, "Family")).toContainText("Hand-eye calibration");
    await expect(filter(page, "To year")).toContainText("1995");

    await page.goto("/atlas?view=papers&family=hand-eye&years=2020-");
    await expect(page.getByText("No paper matches these filters.")).toBeVisible();
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(page).toHaveURL(/\?view=papers$/);
    expect(errors).toEqual([]);
});

test("a paper whose references were not read says so", async ({ page }) => {
    await page.goto("/atlas?view=papers&q=saddle&years=2003-2003");
    await expect(page.getByText(/No citation data$/)).toBeVisible();
});

test("people by family, in the directory and in the network", async ({ page }) => {
    await page.goto("/atlas?view=people");
    await choose(page, "Family", "Hand-eye calibration");
    await expect(page).toHaveURL(/\?view=people&family=hand-eye$/);
    await expect(page.getByRole("link", { name: "Konstantinos Daniilidis" })).toBeVisible();
    expect(await rows(page).count()).toBeLessThan(30);

    await page.getByRole("radio", { name: "Network" }).click();
    await expect(page).toHaveURL(/\?view=people&(?=.*family=hand-eye)(?=.*mode=network)/);
    await expect(filter(page, "Family")).toContainText("Hand-eye calibration");
    await expect(page.locator("main svg text", { hasText: "Konstantinos Daniilidis" })).toBeVisible();

    // The Papers view keeps the family.
    await page.getByRole("tab", { name: "Papers" }).click();
    await expect(page).toHaveURL(/\?view=papers&family=hand-eye$/);
});

test("narratives by domain", async ({ page }) => {
    await page.goto("/atlas?view=narratives");
    const cards = page.locator('main a[href^="/atlas/narratives/"]');
    await expect(cards.first()).toBeVisible();
    const all = await cards.count();
    await choose(page, "Domain", "Calibration");
    await expect(page).toHaveURL(/\?view=narratives&domain=calibration$/);
    await expect.poll(() => cards.count()).toBeLessThan(all);
    await page.reload();
    await expect(filter(page, "Domain")).toContainText("Calibration");
});

test("a narrative leads to the ones that share its stops", async ({ page }) => {
    await page.goto("/atlas/narratives/calibration-changed-the-target");
    const related = page.getByRole("region", { name: "Narratives with shared stops" });
    const narratives = related.locator('a[href^="/atlas/narratives/"]');
    await expect(narratives.first()).toBeVisible();
    expect(await narratives.count()).toBeLessThanOrEqual(5);
    const href = await narratives.first().getAttribute("href");
    await narratives.first().click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test("an author's topics by keyboard, and who they build on", async ({ page }) => {
    await page.goto("/atlas?view=people&q=Richard%20Hartley");
    await page.getByRole("link", { name: "Richard Hartley" }).click();
    const topics = page.getByRole("region", { name: "Topics over the years" });
    const mark = topics.locator('a[href^="/papers/"]').first();
    await mark.focus();
    const name = (await mark.getAttribute("aria-label"))!;
    await expect(topics.getByText(name.replace(/, \d{4}$/, ""))).toBeVisible();

    const lists = page.getByRole("region", { name: /^(Builds on|Built upon by)$/ });
    await expect(lists).toHaveCount(2);
    const first = lists.nth(1);
    const before = await first.locator('a[href^="/authors/"]').count();
    await first.getByRole("button", { name: /^All \d+$/ }).click();
    expect(await first.locator('a[href^="/authors/"]').count()).toBeGreaterThan(before);

    await mark.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/papers\//);
});
