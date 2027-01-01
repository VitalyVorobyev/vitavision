import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { draftTexts } from "../scripts/build/draft-leaks.ts";
import { blogSlug, loadMarkdownDir } from "../scripts/lib/content-kinds.ts";
import { CONTENT_DIR } from "../scripts/lib/paths.ts";
import { pageErrors } from "./helpers/pageErrors";

// The blog drafts under /private. Cloudflare Access guards them on the live site (checked there by
// scripts/seo/check-site.ts); here the same files are served without it.

const entries = loadMarkdownDir(join(CONTENT_DIR, "blog"), blogSlug).filter(({ data }) => data.draft === true);
/** An outline that has text to look for; any such draft once every outline is written. */
const draft = entries
    .map(({ slug, data, content }) => ({
        slug,
        title: String(data.title),
        stage: data.stage,
        phrase: draftTexts([{ file: slug, slug, data, content }])[0]?.phrase,
    }))
    .filter(({ phrase }) => phrase !== undefined)
    .sort((a, b) => Number(b.stage === "outline") - Number(a.stage === "outline"))[0]!;

test("the drafts list opens an outline with its text", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/private");
    await expect(page.getByRole("heading", { level: 1, name: "Unpublished posts" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(entries.length);
    await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);

    await page.getByRole("heading", { level: 3, name: draft.title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/private/blog/${draft.slug}$`));
    await expect(page.getByRole("heading", { level: 1, name: draft.title, exact: true })).toBeVisible();
    await expect(page.getByRole("article")).toContainText(draft.phrase!);

    await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
    await expect(page.locator('script[type="application/ld+json"], meta[property^="og:"]')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test("an unknown draft is a 404 page, not an error", async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("/private/blog/no-such-draft");
    await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
    expect(errors).toEqual([]);
});

test("an expired session: one reload, then an error with a retry", async ({ page }) => {
    // A redirect is opaque to the page, as the one to the Access login is.
    await page.route("**/private/drafts.json", (route) =>
        route.fulfill({ status: 302, headers: { location: "https://example.cloudflareaccess.com/" } }),
    );
    let loads = 0;
    page.on("request", (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads += 1;
    });
    await page.goto("/private");
    const retry = page.getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();
    expect(loads).toBe(2);

    await page.unroute("**/private/drafts.json");
    await retry.click();
    await expect(page.getByRole("heading", { level: 1, name: "Unpublished posts" })).toBeVisible();
});

test("a visitor asks for nothing under /private and sees no link to it", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(new URL(request.url()).pathname));
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("navigation").getByRole("link", { name: "Blog" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Drafts" })).toHaveCount(0);
    expect(requests.filter((path) => path.startsWith("/private"))).toEqual([]);

    // Once the list has loaded, the link is there on every page.
    await page.goto("/private");
    await expect(page.getByRole("heading", { level: 1, name: "Unpublished posts" })).toBeVisible();
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "Drafts" }).click();
    await expect(page).toHaveURL(/\/private$/);
});
