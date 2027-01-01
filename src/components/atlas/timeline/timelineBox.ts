import { cn } from "@vitavision/ui";

/** How a box or a line stands to the picked-out box: itself, joined to it, neither, or none picked. */
export type TimelineStatus = "active" | "near" | "off" | "idle";

/** The box of a node, by status; the element itself (link or button) is the caller's. */
export function timelineBoxClass(status: TimelineStatus, emphatic = false): string {
    return cn(
        "flex items-center overflow-hidden rounded-control border bg-surface px-2.5 text-left text-[12.5px] leading-[1.25] no-underline transition-colors",
        status === "off" ? "border-line text-fg-subtle" : "border-line-strong text-fg",
        status === "near" && "border-fg-muted",
        (status === "active" || emphatic) && "border-signal bg-raised",
        status === "active" && "ring-1 ring-signal",
        emphatic && "font-semibold",
        "hover:border-signal",
    );
}
