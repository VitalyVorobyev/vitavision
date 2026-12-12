import { HelpCircle } from "lucide-react";
import { Popover } from "@vitavision/ui";
import { StageButton } from "@vitavision/stage2d";

/**
 * How the pointer drives the canvas, as a toolbar button: it opens on tap as well as click, so a
 * touch user reads "Pinch zooms" without a hover.
 */
export default function CanvasControlsPopover({ lines }: { lines: readonly string[] }) {
    return (
        <Popover
            side="top"
            align="end"
            aria-label="Canvas controls"
            className="w-56 p-3 text-xs leading-relaxed text-fg-muted"
            trigger={
                <StageButton label="Canvas controls">
                    <HelpCircle className="size-4" aria-hidden />
                </StageButton>
            }
        >
            <p className="mb-1 font-medium text-fg">Controls</p>
            <ul className="space-y-0.5">
                {lines.map((line) => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
        </Popover>
    );
}
