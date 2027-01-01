// GraphBar — the strip above a graph view: where the reader is on the left, the page finder and
// the way to the connections on the right.

import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Map as MapIcon } from "lucide-react";
import { ButtonLink } from "@vitavision/ui";
import { focusHref, keepHidden, mapHref } from "../../../lib/atlas/graphLinks.ts";
import { ConnectLink, type ConnectLinkProps } from "./ConnectLink.tsx";
import { NodeFinder } from "./NodeFinder.tsx";
import { nodeFinderSearch } from "./nodeFinderSearch.tsx";

/** Back to the family map. */
export function MapLink() {
    return (
        <ButtonLink asChild variant="ghost" size="sm" icon={<MapIcon />} className="-ml-2 shrink-0 pointer-coarse:h-10">
            <Link to={mapHref}>Map</Link>
        </ButtonLink>
    );
}

export interface GraphBarProps {
    children: ReactNode;
    /** The page a connection would start from. */
    connectFrom?: ConnectLinkProps["from"];
    /** What the finder does with the page picked; by default it opens the page's neighbourhood. */
    onFind?: (slug: string) => void;
}

export function GraphBar({ children, connectFrom, onFind }: GraphBarProps) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const find = onFind ?? ((slug: string) => void navigate(keepHidden(focusHref(slug), params)));
    return (
        <div className="flex min-h-12 shrink-0 items-center gap-3 border-y border-line bg-surface px-4 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
            <NodeFinder search={nodeFinderSearch} onSelect={find} className="w-52 shrink-0 xl:w-64" />
            <ConnectLink kind="pages" from={connectFrom} size="sm" />
        </div>
    );
}
