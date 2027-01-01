/** The families of an author's papers over the years: the "Topics over the years" chart. */
import { familiesOfPaper, familyLabel } from "./paperFamilies.ts";
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyPaper } from "./scholarlyTypes.ts";

/** Fewer papers than this make no chart. */
const MIN_PAPERS = 3;

export interface TopicPaper {
    id: string;
    title: string;
    year: number;
}

export interface TopicRow {
    family: string;
    label: string;
    /** Oldest first. */
    papers: TopicPaper[];
}

export interface AuthorTopics {
    /** In the order the author took them up; of those begun in one year, the larger first. */
    rows: TopicRow[];
    firstYear: number;
    lastYear: number;
}

export function authorTopics(
    paperIds: readonly string[],
    papers: PapersById,
    scholarlyPapers: Readonly<Record<string, ScholarlyPaper>>,
): AuthorTopics | null {
    const rows = new Map<string, TopicRow>();
    const placed: TopicPaper[] = [];
    for (const id of paperIds) {
        const paper = papers[id];
        const families = familiesOfPaper(scholarlyPapers[id]);
        if (!paper || families.length === 0) continue;
        const entry = { id, title: paper.title, year: paper.year };
        placed.push(entry);
        for (const family of families) {
            const row = rows.get(family) ?? { family, label: familyLabel(family), papers: [] };
            row.papers.push(entry);
            rows.set(family, row);
        }
    }
    if (placed.length < MIN_PAPERS) return null;
    for (const row of rows.values()) {
        row.papers.sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
    }
    const years = placed.map((p) => p.year);
    return {
        rows: [...rows.values()].sort(
            (a, b) =>
                a.papers[0]!.year - b.papers[0]!.year ||
                b.papers.length - a.papers.length ||
                a.label.localeCompare(b.label),
        ),
        firstYear: Math.min(...years),
        lastYear: Math.max(...years),
    };
}

/**
 * The line of a row each mark stands on, so that no two targets of `size` px overlap on a track
 * `width` px long. Marks keep the first line they fit on.
 */
export function stackMarks(years: readonly number[], span: number, width: number, size: number): number[] {
    const lastOnLine: number[] = [];
    const perYear = span > 0 ? width / span : 0;
    return years.map((year) => {
        const x = year * perYear;
        const free = lastOnLine.findIndex((last) => x - last >= size);
        const line = free < 0 ? lastOnLine.length : free;
        lastOnLine[line] = x;
        return line;
    });
}

const YEAR_STEPS = [1, 2, 5, 10, 20, 50];

/** The first and the last year, and round years between them that leave room for the labels; about `count` steps. */
export function topicTicks(first: number, last: number, count: number): number[] {
    if (first === last) return [first];
    const span = last - first;
    const step = YEAR_STEPS.find((s) => span / s <= count) ?? 100;
    const room = span / (count + 1);
    const between: number[] = [];
    for (let y = Math.ceil(first / step) * step; y < last; y += step) {
        if (y - first >= room && last - y >= room) between.push(y);
    }
    return [first, ...between, last];
}
