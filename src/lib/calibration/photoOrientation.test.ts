import { afterEach, describe, expect, it, vi } from "vitest";

import { appliedOrientation, readOrientation } from "./photoOrientation";

/** Real files of 16 x 8 pixels, their orientation in the name. */
const HEIC_6 =
    "AAAAJGZ0eXBoZWljAAAAAG1pZjFNaVBybWlhZk1pSEJoZWljAAABw21ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAAADnBpdG0AAAAAAAEAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABodmMxAAAAABVpbmZlAgAAAQACAABFeGlmAAAAABppcmVmAAAAAAAAAA5jZHNjAAIAAQABAAAA5mlwcnAAAADFaXBjbwAAABNjb2xybmNseAACAAIABoAAAAAMY2xsaQDLAEAAAAAUaXNwZQAAAAAAAAAQAAAACAAAAAlpcm90AwAAABBwaXhpAAAAAAMICAgAAABxaHZjQwEDcAAAALAAAAAAAB7wAPz9+PgAAAsDoAABABdAAQwB//8DcAAAAwCwAAADAAADAB5wJKEAAQAjQgEBA3AAAAMAsAAAAwAAAwAeoBQgQcCTDuIe5FlU3AgIGAKiAAEACUQBwGFyyERTZAAAABlpcG1hAAAAAAAAAAEAAQaBAgMFhoQAAAAsaWxvYwAAAABEAAACAAEAAAABAAACGwAAACoAAgAAAAEAAAH3AAAAJAAAAAFtZGF0AAAAAAAAAF4AAAAGRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAAAAAAmKAGvosJH61h//5620TH/5Snrccyv6CI7tn/yhA/8PTK/j0CP5sA=";
const AVIF_7 =
    "AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD/bWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAEnAAAAIAAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAAB+aXBycAAAAF1pcGNvAAAAFGlzcGUAAAAAAAAAEAAAAAgAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAAAlpcm90AwAAAAlpbWlyAAAAABlpcG1hAAAAAAAAAAEAAQYBAoMEhYYAAAAobWRhdBIACggYDL+0QENBoTISHYeHhZ3ccccCwAAAsJ/OXneA";
const WEBP_3 =
    "UklGRlIAAABXRUJQVlA4WAoAAAAIAAAADwAABwAAVlA4TBEAAAAvD8ABAAdQrWpVq/+BiOh/AABFWElGGgAAAE1NACoAAAAIAAEBEgADAAAAAQADAAAAAAAA";

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));
const u16 = (v: number) => [v >> 8, v & 255];
const u32 = (v: number) => [...u16(v >>> 16), ...u16(v & 0xffff)];

/** An EXIF body whose second entry is the orientation, as a number of `type`. */
const tiff = (value: number, { little = false, type = 3 } = {}) => {
    const order = (b: number[]) => (little ? [...b].reverse() : b);
    const [w, d] = [(v: number) => order(u16(v)), (v: number) => order(u32(v))];
    const entry = (tag: number, v: number) => [...w(tag), ...w(type), ...d(1), ...w(v), 0, 0];
    return [...ascii(little ? "II" : "MM"), ...w(42), ...d(8), ...w(2), ...entry(0x100, 640), ...entry(0x112, value)];
};
const jpegWith = (...blocks: number[][]) => {
    const app = (body: number[], marker = 0xe1) => [0xff, marker, ...u16(body.length + 2), ...body];
    return new Uint8Array([0xff, 0xd8, ...app([1, 2, 3], 0xe0), ...blocks.flatMap((b) => app(b)), 0xff, 0xda, 0, 2]);
};
const exif = (body: number[]) => [...ascii("Exif\0\0"), ...body];
const xmp = (value: number) => ascii(`<rdf:Description tiff:Orientation="${value}"/>`);

type Chunk = [type: string, body: number[]];
const IDAT: Chunk = ["IDAT", [0]];
const pngWith = (...chunks: Chunk[]) =>
    new Uint8Array([
        ...[0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10],
        ...chunks.flatMap(([type, body]) => [...u32(body.length), ...ascii(type), ...body, 0, 0, 0, 0]),
    ]);

const orientationIn = (bytes: Uint8Array) => readOrientation(bytes).orientation;

describe("the orientation a file states", () => {
    it("JPEG: the first EXIF block, in either byte order; XMP does not count", () => {
        expect(orientationIn(jpegWith(exif(tiff(6, { little: true }))))).toBe(6);
        expect(orientationIn(jpegWith(exif(tiff(3)), exif(tiff(1))))).toBe(3);
        expect(orientationIn(jpegWith(xmp(3)))).toBe(1);
        expect(orientationIn(jpegWith(exif(tiff(9))))).toBe(1);
        expect(orientationIn(jpegWith())).toBe(1);
    });

    it("PNG: a chunk before the image data", () => {
        expect(orientationIn(pngWith(["eXIf", tiff(3)], IDAT))).toBe(3);
        expect(orientationIn(pngWith(IDAT, ["eXIf", tiff(3)]))).toBe(1);
        expect(orientationIn(pngWith(["iTXt", xmp(1)], IDAT))).toBe(1);
    });

    it("WebP, HEIC and AVIF, from real files", () => {
        expect(readOrientation(bytesOf(WEBP_3))).toEqual({ orientation: 3, exifIn: "webp" });
        expect(readOrientation(bytesOf(HEIC_6))).toEqual({ orientation: 6, exifIn: null });
        // A quarter turn and a mirroring, one after the other.
        expect(readOrientation(bytesOf(AVIF_7))).toEqual({ orientation: 7, exifIn: null });
    });

    it("is unknown where browsers differ, and in a broken or foreign file", () => {
        expect(orientationIn(jpegWith(exif(tiff(3, { type: 4 }))))).toBeNull();
        expect(orientationIn(pngWith(["iTXt", xmp(3)], IDAT))).toBeNull();
        expect(orientationIn(jpegWith(exif(tiff(6))).slice(0, 40))).toBeNull();
        expect(orientationIn(bytesOf(HEIC_6).slice(0, 200))).toBeNull();
        expect(orientationIn(new Uint8Array(ascii("some text")))).toBeNull();
        expect(orientationIn(new Uint8Array())).toBeNull();
    });
});

describe("the orientation the browser applied", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("is the stated one only in a format whose EXIF this browser follows", async () => {
        // As Chromium: a JPEG is turned, a WebP is not. The images decoded are the 2 x 1 probes.
        const decoded: string[] = [];
        vi.stubGlobal("createImageBitmap", async (blob: Blob) => {
            const [first] = new Uint8Array(await blob.arrayBuffer());
            decoded.push(first === 0xff ? "jpeg" : "webp");
            return { width: first === 0xff ? 1 : 2, close: () => undefined };
        });
        const applied = (bytes: Uint8Array<ArrayBuffer>) => appliedOrientation(new Blob([bytes]));
        expect(await applied(jpegWith(exif(tiff(6))))).toBe(6);
        expect(await applied(jpegWith(exif(tiff(3))))).toBe(3);
        expect(await applied(bytesOf(WEBP_3))).toBe(1);
        expect(decoded).toEqual(["jpeg", "webp"]);
        // Nothing to test: the format says it, or it is upright anyway.
        expect(await applied(bytesOf(HEIC_6))).toBe(6);
        expect(await applied(jpegWith())).toBe(1);
        expect(decoded).toHaveLength(2);
    });
});
