import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
import { ButtonLink, IconButton } from "@vitavision/ui";
import { narrativeTrails } from "../../generated/narrative-refs.ts";
import {
    NARRATIVE_PARAM,
    atlasPathInNarrative,
    trailPosition,
    type NarrativeTrailPage,
} from "../../lib/narratives/narrativeTrail.ts";

/** Touch: every control in the strip is at least 40 px. */
const TOUCH_TARGET = "pointer-coarse:h-10 pointer-coarse:min-w-10";

function TrailLink({
    page,
    narrativeSlug,
    dir,
}: {
    page: NarrativeTrailPage;
    narrativeSlug: string;
    dir: "prev" | "next";
}) {
    const arrow = dir === "prev" ? <ArrowLeft aria-hidden="true" /> : <ArrowRight aria-hidden="true" />;
    return (
        <ButtonLink
            asChild
            variant="ghost"
            size="sm"
            className={`min-w-0 max-w-[16rem] no-underline ${TOUCH_TARGET} [&>svg]:size-3.5 [&>svg]:shrink-0`}
        >
            <Link
                to={atlasPathInNarrative(page.slug, narrativeSlug)}
                rel={dir}
                aria-label={`${dir === "prev" ? "Previous" : "Next"}: ${page.title}`}
                data-narrative-strip={dir}
            >
                {dir === "prev" && arrow}
                <span className="hidden truncate sm:inline">{page.title}</span>
                {dir === "next" && arrow}
            </Link>
        </ButtonLink>
    );
}

/**
 * The reading strip of an Atlas page opened from a narrative (`?narrative=<slug>`): the
 * narrative (back to it, at this page's step), the previous and next page on its trail, and a
 * close control that drops the parameter. Renders nothing without a valid parameter for a
 * narrative this page is on.
 */
export default function NarrativeStrip({ slug }: { slug: string }) {
    const [params, setParams] = useSearchParams();
    const position = trailPosition(narrativeTrails, params.get(NARRATIVE_PARAM), slug);
    if (!position) return null;

    const { narrative, backTo, prev, next } = position;
    const close = () =>
        setParams(
            (prevParams) => {
                const nextParams = new URLSearchParams(prevParams);
                nextParams.delete(NARRATIVE_PARAM);
                return nextParams;
            },
            { replace: true },
        );

    return (
        <nav aria-label="Narrative" data-narrative-strip="" className="border-b border-line bg-surface">
            <div className="mx-auto flex h-11 w-full max-w-[1140px] items-center gap-1 px-4 sm:px-8 pointer-coarse:h-12">
                <Link
                    to={backTo}
                    className={`mr-auto inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-fg-muted no-underline transition-colors hover:text-fg ${TOUCH_TARGET}`}
                >
                    <BookOpen size={14} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{narrative.title}</span>
                </Link>
                {prev && <TrailLink page={prev} narrativeSlug={narrative.slug} dir="prev" />}
                {next && <TrailLink page={next} narrativeSlug={narrative.slug} dir="next" />}
                <IconButton label="Close" icon={<X />} size="sm" onClick={close} className={TOUCH_TARGET} />
            </div>
        </nav>
    );
}
