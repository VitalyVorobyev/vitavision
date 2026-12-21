import { useEffect, useRef, useState, type ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import SeoHead from "../components/seo/SeoHead.tsx";
import { useMermaid } from "../hooks/useMermaid.ts";
import RelatedPosts from "../components/blog/RelatedPosts.tsx";
import RelationshipPanel from "../components/atlas/RelationshipPanel.tsx";
import RelationsSidebar from "../components/atlas/RelationsSidebar.tsx";
import AtlasPageHeader from "../components/atlas/AtlasPageHeader.tsx";
import AIDisclosure from "../components/atlas/AIDisclosure.tsx";
import NarrativeStrip from "../components/atlas/NarrativeStrip.tsx";
import ErrorBoundary from "../components/ui/ErrorBoundary";
import { proseClasses } from "../lib/prose-classes";
import { useStaticContent, type StaticContentContextValue } from "../lib/content/ssr-content.tsx";
import { useArticleIllustrations } from "../lib/content/useArticleIllustrations.tsx";
import { useArticleImageZoom } from "../lib/content/useArticleImageZoom.tsx";
import { useIsAdmin } from "../lib/auth/useIsAdmin.ts";
import NotFound from "./NotFound.tsx";
import LoadingIndicator from "../components/shared/LoadingIndicator.tsx";

export type AtlasPageKind = "algorithm" | "model" | "concept";

/** The frontmatter fields the shell itself reads; each kind's serialized frontmatter satisfies it. */
export interface AtlasShellFrontmatter {
    title: string;
    summary: string;
    date: string;
    updated?: string | undefined;
    readingTimeMinutes?: number | undefined;
    difficulty?: "beginner" | "intermediate" | "advanced" | undefined;
    tags: string[];
    draft?: boolean | undefined;
    dev?: boolean | undefined;
    coverImage?: string | undefined;
    quality?: "stub" | "canonical" | "historical" | undefined;
    relations?: { type: string; target: string; confidence: string }[] | undefined;
    relatedPosts?: string[] | undefined;
    relatedDemos?: string[] | undefined;
    repoLinks?: string[] | undefined;
    demoLinks?: string[] | undefined;
    sources?: { primary?: string | undefined } | undefined;
}

const SSR_HTML_KEY: Record<AtlasPageKind, keyof StaticContentContextValue> = {
    algorithm: "algorithmHtmlBySlug",
    model: "modelHtmlBySlug",
    concept: "conceptHtmlBySlug",
};

const KIND_LABEL: Record<AtlasPageKind, string> = {
    algorithm: "Algorithm",
    model: "Model",
    concept: "Concept",
};

interface AtlasPageShellProps<F extends AtlasShellFrontmatter> {
    kind: AtlasPageKind;
    page: { slug: string; frontmatter: F };
    loaders: Record<string, () => Promise<{ html: string }>>;
    buildJsonLd: (frontmatter: F, slug: string) => Record<string, unknown>;
    backTo: string;
    /** Badges on the right of the header's meta row. */
    badges?: ReactNode;
    /** Rendered between the header and the article (models: implementations). */
    beforeArticle?: ReactNode;
    /** Rendered right after the article (algorithms: the editor CTA). */
    afterArticle?: ReactNode;
}

/** One Atlas page — algorithm, model or concept: header, article, relations, sources. */
export default function AtlasPageShell<F extends AtlasShellFrontmatter>({
    kind,
    page,
    loaders,
    buildJsonLd,
    backTo,
    badges,
    beforeArticle,
    afterArticle,
}: AtlasPageShellProps<F>) {
    const { slug, frontmatter } = page;
    const isAdmin = useIsAdmin();
    const staticContent = useStaticContent();
    const articleRef = useRef<HTMLElement>(null);

    // Resolve content synchronously from SSR context (postbuild prerender).
    // On the client useStaticContent() returns null, so the async loader runs instead.
    const syncHtml = staticContent?.[SSR_HTML_KEY[kind]]?.[slug] ?? null;

    // Async loading state — reset when slug changes (render-time state reset pattern).
    const [trackedSlug, setTrackedSlug] = useState(slug);
    const [asyncHtml, setAsyncHtml] = useState<string | null>(null);
    const [asyncFailed, setAsyncFailed] = useState(false);
    if (slug !== trackedSlug) {
        setTrackedSlug(slug);
        setAsyncHtml(null);
        setAsyncFailed(false);
    }

    // Draft gating must happen before the async loader fires, otherwise non-admins
    // download the draft HTML chunk even when the UI renders NotFound.
    const isDraftBlocked = Boolean(frontmatter.draft || frontmatter.dev) && !isAdmin;

    const html = isDraftBlocked ? null : (syncHtml ?? asyncHtml);
    const loadFailed = !isDraftBlocked && html === null && (!(slug in loaders) || asyncFailed);

    useMermaid(articleRef, [html]);
    useArticleIllustrations(articleRef, [html]);
    useArticleImageZoom(articleRef, [html]);

    // Load content asynchronously when not available from SSR or hydration.
    useEffect(() => {
        if (isDraftBlocked) return;
        if (syncHtml !== null) return;
        const loader = loaders[slug];
        if (!loader) return;

        let cancelled = false;
        loader()
            .then((mod) => {
                if (!cancelled) setAsyncHtml(mod.html);
            })
            .catch(() => {
                if (!cancelled) setAsyncFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [slug, syncHtml, isDraftBlocked, loaders]);

    if (isDraftBlocked) {
        return <NotFound />;
    }

    const jsonLd = buildJsonLd(frontmatter, slug);

    // The "Superseded by" amber section renders only on `quality: "historical"`
    // pages. The validator (Rule 4b) guarantees that such pages have at least
    // one `generalized_by` / `confidence: high` relation; pick the first such
    // entry as the supersession target.
    const supersededBy =
        frontmatter.quality === "historical"
            ? frontmatter.relations?.find((r) => r.type === "generalized_by" && r.confidence === "high")?.target
            : undefined;

    return (
        <>
            <NarrativeStrip slug={slug} />
            <div className="w-full mx-auto max-w-[1140px] px-4 sm:px-8 py-8 lg:py-12 grid lg:grid-cols-[minmax(0,720px)_280px] lg:gap-14 animate-in fade-in">
                <SeoHead
                    title={frontmatter.title}
                    description={frontmatter.summary}
                    ogImage={frontmatter.coverImage}
                    ogType="article"
                    url={`/atlas/${slug}`}
                />
                <Helmet>
                    <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
                </Helmet>
                <div className="min-w-0">
                    <AtlasPageHeader
                        backTo={backTo}
                        backLabel="Back to atlas"
                        frontmatter={frontmatter}
                        badges={badges}
                        kind={kind}
                        slug={slug}
                    />

                    {beforeArticle}

                    {html === null ? (
                        loadFailed ? (
                            <div className="py-10 text-sm text-fg-muted">
                                {KIND_LABEL[kind]} content failed to load.
                            </div>
                        ) : (
                            <LoadingIndicator />
                        )
                    ) : (
                        <ErrorBoundary>
                            <article
                                ref={articleRef}
                                data-atlas-slug={slug}
                                data-atlas-kind={kind}
                                className={proseClasses}
                                // oxlint-disable-next-line react/no-danger -- html is build-time rehype-sanitize/shiki/katex output from scripts/content-build.ts (static content/ markdown), never runtime user input
                                dangerouslySetInnerHTML={{ __html: html }}
                            />
                        </ErrorBoundary>
                    )}

                    {afterArticle}

                    <div className="lg:hidden">
                        <RelatedPosts slugs={frontmatter.relatedPosts} type="blog" />
                        <RelatedPosts slugs={frontmatter.relatedDemos} type="demo" />
                        <RelationshipPanel slug={slug} {...(supersededBy !== undefined && { supersededBy })} />
                    </div>

                    {(frontmatter.repoLinks?.length || frontmatter.demoLinks?.length) && (
                        <footer className="mt-12 pt-6 border-t border-line space-y-3">
                            {frontmatter.demoLinks?.map((url) => (
                                <a
                                    key={url}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-signal underline hover:text-signal/80 text-sm"
                                >
                                    Demo: {url}
                                </a>
                            ))}
                            {frontmatter.repoLinks?.map((url) => (
                                <a
                                    key={url}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-signal underline hover:text-signal/80 text-sm"
                                >
                                    Repository: {url}
                                </a>
                            ))}
                        </footer>
                    )}
                </div>

                <aside className="hidden lg:block">
                    <div className="sticky top-6">
                        <RelationsSidebar
                            slug={slug}
                            {...(frontmatter.relatedPosts !== undefined && { relatedPosts: frontmatter.relatedPosts })}
                            {...(frontmatter.relatedDemos !== undefined && { relatedDemos: frontmatter.relatedDemos })}
                            {...(supersededBy !== undefined && { supersededBy })}
                        />
                        {frontmatter.sources?.primary && <AIDisclosure />}
                    </div>
                </aside>
            </div>
        </>
    );
}
