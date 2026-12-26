import { useEffect, useRef } from "react";

/** Drawn at twice its size on screen, for dense displays. */
const WIDTH_PX = 96;

/** Phone photos decode to some 50 MB each, so the thumbnails are made one after another. */
let last: Promise<unknown> = Promise.resolve();
function thumbnailOf(src: string): Promise<ImageBitmap> {
    const next = last.then(async () => {
        const blob = await (await fetch(src)).blob();
        return createImageBitmap(blob, { resizeWidth: WIDTH_PX, resizeQuality: "medium" });
    });
    last = next.catch(() => undefined);
    return next;
}

/** A photo at list size; an empty box while it is made, or when the file cannot be read. Decorative: the name is beside it. */
export default function Thumbnail({ src }: { src: string }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        let left = false;
        thumbnailOf(src)
            .then((bitmap) => {
                const canvas = canvasRef.current;
                if (canvas && !left) {
                    canvas.width = bitmap.width;
                    canvas.height = bitmap.height;
                    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
                }
                bitmap.close();
            })
            .catch(() => undefined);
        return () => {
            left = true;
        };
    }, [src]);
    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            className="h-7 w-9 shrink-0 rounded-control bg-raised object-cover @xs:h-9 @xs:w-12"
        />
    );
}
