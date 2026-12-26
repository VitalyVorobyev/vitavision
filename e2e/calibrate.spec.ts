import { expect, test } from "@playwright/test";
import { parse } from "yaml";

import { download, heldAs, keepPhotos, loadSample, parameters, samplePhotos } from "./helpers/calibrate";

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

    const text = await download(page, "OpenCV");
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

test("photos held in different ways give one camera, and every file says what the screen does", async ({ page }) => {
    await keepPhotos(page);
    await loadSample(page);
    const photos = await samplePhotos(page, { left: 60, top: 40 });
    expect(photos).toHaveLength(12);

    // Upright, upside down and both quarter turns. The simulated camera, moved by the cut:
    const truth = { fx: 1108.51, fy: 1108.51, cx: 579.5, cy: 439.5 };
    const files = photos.map((png, i) => {
        const turn = [1, 1, 3, 6, 8, 1][i % 6]!;
        return { name: `held-${i}.png`, mimeType: "image/png", buffer: turn === 1 ? png : heldAs(png, turn) };
    });
    await page.getByRole("button", { name: "Clear" }).click();
    await page.locator('input[type="file"]').setInputFiles(files);
    await expect(page.getByRole("status")).toHaveText(/from 12 photos$/, { timeout: 90_000 });
    await expect(page.getByText("Truth")).toHaveCount(0);

    const shown = new Map([...(await parameters(page))].map(([name, [value, sigma]]) => [name, [value!, sigma!]]));
    for (const [name, value] of Object.entries(truth)) {
        const [solved, sigma] = shown.get(name)!;
        expect(sigma, name).toBeLessThan(2);
        expect(Math.abs(solved! - value), name).toBeLessThanOrEqual(4 * sigma!);
    }

    await expect(page.getByText("1220 × 920", { exact: true })).toBeVisible();
    const same = (label: string, values: Record<string, number | undefined>) => {
        for (const [name, value] of Object.entries(values))
            expect(value, `${label} ${name}`).toBeCloseTo(shown.get(name)![0]!, /^[kp]/.test(name) ? 3 : 1);
    };

    const ros = parse(await download(page, "ROS")) as {
        image_width: number;
        image_height: number;
        camera_matrix: { data: number[] };
        distortion_coefficients: { data: number[] };
    };
    expect([ros.image_width, ros.image_height]).toEqual([1220, 920]);
    const [fx, , cx, , fy, cy] = ros.camera_matrix.data;
    const [k1, k2, p1, p2, k3] = ros.distortion_coefficients.data;
    same("ROS", { fx, fy, cx, cy, k1, k2, p1, p2 });
    expect(k3).toBe(0);

    const { cam0 } = parse(await download(page, "Kalibr")) as {
        cam0: Record<"resolution" | "intrinsics" | "distortion_coeffs", number[]>;
    };
    expect(cam0.resolution).toEqual([1220, 920]);
    const [kfx, kfy, kcx, kcy] = cam0.intrinsics;
    const [kk1, kk2, kp1, kp2] = cam0.distortion_coeffs;
    same("Kalibr", { fx: kfx, fy: kfy, cx: kcx, cy: kcy, k1: kk1, k2: kk2, p1: kp1, p2: kp2 });

    const json = JSON.parse(await download(page, "JSON")) as {
        width: number;
        height: number;
        camera: Record<"intrinsics" | "distortion", Record<string, number>>;
        cam_se3_target: Array<{ photo: string; translation: number[] }>;
    };
    expect([json.width, json.height]).toEqual([1220, 920]);
    const { intrinsics: K, distortion: d } = json.camera;
    same("JSON", { fx: K["fx"], fy: K["fy"], cx: K["cx"], cy: K["cy"] });
    same("JSON", { k1: d["k1"], k2: d["k2"], p1: d["p1"], p2: d["p2"] });
    expect(json.cam_se3_target.map((pose) => pose.photo)).toEqual(files.map((f) => f.name));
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
