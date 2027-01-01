import { expect, test, type Page } from "@playwright/test";

import { pageErrors } from "./helpers/pageErrors";

// The Atlas Graph view: the family map, one family (`?family=`), one page with its neighbours
// (`?focus=`) and the connections (`?connect=&from=&to=`), each of them held by its URL; and the
// lineage on a paper's page.

const GRAPH = "/atlas?view=graph";
const map = (page: Page) => page.getByRole("navigation", { name: "Family map" });
const path = (page: Page, n: number) => page.getByRole("region", { name: `Path ${n}` });

test("map → family → page → neighbours, and back through the history", async ({ page }) => {
    const errors = pageErrors(page);
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));

    await page.goto(GRAPH);
    const family = map(page).getByRole("link", { name: /^Camera calibration, 6 pages/ });
    await family.hover();
    await expect(family).toHaveAttribute("data-status", "active");
    await expect(page.getByText(/^6 pages · \d algorithms/)).toBeVisible();
    await family.click();
    await expect(page).toHaveURL(/\/atlas\?view=graph&family=camera-calibration$/);

    const chart = page.getByRole("group", { name: "Camera calibration by year" });
    await chart.getByRole("button", { name: /^Zhang's Planar Camera Calibration/ }).click();
    await expect(page).toHaveURL(/&select=zhang-planar-calibration$/);

    // The selection is in the URL, so it survives a reload.
    await page.reload();
    const panel = page.getByRole("complementary", { name: "Selected page" });
    await expect(panel.getByRole("link", { name: "Open page" })).toHaveAttribute(
        "href",
        "/atlas/zhang-planar-calibration",
    );
    await panel.getByRole("link", { name: "Neighbours" }).click();
    await expect(page).toHaveURL(/\/atlas\?view=graph&focus=zhang-planar-calibration$/);
    await expect(page.getByRole("link", { name: "Open Zhang's Planar Camera Calibration" })).toBeVisible();

    await page.goBack();
    await expect(panel).toBeVisible();
    await page.goBack();
    await expect(map(page)).toBeVisible();

    expect(requests.filter((url) => url.includes("scholarly-index"))).toEqual([]);
    expect(errors).toEqual([]);
});

test("links from before the families keep working", async ({ page }) => {
    await page.goto(`${GRAPH}&domain=calibration`);
    await expect(map(page).getByRole("link", { name: /^Camera models,/ })).toHaveAttribute("data-status", "near");
    await expect(map(page).getByRole("link", { name: /^Depth, \d+ pages/ })).toHaveAttribute("data-status", "off");
    await page.getByRole("link", { name: "All domains" }).click();
    await expect(page).toHaveURL(/\/atlas\?view=graph$/);

    await page.goto(`${GRAPH}&focus=homography`);
    await expect(page.getByRole("link", { name: "Open Homography" })).toBeVisible();
    await expect(map(page)).toHaveCount(0);
});

test("prerequisites are off in a family and on in a page's neighbourhood; the URL says otherwise", async ({ page }) => {
    await page.goto(`${GRAPH}&family=slam-and-sfm`);
    const relations = page.getByRole("list", { name: "Relations between the pages" }).getByRole("listitem");
    const prerequisite = page.getByRole("switch", { name: "Prerequisite" });
    await expect(prerequisite).toHaveAttribute("aria-checked", "false");
    await expect(relations.first()).toBeAttached();
    const typed = await relations.count();
    await prerequisite.click();
    await expect(page).toHaveURL(/&hide=none$/);
    await expect.poll(() => relations.count()).toBeGreaterThan(typed);
    await page.reload();
    await expect(prerequisite).toHaveAttribute("aria-checked", "true");
    await prerequisite.click();
    await expect(page).toHaveURL(/&family=slam-and-sfm$/);

    // A selected page shows its prerequisites all the same.
    const chart = page.getByRole("group", { name: /by year$/ });
    await chart.getByRole("button", { name: /^ORB-SLAM,/ }).click();
    await expect(chart.getByRole("button", { name: /^Bundle Adjustment/ })).toHaveAttribute("data-status", "near");

    await page.getByRole("link", { name: "Neighbours" }).click();
    await expect(page).toHaveURL(/focus=orb-slam$/);
    // The URL changes before the family's chart goes; both views have this button and this switch.
    await expect(chart).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Bundle Adjustment/ })).toBeVisible();
    await prerequisite.click();
    await expect(page).toHaveURL(/focus=orb-slam&hide=prerequisite$/);
    await expect(page.getByRole("button", { name: /^Bundle Adjustment/ })).toHaveCount(0);
});

test("connections: pages, from a page's own link", async ({ page }) => {
    await page.goto("/atlas/sift");
    await page.getByRole("link", { name: "Find a connection" }).click();
    await expect(page).toHaveURL(/\?view=graph&connect=pages&from=sift$/);
    await page.getByRole("combobox", { name: /^To:/ }).fill("zhang planar");
    await page.getByRole("option", { name: /Zhang's Planar Camera Calibration/ }).click();
    await expect(page).toHaveURL(/&from=sift&to=zhang-planar-calibration$/);
    await expect(path(page, 1).getByRole("listitem")).toHaveCount(5);
    await expect(path(page, 1).getByText("is compared with")).toBeVisible();
    await page.reload();
    await expect(path(page, 1)).toBeVisible();
});

test("connections: papers and people", async ({ page }) => {
    await page.goto(`${GRAPH}&connect=papers&from=ronneberger2015-unet&to=long2015-fcn`);
    await expect(path(page, 1).getByText("cites", { exact: true })).toBeVisible();

    await page.goto("/authors/A5007656938");
    await page.getByRole("link", { name: "Find a connection" }).click();
    await expect(page).toHaveURL(/connect=people&from=A5007656938$/);
    await page.goto(`${page.url()}&to=A5033413547`);
    await expect(path(page, 1).getByText("together with").first()).toBeVisible();
    await expect(path(page, 1).locator('a[href^="/papers/"]').first()).toBeVisible();
});

test("connections: people without a common co-author, through a citation", async ({ page }) => {
    await page.goto(`${GRAPH}&connect=people&from=A5060441291&to=A5076168268`);
    await expect(path(page, 1).getByText("wrote", { exact: true })).toBeVisible();
    await expect(path(page, 1).getByText(/^(cites|is cited by)$/)).toBeVisible();
    await expect(path(page, 1).getByText("was written by")).toBeVisible();
});

test("connections: not connected, the same end twice and an unknown id each say so", async ({ page }) => {
    await page.goto(`${GRAPH}&connect=people&from=A5007656938&to=A5060441291`);
    await expect(page.getByText("No shared papers or citations connect Jiří Matas and Stuart Bennett.")).toBeVisible();
    await page.goto(`${GRAPH}&connect=papers&from=long2015-fcn&to=long2015-fcn`);
    await expect(page.getByText("Both ends are the same paper.")).toBeVisible();
    // Without a kind the ends are pages.
    await page.goto(`${GRAPH}&from=nope&to=sift`);
    await expect(page.getByText("No page “nope”.")).toBeVisible();
});

test("a paper's lineage scrolls in its own box and follows more steps on request", async ({ page }) => {
    await page.goto("/papers/long2015-fcn");
    const chart = page.getByRole("group", { name: "Citations by year" });
    await expect(chart.getByRole("link", { name: /this paper$/ }).first()).toBeVisible();
    await expect(page.getByRole("radio", { name: "1" })).toBeChecked();
    const all = page.getByText(/^All \d+ papers$/);
    const before = await all.textContent();
    await page.getByRole("radiogroup", { name: "Citation steps" }).getByRole("radio", { name: "2" }).click();
    await expect(page).toHaveURL(/\/papers\/long2015-fcn\?steps=2$/);
    await expect(all).not.toHaveText(before!);
    await expect(chart.getByRole("link")).toHaveCount(30);
    await expect(page.getByText(/^30 of \d+ papers$/)).toBeVisible();
    await all.click();
    await expect(page.getByRole("heading", { name: /^Built upon by/ })).toBeVisible();

    const [inner, outer] = await chart.evaluate((el) => [el.scrollWidth, el.clientWidth]);
    expect(inner!).toBeGreaterThan(outer!);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("families by domain → pages by year → neighbours, targets ≥ 40 px", async ({ page }) => {
        await page.goto(GRAPH);
        await expect(map(page)).toHaveCount(0);
        const depth = page.getByRole("link", { name: /^Depth, \d+ pages$/ });
        expect((await depth.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await depth.tap();
        await expect(page).toHaveURL(/&family=depth$/);

        const midas = page.getByRole("link", { name: "Neighbours of MiDaS" });
        expect((await midas.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await midas.tap();
        await expect(page).toHaveURL(/&focus=midas$/);

        const back = page.getByRole("link", { name: "Map" });
        expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await back.tap();
        await expect(page).toHaveURL(/\/atlas\?view=graph$/);
    });
});
