import { expect, test } from "@playwright/test";

import { canvas, runAlgorithm } from "./helpers/editor";

// The generator's "Open in editor": the default chessboard goes through the simulated camera,
// the editor opens on that image with the Chessboard detector selected, and Run reports the
// error against the known truth. A reload drops the in-memory image without errors.

test("generator → Open in editor → Run reports the error against the truth", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/tools/target-generator");
    const open = page.getByRole("button", { name: "Open in editor" });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    await open.click();

    await expect(page).toHaveURL(/\/editor\?algo=chessboard&config=/);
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
