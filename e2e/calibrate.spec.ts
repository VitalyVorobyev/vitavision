import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { loadSample, parameters } from "./helpers/calibrate";

// The calibration page from the sample set to the file: the real detector and solver run in the
// worker, and the simulated camera is the reference.

test("sample → result near the truth → exclude a photo → OpenCV file", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await loadSample(page);

    await expect(page.getByText("Target found in 12 of 12")).toBeVisible();
    const first = await parameters(page);
    expect([...first.keys()]).toEqual(["fx", "fy", "cx", "cy", "k1", "k2", "p1", "p2"]);
    for (const [name, [value, sigma, truth, error]] of first) {
        expect(sigma, name).toBeGreaterThan(0);
        // Three sigma, plus the rounding of the numbers shown.
        expect(Math.abs(error!), name).toBeLessThanOrEqual(3 * sigma! + 1e-5);
        expect(value! - truth!, name).toBeCloseTo(error!, name.startsWith("k") || name.startsWith("p") ? 3 : 1);
    }
    expect(first.get("fx")![2]).toBeCloseTo(1108.51, 1);

    await page.getByRole("checkbox", { name: "Include sample-04.png" }).click();
    await expect(page.getByText("11 of 12", { exact: true })).toBeVisible();
    await expect(page.getByRole("row", { name: /sample-04/ })).toContainText("Excluded");
    const second = await parameters(page);
    expect(second.get("fx")).not.toEqual(first.get("fx"));
    await expect(page.getByText("Out of date")).toHaveCount(0);

    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: "OpenCV" }).click();
    const text = await readFile(await (await saved).path(), "utf8");
    const matrix = (key: string) =>
        text
            .match(new RegExp(`${key}:[\\s\\S]*?data:\\s*\\[([^\\]]*)\\]`))![1]!
            .split(",")
            .map(Number);
    const [fx, , cx, , fy, cy, , , one] = matrix("camera_matrix");
    const [k1, k2, p1, p2] = matrix("distortion_coefficients");
    expect(one).toBe(1);
    for (const [name, value] of Object.entries({ fx, fy, cx, cy, k1, k2, p1, p2 }))
        expect(value, name).toBeCloseTo(second.get(name)![0]!, /^[kp]/.test(name) ? 3 : 1);
    expect(errors).toEqual([]);
});

test("a photo without the target says so, and three usable ones are needed", async ({ page }) => {
    await page.goto("/tools/calibrate");
    await page.locator('input[type="file"]').setInputFiles("public/parts.png");
    await expect(page.getByText("Target not found").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("0 usable, 3 needed")).toBeVisible();
    await expect(page.getByRole("button", { name: "OpenCV" })).toHaveCount(0);
});

test("the generator hands its target over", async ({ page }) => {
    await page.goto("/tools/target-generator");
    const link = page.getByRole("button", { name: "Calibrate a camera" });
    await expect(link).toBeEnabled({ timeout: 30_000 });
    await link.click();
    await expect(page).toHaveURL(/\/tools\/calibrate\?target=/);
    await expect(page.getByRole("combobox", { name: "Target" })).toHaveText("Chessboard");
    await expect(page.getByRole("button", { name: "Load sample" })).toBeVisible();
});
