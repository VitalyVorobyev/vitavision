import { useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button, Callout } from "@vitavision/ui";

const KEY_PREFIX = "vitavision:hint-closed:";

/** Closed in this tab: what holds when the browser refuses `localStorage`. */
const closedHere = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function isClosed(id: string): boolean {
    if (closedHere.has(id)) return true;
    try {
        return window.localStorage.getItem(KEY_PREFIX + id) !== null;
    } catch {
        return false;
    }
}

function close(id: string): void {
    closedHere.add(id);
    try {
        window.localStorage.setItem(KEY_PREFIX + id, "1");
    } catch {
        // Closed for this tab only.
    }
    for (const listener of listeners) listener();
}

interface Props {
    /** Names the hint in `localStorage`: a closed hint stays closed. */
    id: string;
    title: string;
    children: ReactNode;
}

/**
 * An `info` callout with a close button. For advice only: errors and warnings use `Callout`.
 * The server render omits it, since only the browser knows whether it was closed.
 */
export default function DismissibleHint({ id, title, children }: Props) {
    const closed = useSyncExternalStore(
        subscribe,
        () => isClosed(id),
        () => true,
    );
    if (closed) return null;
    return (
        <div className="relative">
            <Callout tone="info" title={title} className="pr-9 text-xs">
                {children}
            </Callout>
            <Button
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1 size-7 px-0 after:absolute after:-inset-1.5 after:content-['']"
                aria-label={`Close hint: ${title}`}
                onClick={() => close(id)}
                icon={<X />}
            />
        </div>
    );
}
