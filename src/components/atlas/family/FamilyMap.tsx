// FamilyMap — the opening view of the Atlas graph: every method family, in the region of its
// domain, with the strongest links between families. Wide screens get the map, narrow ones the
// families listed by domain (the map's names would be unreadable). A family opens its own view;
// `?domain=` picks out one domain's families.

import { Link, useSearchParams } from "react-router";
import { X } from "lucide-react";
import { ButtonLink } from "@vitavision/ui";
import { atlasFamilyMap, type AtlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import { domainLabel } from "../../../lib/atlas/domainOptions.ts";
import type { FamilyCluster } from "../../../lib/atlas/familyMap.ts";
import { mapHref } from "../../../lib/atlas/graphLinks.ts";
import { ConnectLink } from "../graph/ConnectLink.tsx";
import { GraphBar } from "../graph/GraphBar.tsx";
import { useEmphasis } from "../graph/useEmphasis.ts";
import { FamilyMapList } from "./FamilyMapList.tsx";
import { FamilyMapSvg } from "./FamilyMapSvg.tsx";
import { countLabel, kindCounts } from "./counts.ts";

/** What the map says about the family or domain picked out, or about the whole Atlas. */
function Readout({
    map,
    family,
    domain,
}: {
    map: AtlasFamilyMap;
    family: FamilyCluster | null;
    domain: string | null;
}) {
    const members = map.data.families.filter((f) => domain === null || f.domain === domain);
    const pages = members.reduce((sum, f) => sum + f.total, 0);
    const name = family?.label ?? (domain === null ? null : domainLabel(domain));
    const counts = family
        ? [countLabel(family.total, "page"), ...kindCounts(family)]
        : [countLabel(members.length, "family"), countLabel(pages, "page")];
    return (
        <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-3 text-[13px]">
            {name && <span className="font-semibold text-fg">{name}</span>}
            <span className="font-mono text-[12px] text-fg-muted">{counts.join(" · ")}</span>
        </p>
    );
}

export default function FamilyMap({ wide }: { wide: boolean }) {
    const map = atlasFamilyMap();
    const [params] = useSearchParams();
    const emphasis = useEmphasis();
    const asked = params.get("domain");
    const domain = map.data.families.some((f) => f.domain === asked) ? asked : null;

    if (!wide) {
        return (
            <nav aria-label="Families">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <Readout map={map} family={null} domain={null} />
                    <ConnectLink kind="pages" size="sm" />
                </div>
                <FamilyMapList map={map} domain={domain} />
            </nav>
        );
    }

    return (
        <div className="flex flex-col">
            <GraphBar>
                <Readout map={map} family={map.family(emphasis.active)} domain={domain} />
                {domain !== null && (
                    <ButtonLink asChild variant="ghost" size="sm" icon={<X />}>
                        <Link to={mapHref} replace>
                            All domains
                        </Link>
                    </ButtonLink>
                )}
            </GraphBar>
            <nav aria-label="Family map">
                <FamilyMapSvg map={map} domain={domain} emphasis={emphasis} />
            </nav>
        </div>
    );
}
