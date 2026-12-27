import type { ReactNode } from "react";
import { cn } from "@vitavision/ui";

/** The toolbar's 28 px buttons grow to finger size on touch (its own buttons and the zoom menu). */
export const TOUCH_TOOLBAR =
    "pointer-coarse:[&>button]:min-h-10 pointer-coarse:[&>button]:min-w-10 pointer-coarse:[&>div>button]:h-10";

export interface Reading {
    term: string;
    value: ReactNode;
    /** Left out on a narrow stage, where the line would cover the target. */
    wideOnly?: boolean;
}

/** The stage's corner line of figures, in the look of stage2d's `StageReadout`. */
export function Readings({ items }: { items: readonly Reading[] }) {
    return (
        <dl className="flex gap-x-3 rounded-control bg-black/75 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap text-white tabular-nums">
            {items.map(({ term, value, wideOnly }) => (
                <div key={term} className={cn("flex gap-x-1.5", wideOnly && "@max-[30rem]/stage:hidden")}>
                    <dt className="text-white/70">{term}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    );
}
