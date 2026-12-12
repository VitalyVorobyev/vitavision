import { useEffect, useEffectEvent, useRef } from "react";
import { createPortal } from "react-dom";
import { PRINT_COLORS } from "../printColors";
import { oneToOneCssSize } from "../screenTarget";

interface Props {
    /** Object URL of the rendered PNG; the caller owns it and revokes it. */
    src: string;
    widthPx: number;
    heightPx: number;
    /** Called once the display has left fullscreen (Esc, a tap, or the browser refusing it). */
    onExit: () => void;
}

/**
 * The rendered screen PNG at one image pixel per physical device pixel, full screen.
 *
 * The image is sized in CSS px as `pixels / devicePixelRatio`, drawn with
 * `image-rendering: pixelated` and never scaled, centred on the target's margin colour
 * (white: every renderer prints black on a white field). It is portalled to `document.body`
 * so no scrolling or transformed ancestor clips it, and fills the viewport the moment it
 * mounts, so a browser that refuses fullscreen still shows the target. A tap or click
 * leaves fullscreen, like Esc; `touch-action: none` keeps a touch from being claimed as a
 * scroll before the tap arrives.
 */
export default function FullscreenTarget({ src, widthPx, heightPx, onExit }: Props) {
    const rootRef = useRef<HTMLDivElement>(null);
    const requested = useRef(false);
    const exit = useEffectEvent(onExit);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const onChange = () => {
            if (document.fullscreenElement !== root) exit();
        };
        root.addEventListener("fullscreenchange", onChange);
        // One request per mount: StrictMode runs this effect twice in development, and a second
        // request is refused because the first one used up the click's user activation.
        if (!requested.current) {
            requested.current = true;
            root.requestFullscreen().catch(() => exit());
        }
        return () => {
            root.removeEventListener("fullscreenchange", onChange);
            if (document.fullscreenElement === root) void document.exitFullscreen();
        };
    }, []);

    const size = oneToOneCssSize({ widthPx, heightPx }, window.devicePixelRatio);

    return createPortal(
        <div
            ref={rootRef}
            role="presentation"
            onClick={() => void document.exitFullscreen().catch(onExit)}
            className="fixed inset-0 z-50 flex cursor-pointer touch-none items-center justify-center overflow-hidden"
            style={{ backgroundColor: PRINT_COLORS.paper }}
        >
            <img
                src={src}
                alt="Calibration target shown at one image pixel per screen pixel. Press Escape or tap to close."
                draggable={false}
                className="max-w-none shrink-0"
                style={{ width: size.width, height: size.height, imageRendering: "pixelated" }}
            />
        </div>,
        document.body,
    );
}
