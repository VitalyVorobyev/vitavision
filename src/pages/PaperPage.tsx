import { Fragment, use, useMemo } from "react";
import { Link, useParams } from "react-router";
import { ButtonLink, SkeletonRows } from "@vitavision/ui";
import { ExternalLink } from "lucide-react";
import SeoHead from "../components/seo/SeoHead.tsx";
import { ConnectLink } from "../components/atlas/graph/ConnectLink.tsx";
import PrimaryPageCards from "../components/papers/PrimaryPageCards.tsx";
import PaperLineage from "../components/papers/PaperLineage.tsx";
import PaperRail, { type RailAuthor } from "../components/papers/PaperRail.tsx";
import {
    LINK_FOCUS,
    LinkList,
    PageGroups,
    RegisterHeader,
    RegisterSection,
} from "../components/scholarly/Register.tsx";
import { PapersContext } from "../lib/atlas/papersContext.ts";
import { useAuthorsIndex } from "../lib/atlas/useAuthorsIndex.ts";
import { useScholarlyIndex } from "../lib/atlas/useScholarlyIndex.ts";
import { resolveAuthorIds } from "../lib/atlas/authorLinks.ts";
import { primaryPagesLineage } from "../lib/atlas/paperLineage.ts";
import {
    citeLine,
    groupCitingPagesByDomain,
    paperReadout,
    paperSeoDescription,
    paperUrlHost,
    sameAuthorsPapers,
    usedInLink,
    venueYear,
} from "../lib/atlas/paperView.ts";
import useMediaQuery from "../hooks/useMediaQuery.ts";
import NotFound from "./NotFound.tsx";

const CONTAINER = "mx-auto flex w-full min-w-0 max-w-[1180px] flex-col gap-10 px-4 py-6 lg:px-6";

function PaperPageSkeleton() {
    return (
        <div className={CONTAINER} aria-busy="true">
            <SkeletonRows rows={8} />
        </div>
    );
}

export default function PaperPage() {
    const { id = "" } = useParams<{ id: string }>();
    const papers = use(PapersContext);
    const authorsIndex = useAuthorsIndex();
    const { index: scholarly, status } = useScholarlyIndex();
    const tablet = useMediaQuery("(min-width: 640px)", true);

    const paper = papers[id];
    const scholarlyPaper = scholarly?.papers[id];

    const authorIds = useMemo(
        () => (paper ? resolveAuthorIds(paper.authors, authorsIndex.paperAuthors[id], authorsIndex.authors) : []),
        [paper, id, authorsIndex],
    );
    const alsoBy = useMemo(
        () => sameAuthorsPapers(id, authorsIndex.paperAuthors[id] ?? [], authorsIndex, papers),
        [id, authorsIndex, papers],
    );
    const pagesLineage = useMemo(() => primaryPagesLineage(scholarlyPaper?.primaryPages ?? []), [scholarlyPaper]);

    const papersLoaded = Object.keys(papers).length > 0;
    const authorsLoaded = Object.keys(authorsIndex.authors).length > 0;
    if (!papersLoaded || !authorsLoaded || status !== "ready" || scholarly === null) return <PaperPageSkeleton />;
    if (!paper) return <NotFound />;

    const primaryPages = scholarlyPaper?.primaryPages ?? [];
    const citingGroups = groupCitingPagesByDomain(scholarlyPaper?.citingPages ?? [], scholarly.pages);
    const narratives = scholarlyPaper?.narratives ?? [];
    const usedIn = scholarlyPaper?.usedIn ?? [];
    const citations = (scholarlyPaper?.cites.length ?? 0) + (scholarlyPaper?.citedBy.length ?? 0);
    const hasLineage = citations + pagesLineage.length > 0 || scholarlyPaper?.citesKnown === false;
    const pageCount = primaryPages.length + (scholarlyPaper?.citingPages.length ?? 0);
    const hasMain = pageCount + usedIn.length + narratives.length > 0 || hasLineage;

    const railAuthors: RailAuthor[] = (authorsIndex.paperAuthors[id] ?? []).map((authorId) => ({
        id: authorId,
        name: authorsIndex.authors[authorId]?.name ?? authorId,
        papers: authorsIndex.authors[authorId]?.papers.length ?? 0,
        pages: scholarly.authors[authorId]?.pageCount ?? 0,
    }));
    const host = paperUrlHost(paper.url);

    return (
        <div key={id} className={CONTAINER}>
            <SeoHead
                title={paper.title}
                description={paperSeoDescription(paper, primaryPages.length)}
                url={`/papers/${paper.id}`}
                ogType="article"
            />

            <RegisterHeader
                back={{ to: "/atlas?view=papers", label: "Papers" }}
                title={paper.title}
                titleClassName="max-w-[52rem] text-[24px] leading-tight font-bold text-balance -tracking-[0.5px] sm:text-[30px]"
                readout={paperReadout(scholarlyPaper)}
                actions={
                    <>
                        {host && (
                            <ButtonLink
                                href={paper.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                icon={<ExternalLink />}
                            >
                                {host}
                            </ButtonLink>
                        )}
                        <ConnectLink kind="papers" from={id} />
                    </>
                }
            >
                {paper.authors.length > 0 && (
                    <p className="m-0 max-w-[52rem] text-base text-fg">
                        {paper.authors.map((display, i) => {
                            const authorId = authorIds[i];
                            const name = authorId ? (authorsIndex.authors[authorId]?.name ?? display) : display;
                            return (
                                // oxlint-disable-next-line react/no-array-index-key -- author names can repeat; authors are positional
                                <Fragment key={`${display}-${i}`}>
                                    {i > 0 && ", "}
                                    {authorId ? (
                                        <Link
                                            to={`/authors/${authorId}`}
                                            className={`text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg ${LINK_FOCUS}`}
                                        >
                                            {name}
                                        </Link>
                                    ) : (
                                        name
                                    )}
                                </Fragment>
                            );
                        })}
                    </p>
                )}
                <p className="m-0 text-sm text-fg-muted">{venueYear(paper, " · ")}</p>
            </RegisterHeader>

            <div
                className={`grid grid-cols-1 gap-10 lg:gap-14 ${hasMain ? "lg:grid-cols-[minmax(0,1fr)_18rem]" : "max-w-[36rem]"}`}
            >
                {hasMain && (
                    <div className="flex min-w-0 flex-col gap-10">
                        {pageCount > 0 && (
                            <RegisterSection title="Pages" count={pageCount}>
                                <PrimaryPageCards slugs={primaryPages} />
                                {citingGroups.length > 0 && <PageGroups groups={citingGroups} wide={tablet} />}
                            </RegisterSection>
                        )}

                        {hasLineage && (
                            <RegisterSection title="Lineage">
                                <PaperLineage
                                    paperId={id}
                                    papers={papers}
                                    citations={scholarly.papers}
                                    pages={pagesLineage}
                                />
                            </RegisterSection>
                        )}

                        {usedIn.length > 0 && (
                            <RegisterSection title="Used in" count={usedIn.length}>
                                <LinkList
                                    items={usedIn.map((use) => {
                                        const { href, kindLabel } = usedInLink(use);
                                        return { key: href, to: href, label: use.title, meta: kindLabel };
                                    })}
                                />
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
                )}

                <PaperRail authors={railAuthors} alsoBy={alsoBy} cite={citeLine(paper)} />
            </div>
        </div>
    );
}
