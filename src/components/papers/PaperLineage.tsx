import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Badge, Button, Disclosure, SegmentedControl } from "@vitavision/ui";
import useMediaQuery from "../../hooks/useMediaQuery.ts";
import type { PageLineage } from "../../lib/atlas/paperLineage.ts";
import { lineagePicture } from "../../lib/atlas/lineagePicture.ts";
import { paperLineageGraph, type PaperLineageNode } from "../../lib/atlas/paperLineageGraph.ts";
import type { PapersById } from "../../lib/atlas/paperRefTypes.ts";
import type { ScholarlyIndex } from "../../lib/atlas/scholarlyTypes.ts";
import { LINK_FOCUS, TEXT_LINK } from "../scholarly/Register.tsx";
import { LineageTimeline } from "./LineageTimeline.tsx";

/** Rows shown before "All n". */
const SHOWN = 8;
/** Citation steps followed when the URL (`?steps=`) does not say. */
const DEFAULT_STEPS = 1;
const NO_DATA = "No citation data";
/** Further out the papers are no longer about this one. */
const MAX_STEPS = 3;

interface PaperListProps {
    title: string;
    papers: PaperLineageNode[];
    /** False: no reference list was read, so an empty list says nothing. */
    known?: boolean;
}

/** One side of the lineage as a list, the newest first. */
function PaperList({ title, papers, known = true }: PaperListProps) {
    const [all, setAll] = useState(false);
    if (papers.length === 0 && known) return null;
    const shown = all ? papers : papers.slice(0, SHOWN);
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="flex items-baseline gap-2 text-sm font-medium text-fg-muted">
                {title}
                {papers.length > 0 && (
                    <span className="font-mono text-xs font-normal text-fg-subtle">{papers.length}</span>
                )}
            </h3>
            {papers.length === 0 && <p className="m-0 text-sm text-fg-muted">{NO_DATA}</p>}
            <ul className="m-0 flex list-none flex-col p-0">
                {shown.map((p) => (
                    <li
                        key={p.id}
                        className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-x-2 border-b border-line/60 py-1.5 last:border-0"
                    >
                        <span className="font-mono text-xs text-fg-muted">{p.year}</span>
                        <Link to={`/papers/${p.id}`} className={`text-sm ${TEXT_LINK}`}>
                            {p.title}
                        </Link>
                        {p.distance > 1 && <span className="font-mono text-xs text-fg-muted">{p.distance} steps</span>}
                    </li>
                ))}
            </ul>
            {shown.length < papers.length && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="self-start pointer-coarse:h-10"
                    onClick={() => setAll(true)}
                >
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
                                                    <span className="font-mono text-[11px] text-fg-muted">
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

/** The registry papers joined to `paperId` by citations, up to a number of steps the reader sets. */
function Citations({ paperId, papers, citations }: Omit<PaperLineageProps, "pages">) {
    const wide = useMediaQuery("(min-width: 1024px)", true);
    const [params, setParams] = useSearchParams();
    const whole = useMemo(() => paperLineageGraph(paperId, MAX_STEPS, citations, papers), [paperId, citations, papers]);
    const depth = Math.min(MAX_STEPS, Math.max(0, ...(whole?.nodes ?? []).map((n) => n.distance)));
    const asked = Number(params.get("steps"));
    const steps = Math.min(depth, Number.isInteger(asked) && asked >= 1 ? asked : DEFAULT_STEPS);
    const graph = useMemo(
        () => paperLineageGraph(paperId, steps, citations, papers),
        [paperId, steps, citations, papers],
    );
    const picture = useMemo(() => graph && lineagePicture(graph, citations), [graph, citations]);
    const known = citations[paperId]?.citesKnown ?? true;
    if (!graph || !picture || (depth === 0 && known)) return null;

    const setSteps = (value: string) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.set("steps", value);
                return next;
            },
            { replace: true, preventScrollReset: true },
        );
    const side = (role: PaperLineageNode["role"]) => graph.nodes.filter((n) => n.role === role).reverse();

    const control = depth > 1 && (
        <div className="flex items-center gap-2 text-sm text-fg-muted">
            <span aria-hidden="true">Steps</span>
            <SegmentedControl
                aria-label="Citation steps"
                size="md"
                className="pointer-coarse:h-11.5"
                value={String(steps)}
                options={Array.from({ length: depth }, (_, i) => ({ value: `${i + 1}`, label: `${i + 1}` }))}
                onValueChange={setSteps}
            />
        </div>
    );

    const lists = (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <PaperList title="Builds on" papers={side("ancestor")} known={known} />
            <PaperList title="Built upon by" papers={side("descendant")} />
        </div>
    );
    if (!wide || depth === 0) {
        return (
            <div className="flex min-w-0 flex-col gap-3">
                {control}
                {lists}
            </div>
        );
    }

    const all = graph.nodes.length;
    const drawn = picture.nodes.length;
    const summary = drawn < all ? `${drawn} of ${all} papers` : `${all} papers`;
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <LineageTimeline
                key={paperId}
                picture={picture}
                paperId={paperId}
                control={control}
                summary={known ? summary : `${summary} · Builds on: ${NO_DATA.toLowerCase()}`}
            />
            {drawn < all && (
                <Disclosure summary={<span className="text-sm text-fg">All {all} papers</span>}>{lists}</Disclosure>
            )}
        </div>
    );
}

interface PaperLineageProps {
    paperId: string;
    papers: PapersById;
    citations: ScholarlyIndex["papers"];
    pages: PageLineage[];
}

/** The papers before and after this one by citation, then the typed Atlas relations of its pages. */
export default function PaperLineage({ pages, ...paper }: PaperLineageProps) {
    return (
        <div className="flex min-w-0 flex-col gap-6">
            <Citations {...paper} />
            {pages.map((lineage) => (
                <PageRelations key={lineage.slug} lineage={lineage} />
            ))}
        </div>
    );
}
