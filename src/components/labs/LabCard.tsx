import { Link } from "react-router";
import { cn, focusRing } from "@vitavision/ui";
import type { LabIndexEntry } from "../../lib/content/schema.ts";
import { labCoverAlt, labCoverSrc } from "../../lib/content/labGroups.ts";
import LabBadges from "./LabBadges.tsx";

/** One library on the hub: cover, title, summary, badges. The whole card is the link. */
export default function LabCard({ lab }: { lab: LabIndexEntry }) {
    const { slug, frontmatter: fm } = lab;
    return (
        <div className="group relative flex h-full flex-col overflow-hidden rounded-panel border border-line bg-surface transition-colors hover:border-fg/20">
            {fm.cover && (
                <img
                    src={labCoverSrc(fm.cover)}
                    alt={labCoverAlt(fm)}
                    width={1280}
                    height={800}
                    loading="lazy"
                    className="aspect-[16/10] w-full border-b border-line object-cover"
                />
            )}
            <div className="flex flex-1 flex-col gap-2 p-4">
                <h3 className="text-base font-semibold leading-tight text-fg">
                    <Link
                        to={`/labs/${slug}`}
                        className={cn(
                            "after:absolute after:inset-0 after:content-[''] group-hover:underline",
                            focusRing,
                        )}
                    >
                        {fm.title}
                    </Link>
                </h3>
                <p className="text-sm leading-snug text-fg-muted">{fm.summary}</p>
                <div className="mt-auto pt-2">
                    <LabBadges lab={fm} />
                </div>
            </div>
        </div>
    );
}
