import { useMemo, useState } from "react";
import { ImageLayer, ImageStage, StageButton, StageToolbar, useStage, type StageView } from "@vitavision/stage2d";
import { Grid3x3 } from "lucide-react";

import type { ScreenGeometry, TargetGeneratorState } from "../types";
import PixelOverlay from "./PixelOverlay";
import { MAX_SCREEN_SCALE, PIXELS_SCALE, pixelsFocus, VALUES_SCALE, viewCentredOn } from "./pixelView";
import { Readings, TOUCH_TOOLBAR } from "./StageParts";
import { readGray, useScreenImage, type ScreenImage } from "./useScreenImage";

const FIT = { padding: 12 };
const CLAMP = { maxScale: MAX_SCREEN_SCALE };

interface Pixel {
    x: number;
    y: number;
}

/** The pixel an image coordinate is in, or null outside the image. */
function pixelAt(point: Pixel | null, image: ScreenImage): Pixel | null {
    if (!point) return null;
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    return x >= 0 && y >= 0 && x < image.width && y < image.height ? { x, y } : null;
}

/** Zooms to where the pattern meets the pixel layout; pressed while the gray values show. */
function PixelsButton({ geometry }: { geometry: ScreenGeometry }) {
    const stage = useStage();
    const pressed = stage.view.scale >= VALUES_SCALE;
    return (
        <StageButton
            label="Pixels"
            pressed={pressed}
            className="flex w-auto items-center gap-1.5 px-2 text-xs"
            onClick={() => {
                if (pressed) stage.fit();
                else stage.setView(viewCentredOn(pixelsFocus(geometry), stage.box, PIXELS_SCALE));
            }}
        >
            <Grid3x3 className="size-4" aria-hidden />
            Pixels
        </StageButton>
    );
}

function ScreenImageStage({ image, geometry }: { image: ScreenImage; geometry: ScreenGeometry }) {
    const [view, setView] = useState<StageView | null>(null);
    const [hovered, setHovered] = useState<Pixel | null>(null);
    // A finger has no hover: a tap reads the pixel, which stays marked.
    const [tapped, setTapped] = useState<Pixel | null>(null);
    const { width, height, bitmap } = image;
    const size = useMemo(() => ({ width, height }), [width, height]);
    const { x, y } = hovered ?? tapped ?? {};
    const pixel = useMemo(() => (x === undefined || y === undefined ? null : { x, y }), [x, y]);
    const gray = useMemo(
        () => (pixel ? readGray(bitmap, { ...pixel, width: 1, height: 1 })[0] : undefined),
        [bitmap, pixel],
    );

    return (
        <ImageStage
            image={size}
            view={view}
            onView={setView}
            initialView="fit"
            fit={FIT}
            clamp={CLAMP}
            label="Screen preview"
            className="rounded-none border-0"
            onHover={(point) => {
                const next = pixelAt(point, image);
                setHovered((last) => (last && next && last.x === next.x && last.y === next.y ? last : next));
            }}
            onBackgroundClick={(event, point) => {
                if (event.pointerType !== "mouse") setTapped(pixelAt(point, image));
            }}
            toolbar={
                <StageToolbar className={TOUCH_TOOLBAR}>
                    <PixelsButton geometry={geometry} />
                </StageToolbar>
            }
            readout={
                <Readings
                    items={[
                        { term: "Image", value: `${width} × ${height} px`, wideOnly: pixel !== null },
                        ...(pixel
                            ? [
                                  { term: "x", value: pixel.x },
                                  { term: "y", value: pixel.y },
                                  { term: "Gray", value: gray },
                              ]
                            : []),
                    ]}
                />
            }
        >
            <ImageLayer
                src={image.url}
                alt={`Rendered screen target, ${width} by ${height} pixels`}
                pixelatedAbove={1}
                className="bg-white shadow-lg"
            />
            <PixelOverlay bitmap={bitmap} marked={pixel} />
        </ImageStage>
    );
}

/** The rendered PNG, pixel for pixel. A new display size opens fitted, a new pattern keeps the view. */
export default function ScreenStage({ state }: { state: TargetGeneratorState }) {
    const result = state.screenResult;
    const image = useScreenImage(result?.png);
    if (!result || !image) {
        const hasErrors = !result && state.validation.errors.length > 0;
        return (
            <div className="flex h-full items-center justify-center bg-canvas p-3">
                <p className="text-sm text-white/70">
                    {hasErrors ? "Fix the validation errors to see the preview." : "Rendering…"}
                </p>
            </div>
        );
    }
    return <ScreenImageStage key={`${image.width}x${image.height}`} image={image} geometry={result.geometry} />;
}
