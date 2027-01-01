import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@vitavision/ui";
import type { CitationRow } from "../../lib/atlas/authorCitations.ts";
import { RegisterSection, TEXT_LINK } from "../scholarly/Register.tsx";

/** Rows shown before "All n". */
const SHOWN = 5;
/** Names shown of the authors who share a row. */
const NAMES = 3;

/** Target height of a text link on a coarse pointer. */
const TOUCH = "pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center";

function Row({ row }: { row: CitationRow }) {
    const more = row.authors.length - NAMES;
    return (
        <li className="flex flex-col gap-0.5 border-b border-line/60 py-2 last:border-0">
            <div className="flex items-baseline gap-3">
                <p className="m-0 min-w-0 text-sm">
                    {row.authors.slice(0, NAMES).map((author, i) => (
                        <span key={author.id}>
                            {i > 0 && ", "}
                            <Link to={`/authors/${author.id}`} className={`font-medium ${TEXT_LINK} ${TOUCH}`}>
                                {author.name}
                            </Link>
                        </span>
                    ))}
                    {more > 0 && <span className="text-fg-muted"> and {more} more</span>}
                </p>
                <span className="ml-auto shrink-0 font-mono text-xs text-fg-muted">
                    {row.citations}
                    <span className="sr-only"> {row.citations === 1 ? "citation" : "citations"}</span>
                </span>
            </div>
            <ul aria-label="Through" className="m-0 flex list-none flex-col p-0 text-xs">
                {row.papers.map((paper) => (
                    <li key={paper.id}>
                        <Link
                            to={`/papers/${paper.id}`}
                            className={`inline-block pointer-coarse:py-3 ${TEXT_LINK} text-fg-muted`}
                        >
                            {paper.title}{" "}
                            <span className="font-mono whitespace-nowrap">
                                {paper.year}
                                {paper.citations > 1 && (
                                    <>
                                        {" "}
                                        <span aria-hidden="true">×{paper.citations}</span>
                                        <span className="sr-only">, {paper.citations} citations</span>
                                    </>
                                )}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </li>
    );
}

function CitationList({ title, rows, noData = false }: { title: string; rows: CitationRow[]; noData?: boolean }) {
    const [all, setAll] = useState(false);
    if (rows.length === 0 && !noData) return null;
    const shown = all ? rows : rows.slice(0, SHOWN);
    return (
        <RegisterSection title={title}>
            {rows.length === 0 ? (
                <p className="m-0 text-sm text-fg-muted">No citation data</p>
            ) : (
                <ul className="-mt-2 m-0 flex list-none flex-col p-0">
                    {shown.map((row) => (
                        <Row key={row.authors[0]!.id} row={row} />
                    ))}
                </ul>
            )}
            {shown.length < rows.length && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="self-start pointer-coarse:h-10"
                    onClick={() => setAll(true)}
                >
                    All {rows.length}
                </Button>
            )}
        </RegisterSection>
    );
}

interface AuthorCitationsProps {
    buildsOn: CitationRow[];
    builtUponBy: CitationRow[];
    /** False when the reference list of one of the author's papers was not read. */
    citesKnown: boolean;
}

/** The authors this person's papers cite, and those who cite them, each with the papers it is through. */
export default function AuthorCitations({ buildsOn, builtUponBy, citesKnown }: AuthorCitationsProps) {
    if (buildsOn.length + builtUponBy.length === 0 && citesKnown) return null;
    return (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            <CitationList title="Builds on" rows={buildsOn} noData={!citesKnown} />
            <CitationList title="Built upon by" rows={builtUponBy} />
        </div>
    );
}
