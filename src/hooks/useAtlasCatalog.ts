import { useMemo } from "react";
import { algorithmPages, modelPages, conceptPages } from "../generated/content-index.ts";
import {
    filterAlgorithms,
    filterModels,
    filterConcepts,
    computeFacets,
    type AlgorithmsFilters,
    type FacetCounts,
} from "../lib/atlas/atlasFilters.ts";
import { computeUnifiedGroups, type CatalogGroup, type UnifiedEntry } from "../lib/atlas/unifiedGroups.ts";
import { searchSlugs } from "../lib/atlas/searchClient.ts";
import { selectRecentlyAdded } from "../lib/atlas/recency.ts";

export interface UseAtlasCatalogReturn {
    facets: FacetCounts;
    unifiedGroups: CatalogGroup[];
    recentEntries: UnifiedEntry[];
    /** True when no filter is active (kind=all, empty query/tags/problem) and there's something recent to show. */
    showRecentlyAdded: boolean;
}

/**
 * Derived catalog data for the Atlas grid/list views: MiniSearch-matched
 * slugs, faceted counts, filtered+grouped results, and the "recently added"
 * strip. Pure derivation over `algorithmPages`/`modelPages`/`conceptPages`
 * (generated content index) plus the current filter state — no view-specific
 * (desktop/mobile) branching.
 */
export default function useAtlasCatalog(filters: AlgorithmsFilters): UseAtlasCatalogReturn {
    // ── MiniSearch: derive slug set from query (client-side only) ───────────
    const searchMatchedSlugs = useMemo<Set<string> | null>(() => searchSlugs(filters.query), [filters.query]);

    const recentEntries = useMemo<UnifiedEntry[]>(
        () =>
            selectRecentlyAdded<UnifiedEntry>([
                ...algorithmPages.map((e) => ({
                    kind: "algorithm" as const,
                    slug: e.slug,
                    frontmatter: e.frontmatter,
                })),
                ...modelPages.map((e) => ({ kind: "model" as const, slug: e.slug, frontmatter: e.frontmatter })),
                ...conceptPages.map((e) => ({ kind: "concept" as const, slug: e.slug, frontmatter: e.frontmatter })),
            ]),
        [],
    );

    const showRecentlyAdded =
        filters.kind === "all" &&
        filters.query.trim() === "" &&
        filters.tags.length === 0 &&
        filters.problem === "all" &&
        recentEntries.length > 0;

    const facets = useMemo(
        () => computeFacets(algorithmPages, modelPages, conceptPages, filters, searchMatchedSlugs),
        [filters, searchMatchedSlugs],
    );

    const filteredAlgorithms = useMemo(
        () => filterAlgorithms(algorithmPages, filters, searchMatchedSlugs),
        [filters, searchMatchedSlugs],
    );
    const filteredModels = useMemo(
        () => filterModels(modelPages, filters, searchMatchedSlugs),
        [filters, searchMatchedSlugs],
    );
    const filteredConcepts = useMemo(
        () => filterConcepts(conceptPages, filters, searchMatchedSlugs),
        [filters, searchMatchedSlugs],
    );

    // ── Unified grouped results ──────────────────────────────────────────────
    const unifiedGroups = useMemo(
        () => computeUnifiedGroups(filteredAlgorithms, filteredModels, filteredConcepts, filters.kind),
        [filteredAlgorithms, filteredModels, filteredConcepts, filters.kind],
    );

    return { facets, unifiedGroups, recentEntries, showRecentlyAdded };
}
