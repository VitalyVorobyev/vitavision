/**
 * EXIF orientation. Browsers decode a photo upright, so photos of one camera held different ways
 * come out with different pixel frames: a quarter turn swaps width and height, and a half turn
 * keeps the size but moves the principal point to the opposite side. The sensor's own frame is
 * the same for all of them; these functions move points between an upright frame and that one.
 */

/** The eight EXIF orientations; 1 is a photo stored upright. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** The pixel frame of an upright image. */
export interface ImageFrame {
    /** Size as decoded, upright. */
    width: number;
    height: number;
    orientation: Orientation;
}

const swapsAxes = (o: Orientation): boolean => o >= 5;

/** The size as the sensor wrote it. */
export function storedSize({ width, height, orientation }: ImageFrame): [number, number] {
    return swapsAxes(orientation) ? [height, width] : [width, height];
}

/** The frame of a photo with `orientation` whose stored size is that of `frame`. */
export function withOrientation(frame: ImageFrame, orientation: Orientation): ImageFrame {
    const [w, h] = storedSize(frame);
    return swapsAxes(orientation) ? { width: h, height: w, orientation } : { width: w, height: h, orientation };
}

function storedToUpright(o: Orientation, w: number, h: number, x: number, y: number): [number, number] {
    const [mx, my] = [w - 1 - x, h - 1 - y];
    switch (o) {
        case 1:
            return [x, y];
        case 2:
            return [mx, y];
        case 3:
            return [mx, my];
        case 4:
            return [x, my];
        case 5:
            return [y, x];
        case 6:
            return [my, x];
        case 7:
            return [my, mx];
        case 8:
            return [y, mx];
    }
}

/** Orientations 6 and 8 undo each other; every other one undoes itself. */
const INVERSE: Record<Orientation, Orientation> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 8, 7: 7, 8: 6 };

/** Move a point (integer = pixel centre) from one upright frame of the camera to another. */
export function mapPoint(from: ImageFrame, to: ImageFrame, [x, y]: [number, number]): [number, number] {
    if (from.orientation === to.orientation) return [x, y];
    const stored = storedToUpright(INVERSE[from.orientation], from.width, from.height, x, y);
    return storedToUpright(to.orientation, ...storedSize(from), ...stored);
}

/** How much of a file `readOrientation` needs: the EXIF block sits before the image data. */
export const EXIF_PREFIX_BYTES = 128 * 1024;

/** The EXIF orientation of a JPEG, from its first bytes; 1 when it states none or is another format. */
export function readOrientation(bytes: Uint8Array): Orientation {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    try {
        if (view.getUint16(0) !== 0xffd8) return 1;
        for (let at = 2; view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
            const marker = view.getUint8(at + 1);
            if (marker === 0xda) return 1; // start of the image data
            // APP1 holding "Exif\0\0"; an XMP block uses APP1 too.
            if (marker !== 0xe1 || view.getUint32(at + 4) !== 0x45786966) continue;
            const tiff = at + 10;
            const little = view.getUint16(tiff) === 0x4949;
            const ifd = tiff + view.getUint32(tiff + 4, little);
            const entries = view.getUint16(ifd, little);
            for (let i = 0; i < entries; i++) {
                const entry = ifd + 2 + 12 * i;
                if (view.getUint16(entry, little) !== 0x0112) continue;
                const value = view.getUint16(entry + 8, little);
                return value >= 1 && value <= 8 ? (value as Orientation) : 1;
            }
            return 1;
        }
    } catch (error) {
        // Ran off the end of a truncated or malformed header.
        if (!(error instanceof RangeError)) throw error;
    }
    return 1;
}
