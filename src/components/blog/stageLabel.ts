import type { BlogFrontmatterSerialized } from "../../lib/content/schema.ts";

/** How far a blog draft is, for display. A draft without a `stage` counts as written. */
export function stageLabel({ stage }: Pick<BlogFrontmatterSerialized, "stage">): "Outline" | "Draft" {
    return stage === "outline" ? "Outline" : "Draft";
}
