import { readFile } from "node:fs/promises";
import { crc32 } from "node:zlib";

import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";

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

/** Press a download button and return the file's text. */
export async function download(page: Page, name: string): Promise<string> {
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name, exact: true }).click();
    return readFile(await (await saved).path(), "utf8");
}

/** Keep every PNG the page makes from now on, for `samplePhotos`. Call before the page loads. */
export const keepPhotos = (page: Page) =>
    page.addInitScript(() => {
        const kept: Blob[] = [];
        const create = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (blob: Blob) => {
            if (blob.type === "image/png") kept.push(blob);
            return create(blob);
        };
        Object.assign(window, { keptPhotos: kept });
    });

/** The rendered sample photos, cut so that their principal point is well off the centre. */
export async function samplePhotos(page: Page, cut: { left: number; top: number }): Promise<Buffer[]> {
    const kept = await page.evaluateHandle(() => (window as unknown as { keptPhotos: Blob[] }).keptPhotos);
    const photos: Buffer[] = [];
    const count = await kept.evaluate((blobs) => blobs.length);
    for (let i = 0; i < count; i++) {
        // One at a time and as text: the whole set as numbers is more than one answer can carry.
        const url = await kept.evaluate(
            (blobs, index) =>
                new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result as string);
                    reader.readAsDataURL(blobs[index]!);
                }),
            i,
        );
        const whole = PNG.sync.read(Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
        const part = new PNG({ width: whole.width - cut.left, height: whole.height - cut.top });
        PNG.bitblt(whole, part, cut.left, cut.top, part.width, part.height, 0, 0);
        photos.push(PNG.sync.write(part));
    }
    return photos;
}

/** The same pixels with an EXIF orientation, as from a camera held another way. */
export function heldAs(png: Buffer, orientation: number): Buffer {
    const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
    const body = Buffer.from([...Buffer.from("eXIf"), ...tiff]);
    const [size, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(tiff.length);
    crc.writeUInt32BE(crc32(body));
    const headerEnd = 33; // signature and IHDR
    return Buffer.concat([png.subarray(0, headerEnd), size, body, crc, png.subarray(headerEnd)]);
}
