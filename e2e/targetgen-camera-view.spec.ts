import { expect, test } from "@playwright/test";

import { canvas, runAlgorithm } from "./helpers/editor";
import { pageErrors } from "./helpers/pageErrors";

// The generator's "Open in lab": the default chessboard goes through the simulated camera,
// the calib-targets run page opens on that image with the Chessboard detector selected, and Run reports the
// error against the known truth. A reload drops the in-memory image without errors.

test("generator → Open in lab → Run reports the error against the truth", async ({ page }) => {
    const errors = pageErrors(page);

    await page.goto("/tools/target-generator");
    const open = page.getByRole("button", { name: "Open in lab" });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    await open.click();

    await expect(page).toHaveURL(/\/labs\/calib-targets\/run\?algo=chessboard&config=/);
    await expect(canvas(page)).toBeVisible();
    await expect(page.getByText("Camera view: chessboard").first()).toBeVisible();
    await expect(page.getByRole("group", { name: "Tilt X" })).toBeVisible();

    await runAlgorithm(page, "Chessboard");
    // Each summary row is a label span followed by its value.
    const row = (label: string) => page.getByText(label, { exact: true }).locator("xpath=following-sibling::*[1]");
    await expect(row("Truth matched")).toHaveText("70 / 70");
    const median = Number.parseFloat(await row("Truth median").innerText());
    const max = Number.parseFloat(await row("Truth max").innerText());
    expect(median).toBeLessThan(0.5);
    expect(max).toBeGreaterThanOrEqual(median);

    await page.reload();
    await expect(page.getByRole("group", { name: "Tilt X" })).toHaveCount(0);
    expect(errors).toEqual([]);
});
