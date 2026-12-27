import { useEffect, useState } from "react";

import type { PixelWindow } from "./pixelView";

/** A rendered PNG ready to show: its URL for the image layer, its pixels for the readings. */
export interface ScreenImage {
    url: string;
    bitmap: ImageBitmap;
    width: number;
    height: number;
}

/** Decode `png`. The previous image stays until the next one is ready. */
export function useScreenImage(png: Uint8Array | undefined): ScreenImage | null {
    const [image, setImage] = useState<ScreenImage | null>(null);

    useEffect(() => {
        if (!png) return;
        let cancelled = false;
        const blob = new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" });
        // "none" twice, so the canvas gives back the file's own gray values.
        createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" })
            .then((bitmap) => {
                if (cancelled) bitmap.close();
                else {
                    const { width, height } = bitmap;
                    setImage({ url: URL.createObjectURL(blob), bitmap, width, height });
                }
            })
            .catch((error: unknown) => console.error("Screen target preview failed to decode:", error));
        return () => {
            cancelled = true;
        };
    }, [png]);

    useEffect(() => {
        if (!image) return;
        return () => {
            URL.revokeObjectURL(image.url);
            image.bitmap.close();
        };
    }, [image]);

    return png ? image : null;
}

let scratch: CanvasRenderingContext2D | null = null;

/** The gray values of a block of the image, row by row. Empty for a closed bitmap. */
export function readGray(bitmap: ImageBitmap, { x, y, width, height }: PixelWindow): Uint8Array {
    const values = new Uint8Array(width * height);
    if (bitmap.width === 0) return values;
    scratch ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!scratch) return values;
    const { canvas } = scratch;
    // Only ever grown: resizing on every read would reallocate it.
    if (canvas.width < width) canvas.width = width;
    if (canvas.height < height) canvas.height = height;
    scratch.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
    const { data } = scratch.getImageData(0, 0, width, height);
    for (let i = 0; i < values.length; i++) values[i] = data[4 * i] ?? 0;
    return values;
}
