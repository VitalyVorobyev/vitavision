import { Link } from "react-router";
import type { BlogIndexEntry } from "../lib/content/schema.ts";
import { DRAFTS_URL, setDraftsLink, usePrivate } from "../lib/privateDrafts.ts";
import PrivateLoadError from "../components/blog/PrivateLoadError.tsx";
import TagBadge from "../components/blog/TagBadge.tsx";
import { stageLabel } from "../components/blog/stageLabel.ts";
import SeoHead from "../components/seo/SeoHead.tsx";
import LoadingIndicator from "../components/shared/LoadingIndicator.tsx";

const GROUPS = [
    { heading: "Drafts", stage: "Draft" },
    { heading: "Outlines", stage: "Outline" },
] as const;

function DraftRow({ slug, frontmatter }: BlogIndexEntry) {
    return (
        <li>
            <Link to={`/private/blog/${slug}`} className="group block space-y-2 py-5">
                <h3 className="text-lg font-semibold leading-snug group-hover:underline">{frontmatter.title}</h3>
                <p className="text-fg-muted">{frontmatter.summary}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-muted">
                    <time className="font-mono">{frontmatter.date}</time>
                    <span>{stageLabel(frontmatter)}</span>
                    <span className="flex flex-wrap gap-1.5">
                        {frontmatter.tags.map((tag) => (
                            <TagBadge key={tag} tag={tag} />
                        ))}
                    </span>
                </div>
            </Link>
        </li>
    );
}

/** `/private`: every unpublished blog post, by date. */
export default function PrivateDrafts() {
    const drafts = usePrivate<BlogIndexEntry[]>(DRAFTS_URL);

    return (
        <>
            <SeoHead title="Unpublished posts" isPrivate />
            {drafts.status === "loading" ? (
                <LoadingIndicator className="flex-1 py-32" />
            ) : drafts.status !== "ok" ? (
                <PrivateLoadError />
            ) : (
                <div className="mx-auto w-full max-w-[800px] animate-in space-y-12 px-4 py-16 fade-in">
                    <div className="flex items-center justify-between gap-4">
                        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Unpublished posts</h1>
                        <a
                            href="/cdn-cgi/access/logout"
                            onClick={() => setDraftsLink(false)}
                            className="inline-flex min-h-10 shrink-0 items-center text-sm text-fg-muted transition-colors hover:text-fg"
                        >
                            Sign out
                        </a>
                    </div>
                    {GROUPS.map(({ heading, stage }) => {
                        const entries = drafts.data.filter((entry) => stageLabel(entry.frontmatter) === stage);
                        if (entries.length === 0) return null;
                        return (
                            <section key={stage} aria-labelledby={`stage-${stage}`}>
                                <h2
                                    id={`stage-${stage}`}
                                    className="text-sm font-semibold uppercase tracking-wider text-fg-muted"
                                >
                                    {heading}
                                </h2>
                                <ul className="mt-2 divide-y divide-line border-y border-line">
                                    {entries.map((entry) => (
                                        <DraftRow key={entry.slug} {...entry} />
                                    ))}
                                </ul>
                            </section>
                        );
                    })}
                </div>
            )}
        </>
    );
}
