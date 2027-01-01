import { Link } from "react-router";
import type { BlogIndexEntry } from "../../lib/content/schema.ts";
import TagBadge from "./TagBadge.tsx";
import DifficultyBadge from "./DifficultyBadge.tsx";

interface PostCardProps {
    post: BlogIndexEntry;
}

export default function PostCard({ post }: PostCardProps) {
    const { slug, frontmatter } = post;

    return (
        <Link
            to={`/blog/${slug}`}
            className="block p-6 rounded-xl border border-line hover:border-fg/20 transition-colors group"
        >
            <h2 className="text-2xl font-semibold group-hover:underline">{frontmatter.title}</h2>
            <p className="text-fg-muted mt-2">{frontmatter.summary}</p>
            <div className="flex items-center justify-between mt-4">
                <div className="flex flex-wrap items-center gap-1.5">
                    {frontmatter.difficulty && <DifficultyBadge level={frontmatter.difficulty} />}
                    {frontmatter.tags.map((tag) => (
                        <TagBadge key={tag} tag={tag} />
                    ))}
                </div>
                <time className="text-sm font-mono text-fg-muted">
                    {frontmatter.date}
                    {frontmatter.readingTimeMinutes ? ` · ${frontmatter.readingTimeMinutes} min` : ""}
                </time>
            </div>
        </Link>
    );
}
