import { StatusBar } from "@vitavision/workbench";
import { useShallow } from "zustand/react/shallow";

import { useEditorStore, useShownFeatures } from "../../store/editor/useEditorStore";
import { useCursorReadout } from "./hooks/useCursorReadout";

/** The time of day a run finished, to the second: enough to tell which run the results are from. */
const RUN_TIME = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/**
 * The page's one line of facts: the image and the pixel under the pointer on the left, the
 * features on the canvas and the latest run on the right. The zoom is the stage's own readout.
 */
export default function EditorStatusBar() {
    const { imageName, imageWidth, imageHeight, lastRun } = useEditorStore(
        useShallow((s) => ({
            imageName: s.imageName,
            imageWidth: s.imageWidth,
            imageHeight: s.imageHeight,
            lastRun: s.runHistory[0] ?? null,
        })),
    );
    const featureCount = useShownFeatures().shown.length;
    const pixel = useCursorReadout((s) => s.pixel);

    const luma = pixel ? Math.round(0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b) : null;

    return (
        <StatusBar
            aria-label="Image status"
            start={[
                {
                    label: "Image",
                    value: imageName ? `${imageName} · ${imageWidth}×${imageHeight}` : null,
                },
                {
                    value: pixel ? (
                        <span data-testid="editor-pixel-readout" className="tabular-nums">
                            X: {pixel.x.toFixed(2)} Y: {pixel.y.toFixed(2)} | {luma}
                        </span>
                    ) : null,
                },
            ]}
            end={[
                { label: "Features", value: featureCount > 0 ? featureCount : null },
                {
                    label: "Last run",
                    value: lastRun ? `${lastRun.algorithmTitle} · ${RUN_TIME.format(lastRun.timestamp)}` : null,
                },
            ]}
        />
    );
}
