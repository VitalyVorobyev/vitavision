import { expect, test, type Page } from "@playwright/test";

// The target generator's step-by-step layout on a phone and a tablet: nothing leaves the header,
// controls are finger-sized, and an explanation opens on tap.

const step = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

for (const [device, width, height] of [
    ["small phone", 360, 740],
    ["phone", 430, 900],
    ["tablet", 1024, 768],
] as const) {
    test(`${device}: the medium switch and its help stay inside the header`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto("/tools/target-generator");
        const help = await page.getByRole("button", { name: "About Medium" }).boundingBox();
        const target = await step(page, "Export").boundingBox();
        if (!help || !target) throw new Error("the header is not shown");
        expect(help.x + help.width).toBeLessThanOrEqual(target.x + target.width + 0.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
}

test("an explanation opens on tap, and controls are at least 40 px high", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/target-generator");
    await page.getByRole("radiogroup", { name: "Medium" }).getByText("Screen").tap();
    await page.getByRole("button", { name: "About PuzzlePole" }).tap();
    await expect(page.getByText("Print only: not available as a screen target")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Ring grid", exact: true }).tap();

    for (const name of ["Target", "Pattern", "Display", "Export"]) {
        await step(page, name).tap();
        const region = page.getByRole("region", { name, exact: true });
        await expect(region).toBeVisible();
        const small = await region
            .locator(
                "input[type=number], [role=combobox], [role=radiogroup], button[data-variant]:not([aria-label^='Close hint'])",
            )
            .evaluateAll((els) =>
                els
                    .filter((el) => el.getBoundingClientRect().height < 40)
                    .map((el) => el.getAttribute("aria-label") ?? el.textContent),
            );
        expect(small, name).toEqual([]);
    }
});
