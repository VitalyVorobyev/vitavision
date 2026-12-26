import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ButtonLink, cn, focusRing } from "@vitavision/ui";
import { algorithmPages, blogPosts, conceptPages, labPages, modelPages } from "../generated/content-index.ts";
import { labHtmlLoaders } from "../generated/lab-loaders.ts";
import { ALGORITHM_MANIFEST } from "../components/editor/algorithms/registry.ts";
import LabBadges from "../components/labs/LabBadges.tsx";
import SeoHead from "../components/seo/SeoHead.tsx";
import ErrorBoundary from "../components/ui/ErrorBoundary";
import LoadingIndicator from "../components/shared/LoadingIndicator.tsx";
import { proseClasses } from "../lib/prose-classes";
import { useStaticContent } from "../lib/content/ssr-content.tsx";
import { labCoverAlt, labCoverSrc } from "../lib/content/labGroups.ts";
import { buildLabGraph } from "../lib/content/labGraph.ts";
import type { LabFrontmatter } from "../lib/content/schema.ts";
import { CALIBRATE_PATH, CALIBRATE_TITLE } from "../lib/calibrateLink.ts";
import { buildEditorLink } from "../lib/editorLink.ts";
import { useIsAdmin } from "../lib/auth/useIsAdmin.ts";
import NotFound from "./NotFound.tsx";

const LINK_LABELS: readonly { key: keyof LabFrontmatter["links"]; label: string }[] = [
    { key: "repo", label: "Repo" },
    { key: "docs", label: "Docs" },
    { key: "demo", label: "Demo" },
    { key: "crates", label: "crates.io" },
    { key: "pypi", label: "PyPI" },
    { key: "npm", label: "npm" },
];

const sectionHeading = "mb-3 text-sm font-semibold uppercase tracking-wider text-fg-muted";
const textLink = cn("text-signal underline underline-offset-[3px] hover:text-signal/80", focusRing);

function algorithmTitle(id: string): string {
    return ALGORITHM_MANIFEST.find((entry) => entry.id === id)?.title ?? id;
}

function ExternalButton({ href, children }: { href: string; children: string }) {
    return (
        <ButtonLink variant="primary" href={href} target="_blank" rel="noopener noreferrer">
            {children}
            <span aria-hidden="true"> ↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
        </ButtonLink>
    );
}

function PrimaryActions({ lab, slug }: { lab: LabFrontmatter; slug: string }) {
    if (lab.mode === "native") {
        const algorithms = lab.algorithms ?? [];
        return (
            <div className="flex flex-wrap gap-3">
                {algorithms.map((id, index) => (
                    <ButtonLink key={id} variant={index === 0 ? "primary" : "secondary"} asChild>
                        <Link to={buildEditorLink(id, slug)}>
                            {algorithms.length === 1
                                ? "Open in the workbench"
                                : `${algorithmTitle(id)} in the workbench`}
                        </Link>
                    </ButtonLink>
                ))}
                {lab.tool === "calibrate" && (
                    <ButtonLink variant="primary" asChild>
                        <Link to={CALIBRATE_PATH}>{CALIBRATE_TITLE}</Link>
                    </ButtonLink>
                )}
            </div>
        );
    }
    if (lab.links.demo) return <ExternalButton href={lab.links.demo}>Open the demo</ExternalButton>;
    if (lab.links.docs) return <ExternalButton href={lab.links.docs}>Read the book</ExternalButton>;
    return null;
}

interface RelatedLink {
    to: string;
    title: string;
}

function resolveAtlas(slug: string): RelatedLink | null {
    const page = [...algorithmPages, ...modelPages, ...conceptPages].find((entry) => entry.slug === slug);
    return page ? { to: `/atlas/${slug}`, title: page.frontmatter.title } : null;
}

function resolvePost(slug: string): RelatedLink | null {
    const post = blogPosts.find((entry) => entry.slug === slug);
    return post && !post.frontmatter.draft ? { to: `/blog/${slug}`, title: post.frontmatter.title } : null;
}

function RelatedList({ heading, items }: { heading: string; items: RelatedLink[] }) {
    return (
        <section>
            <h2 className={sectionHeading}>{heading}</h2>
            <ul className="space-y-1.5">
                {items.map((item) => (
                    <li key={item.to}>
                        <Link to={item.to} className={cn(textLink, "text-sm")}>
                            {item.title}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function RelatedSection({ heading, items }: { heading: string; items: RelatedLink[] }) {
    if (items.length === 0) return null;
    return (
        <div className="mt-12 border-t border-line pt-6">
            <RelatedList heading={heading} items={items} />
        </div>
    );
}

/** The libraries this one is built on and the ones built on it, side by side; each half omitted when empty. */
function DependencySection({ builtOn, usedBy }: { builtOn: RelatedLink[]; usedBy: RelatedLink[] }) {
    if (builtOn.length === 0 && usedBy.length === 0) return null;
    return (
        <div className="mt-12 grid gap-8 border-t border-line pt-6 sm:grid-cols-2">
            {builtOn.length > 0 && <RelatedList heading="Built on" items={builtOn} />}
            {usedBy.length > 0 && <RelatedList heading="Used by" items={usedBy} />}
        </div>
    );
}

export default function LabPage() {
    const { slug } = useParams<{ slug: string }>();
    const lab = labPages.find((entry) => entry.slug === slug);
    const isAdmin = useIsAdmin();
    const graph = useMemo(
        () => buildLabGraph(labPages.filter((entry) => isAdmin || !entry.frontmatter.draft)),
        [isAdmin],
    );
    const staticContent = useStaticContent();

    // Prerendered HTML is available synchronously from the SSR context; on the client the loader runs.
    const syncHtml = slug ? (staticContent?.labHtmlBySlug?.[slug] ?? null) : null;

    // Async loading state — reset when the slug changes (render-time state reset pattern).
    const [trackedSlug, setTrackedSlug] = useState(slug);
    const [asyncHtml, setAsyncHtml] = useState<string | null>(null);
    const [asyncFailed, setAsyncFailed] = useState(false);
    if (slug !== trackedSlug) {
        setTrackedSlug(slug);
        setAsyncHtml(null);
        setAsyncFailed(false);
    }

    const isDraftBlocked = Boolean(lab?.frontmatter.draft) && !isAdmin;
    const html = isDraftBlocked ? null : (syncHtml ?? asyncHtml);
    const loadFailed = !isDraftBlocked && html === null && (!slug || !(slug in labHtmlLoaders) || asyncFailed);

    useEffect(() => {
        if (isDraftBlocked || syncHtml !== null || !slug) return;
        const loader = labHtmlLoaders[slug];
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
    }, [slug, syncHtml, isDraftBlocked]);

    if (!lab || !slug || isDraftBlocked) {
        return <NotFound />;
    }

    const { frontmatter } = lab;
    const links = LINK_LABELS.flatMap(({ key, label }) => {
        const href = frontmatter.links[key];
        return href ? [{ key, label, href }] : [];
    });
    const atlas = (frontmatter.relatedAtlas ?? []).map(resolveAtlas).filter((item) => item !== null);
    const posts = (frontmatter.relatedPosts ?? []).map(resolvePost).filter((item) => item !== null);
    const resolveLab = (other: string): RelatedLink => ({
        to: `/labs/${other}`,
        title: graph.labs.get(other)?.frontmatter.title ?? other,
    });
    const builtOn = (graph.builtOn.get(slug) ?? []).map(resolveLab);
    const usedBy = (graph.usedBy.get(slug) ?? []).map(resolveLab);

    return (
        <div className="mx-auto w-full max-w-[760px] animate-in fade-in px-4 py-12 sm:px-8">
            <SeoHead
                title={frontmatter.title}
                description={frontmatter.summary}
                ogType="article"
                url={`/labs/${slug}`}
            />
            <header className="space-y-4">
                <Link to="/labs" className="text-sm text-fg-muted transition-colors hover:text-fg">
                    &larr; Labs
                </Link>
                <h1 className="text-[clamp(1.875rem,4vw,2.625rem)] font-bold leading-[1.2] tracking-[-0.03em]">
                    {frontmatter.title}
                </h1>
                <p className="text-lg text-fg-muted">{frontmatter.summary}</p>
                <LabBadges lab={frontmatter} />
            </header>

            <div className="mt-8">
                <PrimaryActions lab={frontmatter} slug={slug} />
            </div>

            {frontmatter.cover && (
                <img
                    src={labCoverSrc(frontmatter.cover)}
                    alt={labCoverAlt(frontmatter)}
                    width={1280}
                    height={800}
                    className="mt-8 aspect-[16/10] w-full rounded-control border border-line object-cover"
                />
            )}

            <div className="mt-8">
                {html === null ? (
                    loadFailed ? (
                        <div className="py-10 text-sm text-fg-muted">Lab content failed to load.</div>
                    ) : (
                        <LoadingIndicator />
                    )
                ) : (
                    <ErrorBoundary>
                        <article
                            className={proseClasses}
                            // oxlint-disable-next-line react/no-danger -- html is build-time rehype-sanitize/shiki/katex output from scripts/content-build.ts (static content/ markdown), never runtime user input
                            dangerouslySetInnerHTML={{ __html: html }}
                        />
                    </ErrorBoundary>
                )}
            </div>

            <nav aria-label="Links" className="mt-8 border-t border-line pt-6">
                <ul className="flex flex-wrap gap-x-6 gap-y-2">
                    {links.map(({ key, label, href }) => (
                        <li key={key}>
                            <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cn(textLink, "inline-flex min-h-11 items-center text-sm")}
                            >
                                {label}
                                <span aria-hidden="true">&nbsp;↗</span>
                                <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>

            <DependencySection builtOn={builtOn} usedBy={usedBy} />
            <RelatedSection heading="In the Atlas" items={atlas} />
            <RelatedSection heading="From the blog" items={posts} />
        </div>
    );
}
