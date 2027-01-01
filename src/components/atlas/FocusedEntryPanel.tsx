// FocusedEntryPanel — one Atlas page in the side rail of the graph views: title, description,
// source, tasks and the way to the page.

import type { ReactNode } from "react";
import { Link } from "react-router";
import { ButtonLink } from "@vitavision/ui";
import { entryMeta, getFocusEntry } from "../../lib/atlas/focusEntry.ts";
import { EntryIcon } from "./EntryIcon.tsx";
import { SourceCard } from "./SourceCard.tsx";
import { taskLabel } from "../../lib/content/taskLabels.ts";
import { domainLabels } from "../algorithms/domainLabels.ts";
import TagBadge from "../blog/TagBadge.tsx";

const KIND_LABEL: Record<string, string> = {
    algorithm: "Algorithm",
    model: "Model",
    concept: "Concept",
};

interface FocusedEntryPanelProps {
    slug: string;
    /** Under the title: how the page relates to what the view shows. */
    children?: ReactNode;
    /** Beside "Open page". */
    actions?: ReactNode;
}

export function FocusedEntryPanel({ slug, children, actions }: FocusedEntryPanelProps) {
    const entry = getFocusEntry(slug);
    if (!entry) return null;

    const { node, kind, fm } = entry;

    const { year } = entryMeta(slug);
    const tagline = (fm as { tagline?: string }).tagline;
    const tasks = (fm as { tasks?: string[] }).tasks ?? [];
    const sources = (fm as { sources?: { primary?: string } }).sources;
    const domain = fm.domain as string | undefined;
    const tags = (fm.tags as string[] | undefined) ?? [];

    const description = tagline ?? node.summary;

    return (
        <div className="flex flex-col gap-3">
            {/* Header — icon + eyebrow + title */}
            <div className="flex items-start gap-3">
                <EntryIcon slug={slug} kind={kind} size={44} />
                <div className="min-w-0 flex-1">
                    {/* Eyebrow */}
                    <div className="flex items-center gap-1 text-[11px] uppercase tracking-[0.08em] text-fg-muted flex-wrap">
                        <span>{KIND_LABEL[kind]}</span>
                        {year != null && (
                            <>
                                <span className="text-fg-muted/60">·</span>
                                <span className="font-mono normal-case tracking-normal">{year}</span>
                            </>
                        )}
                    </div>

                    {/* Title — full, no truncation */}
                    <div className="text-[16px] font-semibold leading-snug text-fg mt-0.5">{node.title}</div>
                </div>
            </div>

            {children}

            {/* Description — full, no line-clamp */}
            <p className="text-[12.5px] text-fg-muted leading-[1.5]">{description}</p>

            {/* Source — vertical mini-card sized for the narrow rail (renders nothing when absent or repo:/doc:) */}
            <SourceCard primary={sources?.primary} />

            {/* Domain chip */}
            {domain && domainLabels[domain as keyof typeof domainLabels] && (
                <div>
                    <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Domain</div>
                    <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] bg-raised text-fg-muted">
                        {domainLabels[domain as keyof typeof domainLabels]}
                    </span>
                </div>
            )}

            {/* Task badges — all tasks */}
            {tasks.length > 0 && (
                <div>
                    <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Problems</div>
                    <div className="flex flex-wrap gap-1.5">
                        {tasks.map((t) => (
                            <span
                                key={t}
                                className="inline-flex items-center h-[20px] px-2 rounded-[3px] border border-signal/40 bg-signal/10 text-[11px] text-signal whitespace-nowrap"
                            >
                                {taskLabel(t)}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
                <div>
                    <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Tags</div>
                    <div className="flex flex-wrap gap-1.5">
                        {tags.map((t) => (
                            <TagBadge key={t} tag={t} to={`/atlas?tags=${encodeURIComponent(t)}`} />
                        ))}
                    </div>
                </div>
            )}

            <div className="flex flex-wrap gap-2">
                <ButtonLink variant="primary" asChild className="flex-1">
                    <Link to={node.path}>Open page</Link>
                </ButtonLink>
                {actions}
            </div>
        </div>
    );
}
