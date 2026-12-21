import { Link } from "react-router";
import { X } from "lucide-react";
import { IconButton } from "@vitavision/ui";
import type { NarrativeNode } from "../../lib/content/schema.ts";
import { areaColor } from "../../lib/narratives/narrativeLayout.ts";
import { atlasPathInNarrative } from "../../lib/narratives/narrativeTrail.ts";

interface NodeInspectorProps {
    node: NarrativeNode;
    /** The narrative this node belongs to: a page link carries it so the page shows the reading strip. */
    narrativeSlug: string;
    areas: { id: string; label: string }[];
    onClose: () => void;
}

/**
 * Detail panel for the selected constellation node. Page nodes link into the
 * atlas; paper nodes ("page debt") render a compact citation with an external
 * link, mirroring SourceCard's shape without needing the papers index.
 */
export default function NodeInspector({ node, narrativeSlug, areas, onClose }: NodeInspectorProps) {
    const areaIds = areas.map((a) => a.id);
    const areaLabel = areas.find((a) => a.id === node.area)?.label ?? node.area;

    return (
        <div className="relative rounded-panel border border-line bg-surface p-3.5">
            <IconButton
                label="Close node details"
                icon={<X />}
                size="sm"
                onClick={onClose}
                className="absolute right-1.5 top-1.5"
            />

            <div className="flex items-center gap-1.5 pr-7 text-[9.5px] uppercase tracking-[0.12em] text-fg-muted">
                <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: areaColor(areaIds, node.area) }}
                />
                <span className="truncate">{areaLabel}</span>
                <span aria-hidden="true" className="text-fg-muted/60">
                    ·
                </span>
                <span>{node.kind === "paper" ? "Paper" : node.kind === "question" ? "Question" : node.pageKind}</span>
                {"year" in node && node.year != null && (
                    <>
                        <span aria-hidden="true" className="text-fg-muted/60">
                            ·
                        </span>
                        <span className="font-mono normal-case tracking-normal">{node.year}</span>
                    </>
                )}
            </div>

            <p className="m-0 mt-1.5 text-[14px] font-semibold leading-snug text-fg">{node.title}</p>

            {node.kind === "paper" && node.authorsShort && (
                <p className="m-0 mt-1 font-mono text-[11px] leading-snug text-fg-muted">{node.authorsShort}</p>
            )}

            {node.role && (
                <p className="m-0 mt-2 text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                    Role · <span className="normal-case tracking-normal">{node.role}</span>
                </p>
            )}

            {node.takeaway && <p className="m-0 mt-2 text-[12.5px] leading-[1.55] text-fg">{node.takeaway}</p>}

            {node.remark && <p className="m-0 mt-2 text-[11.5px] italic leading-snug text-fg-muted">{node.remark}</p>}

            {node.kind === "page" && (
                <Link
                    to={atlasPathInNarrative(node.slug, narrativeSlug)}
                    className="mt-3 inline-flex h-8 items-center justify-center rounded-control border border-line bg-raised px-3 text-[12px] font-medium text-fg no-underline transition-colors hover:bg-surface"
                >
                    Open page →
                </Link>
            )}
            {node.kind === "paper" && (
                <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                        to={`/papers/${node.paperId}`}
                        className="inline-flex h-8 items-center justify-center rounded-control border border-line bg-raised px-3 text-[12px] font-medium text-fg no-underline transition-colors hover:bg-surface"
                    >
                        Paper page →
                    </Link>
                    <a
                        href={node.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center justify-center rounded-control border border-line bg-raised px-3 font-mono text-[11px] text-fg no-underline transition-colors hover:bg-surface"
                    >
                        Read the paper ↗
                    </a>
                </div>
            )}
            {/* question nodes: no link/button — there is nothing to open. */}
        </div>
    );
}
