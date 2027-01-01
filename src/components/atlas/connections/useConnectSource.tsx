// What the connections view needs for each kind of end: names, a search and the paths. Only the
// papers and people hooks ask for the scholarly index, so picking pages does not load it.

import { use, useMemo } from "react";
import { contentGraph } from "../../../generated/content-graph.ts";
import {
    pageStep,
    paperStep,
    personStep,
    searchPapers,
    toConnection,
    type ChainStop,
    type Connection,
} from "../../../lib/atlas/connections.ts";
import { entryMeta } from "../../../lib/atlas/focusEntry.ts";
import { PapersContext } from "../../../lib/atlas/papersContext.ts";
import { findPagePaths, findPaperPaths, findPersonPaths } from "../../../lib/atlas/paths.ts";
import { searchPeople } from "../../../lib/atlas/peopleNetwork.ts";
import { useAuthorsIndex } from "../../../lib/atlas/useAuthorsIndex.ts";
import { useScholarlyIndex } from "../../../lib/atlas/useScholarlyIndex.ts";
import type { NodeFinderItem } from "../graph/NodeFinder.tsx";
import { nodeFinderSearch } from "../graph/nodeFinderSearch.tsx";

export interface ConnectSource {
    status: "loading" | "error" | "ready";
    /** "page", "paper", "person". */
    noun: string;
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
    stop: pageStop,
    search: nodeFinderSearch,
    find: (from, to) => toConnection(findPagePaths(from, to, contentGraph), (id) => pageStop(id)!, pageStep),
};

const NOTHING = { stop: () => null, search: () => [], find: (): Connection => ({ status: "unknown" }) };

export function usePapersSource(): ConnectSource {
    const papers = use(PapersContext);
    const { index, status } = useScholarlyIndex();
    return useMemo(() => {
        if (!index || Object.keys(papers).length === 0) {
            return { ...NOTHING, noun: "paper", status: status === "error" ? "error" : "loading" };
        }
        const stop = (id: string): ChainStop | null => {
            if (!Object.hasOwn(index.papers, id)) return null;
            return { id, title: papers[id]?.title ?? id, href: `/papers/${id}`, meta: papers[id]?.year.toString() };
        };
        return {
            status: "ready",
            noun: "paper",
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
            return { ...NOTHING, noun: "person", status: status === "error" ? "error" : "loading" };
        }
        const canonical = (id: string) => authors.aliases[id] ?? id;
        const stop = (asked: string): ChainStop | null => {
            const id = canonical(asked);
            if (!Object.hasOwn(index.authors, id)) return null;
            return { id, title: authors.authors[id]?.name ?? id, href: `/authors/${id}` };
        };
        return {
            status: "ready",
            noun: "person",
            stop,
            search: (query) =>
                searchPeople(query, authors, index).map(({ id, name, pageCount }) => ({
                    id,
                    title: name,
                    subtitle: pageCount === 1 ? "1 page" : `${pageCount} pages`,
                })),
            find: (from, to) =>
                toConnection(
                    findPersonPaths(canonical(from), canonical(to), index),
                    (id) => stop(id)!,
                    (step) => personStep(step, papers),
                ),
        };
    }, [papers, authors, index, status]);
}
