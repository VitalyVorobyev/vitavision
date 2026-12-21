// MapLink — from the focused graph back to the domain map, with the focused page's domain selected.

import { Link } from "react-router";
import { Map as MapIcon } from "lucide-react";
import { ButtonLink, cn } from "@vitavision/ui";
import { mapHref } from "../../../lib/atlas/graphLinks.ts";

export function MapLink({ slug, className }: { slug: string; className?: string }) {
    return (
        <ButtonLink
            asChild
            variant="ghost"
            size="sm"
            icon={<MapIcon />}
            className={cn("pointer-coarse:h-10", className)}
        >
            <Link to={mapHref(slug)}>Map</Link>
        </ButtonLink>
    );
}
