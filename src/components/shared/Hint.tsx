import { useState, type ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { cn, focusRing, Popover, Tooltip } from "@vitavision/ui";

/**
 * What a term means: on hover for a mouse, and on click, tap or Enter for everything else.
 * ui's `InfoHint` alone never opens under a finger.
 */
export default function Hint({ term, children }: { term: string; children: ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <Tooltip content={<span className="block max-w-64">{children}</span>}>
            <span className="inline-flex align-middle">
                {/* The tooltip is the mouse's alone: focus, here or in the popover (React events cross
                    its portal), must not open it, nor may it open over the popover. */}
                <span
                    className="inline-flex"
                    onFocus={(event) => event.stopPropagation()}
                    onPointerMove={(event) => {
                        if (open) event.stopPropagation();
                    }}
                >
                    <Popover
                        aria-label={term}
                        open={open}
                        onOpenChange={setOpen}
                        className="max-w-64 px-3 py-2 text-xs leading-relaxed outline-none"
                        trigger={
                            <button
                                type="button"
                                aria-label={`About ${term}`}
                                className={cn(
                                    "relative inline-flex rounded-full text-fg-subtle transition-colors hover:text-fg",
                                    // A finger-sized target around the small mark.
                                    "after:absolute after:-inset-x-3.5 after:-inset-y-2.5 after:content-['']",
                                    focusRing,
                                )}
                            >
                                <HelpCircle className="size-3.5" aria-hidden />
                            </button>
                        }
                    >
                        <p>{children}</p>
                    </Popover>
                </span>
            </span>
        </Tooltip>
    );
}
