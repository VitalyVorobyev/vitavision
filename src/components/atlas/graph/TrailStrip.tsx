// TrailStrip — full-width back/forward + breadcrumb trail bar above the
// desktop graph canvas. Extracted from GraphExplorer.tsx.

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, IconButton, Kbd } from "@vitavision/ui";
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
    /** A control before back/forward (the way back to the domain map). */
    leading?: ReactNode;
}

export function TrailStrip({ history, current, future, onBack, onForward, onJump, leading }: TrailStripProps) {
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
        <div className="flex items-center gap-2 h-10 px-4 border-y border-line bg-surface shrink-0">
            {leading && (
                <>
                    {leading}
                    <span className="w-px h-4 bg-line mx-1.5" />
                </>
            )}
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

            <span className="w-px h-4 bg-line mx-1.5" />

            <div className="text-[10px] uppercase tracking-[0.14em] text-fg-muted mr-2">Trail</div>

            {/* Trail entries */}
            <div className="flex items-center gap-1.5 text-[12px] overflow-x-auto min-w-0">
                {histHidden > 0 && (
                    <>
                        <span
                            className="text-[10.5px] font-mono text-fg-muted/60 whitespace-nowrap"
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
                            className="h-6 min-w-0 shrink px-1.5 text-[11.5px] text-fg"
                        >
                            <span className="truncate">{nodeTitle(s)}</span>
                        </Button>
                        <span className="text-fg-muted/60">›</span>
                    </span>
                ))}
                <span className="text-fg font-semibold whitespace-nowrap text-[11.5px]">{nodeTitle(current)}</span>
                {futVisible.map((s, i) => (
                    // oxlint-disable-next-line react/no-array-index-key -- the trail may revisit a slug, so slug alone is not unique; the list is append-only display
                    <span key={`f-${s}-${i}`} className="contents">
                        <span className="text-fg-muted/60">›</span>
                        <span className="text-fg-muted/60 whitespace-nowrap text-[11.5px]">{nodeTitle(s)}</span>
                    </span>
                ))}
                {futHidden > 0 && (
                    <>
                        <span className="text-fg-muted/60">·</span>
                        <span className="text-[10.5px] font-mono text-fg-muted/60 whitespace-nowrap">
                            +{futHidden} later
                        </span>
                    </>
                )}
            </div>

            {/* Keyboard shortcut hint */}
            <div className="ml-auto flex items-center gap-1.5 text-[10.5px] text-fg-muted shrink-0">
                <Kbd>⌘[</Kbd>
                <span className="-ml-0.5">back</span>
                <Kbd className="ml-1.5">⌘]</Kbd>
                <span className="-ml-0.5">forward</span>
            </div>
        </div>
    );
}
