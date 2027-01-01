import { useLayoutEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router";
import {
    absoluteUrl,
    canonicalPath,
    SHARE_IMAGE_SIZE,
    shareImagePath,
    SITE_NAME,
} from "../../lib/content/publication.ts";
import { DEFAULT_DESCRIPTION } from "./pageSeo.ts";

interface SeoHeadProps {
    title?: string | undefined;
    description?: string | undefined;
    /** A cover image; without one the page uses its generated share image. */
    ogImage?: string | undefined;
    ogType?: string | undefined;
    /** Canonical path of the page; defaults to the current location without its query. */
    url?: string | undefined;
    /** For pages that must stay out of search results: no canonical link, robots noindex. */
    noindex?: boolean | undefined;
    /** For the pages under /private: the title and robots noindex, no description and no share tags. */
    isPrivate?: boolean | undefined;
}

/**
 * The head tags of a page, on the client and in the prerender: scripts/postbuild.ts takes
 * the tags this component renders on the server and writes them into the document's head,
 * marked `data-prerendered`.
 */
export default function SeoHead({
    title,
    description = DEFAULT_DESCRIPTION,
    ogImage,
    ogType = "website",
    url,
    noindex = false,
    isPrivate = false,
}: SeoHeadProps) {
    const { pathname } = useLocation();
    const path = canonicalPath(url ?? pathname);
    const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
    const pageUrl = absoluteUrl(path);
    const image = absoluteUrl(ogImage ?? shareImagePath(noindex ? "/" : path));

    // The client renders its own copy of the tags, so the prerendered ones are dropped as
    // soon as that copy is in the head; otherwise they would outlive the next navigation.
    useLayoutEffect(() => {
        for (const tag of document.head.querySelectorAll("[data-prerendered]")) tag.remove();
    }, []);

    if (isPrivate) {
        return (
            <Helmet>
                <title>{fullTitle}</title>
                <meta name="robots" content="noindex" />
            </Helmet>
        );
    }

    return (
        <Helmet>
            <title>{fullTitle}</title>
            <meta name="description" content={description} />
            {noindex ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={pageUrl} />}

            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={description} />
            <meta property="og:type" content={ogType} />
            <meta property="og:site_name" content={SITE_NAME} />
            {!noindex && <meta property="og:url" content={pageUrl} />}
            <meta property="og:image" content={image} />
            {ogImage === undefined && <meta property="og:image:width" content={String(SHARE_IMAGE_SIZE.width)} />}
            {ogImage === undefined && <meta property="og:image:height" content={String(SHARE_IMAGE_SIZE.height)} />}
            <meta property="og:image:alt" content={fullTitle} />

            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={image} />
        </Helmet>
    );
}
