import { Badge } from "@vitavision/ui";
import type { LabFrontmatter } from "../../lib/content/schema.ts";
import { languageLabel } from "../../lib/content/labGroups.ts";

/** Where the lab runs (here, in its own demo, or only documented), then the languages it ships in. */
export default function LabBadges({ lab }: { lab: Pick<LabFrontmatter, "mode" | "languages" | "links"> }) {
    return (
        <ul className="flex flex-wrap items-center gap-1.5" aria-label="Lab details">
            <li>
                <Badge tone={lab.mode === "native" ? "info" : "neutral"}>
                    {lab.mode === "native" ? "Runs here" : lab.links.demo ? "External demo" : "Docs"}
                </Badge>
            </li>
            {lab.languages.map((language) => (
                <li key={language}>
                    <Badge>{languageLabel(language)}</Badge>
                </li>
            ))}
        </ul>
    );
}
