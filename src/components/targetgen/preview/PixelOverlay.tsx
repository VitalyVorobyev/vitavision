import { useLayoutEffect, useRef } from "react";
import { useStage } from "@vitavision/stage2d";

import { GRID_SCALE, prefersBlackText, VALUES_SCALE, visibleWindow } from "./pixelView";
import { readGray } from "./useScreenImage";

/**
 * The pixel grid and, closer in, each pixel's gray value. One canvas the size of the viewport,
 * held in place against the stage's translation, so its cost follows the window and not the image.
 */
export default function PixelOverlay({
    bitmap,
    marked,
}: {
    bitmap: ImageBitmap;
    marked: { x: number; y: number } | null;
}) {
    const { view, box, image } = useStage();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { scale, tx, ty } = view;
    const shown = scale >= GRID_SCALE;

    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        const dpr = window.devicePixelRatio || 1;
        const width = Math.round(box.width * dpr);
        const height = Math.round(box.height * dpr);
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        ctx.clearRect(0, 0, width, height);
        const visible = visibleWindow({ scale, tx, ty }, box, image);
        if (!visible) return;

        const style = getComputedStyle(canvas);
        /** The device pixel an image pixel's leading edge falls on. */
        const edge = (index: number, offset: number) => Math.round((offset + index * scale) * dpr);
        const left = edge(visible.x, tx);
        const top = edge(visible.y, ty);
        const right = edge(visible.x + visible.width, tx);
        const bottom = edge(visible.y + visible.height, ty);
        const line = Math.max(1, Math.floor(dpr));

        ctx.fillStyle = style.color;
        for (let i = 0; i <= visible.width; i++) ctx.fillRect(edge(visible.x + i, tx), top, line, bottom - top);
        for (let i = 0; i <= visible.height; i++) ctx.fillRect(left, edge(visible.y + i, ty), right - left, line);

        if (scale < VALUES_SCALE) return;
        const values = readGray(bitmap, visible);
        ctx.font = `${Math.min(16, scale * 0.36) * dpr}px ${style.fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const black of [true, false]) {
            ctx.fillStyle = black ? "black" : "white";
            values.forEach((gray, index) => {
                if (prefersBlackText(gray) !== black) return;
                const column = visible.x + (index % visible.width);
                const row = visible.y + Math.floor(index / visible.width);
                ctx.fillText(String(gray), (tx + (column + 0.5) * scale) * dpr, (ty + (row + 0.5) * scale) * dpr);
            });
        }
    }, [shown, scale, tx, ty, box, image, bitmap]);

    if (!shown) return null;
    return (
        <>
            <canvas
                ref={canvasRef}
                aria-hidden
                className="pointer-events-none absolute max-w-none font-mono text-line-strong"
                style={{ left: -tx, top: -ty, width: box.width, height: box.height }}
            />
            {marked && (
                <div
                    aria-hidden
                    className="pointer-events-none absolute outline-2 outline-stage-selection"
                    style={{ left: marked.x * scale, top: marked.y * scale, width: scale, height: scale }}
                />
            )}
        </>
    );
}
