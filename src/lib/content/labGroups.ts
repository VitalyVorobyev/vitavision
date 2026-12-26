import type { LabGroup, LabIndexEntry } from "./schema.ts";

/** Hub sections in display order, with the heading each one is shown under. */
export const LAB_GROUPS: readonly { id: LabGroup; label: string }[] = [
    { id: "detection-targets", label: "Detection & targets" },
    { id: "calibration", label: "Calibration" },
    { id: "metrology-matching", label: "Metrology & matching" },
    { id: "guidance-optics", label: "Guidance & optics" },
    { id: "cameras", label: "Cameras" },
    { id: "tooling", label: "Tooling" },
];

/** Each group's accent on the ecosystem map, from the editorial inks: an SVG fill and a CSS background. */
export const LAB_GROUP_ACCENT: Readonly<Record<LabGroup, { fill: string; bg: string }>> = {
    "detection-targets": { fill: "fill-ink-blue", bg: "bg-ink-blue" },
    calibration: { fill: "fill-ink-green", bg: "bg-ink-green" },
    "metrology-matching": { fill: "fill-ink-amber", bg: "bg-ink-amber" },
    "guidance-optics": { fill: "fill-ink-violet", bg: "bg-ink-violet" },
    cameras: { fill: "fill-ink-slate", bg: "bg-ink-slate" },
    tooling: { fill: "fill-ink-slate", bg: "bg-ink-slate" },
};

const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
    rust: "Rust",
    python: "Python",
    wasm: "WASM",
    typescript: "TypeScript",
    javascript: "JavaScript",
    c: "C",
    cpp: "C++",
};

export function languageLabel(language: string): string {
    return LANGUAGE_LABELS[language] ?? language;
}

/** Labs bucketed by group in hub order, each bucket sorted by `order`; empty groups are left out. */
export function groupLabs(labs: readonly LabIndexEntry[]): { id: LabGroup; label: string; labs: LabIndexEntry[] }[] {
    return LAB_GROUPS.map(({ id, label }) => ({
        id,
        label,
        labs: labs
            .filter((lab) => lab.frontmatter.group === id)
            .sort(
                (a, b) =>
                    a.frontmatter.order - b.frontmatter.order || a.frontmatter.title.localeCompare(b.frontmatter.title),
            ),
    })).filter((group) => group.labs.length > 0);
}

/** Public URL of a lab's cover image (`images/labs/<file>` → `/content/images/labs/<file>`). */
export function labCoverSrc(cover: string): string {
    return `/content/${cover}`;
}

/** Alt text for a lab's cover: says what the screenshot shows. */
export function labCoverAlt(lab: LabIndexEntry["frontmatter"]): string {
    return lab.mode === "native" && lab.algorithms
        ? `${lab.title} running on a sample image in the VitaVision editor`
        : `Screenshot of the ${lab.title} demo`;
}
