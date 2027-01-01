/**
 * The people an author's papers build on, and those who build on them, by citations between
 * registry papers.
 *
 * A citation is a pair of papers and counts once for each author on the other side. An author of
 * both papers is not counted: that is a self-citation, this author's or theirs. Authors known here
 * through exactly the same citations share one row, so a paper with thirty authors takes one row.
 */
import type { AuthorRef } from "../../generated/authors-index.ts";
import { authorSortKey } from "./authorStats.ts";
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyPaper } from "./scholarlyTypes.ts";

export interface CitationRow {
    /** In the order of the byline they share. */
    authors: { id: string; name: string }[];
    /** Citations between the author's papers and theirs. */
    citations: number;
    /** Their papers in those citations, newest first, each with its number of citations. */
    papers: { id: string; title: string; year: number; citations: number }[];
}

interface AuthorsLike {
    authors: Readonly<Record<string, AuthorRef>>;
    paperAuthors: Readonly<Record<string, string[]>>;
}

export function authorCitations(
    authorId: string,
    side: "cites" | "citedBy",
    { authors, paperAuthors }: AuthorsLike,
    scholarlyPapers: Readonly<Record<string, Pick<ScholarlyPaper, "cites" | "citedBy">>>,
    papers: PapersById,
): CitationRow[] {
    /** Author → the other papers, each with its number of citations. */
    const found = new Map<string, Map<string, number>>();
    const pairs = new Map<string, string[]>();
    for (const own of new Set(authors[authorId]?.papers)) {
        const ownAuthors = new Set(paperAuthors[own]);
        for (const other of scholarlyPapers[own]?.[side] ?? []) {
            const otherAuthors = new Set(paperAuthors[other]);
            if (!papers[other] || otherAuthors.has(authorId)) continue;
            for (const id of otherAuthors) {
                if (ownAuthors.has(id)) continue;
                const theirs = found.get(id) ?? new Map<string, number>();
                theirs.set(other, (theirs.get(other) ?? 0) + 1);
                found.set(id, theirs);
                pairs.set(id, [...(pairs.get(id) ?? []), `${own} ${other}`]);
            }
        }
    }

    const groups = new Map<string, string[]>();
    for (const [id, keys] of pairs) {
        const key = keys.sort().join("|");
        groups.set(key, [...(groups.get(key) ?? []), id]);
    }
    const rows = [...groups.values()].map((ids) => {
        const theirs = [...found.get(ids[0]!)!]
            .map(([id, citations]) => ({ id, title: papers[id]!.title, year: papers[id]!.year, citations }))
            .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
        const byline = paperAuthors[theirs[0]!.id]!;
        return {
            authors: ids
                .sort((a, b) => byline.indexOf(a) - byline.indexOf(b))
                .map((id) => ({ id, name: authors[id]?.name ?? id })),
            citations: theirs.reduce((sum, p) => sum + p.citations, 0),
            papers: theirs,
            // A citation is worth less when more people share it: the tie-break between equal counts.
            weight: theirs.reduce((sum, p) => sum + p.citations / paperAuthors[p.id]!.length, 0),
        };
    });
    return rows
        .sort(
            (a, b) =>
                b.citations - a.citations ||
                b.weight - a.weight ||
                authorSortKey(a.authors[0]!.name).localeCompare(authorSortKey(b.authors[0]!.name)),
        )
        .map(({ weight: _, ...row }) => row);
}
