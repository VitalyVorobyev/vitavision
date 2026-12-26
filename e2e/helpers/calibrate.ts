import { expect, type Page } from "@playwright/test";

/** Load the sample set and wait for its result: detection and solution run in software on CI. */
export async function loadSample(page: Page): Promise<void> {
    await page.goto("/tools/calibrate");
    await page.getByRole("button", { name: "Load sample" }).click();
    await expect(page.getByTestId("calibration-rms")).toBeVisible({ timeout: 90_000 });
}

/** The parameter table: value, sigma, truth and error by parameter name. */
export async function parameters(page: Page): Promise<Map<string, number[]>> {
    const rows = await page.getByRole("table", { name: "Camera parameters" }).locator("tbody tr").all();
    const cells = await Promise.all(rows.map((row) => row.locator("td").allInnerTexts()));
    return new Map(cells.map(([name, ...numbers]) => [name!.trim(), numbers.map(Number)]));
}
