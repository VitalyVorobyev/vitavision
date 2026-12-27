import { Minus, MousePointer2, Square } from "lucide-react";
import { IconButton } from "@vitavision/ui";

import type { RegionSpec } from "../algorithms/types";

interface CanvasToolsProps {
    /** The shape the selected algorithm runs on. */
    shape: RegionSpec["shape"];
    /** The next drag draws it. */
    drawing: boolean;
    onDrawing: (drawing: boolean) => void;
    /** Finger-sized buttons. */
    touch: boolean;
}

/** What a drag on the canvas does, for an algorithm that runs on a drawn region: select and move, or draw it. */
export default function CanvasTools({ shape, drawing, onDrawing, touch }: CanvasToolsProps) {
    const size = touch ? "size-11" : "size-8";
    return (
        <div
            role="toolbar"
            aria-label="Canvas tools"
            className="absolute top-3 left-3 z-20 flex gap-0.5 rounded-control border border-line bg-surface/90 p-0.5 shadow-xs backdrop-blur-sm"
        >
            <IconButton
                label="Select"
                icon={<MousePointer2 className="size-4" />}
                pressed={!drawing}
                className={size}
                data-testid="tool-select"
                onClick={() => onDrawing(false)}
            />
            <IconButton
                label={shape === "box" ? "Draw a box" : "Draw a line"}
                icon={shape === "box" ? <Square className="size-4" /> : <Minus className="size-4 -rotate-45" />}
                pressed={drawing}
                className={size}
                data-testid="tool-region"
                onClick={() => onDrawing(true)}
            />
        </div>
    );
}
