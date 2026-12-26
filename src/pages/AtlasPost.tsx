import { useParams, Link } from "react-router";
import { algorithmPages, modelPages, conceptPages } from "../generated/content-index.ts";
import { algorithmHtmlLoaders } from "../generated/algorithm-loaders.ts";
import { modelHtmlLoaders } from "../generated/model-loaders.ts";
import { conceptHtmlLoaders } from "../generated/concept-loaders.ts";
import { buildAlgorithmJsonLd, buildConceptJsonLd, buildModelJsonLd } from "../lib/content/publication.ts";
import type { ModelFrontmatterSerialized } from "../lib/content/schema.ts";
import { CALIBRATE_ATLAS_PAGES, CALIBRATE_PATH, CALIBRATE_TITLE } from "../lib/calibrateLink.ts";
import { buildEditorLink } from "../lib/editorLink.ts";
import QualityBadge from "../components/atlas/QualityBadge.tsx";
import ImplementationsList from "../components/atlas/ImplementationsList.tsx";
import AtlasPageShell from "./AtlasPageShell.tsx";
import NotFound from "./NotFound.tsx";

/** Quality, "no public impl", architecture, params and FLOPs chips of a model page. */
function ModelBadges({ frontmatter }: { frontmatter: ModelFrontmatterSerialized }) {
    return (
        <>
            <QualityBadge {...(frontmatter.quality !== undefined && { quality: frontmatter.quality })} />
            {frontmatter.noPublicImpl && (
                <span className="inline-flex items-center rounded border border-ink-amber/40 px-2 py-0.5 text-sm font-mono uppercase tracking-wider text-ink-amber">
                    no public impl
                </span>
            )}
            {frontmatter.arch_family && (
                <span className="inline-flex items-center rounded border border-line px-2 py-0.5 text-[10.5px] font-mono text-fg-muted">
                    {frontmatter.arch_family}
                </span>
            )}
            {frontmatter.params && (
                <span className="inline-flex items-center rounded border border-line px-2 py-0.5 text-[10.5px] font-mono text-fg-muted">
                    {frontmatter.params}
                </span>
            )}
            {frontmatter.flops && (
                <span className="inline-flex items-center rounded border border-line px-2 py-0.5 text-[10.5px] font-mono text-fg-muted">
                    {frontmatter.flops}
                </span>
            )}
        </>
    );
}

/** The way from an article to a tool that runs what it describes. */
function ToolLink({ to, children }: { to: string; children: string }) {
    return (
        <div className="mt-10">
            <Link
                to={to}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-control bg-signal text-signal-fg hover:bg-signal/90 transition-colors text-sm font-medium"
            >
                {children} →
            </Link>
        </div>
    );
}

/**
 * Resolves a `/atlas/<slug>` URL to its page and renders it in the shared Atlas page shell. The
 * atlas slug namespace is global (CLAUDE.md §"Single global slug namespace"), so a slug lives in
 * exactly one of the three indices.
 *
 * Lookup order: algorithm → model → concept. NotFound when none match.
 */
export default function AtlasPost() {
    const { slug } = useParams<{ slug: string }>();
    if (!slug) return <NotFound />;
    const calibrateLink = CALIBRATE_ATLAS_PAGES.has(slug) && <ToolLink to={CALIBRATE_PATH}>{CALIBRATE_TITLE}</ToolLink>;

    const algorithm = algorithmPages.find((p) => p.slug === slug);
    if (algorithm) {
        const fm = algorithm.frontmatter;
        return (
            <AtlasPageShell
                kind="algorithm"
                page={algorithm}
                loaders={algorithmHtmlLoaders}
                buildJsonLd={buildAlgorithmJsonLd}
                backTo="/atlas"
                badges={fm.quality ? <QualityBadge quality={fm.quality} /> : undefined}
                afterArticle={
                    fm.editorAlgorithmId ? (
                        <ToolLink to={buildEditorLink(fm.editorAlgorithmId, undefined, fm.editorPreset)}>
                            Try in the editor
                        </ToolLink>
                    ) : (
                        calibrateLink
                    )
                }
            />
        );
    }

    const model = modelPages.find((p) => p.slug === slug);
    if (model) {
        const fm = model.frontmatter;
        const hasBadges = Boolean(fm.quality || fm.noPublicImpl || fm.arch_family || fm.params || fm.flops);
        return (
            <AtlasPageShell
                kind="model"
                page={model}
                loaders={modelHtmlLoaders}
                buildJsonLd={buildModelJsonLd}
                backTo="/atlas?kind=model"
                badges={hasBadges ? <ModelBadges frontmatter={fm} /> : undefined}
                beforeArticle={
                    fm.implementations &&
                    fm.implementations.length >= 1 && <ImplementationsList implementations={fm.implementations} />
                }
            />
        );
    }

    const concept = conceptPages.find((p) => p.slug === slug);
    if (concept) {
        const fm = concept.frontmatter;
        return (
            <AtlasPageShell
                kind="concept"
                page={concept}
                loaders={conceptHtmlLoaders}
                buildJsonLd={buildConceptJsonLd}
                backTo="/atlas"
                badges={fm.quality ? <QualityBadge quality={fm.quality} /> : undefined}
                afterArticle={calibrateLink}
            />
        );
    }

    return <NotFound />;
}
