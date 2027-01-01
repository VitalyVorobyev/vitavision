import { useRef, type ReactNode } from "react";
import type { BlogFrontmatterSerialized } from "../../lib/content/schema.ts";
import { useArticleIllustrations } from "../../lib/content/useArticleIllustrations.tsx";
import { useArticleImageZoom } from "../../lib/content/useArticleImageZoom.tsx";
import { useMermaid } from "../../hooks/useMermaid.ts";
import { proseClasses } from "../../lib/prose-classes";
import ErrorBoundary from "../ui/ErrorBoundary";
import LoadingIndicator from "../shared/LoadingIndicator.tsx";
import DifficultyBadge from "./DifficultyBadge.tsx";
import ReadingProgress from "./ReadingProgress.tsx";
import RelatedPosts from "./RelatedPosts.tsx";
import TableOfContents from "./TableOfContents.tsx";
import TagBadge from "./TagBadge.tsx";
import { stageLabel } from "./stageLabel.ts";

interface BlogArticleProps {
    frontmatter: BlogFrontmatterSerialized;
    /** The rendered body; null while it loads, or when `loadFailed`. */
    html: string | null;
    loadFailed?: boolean;
    /** The page's head tags. */
    head: ReactNode;
    backLink: ReactNode;
}

/** A blog post, published or draft: header, body, related pages and the table of contents. */
export default function BlogArticle({ frontmatter, html, loadFailed = false, head, backLink }: BlogArticleProps) {
    const articleRef = useRef<HTMLElement>(null);

    useMermaid(articleRef, [html]);
    useArticleIllustrations(articleRef, [html]);
    useArticleImageZoom(articleRef, [html]);

    return (
        <div className="mx-auto w-full min-w-0 max-w-[1120px] px-4 sm:px-8 py-16 animate-in fade-in xl:grid xl:grid-cols-[minmax(0,760px)_240px] xl:gap-16 xl:justify-center">
            <ReadingProgress articleRef={articleRef} />
            <div className="w-full min-w-0 max-w-[760px] mx-auto xl:mx-0 xl:max-w-none">
                {head}
                <header className="space-y-4 mb-8">
                    {backLink}
                    <h1 className="text-[clamp(1.875rem,4vw,2.625rem)] font-bold tracking-[-0.03em] leading-[1.2]">
                        {frontmatter.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted font-sans">
                        {frontmatter.draft && (
                            <>
                                <span>{stageLabel(frontmatter)}</span>
                                <span>&middot;</span>
                            </>
                        )}
                        <span>{frontmatter.author}</span>
                        <span>&middot;</span>
                        <time>{frontmatter.date}</time>
                        {frontmatter.updated && (
                            <>
                                <span>&middot;</span>
                                <span>Updated {frontmatter.updated}</span>
                            </>
                        )}
                        {frontmatter.readingTimeMinutes && (
                            <>
                                <span>&middot;</span>
                                <span>{frontmatter.readingTimeMinutes} min read</span>
                            </>
                        )}
                    </div>
                    {frontmatter.difficulty && (
                        <div>
                            <DifficultyBadge level={frontmatter.difficulty} />
                        </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                        {frontmatter.tags.map((tag) => (
                            <TagBadge key={tag} tag={tag} />
                        ))}
                    </div>
                </header>

                <div className="border-t border-line mb-10" />

                {html === null ? (
                    loadFailed ? (
                        <div className="py-10 text-sm text-fg-muted">Post content failed to load.</div>
                    ) : (
                        <LoadingIndicator />
                    )
                ) : (
                    <ErrorBoundary>
                        <article
                            ref={articleRef}
                            className={proseClasses}
                            // oxlint-disable-next-line react/no-danger -- html is build-time rehype-sanitize/shiki/katex output from scripts/content-build.ts (static content/ markdown), never runtime user input
                            dangerouslySetInnerHTML={{ __html: html }}
                        />
                    </ErrorBoundary>
                )}

                <RelatedPosts slugs={frontmatter.relatedAlgorithms} type="algorithm" />
                <RelatedPosts slugs={frontmatter.relatedDemos} type="demo" />

                {(frontmatter.repoLinks?.length || frontmatter.demoLinks?.length) && (
                    <footer className="mt-12 pt-6 border-t border-line space-y-3">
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
                    </footer>
                )}
            </div>
            <aside className="hidden xl:block">
                <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
                    <TableOfContents articleRef={articleRef} deps={[html]} />
                </div>
            </aside>
        </div>
    );
}
