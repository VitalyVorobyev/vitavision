/**
 * How the browser turned a photo when it decoded it.
 *
 * No browser API gives the pixels as stored: `createImageBitmap` with `imageOrientation: "none"`
 * returns the same upright image as without it, in Chromium 161 and WebKit 27.2, for every format
 * below. So the orientation is read from the file, by the rules both engines were measured to follow:
 *
 * - JPEG: the first EXIF block. Both ignore an orientation in XMP and a value outside 1 to 8.
 * - PNG: an `eXIf` chunk before the image data; one after it is ignored. WebKit also follows XMP,
 *   Chromium does not.
 * - WebP: the `EXIF` chunk. WebKit follows it, Chromium does not.
 * - HEIC and AVIF: the `irot` and `imir` properties of the primary image; EXIF is ignored.
 * - TIFF (WebKit only): the image's own tag. GIF and BMP have none.
 *
 * Whether this browser follows the EXIF of JPEG, PNG and WebP is tested on a tiny image of each
 * (`followsExif`). What these rules do not settle is `null`: the caller must not guess, since a
 * missed half turn moves the principal point to the opposite side without any other sign.
 */

import { compose, type Orientation } from "./orientation";

type ExifFormat = "jpeg" | "png" | "webp";

export interface StoredOrientation {
    /** Null when the file does not settle it. */
    orientation: Orientation | null;
    /** Set when the orientation comes from EXIF, which not every browser follows in this format. */
    exifIn: ExifFormat | null;
}

const isOrientation = (value: number): value is Orientation => Number.isInteger(value) && value >= 1 && value <= 8;

const text = (view: DataView, at: number, length: number): string =>
    String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + at, length));

/** The orientation tag of a TIFF structure (the body of an EXIF block); 1 without one. */
function tiffOrientation(tiff: DataView): Orientation | null {
    const little = tiff.getUint16(0) === 0x4949;
    if (tiff.getUint16(2, little) !== 42) return null;
    const ifd = tiff.getUint32(4, little);
    const entries = tiff.getUint16(ifd, little);
    for (let i = 0; i < entries; i++) {
        const entry = ifd + 2 + 12 * i;
        if (tiff.getUint16(entry, little) !== 0x0112) continue;
        // One 16-bit number; WebKit also accepts other types, Chromium does not.
        if (tiff.getUint16(entry + 2, little) !== 3 || tiff.getUint32(entry + 4, little) !== 1) return null;
        const value = tiff.getUint16(entry + 8, little);
        return isOrientation(value) ? value : 1;
    }
    return 1;
}

/** `size` bytes from `at` as a view of their own; a RangeError when the file is shorter. */
const part = (view: DataView, at: number, size: number) => new DataView(view.buffer, view.byteOffset + at, size);

const EXIF_HEADER = "Exif\0\0";
function exifOrientation(block: DataView): Orientation | null {
    const skip = text(block, 0, 6) === EXIF_HEADER ? 6 : 0;
    return tiffOrientation(part(block, skip, block.byteLength - skip));
}

function jpegOrientation(view: DataView): Orientation | null {
    for (let at = 2; view.getUint8(at) === 0xff;) {
        const marker = view.getUint8(at + 1);
        if (marker === 0xff) {
            at++; // padding before a marker
            continue;
        }
        if (marker === 0xda) return 1; // start of the image data
        const size = view.getUint16(at + 2);
        // An XMP block uses APP1 too.
        if (marker === 0xe1 && size >= 8 && text(view, at + 4, 6) === EXIF_HEADER) {
            return exifOrientation(part(view, at + 4, size - 2));
        }
        at += 2 + size;
    }
    return null;
}

function pngOrientation(view: DataView): Orientation | null {
    let exif: Orientation | null = 1;
    for (let at = 8; ;) {
        const size = view.getUint32(at);
        const type = text(view, at + 4, 4);
        if (type === "IDAT") return exif;
        if (type === "eXIf") exif = exifOrientation(part(view, at + 8, size));
        if (type === "iTXt") {
            const xmp = new TextDecoder().decode(part(view, at + 8, size));
            const stated = /tiff:Orientation\W+(\d+)/.exec(xmp)?.[1];
            if (stated !== undefined && stated !== "1") return null;
        }
        at += 12 + size;
    }
}

function webpOrientation(view: DataView): Orientation | null {
    for (let at = 12; at < view.byteLength;) {
        const size = view.getUint32(at + 4, true);
        if (text(view, at, 4) === "EXIF") return exifOrientation(part(view, at + 8, size));
        at += 8 + size + (size % 2);
    }
    return 1;
}

interface Box {
    type: string;
    body: DataView;
}

/** The boxes of an ISO media file, one after another in `view`. */
function* boxes(view: DataView): Generator<Box> {
    for (let at = 0; at < view.byteLength;) {
        let [size, header] = [view.getUint32(at), 8];
        if (size === 1) [size, header] = [Number(view.getBigUint64(at + 8)), 16];
        if (size === 0) size = view.byteLength - at;
        if (size < header) throw new RangeError("a box smaller than its header");
        yield { type: text(view, at + 4, 4), body: part(view, at + header, size - header) };
        at += size;
    }
}

function boxNamed(view: DataView, type: string): DataView {
    for (const box of boxes(view)) if (box.type === type) return box.body;
    throw new RangeError(`no ${type} box`);
}

/** HEIC and AVIF: the turns and mirrorings of the primary image, in the order they apply. */
function heifOrientation(view: DataView): Orientation {
    const meta = boxNamed(view, "meta");
    const inner = part(meta, 4, meta.byteLength - 4); // after version and flags
    const pitm = boxNamed(inner, "pitm");
    const primary = pitm.getUint8(0) === 0 ? pitm.getUint16(4) : pitm.getUint32(4);
    const iprp = boxNamed(inner, "iprp");
    const properties = [...boxes(boxNamed(iprp, "ipco"))];

    let orientation: Orientation = 1;
    for (const { type, body } of boxes(iprp)) {
        if (type !== "ipma") continue;
        const wideIds = body.getUint8(0) >= 1;
        const wideIndices = (body.getUint8(3) & 1) === 1;
        let at = 8;
        for (let entry = body.getUint32(4); entry > 0; entry--) {
            const id = wideIds ? body.getUint32(at) : body.getUint16(at);
            at += wideIds ? 4 : 2;
            for (let n = body.getUint8(at++); n > 0; n--) {
                // The top bit says whether the property is essential.
                const index = wideIndices ? body.getUint16(at) & 0x7fff : body.getUint8(at) & 0x7f;
                at += wideIndices ? 2 : 1;
                const property = id === primary && index > 0 ? properties[index - 1] : undefined;
                if (property?.type === "irot") {
                    // Quarter turns anticlockwise.
                    const turn = ([1, 8, 3, 6] as const)[property.body.getUint8(0) & 3]!;
                    orientation = compose(orientation, turn);
                }
                if (property?.type === "imir") {
                    orientation = compose(orientation, (property.body.getUint8(0) & 1) === 1 ? 2 : 4);
                }
            }
        }
    }
    return orientation;
}

/** What a file says about its orientation, by the rules at the head of this file. */
export function readOrientation(bytes: Uint8Array): StoredOrientation {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const exif = (exifIn: ExifFormat, orientation: Orientation | null) => ({ orientation, exifIn });
    const other = (orientation: Orientation | null) => ({ orientation, exifIn: null });
    try {
        if (view.getUint16(0) === 0xffd8) return exif("jpeg", jpegOrientation(view));
        const magic = text(view, 0, 4);
        if (magic === "\x89PNG") return exif("png", pngOrientation(view));
        if (magic === "RIFF" && text(view, 8, 4) === "WEBP") return exif("webp", webpOrientation(view));
        if (magic === "II*\0" || magic === "MM\0*") return other(tiffOrientation(view));
        if (magic === "GIF8" || magic.startsWith("BM")) return other(1);
        if (text(view, 4, 4) === "ftyp") return other(heifOrientation(view));
    } catch (error) {
        // Ran off the end of a truncated or malformed file.
        if (!(error instanceof RangeError)) throw error;
    }
    return other(null);
}

/** A 2 x 1 image of each format whose EXIF asks for a quarter turn. */
const PROBES: Readonly<Record<ExifFormat, string>> = {
    jpeg: "/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/wAALCAABAAIBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/ACv/2Q==",
    png: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAAAAADRSSBWAAAAGmVYSWZNTQAqAAAACAABARIAAwAAAAEABgAAAAAAANZnS2kAAAALSURBVHicY2xgAAABBgCCJcRYOAAAAABJRU5ErkJggg==",
    webp: "UklGRlIAAABXRUJQVlA4WAoAAAAIAAAAAQAAAAAAVlA4TBEAAAAvAQAAAAdQwAIWsP+BiOh/AABFWElGGgAAAE1NACoAAAAIAAEBEgADAAAAAQAGAAAAAAAA",
};

const known = new Map<ExifFormat, Promise<boolean>>();
/** Whether this browser turns images of `format` as their EXIF says. */
function followsExif(format: ExifFormat): Promise<boolean> {
    const probe = async () => {
        const bitmap = await createImageBitmap(
            new Blob([Uint8Array.from(atob(PROBES[format]), (c) => c.charCodeAt(0))]),
        );
        const turned = bitmap.width === 1;
        bitmap.close();
        return turned;
    };
    const answer = known.get(format) ?? probe();
    known.set(format, answer);
    return answer;
}

/** How this browser turned `photo` to show and decode it; null when that cannot be told. */
export async function appliedOrientation(photo: Blob): Promise<Orientation | null> {
    const { orientation, exifIn } = readOrientation(new Uint8Array(await photo.arrayBuffer()));
    if (orientation === null || orientation === 1 || exifIn === null) return orientation;
    return (await followsExif(exifIn)) ? orientation : 1;
}
