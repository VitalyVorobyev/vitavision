import { expect, test, type Page } from "@playwright/test";

// The narrative reading strip (BL-024): an Atlas page opened from a narrative carries
// `?narrative=<slug>` and shows the narrative, the previous and next page on its trail, and a
// close control. Trail of "One Homography Is Not Enough": homography → spatially-varying-image-
// stitching (step 2) → gao-dual-homography-stitching (step 2) → … .

const NARRATIVE = "one-homography-is-not-enough";
const TITLE = "One Homography Is Not Enough";

const strip = (page: Page) => page.getByRole("navigation", { name: "Narrative" });

async function expectOnPage(page: Page, slug: string, heading: string) {
    await expect(page).toHaveURL(new RegExp(`/atlas/${slug}\\?narrative=${NARRATIVE}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(strip(page)).toBeVisible();
}

test("narrative → page node → strip: next, previous, back to the narrative, close", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto(`/atlas/narratives/${NARRATIVE}`);
    // The essay's links to pages on the trail carry the narrative too.
    await expect(
        page.locator(`article[data-atlas-kind="narrative"] a[href="/atlas/homography?narrative=${NARRATIVE}"]`).first(),
    ).toBeAttached();
    await page.locator('[data-narrative-node="spatially-varying-image-stitching"]').click();
    await page.getByRole("link", { name: "Open page →" }).click();

    await expectOnPage(page, "spatially-varying-image-stitching", "Spatially Varying Image Stitching");
    await expect(strip(page).getByRole("link", { name: TITLE })).toHaveAttribute(
        "href",
        `/atlas/narratives/${NARRATIVE}?step=2`,
    );

    await strip(page).getByRole("link", { name: "Next: Gao Dual-Homography Stitching" }).click();
    await expectOnPage(page, "gao-dual-homography-stitching", "Gao Dual-Homography Stitching");

    await strip(page).getByRole("link", { name: "Previous: Spatially Varying Image Stitching" }).click();
    await expectOnPage(page, "spatially-varying-image-stitching", "Spatially Varying Image Stitching");

    await strip(page).getByRole("link", { name: "Previous: Homography" }).click();
    await expectOnPage(page, "homography", "Homography");
    await expect(strip(page).getByRole("link", { name: /^Previous:/ })).toHaveCount(0);

    await strip(page).getByRole("link", { name: TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`/atlas/narratives/${NARRATIVE}\\?step=1$`));
    await expect(page.getByText("Step 1/")).toBeVisible();

    await page.goBack();
    await expectOnPage(page, "homography", "Homography");
    await strip(page).getByRole("button", { name: "Close" }).click();
    await expect(strip(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/atlas\/homography$/);

    expect(errors).toEqual([]);
});

test("no strip without the parameter, for an unknown narrative, or on a page the narrative does not contain", async ({
    page,
}) => {
    for (const url of [
        "/atlas/homography",
        "/atlas/homography?narrative=no-such-narrative",
        `/atlas/harris-corner-detector?narrative=${NARRATIVE}`,
    ]) {
        await page.goto(url);
        await expect(page.locator("article[data-atlas-slug]")).toBeVisible();
        await expect(strip(page)).toHaveCount(0);
    }
});

test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("the reading list's page link opens the page with the strip; controls are ≥ 40 px", async ({ page }) => {
        await page.goto(`/atlas/narratives/${NARRATIVE}`);
        await page
            .getByRole("button", { name: /Spatially Varying Image Stitching/ })
            .first()
            .tap();
        await page.getByRole("link", { name: "Open page →" }).first().tap();
        await expectOnPage(page, "spatially-varying-image-stitching", "Spatially Varying Image Stitching");

        const bar = strip(page);
        for (const control of [
            bar.getByRole("link", { name: TITLE }),
            bar.getByRole("link", { name: /^Previous:/ }),
            bar.getByRole("link", { name: /^Next:/ }),
            bar.getByRole("button", { name: "Close" }),
        ]) {
            const box = await control.boundingBox();
            expect(box?.height).toBeGreaterThanOrEqual(40);
            expect(box?.width).toBeGreaterThanOrEqual(40);
        }
        // Nothing in the strip overflows the phone's width.
        const stripBox = await bar.boundingBox();
        expect(stripBox?.width).toBeLessThanOrEqual(390);

        await bar.getByRole("link", { name: /^Next:/ }).tap();
        await expectOnPage(page, "gao-dual-homography-stitching", "Gao Dual-Homography Stitching");

        // Back to the narrative: the reading list opens at this page's step.
        await strip(page).getByRole("link", { name: TITLE }).tap();
        await expect(page).toHaveURL(new RegExp(`/atlas/narratives/${NARRATIVE}\\?step=2$`));
        await expect(page.getByRole("heading", { level: 2, name: /Two planes/i }).first()).toBeInViewport();
    });
});
