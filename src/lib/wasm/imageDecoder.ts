/** Decode an image URL to raw RGBA pixel data using OffscreenCanvas. */

/** Maximum pixel count for WASM execution (20 megapixels). */
export const WASM_MAX_PIXELS = 20_000_000;

/** An image over the pixel limit its caller set. */
export class ImageTooLargeError extends Error {
    readonly width: number;
    readonly height: number;
    constructor(width: number, height: number) {
        super(`Image too large: ${width} x ${height} pixels`);
        this.name = "ImageTooLargeError";
        this.width = width;
        this.height = height;
    }
}

export interface DecodedImage {
    pixels: Uint8Array;
    width: number;
    height: number;
}

export async function decodeImageUrl(imageSrc: string): Promise<DecodedImage> {
    const response = await fetch(imageSrc);
    if (!response.ok) {
        throw new Error(`Image fetch failed: ${response.status}`);
    }
    const blob = await response.blob();
    return decodeImageBlob(blob);
}

/**
 * Decode an image file. A photo with an EXIF orientation comes out upright, as browsers show it.
 * Over `maxPixels` it throws an `ImageTooLargeError` before the pixels are read back.
 */
export async function decodeImageBlob(blob: Blob, maxPixels = Infinity): Promise<DecodedImage> {
    const bitmap = await createImageBitmap(blob);
    const { width, height } = bitmap;
    if (width * height > maxPixels) {
        bitmap.close();
        throw new ImageTooLargeError(width, height);
    }

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to create OffscreenCanvas 2D context");

    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const imageData = ctx.getImageData(0, 0, width, height);
    return { pixels: new Uint8Array(imageData.data.buffer), width, height };
}
