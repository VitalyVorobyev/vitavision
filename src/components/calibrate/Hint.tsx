import type { ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { cn, focusRing, Popover } from "@vitavision/ui";

/** What a term means, on click or tap: ui's `InfoHint` opens on hover and focus only, which a finger has not. */
export default function Hint({ term, children }: { term: string; children: ReactNode }) {
    return (
        <Popover
            aria-label={term}
            className="max-w-64 px-3 py-2 text-xs leading-relaxed outline-none"
            trigger={
                <button
                    type="button"
                    aria-label={`About ${term}`}
                    className={cn(
                        "relative inline-flex rounded-full align-middle text-fg-subtle transition-colors hover:text-fg",
                        // A finger-sized target around the small mark.
                        "after:absolute after:-inset-2.5 after:content-['']",
                        focusRing,
                    )}
                >
                    <HelpCircle className="size-3.5" aria-hidden />
                </button>
            }
        >
            <p>{children}</p>
        </Popover>
    );
}
