// FamilyMapList — the families listed by domain: the family map on narrow screens.

import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { cn, focusRing } from "@vitavision/ui";
import type { AtlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import { domainLabel, orderDomains } from "../../../lib/atlas/domainOptions.ts";
import { familyHref } from "../../../lib/atlas/graphLinks.ts";
import { countLabel } from "./counts.ts";

/** `domain`: the one the URL asks for, brought into view. */
export function FamilyMapList({ map, domain }: { map: AtlasFamilyMap; domain: string | null }) {
    const asked = useRef<HTMLElement>(null);
    useEffect(() => {
        asked.current?.scrollIntoView?.({ block: "start" });
    }, [domain]);

    return (
        <div className="flex flex-col gap-5">
            {orderDomains(map.data.families.map((f) => f.domain)).map((d) => (
                <section key={d} ref={d === domain ? asked : undefined} className="scroll-mt-20">
                    <h2
                        className={cn("mb-1 text-[13px] font-semibold", d === domain ? "text-signal" : "text-fg-muted")}
                    >
                        {domainLabel(d)}
                    </h2>
                    <ul className="m-0 list-none divide-y divide-line rounded-panel border border-line bg-surface p-0">
                        {map.data.families
                            .filter((f) => f.domain === d)
                            .map((family) => (
                                <li key={family.id}>
                                    <Link
                                        to={familyHref(family.id)}
                                        aria-label={`${family.label}, ${countLabel(family.total, "page")}`}
                                        className={cn(
                                            "flex min-h-11 items-center gap-3 rounded-panel px-3 py-2 text-[14px] text-fg no-underline hover:bg-raised",
                                            focusRing,
                                        )}
                                    >
                                        <span className="min-w-0 flex-1">{family.label}</span>
                                        <span className="font-mono text-[12px] tabular-nums text-fg-muted">
                                            {family.total}
                                        </span>
                                        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-fg-muted" />
                                    </Link>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
