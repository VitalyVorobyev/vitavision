import { useCallback, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";

/**
 * Which item of a chart is picked out, and the handlers that decide it: the mouse over an item,
 * keyboard focus, or a tap. A tap on an item that is not picked out yet only picks it out; the next
 * one activates it — the tap equivalent of hovering before a click (`pointerType`, not width).
 */
export function useEmphasis() {
    const [active, setActive] = useState<string | null>(null);
    /** Pointer type of the press in progress; `""` for none, so for the keyboard. */
    const press = useRef("");
    const clear = useCallback(() => setActive(null), []);

    const itemProps = (id: string) => ({
        onPointerEnter: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setActive(id);
        },
        onPointerLeave: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setActive((cur) => (cur === id ? null : cur));
        },
        onPointerDown: (e: PointerEvent) => {
            press.current = e.pointerType;
        },
        onPointerCancel: () => {
            press.current = "";
        },
        onFocus: () => {
            if (press.current === "") setActive(id);
        },
        onBlur: () => setActive((cur) => (cur === id ? null : cur)),
        /** `true`: this click only picked the item out, and its default action is cancelled. */
        onClick: (e: MouseEvent): boolean => {
            const byTouch = press.current === "touch" || press.current === "pen";
            press.current = "";
            // A click from the keyboard has no press: `detail` is 0.
            if (!byTouch || e.detail === 0 || active === id) return false;
            e.preventDefault();
            setActive(id);
            return true;
        },
    });

    return { active, setActive, clear, itemProps };
}

export type Emphasis = ReturnType<typeof useEmphasis>;
