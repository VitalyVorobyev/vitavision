import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { canvas, openEditor } from "./helpers/editor";

const PLATE_FILE = fileURLToPath(new URL("../public/plate.png", import.meta.url));

// A tab left open across a deploy: its lazy chunks are gone (404). The page reloads itself once;
// if the chunk is still missing it says so and stays put. Work that a reload would lose is never
// reloaded away.

const missing = { status: 404, contentType: "text/plain", body: "Not found" };

/** Count the documents the page loads from here on. */
function countLoads(page: Page): () => number {
    let loads = 0;
    page.on("request", (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads += 1;
    });
    return () => loads;
}

const openAtlas = (page: Page) => page.getByRole("navigation").getByRole("link", { name: "Atlas" }).click();
const atlasHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Atlas" });

test("a chunk of the old build: one reload, then the page", async ({ page }) => {
    await page.goto("/");
    const loads = countLoads(page);
    // Missing until the reload, not once: the preload and the import may each ask for the chunk.
    await page.route("**/assets/AlgorithmIndex-*.js", (route) =>
        loads() === 0 ? route.fulfill(missing) : route.continue(),
    );

    await openAtlas(page);
    await expect(atlasHeading(page)).toBeVisible();
    await expect(page).toHaveURL(/\/atlas$/);
    expect(loads()).toBe(1);
});

test("a chunk that stays missing: one reload, then the error page, no loop", async ({ page }) => {
    await page.goto("/");
    await page.route("**/assets/AlgorithmIndex-*.js", (route) => route.fulfill(missing));
    const loads = countLoads(page);

    await openAtlas(page);
    const error = page.getByRole("alert");
    await expect(error).toContainText("This page could not be loaded.");
    expect(loads()).toBe(1);

    // Nothing more happens by itself, and the rest of the site still works.
    await page.waitForTimeout(1500);
    expect(loads()).toBe(1);
    await error.getByRole("link", { name: "Home" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Vitavision." })).toBeVisible();
    await expect(error).toHaveCount(0);

    // The button reloads once more; with the chunk back, the page opens.
    await openAtlas(page);
    await expect(error).toBeVisible();
    await page.unroute("**/assets/AlgorithmIndex-*.js");
    await error.getByRole("button", { name: "Reload" }).click();
    await expect(atlasHeading(page)).toBeVisible();
    await expect(error).toHaveCount(0);
});

test("an uploaded image on a run page holds the reload back", async ({ page }) => {
    await openEditor(page, { algo: "shape-match", sample: "parts" });
    const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: "Open image…" }).click(),
    ]);
    await chooser.setFiles(PLATE_FILE);
    await expect(page.getByText("plate.png").first()).toBeVisible();

    // Every chunk that is not loaded yet is gone.
    await page.route("**/assets/*.js", (route) => route.fulfill(missing));
    const loads = countLoads(page);
    await page.getByRole("combobox", { name: "Algorithm" }).click();
    await page.getByRole("option", { name: "Caliper" }).click();

    const notice = page.getByRole("alert").filter({ hasText: "Part of this page could not be loaded." });
    await expect(notice.getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByText("plate.png").first()).toBeVisible();
    expect(loads()).toBe(0);
});
