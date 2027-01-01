import { Link, useSearchParams } from "react-router";
import { ButtonLink } from "@vitavision/ui";
import { atlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import { familyHref, keepHidden } from "../../../lib/atlas/graphLinks.ts";

/** From a page to its family, with the page selected there. */
export function FamilyLink({ slug }: { slug: string }) {
    const [params] = useSearchParams();
    const family = atlasFamilyMap().familyOf(slug);
    if (!family) return null;
    return (
        <ButtonLink asChild variant="ghost" size="sm" className="shrink-0 pointer-coarse:h-10">
            <Link to={keepHidden(familyHref(family.id, slug), params)}>{family.label}</Link>
        </ButtonLink>
    );
}
