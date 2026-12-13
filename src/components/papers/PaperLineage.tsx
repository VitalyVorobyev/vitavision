import { useState } from "react";
import { Link } from "react-router";
import { Badge, Button } from "@vitavision/ui";
import type { PaperRef } from "../../generated/papers-index.ts";
import type { PageLineage } from "../../lib/atlas/paperLineage.ts";
import { LINK_FOCUS, TEXT_LINK } from "../scholarly/Register.tsx";

/** Rows shown before "All n". */
const SHOWN = 8;

function PaperList({ title, papers }: { title: string; papers: PaperRef[] }) {
    const [all, setAll] = useState(false);
    if (papers.length === 0) return null;
    const shown = all ? papers : papers.slice(0, SHOWN);
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="flex items-baseline gap-2 text-sm font-medium text-fg-muted">
                {title}
                <span className="font-mono text-xs font-normal text-fg-subtle">{papers.length}</span>
            </h3>
            <ul className="m-0 flex list-none flex-col p-0">
                {shown.map((p) => (
                    <li
                        key={p.id}
                        className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline border-b border-line/60 py-1.5 last:border-0"
                    >
                        <span className="font-mono text-xs text-fg-muted">{p.year}</span>
                        <Link to={`/papers/${p.id}`} className={`text-sm ${TEXT_LINK}`}>
                            {p.title}
                        </Link>
                    </li>
                ))}
            </ul>
            {shown.length < papers.length && (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setAll(true)}>
                    All {papers.length}
                </Button>
            )}
        </div>
    );
}

function PageRelations({ lineage }: { lineage: PageLineage }) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="text-sm font-medium text-fg-muted">
                <Link to={`/atlas/${lineage.slug}`} className={`py-0.5 ${TEXT_LINK}`}>
                    {lineage.title}
                </Link>
            </h3>
            <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
                {lineage.groups.map((group) => (
                    <div key={group.label} className="contents">
                        <dt className="pt-1 text-sm text-fg-muted">{group.label}</dt>
                        <dd className="m-0">
                            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                                {group.relations.map((rel) => (
                                    <li key={rel.target} className="min-w-0 max-w-full">
                                        <Link
                                            to={rel.path}
                                            className={`inline-flex max-w-full no-underline ${LINK_FOCUS}`}
                                        >
                                            <Badge className="max-w-full py-1 leading-snug text-fg transition-colors hover:ring-fg-subtle">
                                                <span className="min-w-0 break-words">{rel.title}</span>
                                                {rel.confidence !== "high" && (
                                                    <span className="font-mono text-[10px] text-fg-subtle">
                                                        {rel.confidence}
                                                    </span>
                                                )}
                                            </Badge>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

interface PaperLineageProps {
    buildsOn: PaperRef[];
    builtUponBy: PaperRef[];
    pages: PageLineage[];
}

/** Registry papers it cites and is cited by, then the typed Atlas relations of its pages. */
export default function PaperLineage({ buildsOn, builtUponBy, pages }: PaperLineageProps) {
    return (
        <div className="flex flex-col gap-6">
            {(buildsOn.length > 0 || builtUponBy.length > 0) && (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <PaperList title="Builds on" papers={buildsOn} />
                    <PaperList title="Built upon by" papers={builtUponBy} />
                </div>
            )}
            {pages.map((lineage) => (
                <PageRelations key={lineage.slug} lineage={lineage} />
            ))}
        </div>
    );
}
