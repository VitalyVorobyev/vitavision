import { Link } from "react-router";
import { contentGraph } from "../../generated/content-graph.ts";
import { firstSentence } from "../../lib/atlas/paperView.ts";
import { LINK_FOCUS } from "../scholarly/Register.tsx";

/** A card per page whose primary source is the paper: its title and the first sentence of its summary. */
export default function PrimaryPageCards({ slugs }: { slugs: string[] }) {
    const nodes = slugs.flatMap((slug) => {
        const node = contentGraph.nodes[slug];
        return node && !node.draft ? [node] : [];
    });
    if (nodes.length === 0) return null;
    return (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
            {nodes.map((node) => (
                <li key={node.slug} className="min-w-0">
                    <Link
                        to={node.path}
                        className={`flex h-full flex-col gap-1 rounded-panel border border-line bg-surface p-4 no-underline transition-colors hover:border-line-strong ${LINK_FOCUS}`}
                    >
                        <span className="text-base font-semibold text-fg">{node.title}</span>
                        {node.summary && (
                            <span className="line-clamp-2 text-sm leading-snug text-fg-muted">
                                {firstSentence(node.summary)}
                            </span>
                        )}
                    </Link>
                </li>
            ))}
        </ul>
    );
}
