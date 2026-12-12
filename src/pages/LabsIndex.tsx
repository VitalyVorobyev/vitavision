import { useMemo } from "react";
import { demoPages, labPages } from "../generated/content-index.ts";
import SeoHead from "../components/seo/SeoHead.tsx";
import LabCard from "../components/labs/LabCard.tsx";
import DemoCard from "../components/demos/DemoCard.tsx";
import { groupLabs } from "../lib/content/labGroups.ts";
import { useIsAdmin } from "../lib/auth/useIsAdmin.ts";

const sectionHeading = "text-sm font-semibold uppercase tracking-wider text-fg-muted";

export default function LabsIndex() {
    const isAdmin = useIsAdmin();
    const groups = useMemo(() => groupLabs(labPages.filter((lab) => isAdmin || !lab.frontmatter.draft)), [isAdmin]);
    const explainers = demoPages.filter((demo) => isAdmin || !demo.frontmatter.draft);

    return (
        <div className="max-w-screen-xl mx-auto py-16 px-4 lg:px-8 space-y-12 animate-in fade-in">
            <SeoHead
                title="Labs"
                description="Open-source computer vision libraries, each with a page and a live demo: detection, calibration, metrology, guidance and cameras."
            />
            <header className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight">Labs</h1>
                <p className="max-w-[68ch] text-lg text-fg-muted">
                    The open-source libraries behind this site. Those marked &ldquo;Runs here&rdquo; open in the editor
                    with a sample image loaded; the others link to the library&rsquo;s own demo or book.
                </p>
            </header>

            {groups.map((group) => (
                <section key={group.id} aria-labelledby={`labs-${group.id}`} className="space-y-4">
                    <h2 id={`labs-${group.id}`} className={sectionHeading}>
                        {group.label}
                    </h2>
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {group.labs.map((lab) => (
                            <LabCard key={lab.slug} lab={lab} />
                        ))}
                    </div>
                </section>
            ))}

            {explainers.length > 0 && (
                <section aria-labelledby="labs-explainers" className="space-y-4">
                    <h2 id="labs-explainers" className={sectionHeading}>
                        Explainers
                    </h2>
                    <p className="max-w-[68ch] text-fg-muted">Interactive figures that show how a method behaves.</p>
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {explainers.map((demo) => (
                            <DemoCard key={demo.slug} slug={demo.slug} frontmatter={demo.frontmatter} />
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
