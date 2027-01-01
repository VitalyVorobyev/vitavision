import { expect, test } from "@playwright/test";

// A touch tablet wide enough for the family map: there is no hover, so the first tap picks a
// family out and the second one opens it.

test("the first tap on a family picks it out, the second opens it", async ({ page }) => {
    await page.goto("/atlas?view=graph");
    const family = page.getByRole("link", { name: /^Camera calibration, 6 pages/ });
    await family.tap();
    await expect(family).toHaveAttribute("data-status", "active");
    await expect(page.getByText(/^6 pages · \d algorithms/)).toBeVisible();
    await expect(page).toHaveURL(/\/atlas\?view=graph$/);
    await family.tap();
    await expect(page).toHaveURL(/&family=camera-calibration$/);
});

test("a tap on a neighbour shows its relations, the next one goes to it", async ({ page }) => {
    await page.goto("/atlas?view=graph&focus=orb-slam");
    const ptam = page.getByRole("button", { name: /^PTAM/ });
    await ptam.tap();
    await expect(page.getByRole("complementary").getByText(/Adds loop closing/)).toBeVisible();
    await ptam.tap();
    await expect(page.getByRole("link", { name: /^Open PTAM/ })).toBeVisible();
});

test("a paper in a lineage opens on the second tap", async ({ page }) => {
    await page.goto("/papers/detone2018-superpoint");
    const paper = page
        .getByRole("group", { name: "Citations by year" })
        .getByRole("link", { name: /^Machine Learning for High-Speed Corner Detection/ });
    await paper.tap();
    await expect(paper).toHaveAttribute("data-status", "active");
    await expect(page).toHaveURL(/detone2018-superpoint$/);
    await paper.tap();
    await expect(page).toHaveURL(/\/papers\/rosten2006-fast$/);
});
