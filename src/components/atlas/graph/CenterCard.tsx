// CenterCard — compact focused-node card at the layout's center. Details
// live in FocusedEntryPanel; this card is the canvas anchor + link to the full page.

import { Link } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { entryMeta, getFocusEntry } from "../../../lib/atlas/focusEntry.ts";
import { GG, KIND_ACCENT, KIND_LABEL, type Layout } from "../../../lib/atlas/graphLayout.ts";
import { EntryIcon } from "../EntryIcon.tsx";

export interface CenterCardProps {
    slug: string;
    layout: Layout;
}

export function CenterCard({ slug, layout }: CenterCardProps) {
    const entry = getFocusEntry(slug);
    if (!entry) return null;

    const { node, kind } = entry;
    const { year } = entryMeta(slug);

    return (
        <Link
            to={node.path}
            aria-label={`Open ${node.title}`}
            className="absolute group cursor-pointer rounded-xl border-2 border-signal bg-surface flex items-center gap-2.5 px-3 transition-colors hover:bg-raised overflow-hidden"
            style={{
                left: layout.cx - GG.centerW / 2,
                top: layout.cy - GG.centerH / 2,
                width: GG.centerW,
                height: GG.centerH,
            }}
        >
            <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: KIND_ACCENT[kind] }} />
            <ArrowUpRight
                size={14}
                className="absolute top-2 right-2 text-fg-muted group-hover:text-fg transition-colors"
            />
            <EntryIcon slug={slug} kind={kind} size={28} />
            <div className="min-w-0 flex-1">
                <div className="text-[12px] text-fg-muted leading-none mb-1">
                    {KIND_LABEL[kind]}
                    {year != null && (
                        <>
                            {" "}
                            · <span className="font-mono normal-case tracking-normal">{year}</span>
                        </>
                    )}
                </div>
                <div className="line-clamp-3 pr-4 text-[13px] font-semibold text-fg leading-tight">{node.title}</div>
            </div>
        </Link>
    );
}
