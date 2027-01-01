import { Link } from "react-router";
import type { RelatedNarrative } from "../../lib/narratives/relatedNarratives.ts";
import { TEXT_LINK } from "../scholarly/Register.tsx";

/** Target height of a text link on a coarse pointer. */
const TOUCH = "pointer-coarse:inline-flex pointer-coarse:min-h-10 pointer-coarse:items-center";

/** Narratives with the stops each has in common with this one. */
export function RelatedNarratives({ narratives }: { narratives: RelatedNarrative[] }) {
    return (
        <ul className="m-0 flex list-none flex-col p-0">
            {narratives.map(({ slug, title, shared }) => (
                <li key={slug} className="flex flex-col gap-0.5 border-b border-line/60 py-2.5 last:border-0">
                    <div className="flex items-baseline gap-3">
                        <Link to={`/atlas/narratives/${slug}`} className={`font-medium ${TEXT_LINK} ${TOUCH}`}>
                            {title}
                        </Link>
                        <span className="ml-auto shrink-0 font-mono text-xs text-fg-muted">
                            {shared.length} {shared.length === 1 ? "stop" : "stops"}
                        </span>
                    </div>
                    <ul className="m-0 flex list-none flex-wrap gap-x-3 p-0 text-sm">
                        {shared.map((page) => (
                            <li key={page.slug}>
                                <Link to={`/atlas/${page.slug}`} className={`${TEXT_LINK} ${TOUCH} text-fg-muted`}>
                                    {page.title}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </li>
            ))}
        </ul>
    );
}
