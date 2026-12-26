import type {
    AlgorithmFrontmatterSerialized,
    BlogFrontmatterSerialized,
    ConceptFrontmatterSerialized,
    DemoFrontmatterSerialized,
    ModelFrontmatterSerialized,
} from "./schema.ts";

export const SITE_NAME = "VitaVision";
/** The production origin. Canonical links, og:url, JSON-LD ids, the sitemap and the feeds all start with it. */
export const SITE_URL = "https://vitavision.dev";

/** Size of the generated share images (scripts/seo/share-image.ts). */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

/** `path` on the production origin; an absolute URL is returned as it is. */
export function absoluteUrl(path: string): string {
    return new URL(path, SITE_URL).href;
}

/** The one form a page's path has in links and in the sitemap: no trailing slash, except for "/". */
export function canonicalPath(path: string): string {
    return path.replace(/\/+$/, "") || "/";
}

const PAGE_WITH_SHARE_IMAGE = /^\/(?:atlas|atlas\/narratives|labs|blog)\/[^/]+$/;

/** Path of a page's share image: its own on Atlas pages, labs and posts, the site's elsewhere. */
export function shareImagePath(path: string): string {
    return PAGE_WITH_SHARE_IMAGE.test(path) ? `/og${path}.png` : "/og/default.png";
}

interface StructuredArticleFrontmatter {
    title: string;
    summary: string;
    author?: string | undefined;
    date: string;
    updated?: string | undefined;
    coverImage?: string | undefined;
    tags: string[];
    difficulty?: "beginner" | "intermediate" | "advanced" | undefined;
    readingTimeMinutes?: number | undefined;
}

function buildStructuredArticleJsonLd(
    type: "BlogPosting" | "TechArticle",
    frontmatter: StructuredArticleFrontmatter,
    path: string,
): Record<string, unknown> {
    return {
        "@context": "https://schema.org",
        "@type": type,
        headline: frontmatter.title,
        description: frontmatter.summary,
        datePublished: frontmatter.date,
        ...(frontmatter.updated && { dateModified: frontmatter.updated }),
        ...(frontmatter.author && { author: { "@type": "Person", name: frontmatter.author } }),
        image: absoluteUrl(frontmatter.coverImage ?? shareImagePath(path)),
        keywords: frontmatter.tags.join(", "),
        ...(frontmatter.readingTimeMinutes && { timeRequired: `PT${frontmatter.readingTimeMinutes}M` }),
        ...(frontmatter.difficulty && { educationalLevel: frontmatter.difficulty }),
        mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(path) },
    };
}

export function buildBlogJsonLd(frontmatter: BlogFrontmatterSerialized, slug: string): Record<string, unknown> {
    return buildStructuredArticleJsonLd("BlogPosting", frontmatter, `/blog/${slug}`);
}

export function buildAlgorithmJsonLd(
    frontmatter: AlgorithmFrontmatterSerialized,
    slug: string,
): Record<string, unknown> {
    return buildStructuredArticleJsonLd("TechArticle", frontmatter, `/atlas/${slug}`);
}

export function buildDemoJsonLd(frontmatter: DemoFrontmatterSerialized, slug: string): Record<string, unknown> {
    return buildStructuredArticleJsonLd("TechArticle", frontmatter, `/demos/${slug}`);
}

export function buildModelJsonLd(frontmatter: ModelFrontmatterSerialized, slug: string): Record<string, unknown> {
    return buildStructuredArticleJsonLd("TechArticle", frontmatter, `/atlas/${slug}`);
}

export function buildConceptJsonLd(frontmatter: ConceptFrontmatterSerialized, slug: string): Record<string, unknown> {
    return buildStructuredArticleJsonLd("TechArticle", frontmatter, `/atlas/${slug}`);
}

export function comparePublicationDateDesc<T extends { frontmatter: { date: string } }>(a: T, b: T): number {
    return b.frontmatter.date.localeCompare(a.frontmatter.date);
}

export function formatFeedTitle(kind: "blog" | "algorithm" | "demo" | "model" | "concept", title: string): string {
    if (kind === "algorithm") return `[Algorithm] ${title}`;
    if (kind === "demo") return `[Demo] ${title}`;
    if (kind === "model") return `[Model] ${title}`;
    if (kind === "concept") return `[Concept] ${title}`;
    return title;
}
