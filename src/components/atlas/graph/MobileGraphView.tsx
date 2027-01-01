// MobileGraphView — below-lg focused-entry hero card + grouped neighbor
// lists (the mobile shape of the graph explorer).

import { Link } from "react-router";
import { ChevronLeft } from "lucide-react";
import { ButtonLink, IconButton } from "@vitavision/ui";
import { contentGraph } from "../../../generated/content-graph.ts";
import { entryMeta, getFocusEntry } from "../../../lib/atlas/focusEntry.ts";
import { EDGE_TYPES, type EdgeType } from "../../../lib/atlas/edgeTypes.ts";
import { shortTitle, type Neighbor, type NeighborGroup } from "../../../lib/atlas/graphNeighbors.ts";
import { usePaperById } from "../../../lib/atlas/usePaperById.ts";
import { taskLabel } from "../../../lib/content/taskLabels.ts";
import { KIND_ACCENT, KIND_LABEL } from "../../../lib/atlas/graphLayout.ts";
import { domainLabels } from "../../algorithms/domainLabels.ts";
import TagBadge from "../../blog/TagBadge.tsx";
import { EntryIcon } from "../EntryIcon.tsx";
import { ConnectLink } from "./ConnectLink.tsx";
import { FamilyLink } from "./FamilyLink.tsx";
import { MapLink } from "./GraphBar.tsx";
import { RelationNote } from "./RelationFacts.tsx";
import { RelationFilter } from "./RelationFilter.tsx";
import { RelationSample } from "./RelationLine.tsx";
import type { RelationFilterState } from "./useRelationFilter.ts";

// ── MobileNeighborRow ─────────────────────────────────────────────────────────

interface MobileNeighborRowProps {
    neighbor: Neighbor;
    onClick: (slug: string) => void;
}

function MobileNeighborRow({ neighbor, onClick }: MobileNeighborRowProps) {
    const { slug, links } = neighbor;
    // The first link names the group the row is in; the others are named here.
    const [first, ...others] = links;
    const node = contentGraph.nodes[slug];
    if (!node) return null;

    const { kind, year } = entryMeta(slug);

    const rowDomain = getFocusEntry(slug)?.fm?.domain as string | undefined;
    const rowDomainLabel = rowDomain ? (domainLabels[rowDomain as keyof typeof domainLabels] ?? undefined) : undefined;

    return (
        <button
            type="button"
            onClick={() => onClick(slug)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-surface border border-line rounded-control text-left active:bg-raised relative overflow-hidden"
        >
            <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: KIND_ACCENT[kind] }} />
            <EntryIcon slug={slug} kind={kind} size={32} />
            <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold text-fg leading-tight -tracking-[0.1px]">{node.title}</div>
                <div className="text-[11px] text-fg-muted uppercase tracking-[0.06em] truncate mt-0.5">
                    {rowDomainLabel ?? KIND_LABEL[kind]}
                    {year != null && (
                        <>
                            {" "}
                            · <span className="font-mono normal-case tracking-normal">{year}</span>
                        </>
                    )}
                </div>
                {first && <RelationNote confidence={first.confidence} caution={first.caution} />}
                {others.map((link) => (
                    <div key={link.type} className="mt-1 text-[12px] text-fg-muted">
                        {EDGE_TYPES[link.type].heading[link.direction]}
                        <RelationNote confidence={link.confidence} caution={link.caution} />
                    </div>
                ))}
            </div>
            <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-fg-muted shrink-0"
            >
                <polyline points="9 18 15 12 9 6" />
            </svg>
        </button>
    );
}

// ── MobileGraphView ────────────────────────────────────────────────────────────

export interface MobileGraphViewProps {
    history: string[];
    current: string;
    onBack: () => void;
    onNavigate: (slug: string) => void;
    /** The neighbours without the hidden edge types. */
    groups: NeighborGroup[];
    filter: RelationFilterState;
    /** Every edge type the page has. */
    types: ReadonlySet<EdgeType>;
}

export function MobileGraphView({ history, current, groups, filter, types, onBack, onNavigate }: MobileGraphViewProps) {
    const node = contentGraph.nodes[current];
    const entry = getFocusEntry(current);
    const kind = entry?.kind ?? "concept";
    const fm = entry?.fm;

    // Primary source citation
    const primarySourceId = (fm as { sources?: { primary?: string } } | undefined)?.sources?.primary;
    const paper = usePaperById(primarySourceId);

    if (!node || !fm) return null;

    const tagline = (fm as { tagline?: string }).tagline;
    const bodyText = tagline ?? node.summary.slice(0, 200);
    const tasks = (fm as { tasks?: string[] }).tasks ?? [];
    const { year } = entryMeta(current);
    const heroDomain = fm.domain as string | undefined;
    const heroDomainLabel = heroDomain
        ? (domainLabels[heroDomain as keyof typeof domainLabels] ?? undefined)
        : undefined;
    const heroTags = (fm.tags as string[] | undefined) ?? [];

    let citationText: string | null = null;
    if (paper) {
        const firstAuthor = paper.authors?.[0] ?? "";
        const surname = firstAuthor.includes(",")
            ? (firstAuthor.split(",")[0] ?? firstAuthor).trim()
            : (firstAuthor.split(" ").at(-1) ?? firstAuthor);
        const parts = [surname, paper.venue, paper.year].filter(Boolean).join(" · ");
        citationText = parts || null;
    } else if (primarySourceId && !primarySourceId.startsWith("repo:") && !primarySourceId.startsWith("doc:")) {
        citationText = primarySourceId;
    }

    const totalNeighbors = groups.reduce((n, g) => n + g.neighbors.length, 0);

    // Trail — capped at 3 visible + +N earlier
    const TRAIL_MAX = 3;
    const hidden = Math.max(0, history.length - TRAIL_MAX);
    const visible = history.slice(-TRAIL_MAX);

    const nodeTitle = (slug: string): string => {
        const n = contentGraph.nodes[slug];
        return n ? shortTitle(n.title) : slug;
    };

    return (
        <div className="flex flex-col min-h-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-y-1">
                <span className="flex items-center">
                    <MapLink />
                    <FamilyLink slug={current} />
                </span>
                <ConnectLink kind="pages" from={current} size="sm" />
            </div>

            {/* Trail breadcrumb */}
            {history.length > 0 && (
                <div className="flex items-center gap-1.5 px-4 py-2 text-[11px] text-fg-muted overflow-x-auto shrink-0 bg-raised border border-line rounded-panel mb-3">
                    <IconButton
                        label="Back"
                        icon={<ChevronLeft />}
                        size="sm"
                        onClick={onBack}
                        disabled={history.length === 0}
                        className="shrink-0 text-fg"
                    />
                    {hidden > 0 && (
                        <>
                            <span className="text-[11px] font-mono text-fg-muted whitespace-nowrap">
                                +{hidden} earlier
                            </span>
                            <span className="text-fg-muted/60">·</span>
                        </>
                    )}
                    {visible.map((s, i) => (
                        // oxlint-disable-next-line react/no-array-index-key -- the trail may revisit a slug, so slug alone is not unique; the list is append-only display
                        <span key={`m-${s}-${i}`} className="contents">
                            <span className="text-fg whitespace-nowrap">{nodeTitle(s)}</span>
                            <span className="text-fg-muted/60">›</span>
                        </span>
                    ))}
                    <span className="text-fg font-semibold whitespace-nowrap">{nodeTitle(current)}</span>
                </div>
            )}

            {/* Focused entry hero card */}
            <div className="rounded-xl border-2 border-line-strong bg-surface p-4 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.18)] relative overflow-hidden">
                <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-[3px]"
                    style={{ background: KIND_ACCENT[kind] }}
                />
                <div className="flex items-start gap-3">
                    <EntryIcon slug={current} kind={kind} size={44} />
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                            <span>{KIND_LABEL[kind]}</span>
                            {year != null && (
                                <>
                                    <span className="text-fg-muted/60">·</span>
                                    <span className="font-mono normal-case tracking-normal">{year}</span>
                                </>
                            )}
                        </div>
                        <div className="text-[16px] font-semibold leading-tight text-fg -tracking-[0.2px] mt-0.5">
                            {node.title}
                        </div>
                    </div>
                </div>
                <p className="text-[12.5px] text-fg leading-[1.5] mt-3">{bodyText}</p>
                {citationText && (
                    <div className="flex items-center gap-1.5 mt-2 text-[11px] text-fg-muted">
                        <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                        >
                            <path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z" />
                            <path d="M4 12h12" />
                        </svg>
                        <span className="font-mono truncate">{citationText}</span>
                    </div>
                )}
                {heroDomainLabel && (
                    <div className="mt-3">
                        <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Domain</div>
                        <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] bg-raised text-fg-muted">
                            {heroDomainLabel}
                        </span>
                    </div>
                )}
                {tasks.length > 0 && (
                    <div className="mt-3">
                        <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Problems</div>
                        <div className="flex flex-wrap gap-1.5">
                            {tasks.slice(0, 3).map((t) => (
                                <span
                                    key={t}
                                    className="inline-flex items-center h-[20px] px-2 rounded-[3px] border border-signal/40 bg-signal/10 text-[11px] text-signal"
                                >
                                    {taskLabel(t)}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
                {heroTags.length > 0 && (
                    <div className="mt-3">
                        <div className="text-[11px] uppercase tracking-[0.08em] text-fg-muted mb-1">Tags</div>
                        <div className="flex flex-wrap gap-1.5">
                            {heroTags.map((t) => (
                                <TagBadge key={t} tag={t} to={`/atlas?tags=${encodeURIComponent(t)}`} />
                            ))}
                        </div>
                    </div>
                )}
                <ButtonLink variant="primary" asChild className="mt-4 h-10 w-full">
                    <Link to={node.path}>Open page</Link>
                </ButtonLink>
            </div>

            {/* Neighbor sections */}
            <h2 className="mt-5 text-[13px] font-semibold text-fg-muted">Related · {totalNeighbors}</h2>
            <RelationFilter filter={filter} types={types} className="mt-2" />

            {groups.map(({ type, direction, neighbors }) => (
                <section key={`${type} ${direction}`} className="mt-4">
                    <h3 className="mb-1.5 flex items-center gap-2 px-1 text-[13px] font-semibold text-fg">
                        <RelationSample type={type} flipped={direction === "in"} />
                        {EDGE_TYPES[type].heading[direction]}
                        <span className="ml-auto font-mono text-[12px] font-normal tabular-nums text-fg-muted">
                            {neighbors.length}
                        </span>
                    </h3>
                    <div className="flex flex-col gap-1.5">
                        {neighbors.map((neighbor) => (
                            <MobileNeighborRow key={neighbor.slug} neighbor={neighbor} onClick={onNavigate} />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
