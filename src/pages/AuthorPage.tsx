import { use, useMemo } from "react";
import { Link, Navigate, useParams } from "react-router";
import { ButtonLink, SkeletonRows } from "@vitavision/ui";
import { ExternalLink } from "lucide-react";
import SeoHead from "../components/seo/SeoHead.tsx";
import { ConnectLink } from "../components/atlas/graph/ConnectLink.tsx";
import AuthorPapersTable from "../components/authors/AuthorPapersTable.tsx";
import AuthorCitations from "../components/authors/AuthorCitations.tsx";
import AuthorTopics from "../components/authors/AuthorTopics.tsx";
import AuthorCoauthorsTable from "../components/authors/AuthorCoauthorsTable.tsx";
import { LinkList, PageGroups, RegisterHeader, RegisterSection } from "../components/scholarly/Register.tsx";
import { PapersContext } from "../lib/atlas/papersContext.ts";
import { useAuthorsIndex } from "../lib/atlas/useAuthorsIndex.ts";
import { useScholarlyIndex } from "../lib/atlas/useScholarlyIndex.ts";
import { authorCitations } from "../lib/atlas/authorCitations.ts";
import { authorTopics } from "../lib/atlas/authorTopics.ts";
import { coAuthorsOf } from "../lib/atlas/authorStats.ts";
import {
    authorNarrativesUnion,
    authorReadout,
    authorSeoDescription,
    buildAuthorPaperRows,
    buildCoAuthorRows,
    groupContributionByDomain,
} from "../lib/atlas/authorView.ts";
import useMediaQuery from "../hooks/useMediaQuery.ts";
import NotFound from "./NotFound.tsx";
import type { CitationRow } from "../lib/atlas/authorCitations.ts";
import type { ScholarlyPageMeta, ScholarlyPaper } from "../lib/atlas/scholarlyTypes.ts";

// Referentially-stable empty fallbacks, so a `useMemo` dependency array never sees a "new"
// empty object/array on every render while the indexes are still unresolved.
const EMPTY_PAPER_IDS: string[] = [];
const EMPTY_SCHOLARLY_PAPERS: Record<string, ScholarlyPaper> = {};
const EMPTY_PAGES: Record<string, ScholarlyPageMeta> = {};
const EMPTY_COAUTHOR_PAPERS: Record<string, Record<string, string[]>> = {};

const CONTAINER = "mx-auto flex w-full min-w-0 max-w-[1180px] flex-col gap-10 px-4 py-6 lg:px-6";

function AuthorPageSkeleton() {
    return (
        <div className={CONTAINER} aria-busy="true">
            <SkeletonRows rows={8} />
        </div>
    );
}

export default function AuthorPage() {
    const { id = "" } = useParams<{ id: string }>();
    const authorsIndex = useAuthorsIndex();
    const { index: scholarly, status } = useScholarlyIndex();
    const papers = use(PapersContext);
    const desktop = useMediaQuery("(min-width: 1024px)", true);
    const tablet = useMediaQuery("(min-width: 640px)", true);
    const layout = desktop ? "desktop" : tablet ? "tablet" : "phone";

    const author = authorsIndex.authors[id];
    // Every hook below runs on every render, whether or not `author` resolves, so the early
    // returns further down never change the hook count between renders.
    const authorPaperIds = author?.papers ?? EMPTY_PAPER_IDS;
    const scholarlyAuthor = scholarly?.authors[id];
    const scholarlyPapers = scholarly?.papers ?? EMPTY_SCHOLARLY_PAPERS;
    const pages = scholarly?.pages ?? EMPTY_PAGES;
    const coauthorPapers = scholarly?.coauthorPapers ?? EMPTY_COAUTHOR_PAPERS;

    const narratives = useMemo(
        () => authorNarrativesUnion(authorPaperIds, scholarlyPapers),
        [authorPaperIds, scholarlyPapers],
    );
    const pageGroups = useMemo(
        () => groupContributionByDomain(authorPaperIds, scholarlyPapers, pages),
        [authorPaperIds, scholarlyPapers, pages],
    );
    const paperRows = useMemo(
        () => buildAuthorPaperRows(id, authorPaperIds, papers, authorsIndex, scholarlyPapers, pages),
        [id, authorPaperIds, papers, authorsIndex, scholarlyPapers, pages],
    );
    const coAuthorRows = useMemo(
        () => buildCoAuthorRows(coAuthorsOf(id, authorsIndex, coauthorPapers), papers),
        [id, authorsIndex, coauthorPapers, papers],
    );

    const topics = useMemo(
        () => authorTopics(authorPaperIds, papers, scholarlyPapers),
        [authorPaperIds, papers, scholarlyPapers],
    );
    const [buildsOn, builtUponBy] = useMemo(
        () =>
            (["cites", "citedBy"] as const).map((side) =>
                authorCitations(id, side, authorsIndex, scholarlyPapers, papers),
            ) as [CitationRow[], CitationRow[]],
        [id, authorsIndex, scholarlyPapers, papers],
    );
    const citesKnown = authorPaperIds.every((p) => scholarlyPapers[p]?.citesKnown !== false);

    // The identity index arrives asynchronously on the client (SSR/prerender gets it
    // synchronously). An empty register means "still loading", not "unknown id".
    const authorsLoaded = Object.keys(authorsIndex.authors).length > 0;

    if (!author) {
        if (!authorsLoaded) return <AuthorPageSkeleton />;
        const canonicalId = authorsIndex.aliases[id];
        if (canonicalId) return <Navigate to={`/authors/${canonicalId}`} replace />;
        return <NotFound />;
    }

    const papersLoaded = Object.keys(papers).length > 0;
    if (!papersLoaded || status !== "ready" || scholarly === null) return <AuthorPageSkeleton />;

    const description = authorSeoDescription(author.name, authorPaperIds.length, scholarlyAuthor?.pageCount ?? 0);

    return (
        <div key={id} className={CONTAINER}>
            <SeoHead title={author.name} description={description} url={`/authors/${id}`} ogType="profile" />

            <RegisterHeader
                back={{ to: "/atlas?view=people", label: "People" }}
                title={author.name}
                titleClassName="text-[28px] font-bold -tracking-[0.5px] sm:text-[34px]"
                readout={authorReadout(authorPaperIds.length, scholarlyAuthor)}
                actions={
                    <>
                        {author.orcid && (
                            <ButtonLink
                                href={`https://orcid.org/${author.orcid}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                icon={<ExternalLink />}
                            >
                                ORCID
                            </ButtonLink>
                        )}
                        <ButtonLink
                            href={`https://openalex.org/${id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            icon={<ExternalLink />}
                        >
                            OpenAlex
                        </ButtonLink>
                        <ButtonLink asChild>
                            <Link to={`/atlas?view=people&mode=network&person=${id}`}>Network</Link>
                        </ButtonLink>
                        <ConnectLink kind="people" from={id} />
                    </>
                }
            />

            <RegisterSection title="Papers" count={paperRows.length}>
                <AuthorPapersTable rows={paperRows} layout={layout} />
            </RegisterSection>

            {topics && (
                <RegisterSection title="Topics over the years">
                    <AuthorTopics topics={topics} layout={layout} />
                </RegisterSection>
            )}

            {pageGroups.length > 0 && (
                <RegisterSection title="Pages by domain">
                    <PageGroups groups={pageGroups} wide={tablet} />
                </RegisterSection>
            )}

            <AuthorCitations buildsOn={buildsOn} builtUponBy={builtUponBy} citesKnown={citesKnown} />

            {coAuthorRows.length > 0 && (
                <RegisterSection title="Co-authors" count={coAuthorRows.length}>
                    <AuthorCoauthorsTable rows={coAuthorRows} layout={layout} />
                </RegisterSection>
            )}

            {narratives.length > 0 && (
                <RegisterSection title="Narratives" count={narratives.length}>
                    <LinkList
                        items={narratives.map((n) => ({
                            key: n.slug,
                            to: `/atlas/narratives/${n.slug}`,
                            label: n.title,
                        }))}
                    />
                </RegisterSection>
            )}
        </div>
    );
}
