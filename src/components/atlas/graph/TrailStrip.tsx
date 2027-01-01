// TrailStrip — back/forward and the pages visited, in the bar above the one-page graph.

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, IconButton } from "@vitavision/ui";
import { contentGraph } from "../../../generated/content-graph.ts";
import { shortTitle } from "../../../lib/atlas/graphNeighbors.ts";
import { GG } from "../../../lib/atlas/graphLayout.ts";

export interface TrailStripProps {
    history: string[];
    current: string;
    future: string[];
    onBack: () => void;
    onForward: () => void;
    onJump: (i: number) => void;
}

export function TrailStrip({ history, current, future, onBack, onForward, onJump }: TrailStripProps) {
    const max = GG.trailMaxVisible;

    const histHidden = Math.max(0, history.length - max);
    const histVisible = history.slice(-max);
    const histStart = history.length - histVisible.length;
    const futHidden = Math.max(0, future.length - max);
    const futVisible = future.slice(0, max);

    const nodeTitle = (slug: string): string => {
        const node = contentGraph.nodes[slug];
        return node ? shortTitle(node.title) : slug;
    };

    return (
        <>
            <IconButton
                label="Back"
                shortcut="⌘["
                icon={<ChevronLeft />}
                size="sm"
                onClick={onBack}
                disabled={history.length === 0}
            />
            <IconButton
                label="Forward"
                shortcut="⌘]"
                icon={<ChevronRight />}
                size="sm"
                onClick={onForward}
                disabled={future.length === 0}
            />

            <div className="flex items-center gap-1.5 text-[12px] overflow-x-auto min-w-0">
                {histHidden > 0 && (
                    <>
                        <span
                            className="text-[11.5px] font-mono text-fg-muted whitespace-nowrap"
                            title={`${histHidden} earlier`}
                        >
                            +{histHidden} earlier
                        </span>
                        <span className="text-fg-muted/60">·</span>
                    </>
                )}
                {histVisible.map((s, i) => (
                    <span key={`h-${s}-${histStart + i}`} className="contents">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onJump(histStart + i)}
                            className="h-6 min-w-0 shrink px-1.5 text-[12px] text-fg"
                        >
                            <span className="truncate">{nodeTitle(s)}</span>
                        </Button>
                        <span className="text-fg-muted/60">›</span>
                    </span>
                ))}
                <span className="text-fg font-semibold whitespace-nowrap text-[12px]">{nodeTitle(current)}</span>
                {futVisible.map((s, i) => (
                    // oxlint-disable-next-line react/no-array-index-key -- the trail may revisit a slug, so slug alone is not unique; the list is append-only display
                    <span key={`f-${s}-${i}`} className="contents">
                        <span className="text-fg-muted/60">›</span>
                        <span className="text-fg-muted whitespace-nowrap text-[12px]">{nodeTitle(s)}</span>
                    </span>
                ))}
                {futHidden > 0 && (
                    <>
                        <span className="text-fg-muted/60">·</span>
                        <span className="text-[11.5px] font-mono text-fg-muted whitespace-nowrap">
                            +{futHidden} later
                        </span>
                    </>
                )}
            </div>
        </>
    );
}
