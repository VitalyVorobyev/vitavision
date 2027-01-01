import { useParams, Link } from "react-router";
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { blogPosts } from "../generated/content-index.ts";
import { blogHtmlLoaders } from "../generated/blog-loaders.ts";
import BlogArticle from "../components/blog/BlogArticle.tsx";
import SeoHead from "../components/seo/SeoHead.tsx";
import { useStaticContent } from "../lib/content/ssr-content.tsx";
import { buildBlogJsonLd } from "../lib/content/publication.ts";

export default function BlogPost() {
    const { slug } = useParams<{ slug: string }>();
    const post = blogPosts.find((p) => p.slug === slug);
    const staticContent = useStaticContent();

    // Resolve content synchronously from SSR context (postbuild prerender).
    // On the client useStaticContent() returns null, so the async loader runs instead.
    const syncHtml = slug ? (staticContent?.blogHtmlBySlug?.[slug] ?? null) : null;

    // Async loading state — reset when slug changes (render-time state reset pattern).
    const [trackedSlug, setTrackedSlug] = useState(slug);
    const [asyncHtml, setAsyncHtml] = useState<string | null>(null);
    const [asyncFailed, setAsyncFailed] = useState(false);
    if (slug !== trackedSlug) {
        setTrackedSlug(slug);
        setAsyncHtml(null);
        setAsyncFailed(false);
    }

    const html = syncHtml ?? asyncHtml;
    const loadFailed = html === null && (!slug || !(slug in blogHtmlLoaders) || asyncFailed);

    // Load content asynchronously when not available from SSR or hydration.
    useEffect(() => {
        if (syncHtml !== null || !slug) return;
        const loader = blogHtmlLoaders[slug];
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
    }, [slug, syncHtml]);

    if (!post) {
        return (
            <div className="max-w-[800px] mx-auto py-16 px-4 text-center space-y-4">
                <SeoHead title="Post not found" description="The post you're looking for doesn't exist." noindex />
                <h1 className="text-4xl font-bold tracking-tight">Post not found</h1>
                <p className="text-fg-muted">The post you're looking for doesn't exist.</p>
                <Link to="/blog" className="inline-block text-signal underline hover:text-signal/80">
                    Back to blog
                </Link>
            </div>
        );
    }

    const { frontmatter } = post;

    return (
        <BlogArticle
            frontmatter={frontmatter}
            html={html}
            loadFailed={loadFailed}
            head={
                <>
                    <SeoHead
                        title={frontmatter.title}
                        description={frontmatter.summary}
                        ogImage={frontmatter.coverImage}
                        ogType="article"
                        url={`/blog/${post.slug}`}
                    />
                    <Helmet>
                        <script type="application/ld+json">
                            {JSON.stringify(buildBlogJsonLd(frontmatter, post.slug))}
                        </script>
                    </Helmet>
                </>
            }
            backLink={
                <Link to="/blog" className="text-sm text-fg-muted hover:text-fg transition-colors">
                    &larr; Back to blog
                </Link>
            }
        />
    );
}
