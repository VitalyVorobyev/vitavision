/**
 * Photo orientation. Browsers decode a photo upright, so photos of one camera held different ways
 * come out with different pixel frames: a quarter turn swaps width and height, and a half turn
 * keeps the size but moves the principal point to the opposite side. The sensor's own frame is
 * the same for all of them; these functions move points between an upright frame and that one.
 * `photoOrientation.ts` finds a photo's orientation.
 */

/** The eight orientations, with their EXIF numbers; 1 is a photo stored upright. */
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

/** The orientation that turns a stored image as `first` and then `second` do. */
export function compose(first: Orientation, second: Orientation): Orientation {
    const stored: ImageFrame = { width: 3, height: 2, orientation: 1 };
    const between = withOrientation(stored, first);
    const turned = (x: number, y: number) =>
        storedToUpright(second, between.width, between.height, ...storedToUpright(first, 3, 2, x, y)).join();
    // Two neighbours of a corner tell the eight apart.
    return ([1, 2, 3, 4, 5, 6, 7, 8] as const).find((o) =>
        [
            [0, 0],
            [1, 0],
            [0, 1],
        ].every(([x, y]) => storedToUpright(o, 3, 2, x!, y!).join() === turned(x!, y!)),
    )!;
}
