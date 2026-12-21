/**
 * content:build orchestration.
 *
 * Loads every content kind (blog, algorithm, demo, model, concept, narrative)
 * from `content/**`, renders markdown to sanitized HTML, serializes frontmatter,
 * resolves cross-content graphs (atlas relations, narratives), and emits
 * everything under `src/generated/**` + `public/*-index.json`. The actual work
 * is split across `scripts/build/**` (render pipeline, serialization,
 * generated-output emission, atlas-entry mapping, build guards) plus the
 * existing `content-graph.ts` / `content-search.ts` / `narrative-build.ts` /
 * `authors-build.ts` modules — this file wires them together in order.
 */
import { join } from "node:path";

import {
    blogFrontmatterSchema,
    algorithmFrontmatterSchema,
    demoFrontmatterSchema,
    labFrontmatterSchema,
    modelFrontmatterSchema,
    conceptFrontmatterSchema,
    narrativeFrontmatterSchema,
} from "../src/lib/content/schema.ts";
import type {
    BlogEntry,
    AlgorithmEntry,
    DemoEntry,
    LabEntry,
    ModelEntry,
    ConceptEntry,
    NarrativeEntry,
    NarrativeFrontmatterSerialized,
    NarrativePageNode,
    NarrativePaperNode,
} from "../src/lib/content/schema.ts";

import { processDirectory, createShikiHighlighter } from "./build/render.ts";
import {
    serializeFilterSort,
    serializeNarrativeFrontmatter,
    byTitleAsc,
    byDateDesc,
    byOrderAsc,
} from "./build/serialize.ts";
import { checkEmptyDivGuard } from "./build/guards.ts";
import { generateOutput, emitPapersIndex } from "./build/emit.ts";
import {
    buildAtlasBySlug,
    buildAtlasGraphEntries,
    buildAtlasSearchEntries,
    buildAtlasAuthorPages,
} from "./build/atlas-entries.ts";
import { makePrimaryYearResolver, makePrimaryDisplayResolver, collectUsedPrimaryIds } from "./build/primary-source.ts";
import { buildScholarlyIndex, emitScholarlyIndex } from "./build/scholarly.ts";
import type {
    ScholarlyPageInput,
    ScholarlyPaperInput,
    ScholarlyNarrativeInput,
    ScholarlyUseInput,
} from "./build/scholarly.ts";

import { buildContentGraph, emitContentGraph } from "./content-graph.ts";
import {
    buildAuthorSearchRecords,
    buildPaperSearchRecords,
    buildSearchRecords,
    emitContentSearch,
} from "./content-search.ts";
import type { SearchEntry } from "./content-search.ts";
import {
    resolveNarrative,
    sliceChapters,
    buildNarrativeRefs,
    buildNarrativeTrails,
    emitNarrativeRefs,
} from "./narrative-build.ts";
import type { PaperLookup } from "./narrative-build.ts";
import { emitAuthorsIndex } from "./authors-build.ts";

import { CONTENT_DIR, GENERATED_DIR, PAPERS_INDEX_PATH } from "./lib/paths.ts";
import { loadIndexEntries, paperRefRecords, paperCites } from "./lib/papers-index.ts";
import type { PaperRefRecord } from "./lib/papers-index.ts";
import { algoSlug, modelSlug, conceptSlug, narrativeSlug, demoSlug, labSlug, blogSlug } from "./lib/content-kinds.ts";

/** Loads docs/papers/index.yaml once and projects it into both shapes
 *  content-build.ts needs: the display records for papers-index.json, and the
 *  raw `cites:` lists (unresolved ids) for the scholarly index. */
function loadPapersRegistry(): { papers: PaperRefRecord[]; citesById: Map<string, string[]> } {
    const entries = loadIndexEntries(PAPERS_INDEX_PATH, {
        onMissing: () => {
            console.warn("content:build — docs/papers/index.yaml not found; papers-index will be empty");
            return [];
        },
        onNotList: () => {
            console.warn("content:build — docs/papers/index.yaml is not a list; papers-index will be empty");
            return [];
        },
    });
    return { papers: paperRefRecords(entries), citesById: paperCites(entries) };
}

async function main(): Promise<void> {
    const highlighter = await createShikiHighlighter();

    const rawBlogPosts = await processDirectory(
        join(CONTENT_DIR, "blog"),
        blogFrontmatterSchema,
        blogSlug,
        highlighter,
    );

    const includeDrafts = process.env.INCLUDE_DRAFTS === "true";
    const notDev = (e: { frontmatter: { dev?: boolean } }) => !e.frontmatter.dev;

    // Serialize dates, filter drafts, and sort by date descending
    const blogPosts = serializeFilterSort<BlogEntry>(rawBlogPosts, includeDrafts, byDateDesc);

    const rawAlgorithmPages = await processDirectory(
        join(CONTENT_DIR, "algorithms"),
        algorithmFrontmatterSchema,
        algoSlug,
        highlighter,
    );

    // algorithmPages: routable set (used for per-slug HTML loaders). Dev pages stay here.
    const algorithmPages = serializeFilterSort<AlgorithmEntry>(rawAlgorithmPages, includeDrafts, byTitleAsc);
    // algorithmPublished: published index/graph/search set — excludes dev: true pages.
    const algorithmPublished = algorithmPages.filter(notDev);

    const rawDemoPages = await processDirectory(
        join(CONTENT_DIR, "demos"),
        demoFrontmatterSchema,
        demoSlug,
        highlighter,
    );
    const demoPages = serializeFilterSort<DemoEntry>(rawDemoPages, includeDrafts, byTitleAsc);

    const rawLabPages = await processDirectory(join(CONTENT_DIR, "labs"), labFrontmatterSchema, labSlug, highlighter);
    const labPages = serializeFilterSort<LabEntry>(rawLabPages, includeDrafts, byOrderAsc);

    const rawModelPages = await processDirectory(
        join(CONTENT_DIR, "models"),
        modelFrontmatterSchema,
        modelSlug,
        highlighter,
    );
    const modelPages = serializeFilterSort<ModelEntry>(rawModelPages, includeDrafts, byTitleAsc);
    const modelPublished = modelPages.filter(notDev);

    const rawConceptPages = await processDirectory(
        join(CONTENT_DIR, "concepts"),
        conceptFrontmatterSchema,
        conceptSlug,
        highlighter,
    );
    const conceptPages = serializeFilterSort<ConceptEntry>(rawConceptPages, includeDrafts, byTitleAsc);
    const conceptPublished = conceptPages.filter(notDev);

    const rawNarrativePages = await processDirectory(
        join(CONTENT_DIR, "narratives"),
        narrativeFrontmatterSchema,
        narrativeSlug,
        highlighter,
    );

    // Serialize + draft-filter now; graph resolution (page/paper lookups, the
    // generated timeline lens) happens below once atlas years are known.
    const narrativeFrontmatters = rawNarrativePages
        .map((e) => ({
            slug: e.slug,
            html: e.html,
            frontmatter: serializeNarrativeFrontmatter<NarrativeFrontmatterSerialized>(
                e.frontmatter as Record<string, unknown>,
            ),
        }))
        .filter((e) => includeDrafts || !e.frontmatter.draft)
        .sort(byTitleAsc);

    // Load papers once, early, so we can derive `year` before emitting the index.
    const { papers, citesById } = loadPapersRegistry();
    const papersById = new Map(papers.map((p) => [p.id, p]));
    const resolvePrimaryYear = makePrimaryYearResolver(papersById);
    for (const e of [...algorithmPages, ...modelPages, ...conceptPages]) {
        const y = resolvePrimaryYear(e.frontmatter as { sources?: { primary?: string } });
        if (y !== undefined) (e.frontmatter as { year?: number }).year = y;
    }

    // Resolve narrative graphs now that atlas page years are known. Uses the
    // full (draft-inclusive under INCLUDE_DRAFTS=true) algorithm/model/concept
    // sets so a narrative can reference any page; validate-content.ts is the
    // gate that rejects a `page` node pointing at an unpublished/draft slug.
    const atlasBySlug = buildAtlasBySlug(algorithmPages, modelPages, conceptPages);
    const narrativePapersById = new Map<string, PaperLookup>(
        papers.map((p) => [p.id, { id: p.id, title: p.title, authors: p.authors, year: p.year, url: p.url }]),
    );

    const narrativePages: NarrativeEntry[] = narrativeFrontmatters.map((e) => {
        const chapters = sliceChapters(e.html);
        const narrative = resolveNarrative(e.frontmatter, atlasBySlug, narrativePapersById);
        return { slug: e.slug, frontmatter: e.frontmatter, html: e.html, chapters, narrative };
    });

    checkEmptyDivGuard([
        ...rawBlogPosts,
        ...rawAlgorithmPages,
        ...rawDemoPages,
        ...rawLabPages,
        ...rawModelPages,
        ...rawConceptPages,
        ...rawNarrativePages,
    ]);

    // Build content graph from all non-draft, non-dev entries.
    // dev:true pages are excluded from relationship edges and slug lookups so
    // they do not appear in navigation. They remain routable via direct URL.
    const graphEntries = buildAtlasGraphEntries(algorithmPublished, modelPublished, conceptPublished);
    const contentGraph = buildContentGraph(graphEntries);

    // Validate before writing anything: a failing build must not leave a
    // half-updated src/generated/ behind.
    const { validateContent } = await import("./validate-content.ts");
    const validationErrors = await validateContent({
        includeDrafts,
        publishedGraph: contentGraph,
    });

    if (validationErrors.length > 0) {
        for (const err of validationErrors) {
            console.error(`  ERROR ${err}`);
        }
        throw new Error(`content:validate failed with ${validationErrors.length} error(s)`);
    }

    generateOutput({
        blogPosts,
        algorithmPages,
        demoPages,
        labPages,
        modelPages,
        conceptPages,
        algorithmPublished,
        modelPublished,
        conceptPublished,
        narrativePages,
    });

    // Draft narratives are excluded from every downstream reverse index (refs,
    // search): unlike atlas pages, narratives are not content-graph nodes, so
    // those consumers have no downstream draft flag to filter on themselves.
    const publishedNarratives = narrativePages.filter((e) => e.frontmatter.draft !== true);

    // Reverse index: which narratives reference a given atlas page. Small
    // standalone module — not part of content-graph.ts (narratives are
    // deliberately not content-graph nodes).
    emitNarrativeRefs(
        buildNarrativeRefs(
            publishedNarratives.map((e) => ({ slug: e.slug, title: e.frontmatter.title, narrative: e.narrative })),
        ),
        buildNarrativeTrails(
            publishedNarratives.map((e) => ({
                slug: e.slug,
                title: e.frontmatter.title,
                narrative: e.narrative,
                steps: e.frontmatter.steps,
            })),
        ),
        GENERATED_DIR,
    );

    // Emit a typed lookup for paper IDs referenced by `sources.primary`.
    // Source-strip rendering (Atlas page redesign) reads this on the client.
    const usedPrimaryIds = collectUsedPrimaryIds([algorithmPublished, modelPublished, conceptPublished]);
    emitPapersIndex(papers, usedPrimaryIds);

    // Emit the authors index: author metadata (once docs/papers/authors.yaml
    // exists) plus a reverse lookup of which published atlas pages cite a
    // given paper. Empty inputs (no authors.yaml, no authorIds yet) produce
    // an empty-but-valid index — see scripts/authors-build.ts.
    const authorsIndex = emitAuthorsIndex(buildAtlasAuthorPages(algorithmPublished, modelPublished, conceptPublished));
    const resolvePrimary = makePrimaryDisplayResolver(papersById);

    // Emit the scholarly index: derived people/papers/narratives relationships
    // consumed lazily by the paper page, author page, and People/Papers Atlas
    // views. Pure builder over published-only inputs — see scripts/build/scholarly.ts.
    const toScholarlyPageInput = (
        entries: {
            slug: string;
            frontmatter: {
                title: string;
                domain?: string;
                sources?: { primary?: string; references?: string[] };
                relatedPosts?: string[];
                relatedDemos?: string[];
            };
        }[],
        kind: "algorithm" | "model" | "concept",
    ): ScholarlyPageInput[] =>
        entries.map((e) => ({
            slug: e.slug,
            title: e.frontmatter.title,
            kind,
            domain: e.frontmatter.domain,
            sources: e.frontmatter.sources,
            relatedPosts: e.frontmatter.relatedPosts,
            relatedDemos: e.frontmatter.relatedDemos,
        }));

    const scholarlyPages: ScholarlyPageInput[] = [
        ...toScholarlyPageInput(algorithmPublished, "algorithm"),
        ...toScholarlyPageInput(modelPublished, "model"),
        ...toScholarlyPageInput(conceptPublished, "concept"),
    ];
    const scholarlyPapers: ScholarlyPaperInput[] = papers.map((p) => ({
        id: p.id,
        year: p.year,
        cites: citesById.get(p.id) ?? [],
    }));
    const scholarlyNarratives: ScholarlyNarrativeInput[] = publishedNarratives.map((e) => ({
        slug: e.slug,
        title: e.frontmatter.title,
        pageSlugs: e.narrative.nodes.filter((n): n is NarrativePageNode => n.kind === "page").map((n) => n.slug),
        paperIds: e.narrative.nodes.filter((n): n is NarrativePaperNode => n.kind === "paper").map((n) => n.paperId),
    }));
    // Labs, posts and demos naming Atlas pages; drafts are left out even under INCLUDE_DRAFTS,
    // since a paper page links to them.
    const published = (e: { frontmatter: { draft?: boolean } }) => e.frontmatter.draft !== true;
    const scholarlyUses: ScholarlyUseInput[] = [
        ...labPages.filter(published).map((e) => ({
            kind: "lab" as const,
            slug: e.slug,
            title: e.frontmatter.title,
            pages: e.frontmatter.relatedAtlas ?? [],
        })),
        ...blogPosts.filter(published).map((e) => ({
            kind: "post" as const,
            slug: e.slug,
            title: e.frontmatter.title,
            pages: e.frontmatter.relatedAlgorithms ?? [],
        })),
        ...demoPages.filter(published).map((e) => ({
            kind: "demo" as const,
            slug: e.slug,
            title: e.frontmatter.title,
            pages: e.frontmatter.relatedAlgorithms ?? [],
        })),
    ];
    emitScholarlyIndex(
        buildScholarlyIndex({
            pages: scholarlyPages,
            papers: scholarlyPapers,
            authorsIndex,
            narratives: scholarlyNarratives,
            uses: scholarlyUses,
        }),
    );

    emitContentGraph(contentGraph, GENERATED_DIR);

    // Build search records from all non-draft, non-dev entries.
    const searchEntries: SearchEntry[] = [
        ...buildAtlasSearchEntries(algorithmPublished, modelPublished, conceptPublished, resolvePrimary),
        ...publishedNarratives.map((e) => ({
            slug: e.slug,
            type: "narrative" as const,
            title: e.frontmatter.title,
            summary: e.frontmatter.summary,
            tags: e.frontmatter.tags,
            html: e.html,
        })),
    ];

    // Author register records live in the same index so a surname query can
    // resolve to the person's page, not only to the pages citing their work.
    // `authorsIndex.authors` is already alias-resolved (see buildAuthorsIndex
    // in authors-build.ts) — a merged duplicate identity's id is never a key
    // here, only its canonical id is — so no extra filtering is needed.
    const authorSearchRecords = buildAuthorSearchRecords(
        Object.entries(authorsIndex.authors).map(([id, ref]) => ({
            id,
            name: ref.name,
            papers: ref.papers,
        })),
    );
    // Paper register records (kind:paper only — `papers` already excludes
    // repo:/doc: entries via `paperRefRecords`) live in the same index so a
    // paper title/venue/nickname query can resolve straight to /papers/<id>.
    const paperSearchRecords = buildPaperSearchRecords(papers);
    const searchRecords = [...buildSearchRecords(searchEntries), ...authorSearchRecords, ...paperSearchRecords];
    emitContentSearch(searchRecords, GENERATED_DIR);

    console.log(
        `content:build — ${blogPosts.length} blog post(s), ${algorithmPages.length} algorithm page(s), ${demoPages.length} demo page(s), ${labPages.length} lab page(s), ${modelPages.length} model page(s), ${conceptPages.length} concept page(s), ${narrativePages.length} narrative(s) → ${GENERATED_DIR}`,
    );

    highlighter.dispose();
}

if (import.meta.main) {
    main().catch((err) => {
        console.error("content:build failed:", err);
        process.exit(1);
    });
}
