// PathChain — one path, read from the top: a title, how it relates to the next one, the next title.

import { Fragment } from "react";
import { Link } from "react-router";
import { cn, focusRing } from "@vitavision/ui";
import type { Chain, ChainStep } from "../../../lib/atlas/connections.ts";
import { KIND_ACCENT } from "../../../lib/atlas/graphLayout.ts";
import { RelationFacts } from "../graph/RelationFacts.tsx";

/** Shared papers named in a step; the rest are counted. */
const PAPERS_SHOWN = 2;

const LINK = cn("rounded-[2px] text-fg no-underline hover:underline", focusRing);

function Step({ step }: { step: ChainStep }) {
    if (step.kind === "relation") return <RelationFacts links={[step.link]} />;
    if (step.kind === "phrase") return step.phrase;
    const shown = step.papers.slice(0, PAPERS_SHOWN);
    const rest = step.papers.length - shown.length;
    return (
        <>
            wrote{" "}
            {shown.map((paper, i) => (
                <Fragment key={paper.id}>
                    {i > 0 && (rest > 0 ? ", " : " and ")}
                    <Link to={`/papers/${paper.id}`} className={LINK}>
                        {paper.title}
                    </Link>
                </Fragment>
            ))}
            {rest > 0 && ` and ${rest} more`} together with
        </>
    );
}

export function PathChain({ chain, label }: { chain: Chain; label: string }) {
    const { stops, steps } = chain;
    return (
        <section aria-label={label} className="rounded-panel border border-line bg-surface p-4">
            <h3 className="m-0 mb-3 font-mono text-[12px] font-normal text-fg-muted">
                {steps.length === 1 ? "1 step" : `${steps.length} steps`}
            </h3>
            <ol className="m-0 flex list-none flex-col p-0">
                {stops.map((stop, i) => {
                    const step = steps[i];
                    return (
                        <li key={stop.id} className="relative pl-5">
                            {step && (
                                <span
                                    aria-hidden="true"
                                    className="absolute bottom-[-10px] left-[4px] top-[10px] w-px bg-line-strong"
                                />
                            )}
                            <span
                                aria-hidden="true"
                                className="absolute left-0 top-[6px] size-[9px] rounded-full bg-fg-muted"
                                style={stop.kind && { background: KIND_ACCENT[stop.kind] }}
                            />
                            <div className="flex items-baseline gap-2 text-[14px] font-medium leading-snug">
                                <Link to={stop.href} className={cn(LINK, "min-w-0 flex-1")}>
                                    {stop.title}
                                </Link>
                                {stop.meta && (
                                    <span className="font-mono text-[12px] font-normal text-fg-muted">{stop.meta}</span>
                                )}
                            </div>
                            {step && (
                                <div className="py-2 text-[13px] leading-snug text-fg-muted">
                                    <Step step={step} />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
