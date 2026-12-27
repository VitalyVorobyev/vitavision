import { readFileSync, writeFileSync, mkdirSync, existsSync, cpSync } from "node:fs";
import { dirname, join } from "node:path";
import { Feed } from "feed";
import {
    blogPosts,
    algorithmPages,
    demoPages,
    labPages,
    modelPages,
    conceptPages,
    narrativePages,
} from "../src/generated/content-index.ts";
import { blogHtmlLoaders } from "../src/generated/blog-loaders.ts";
import { algorithmHtmlLoaders } from "../src/generated/algorithm-loaders.ts";
import { demoHtmlLoaders } from "../src/generated/demo-loaders.ts";
import { labHtmlLoaders } from "../src/generated/lab-loaders.ts";
import { modelHtmlLoaders } from "../src/generated/model-loaders.ts";
import { conceptHtmlLoaders } from "../src/generated/concept-loaders.ts";
import { narrativeLoaders } from "../src/generated/narrative-loaders.ts";
import { render } from "../src/entry-server.tsx";
import type { StaticContentContextValue } from "../src/lib/content/ssr-content.tsx";
import type { PapersById } from "../src/generated/papers-index.ts";
import type { AuthorsIndex } from "../src/generated/authors-index.ts";
import { EMPTY_AUTHORS_INDEX } from "../src/lib/atlas/authorsContext.ts";
import type { ScholarlyIndex } from "../src/generated/scholarly-index.ts";
import { DEFAULT_DESCRIPTION } from "../src/components/seo/pageSeo.ts";
import { domainLabel } from "../src/lib/atlas/domainOptions.ts";
import { LAB_GROUPS } from "../src/lib/content/labGroups.ts";
import { labRunPath, RUN_LABS } from "../src/lib/labRunLink.ts";
import {
    absoluteUrl,
    comparePublicationDateDesc,
    formatFeedTitle,
    shareImagePath,
    SITE_NAME,
    SITE_URL,
} from "../src/lib/content/publication.ts";
import { createShareImageRenderer, type ShareImage } from "./seo/share-image.ts";

const DIST = join(import.meta.dir, "..", "dist");
const EMPTY_ROOT = '<div id="root"></div>';
const SHELL_TITLE = `<title>${SITE_NAME}</title>`;

/** Routes App.tsx renders only on the client; each gets the empty shell so that its URL answers 200. */
const CLIENT_ONLY_PATHS = [
    "/editor",
    "/sign-in",
    "/sso-callback",
    "/admin",
    "/admin/drafts",
    "/admin/users",
    "/admin/analytics",
];

/** The page Vite built, before any prerendered page (the home page is written over it). */
function readShell(): string {
    const shellPath = join(DIST, "index.html");
    if (!existsSync(shellPath)) {
        throw new Error(`dist/index.html not found. Run "bun run build" first.`);
    }
    const shell = readFileSync(shellPath, "utf-8");
    if (!shell.includes(EMPTY_ROOT) || !shell.includes(SHELL_TITLE)) {
        throw new Error("dist/index.html is not the empty app shell (postbuild already ran?). Run the full build.");
    }
    return shell;
}

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** The shell with `head` in place of its title and `html` in #root. Function replacers: math in a page contains `$`. */
function fillShell(shell: string, head: string[], html = ""): string {
    // SeoHead removes the marked tags once its own are in the document.
    const tags = head.map((tag) => tag.replace(/^<\w+/, "$& data-prerendered"));
    return shell
        .replace(SHELL_TITLE, () => tags.join("\n        "))
        .replace(EMPTY_ROOT, () => `<div id="root">${html}</div>`);
}

function writeDist(path: string, content: string | Uint8Array): void {
    const file = join(DIST, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
}

async function loadHtmlMap(loaders: Record<string, () => Promise<{ html: string }>>): Promise<Record<string, string>> {
    const entries = await Promise.all(
        Object.entries(loaders).map(async ([slug, load]) => {
            const mod = await load();
            return [slug, mod.html] as const;
        }),
    );

    return Object.fromEntries(entries);
}

function buildSitemap(paths: string[]): string {
    const urls = paths.map((p) => `  <url>\n    <loc>${esc(absoluteUrl(p))}</loc>\n  </url>`);
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls,
        "</urlset>",
    ].join("\n");
}

function isPublished(entry: { frontmatter: { draft?: boolean | undefined } }): boolean {
    return !entry.frontmatter.draft;
}

function atlasShareImage(
    { slug, frontmatter }: { slug: string; frontmatter: { title: string; domain?: string | undefined } },
    kind: string,
): ShareImage & { path: string } {
    const kicker = frontmatter.domain ? `${kind} · ${domainLabel(frontmatter.domain)}` : kind;
    return { path: `/atlas/${slug}`, title: frontmatter.title, kicker };
}

async function main(): Promise<void> {
    // Drafts (present because the content build runs with INCLUDE_DRAFTS) are not
    // prerendered, listed or syndicated: their URLs answer 404, and the app shows them to admins.
    const posts = blogPosts.filter(isPublished);
    const algorithms = algorithmPages.filter(isPublished);
    const models = modelPages.filter(isPublished);
    const concepts = conceptPages.filter(isPublished);
    const demos = demoPages.filter(isPublished);
    const labs = labPages.filter(isPublished);
    const narratives = narrativePages.filter((n) => !n.draft);
    const publishedNarrativeLoaders = Object.fromEntries(
        narratives.filter((n) => n.slug in narrativeLoaders).map((n) => [n.slug, narrativeLoaders[n.slug]]),
    );
    const staticContent: StaticContentContextValue = {
        blogHtmlBySlug: await loadHtmlMap(blogHtmlLoaders),
        algorithmHtmlBySlug: await loadHtmlMap(algorithmHtmlLoaders),
        demoHtmlBySlug: await loadHtmlMap(demoHtmlLoaders),
        labHtmlBySlug: await loadHtmlMap(labHtmlLoaders),
        modelHtmlBySlug: await loadHtmlMap(modelHtmlLoaders),
        conceptHtmlBySlug: await loadHtmlMap(conceptHtmlLoaders),
        narrativeHtmlBySlug: await loadHtmlMap(publishedNarrativeLoaders),
    };
    // Read the lazily-loaded papers index from disk so SSR can render the
    // SourceStrip on every prerendered page without an HTTP fetch.
    const papersJsonPath = join(import.meta.dir, "..", "public", "papers-index.json");
    const papers: PapersById = existsSync(papersJsonPath)
        ? (JSON.parse(readFileSync(papersJsonPath, "utf-8")) as PapersById)
        : {};
    // Same treatment for the authors index — read once from disk so SSR has
    // it synchronously on every prerendered page.
    const authorsJsonPath = join(import.meta.dir, "..", "public", "authors-index.json");
    const authors: AuthorsIndex = existsSync(authorsJsonPath)
        ? (JSON.parse(readFileSync(authorsJsonPath, "utf-8")) as AuthorsIndex)
        : EMPTY_AUTHORS_INDEX;
    // Same treatment for the scholarly index — read once from disk so SSR has
    // it synchronously on every prerendered paper page (the client otherwise
    // lazy-fetches this ~440 kB asset only when a paper page mounts).
    const scholarlyJsonPath = join(import.meta.dir, "..", "public", "scholarly-index.json");
    const scholarly: ScholarlyIndex | undefined = existsSync(scholarlyJsonPath)
        ? (JSON.parse(readFileSync(scholarlyJsonPath, "utf-8")) as ScholarlyIndex)
        : undefined;

    // Every indexable page, in sitemap order. Its title, description and share tags are
    // the ones its component gives SeoHead. The paper and author registers are not in the
    // navbar, but every source strip and byline links to them.
    const paths = [
        "/",
        "/about",
        "/blog",
        ...posts.map((p) => `/blog/${p.slug}`),
        "/atlas",
        ...algorithms.map((p) => `/atlas/${p.slug}`),
        ...models.map((m) => `/atlas/${m.slug}`),
        ...concepts.map((c) => `/atlas/${c.slug}`),
        ...narratives.map((n) => `/atlas/narratives/${n.slug}`),
        ...Object.keys(authors.authors)
            .sort()
            .map((a) => `/authors/${a}`),
        ...Object.keys(papers)
            .sort()
            .map((p) => `/papers/${p}`),
        "/labs",
        ...labs.map((l) => `/labs/${l.slug}`),
        ...demos.map((d) => `/demos/${d.slug}`),
        "/tools/target-generator",
        "/tools/calibrate",
    ];
    // The tool pages of the labs: prerendered like the others, but noindex and not in the sitemap.
    const runPaths = Object.keys(RUN_LABS).map(labRunPath);
    const shell = readShell();
    for (const path of [...paths, ...runPaths]) {
        const { head, html } = render(path, staticContent, papers, authors, scholarly);
        const expected = runPaths.includes(path) ? '<meta name="robots" content="noindex"' : '<link rel="canonical"';
        if (!head.some((tag) => tag.startsWith(expected))) {
            throw new Error(`${path} rendered without ${expected}>: is it a "not found" page?`);
        }
        writeDist(join(path, "index.html"), fillShell(shell, head, html));
    }

    // Workers serves 404.html, with status 404, for every URL without a file. The app still
    // boots from it, so routes that exist only on the client work at any depth.
    const clientOnly = fillShell(shell, [SHELL_TITLE, '<meta name="robots" content="noindex" />']);
    writeDist("404.html", clientOnly);
    for (const path of CLIENT_ONLY_PATHS) writeDist(join(path, "index.html"), clientOnly);

    writeDist("sitemap.xml", buildSitemap(paths));

    const shareImages: (ShareImage & { path: string })[] = [
        { path: "/", title: DEFAULT_DESCRIPTION.replace(/\.$/, ""), kicker: new URL(SITE_URL).host },
        ...posts.map((p) => ({ path: `/blog/${p.slug}`, title: p.frontmatter.title, kicker: "Blog" })),
        ...algorithms.map((p) => atlasShareImage(p, "Algorithm")),
        ...models.map((p) => atlasShareImage(p, "Model")),
        ...concepts.map((p) => atlasShareImage(p, "Concept")),
        ...narratives.map((n) => ({ path: `/atlas/narratives/${n.slug}`, title: n.title, kicker: "Narrative" })),
        ...labs.map(({ slug, frontmatter }) => ({
            path: `/labs/${slug}`,
            title: frontmatter.title,
            kicker: `Lab · ${LAB_GROUPS.find((group) => group.id === frontmatter.group)?.label ?? frontmatter.group}`,
        })),
    ];
    const renderShareImage = await createShareImageRenderer();
    for (const image of shareImages) writeDist(shareImagePath(image.path), renderShareImage(image));

    // Generate RSS and Atom feeds
    const feed = new Feed({
        title: SITE_NAME,
        description: DEFAULT_DESCRIPTION,
        id: SITE_URL,
        link: SITE_URL,
        language: "en",
        copyright: `© ${new Date().getFullYear()} ${SITE_NAME}`,
        feedLinks: {
            rss2: `${SITE_URL}/rss.xml`,
            atom: `${SITE_URL}/atom.xml`,
        },
    });
    const feedEntries = [
        ...posts.map((post) => ({ kind: "blog" as const, ...post })),
        ...algorithms.map((page) => ({ kind: "algorithm" as const, ...page })),
        ...demos.map((demo) => ({ kind: "demo" as const, ...demo })),
        ...models.map((model) => ({ kind: "model" as const, ...model })),
        ...concepts.map((page) => ({ kind: "concept" as const, ...page })),
    ].sort(comparePublicationDateDesc);

    for (const entry of feedEntries) {
        const path =
            entry.kind === "blog"
                ? `/blog/${entry.slug}`
                : entry.kind === "demo"
                  ? `/demos/${entry.slug}`
                  : `/atlas/${entry.slug}`;
        const { frontmatter } = entry;
        feed.addItem({
            title: formatFeedTitle(entry.kind, frontmatter.title),
            id: `${SITE_URL}${path}`,
            link: `${SITE_URL}${path}`,
            description: frontmatter.summary,
            date: new Date(frontmatter.date),
            ...(frontmatter.author ? { author: [{ name: frontmatter.author }] } : {}),
            ...(frontmatter.coverImage && { image: absoluteUrl(frontmatter.coverImage) }),
        });
    }
    writeDist("rss.xml", feed.rss2());
    writeDist("atom.xml", feed.atom1());

    // Copy content images to dist
    const contentImagesDir = join(import.meta.dir, "..", "content", "images");
    if (existsSync(contentImagesDir)) {
        const destDir = join(DIST, "content", "images");
        mkdirSync(destDir, { recursive: true });
        cpSync(contentImagesDir, destDir, { recursive: true });
        console.log(`postbuild: copied content/images/ → dist/content/images/`);
    }

    console.log(
        `postbuild: ${paths.length + runPaths.length} static page(s), ${shareImages.length} share image(s), sitemap.xml and feeds generated in dist/`,
    );
}

main().catch((err) => {
    console.error("postbuild failed:", err);
    process.exit(1);
});

// Validation guard: ensure no unpublished docs paths leaked into the public build.
// docs/research/ is the unpublished reasoning substrate; docs/atlas-vault/ is the
// generated Obsidian projection. Both are committed to GitHub but must never
// appear in dist/.
import { execSync } from "node:child_process";

const distDir = join(import.meta.dir, "..", "dist");
try {
    const result = execSync(`grep -rlE "docs/(research|atlas-vault)/" ${distDir} || true`, {
        encoding: "utf-8",
    }).trim();
    if (result) {
        throw new Error(`Public build leaks unpublished-docs paths: ${result.split("\n").join(", ")}`);
    }
} catch (err) {
    if (err instanceof Error && err.message.startsWith("Public build leaks")) throw err;
    // grep returned non-zero with no matches — that is the success path
}
