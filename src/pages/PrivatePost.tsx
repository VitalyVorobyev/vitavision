import { Link, useParams } from "react-router";
import type { BlogEntry } from "../lib/content/schema.ts";
import { draftUrl, PRIVATE_PATH, usePrivate } from "../lib/privateDrafts.ts";
import BlogArticle from "../components/blog/BlogArticle.tsx";
import PrivateLoadError from "../components/blog/PrivateLoadError.tsx";
import SeoHead from "../components/seo/SeoHead.tsx";
import LoadingIndicator from "../components/shared/LoadingIndicator.tsx";
import NotFound from "./NotFound.tsx";

/** `/private/blog/:slug`: an unpublished blog post. */
export default function PrivatePost() {
    const { slug = "" } = useParams<{ slug: string }>();
    const draft = usePrivate<BlogEntry>(draftUrl(slug));

    switch (draft.status) {
        case "loading":
            return (
                <>
                    <SeoHead isPrivate />
                    <LoadingIndicator className="flex-1 py-32" />
                </>
            );
        case "not-found":
            return <NotFound />;
        case "failed":
            return (
                <>
                    <SeoHead isPrivate />
                    <PrivateLoadError />
                </>
            );
        case "ok":
            return (
                <BlogArticle
                    frontmatter={draft.data.frontmatter}
                    html={draft.data.html}
                    head={<SeoHead title={draft.data.frontmatter.title} isPrivate />}
                    backLink={
                        <Link
                            to={PRIVATE_PATH}
                            className="inline-flex items-center text-sm text-fg-muted transition-colors hover:text-fg pointer-coarse:min-h-10"
                        >
                            &larr; Unpublished posts
                        </Link>
                    }
                />
            );
    }
}
