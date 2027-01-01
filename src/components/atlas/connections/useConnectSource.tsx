// What the connections view needs for each kind of end: names, a search and the paths. Only the
// papers and people hooks ask for the scholarly index, so picking pages does not load it.

import { use, useMemo } from "react";
import { contentGraph } from "../../../generated/content-graph.ts";
import {
    citationChain,
    pageStep,
    paperStep,
    personStep,
    searchPapers,
    toConnection,
    type ChainStop,
    type Connection,
} from "../../../lib/atlas/connections.ts";
import { entryMeta } from "../../../lib/atlas/focusEntry.ts";
import type { PapersById } from "../../../lib/atlas/paperRefTypes.ts";
import { PapersContext } from "../../../lib/atlas/papersContext.ts";
import { findCitationLink, findPagePaths, findPaperPaths, findPersonPaths } from "../../../lib/atlas/paths.ts";
import { searchPeople } from "../../../lib/atlas/peopleNetwork.ts";
import { useAuthorsIndex } from "../../../lib/atlas/useAuthorsIndex.ts";
import { useScholarlyIndex } from "../../../lib/atlas/useScholarlyIndex.ts";
import type { NodeFinderItem } from "../graph/NodeFinder.tsx";
import { nodeFinderSearch } from "../graph/nodeFinderSearch.tsx";

export interface ConnectSource {
    status: "loading" | "error" | "ready";
    /** "page", "paper", "person". */
    noun: string;
    /** What was searched for links: "No <links> connect A and B." */
    links: string;
    /** `null` for an id that is not in the index. */
    stop: (id: string) => ChainStop | null;
    search: (query: string) => NodeFinderItem[];
    find: (from: string, to: string) => Connection;
}

function pageStop(slug: string): ChainStop | null {
    const node = Object.hasOwn(contentGraph.nodes, slug) ? contentGraph.nodes[slug] : undefined;
    if (!node) return null;
    const { kind, year } = entryMeta(slug);
    return { id: slug, title: node.title, href: node.path, kind, meta: year?.toString() };
}

export const pagesSource: ConnectSource = {
    status: "ready",
    noun: "page",
    links: "relations",
    stop: pageStop,
    search: nodeFinderSearch,
    find: (from, to) => toConnection(findPagePaths(from, to, contentGraph), (id) => pageStop(id)!, pageStep),
};

const NOTHING = { stop: () => null, search: () => [], find: (): Connection => ({ status: "unknown" }) };
const PAPER = { noun: "paper", links: "citations" };
const PERSON = { noun: "person", links: "shared papers or citations" };

const paperStop = (id: string, papers: PapersById): ChainStop => ({
    id,
    title: papers[id]?.title ?? id,
    href: `/papers/${id}`,
    meta: papers[id]?.year.toString(),
});

export function usePapersSource(): ConnectSource {
    const papers = use(PapersContext);
    const { index, status } = useScholarlyIndex();
    return useMemo(() => {
        if (!index || Object.keys(papers).length === 0) {
            return { ...NOTHING, ...PAPER, status: status === "error" ? "error" : "loading" };
        }
        const stop = (id: string) => (Object.hasOwn(index.papers, id) ? paperStop(id, papers) : null);
        return {
            status: "ready",
            ...PAPER,
            stop,
            search: (query) =>
                searchPapers(query, papers, index.papers).map((id) => ({
                    id,
                    title: papers[id]!.title,
                    subtitle: String(papers[id]!.year),
                })),
            find: (from, to) => toConnection(findPaperPaths(from, to, index.papers), (id) => stop(id)!, paperStep),
        };
    }, [papers, index, status]);
}

export function usePeopleSource(): ConnectSource {
    const papers = use(PapersContext);
    const authors = useAuthorsIndex();
    const { index, status } = useScholarlyIndex();
    return useMemo(() => {
        if (!index || Object.keys(authors.authors).length === 0 || Object.keys(papers).length === 0) {
            return { ...NOTHING, ...PERSON, status: status === "error" ? "error" : "loading" };
        }
        const canonical = (id: string) => authors.aliases[id] ?? id;
        const stop = (asked: string): ChainStop | null => {
            const id = canonical(asked);
            if (!Object.hasOwn(index.authors, id)) return null;
            return { id, title: authors.authors[id]?.name ?? id, href: `/authors/${id}` };
        };
        return {
            status: "ready",
            ...PERSON,
            stop,
            search: (query) =>
                searchPeople(query, authors, index).map(({ id, name, pageCount }) => ({
                    id,
                    title: name,
                    subtitle: pageCount === 1 ? "1 page" : `${pageCount} pages`,
                })),
            find: (from, to) => {
                const [a, b] = [canonical(from), canonical(to)];
                const result = findPersonPaths(a, b, index);
                // Most people share no chain of co-authors; their papers may still cite each other.
                const papersOf = (id: string) => authors.authors[id]?.papers ?? [];
                const link =
                    result.status === "unconnected" ? findCitationLink(papersOf(a), papersOf(b), index.papers) : null;
                if (link) {
                    const chain = citationChain(link, stop(a)!, stop(b)!, (id) => paperStop(id, papers));
                    return { status: "ok", chains: [chain] };
                }
                return toConnection(
                    result,
                    (id) => stop(id)!,
                    (step) => personStep(step, papers),
                );
            },
        };
    }, [papers, authors, index, status]);
}
