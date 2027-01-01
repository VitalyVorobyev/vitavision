import { Link } from "react-router";
import { focusRing } from "@vitavision/ui";
import { stackMarks, topicTicks, type AuthorTopics as Topics, type TopicRow } from "../../lib/atlas/authorTopics.ts";
import { familyHref } from "../../lib/atlas/graphLinks.ts";
import useMediaQuery from "../../hooks/useMediaQuery.ts";
import type { AtlasTableLayout } from "../algorithms/AtlasTable.tsx";
import { useEmphasis, type Emphasis } from "../atlas/graph/useEmphasis.ts";
import { TEXT_LINK } from "../scholarly/Register.tsx";

/** The narrowest the year axis gets in each layout, px: decides which marks would overlap. */
const TRACK: Record<AtlasTableLayout, number> = { desktop: 680, tablet: 360, phone: 250 };
/** Size of a mark's target, px. */
const TARGET = { fine: 24, coarse: 40 };

interface TrackProps {
    row: TopicRow;
    first: number;
    span: number;
    width: number;
    target: number;
    emphasis: Emphasis;
}

function Track({ row, first, span, width, target, emphasis }: TrackProps) {
    const lines = stackMarks(
        row.papers.map((p) => p.year - first),
        span,
        width,
        target,
    );
    return (
        <ul
            className="relative m-0 list-none p-0"
            style={{ height: target * (1 + Math.max(...lines)), marginInline: target / 2 }}
        >
            <li aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ top: target / 2 }} />
            {row.papers.map((paper, i) => {
                const key = `${row.family} ${paper.id}`;
                return (
                    <li
                        key={paper.id}
                        className="absolute -translate-x-1/2"
                        style={{
                            left: `${span === 0 ? 50 : (100 * (paper.year - first)) / span}%`,
                            top: lines[i]! * target,
                        }}
                    >
                        <Link
                            to={`/papers/${paper.id}`}
                            aria-label={`${paper.title}, ${paper.year}`}
                            {...emphasis.itemProps(key)}
                            data-active={emphasis.active === key || undefined}
                            className={`group grid place-items-center rounded-full ${focusRing} focus-visible:-outline-offset-2`}
                            style={{ width: target, height: target }}
                        >
                            <span className="size-2.5 rounded-full bg-fg-muted ring-2 ring-surface transition-transform group-data-active:scale-140 group-data-active:bg-signal" />
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

/** One row per family, one mark per paper, on a common axis of years. */
export default function AuthorTopics({ topics, layout }: { topics: Topics; layout: AtlasTableLayout }) {
    const emphasis = useEmphasis();
    const coarse = useMediaQuery("(pointer: coarse)");
    const target = coarse ? TARGET.coarse : TARGET.fine;
    const { rows, firstYear, lastYear } = topics;
    const span = lastYear - firstYear;
    const active = rows
        .flatMap((row) => row.papers.map((paper) => ({ key: `${row.family} ${paper.id}`, paper })))
        .find(({ key }) => key === emphasis.active)?.paper;
    const grid = "grid grid-cols-1 gap-x-4 sm:grid-cols-[13rem_minmax(0,1fr)]";

    return (
        <div className="flex max-w-[920px] flex-col gap-1">
            {rows.map((row) => (
                <div key={row.family} className={`${grid} border-b border-line/60 py-1`}>
                    <Link
                        to={familyHref(row.family)}
                        className={`flex items-center self-start text-sm ${TEXT_LINK}`}
                        style={{ minHeight: target }}
                    >
                        {row.label}
                    </Link>
                    <Track
                        row={row}
                        first={firstYear}
                        span={span}
                        width={TRACK[layout]}
                        target={target}
                        emphasis={emphasis}
                    />
                </div>
            ))}
            <div aria-hidden="true" className={grid}>
                <span className="hidden sm:block" />
                <div className="relative h-4 font-mono text-xs text-fg-muted" style={{ marginInline: target / 2 }}>
                    {topicTicks(firstYear, lastYear, layout === "phone" ? 3 : 6).map((year) => (
                        <span
                            key={year}
                            className="absolute -translate-x-1/2"
                            style={{ left: `${span === 0 ? 50 : (100 * (year - firstYear)) / span}%` }}
                        >
                            {year}
                        </span>
                    ))}
                </div>
            </div>
            {/* The paper picked out; the line keeps its height, so nothing moves. */}
            <p aria-hidden="true" className="m-0 min-h-10 pt-1 text-sm leading-5 text-fg">
                {active && (
                    <>
                        {active.title} <span className="font-mono text-xs text-fg-muted">{active.year}</span>
                    </>
                )}
            </p>
        </div>
    );
}
