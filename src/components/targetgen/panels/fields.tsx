import type { ReactNode } from "react";
import { cn, Field, NumberInput } from "@vitavision/ui";
import Hint from "../../shared/Hint";

/** Two fields to a row: the grid of every generator panel. */
export const FIELD_GRID = "grid grid-cols-2 gap-x-3 gap-y-2";

// ui's `Field` pushes its annotation to the far end of the label row; the help mark belongs
// next to the word it explains.
const HINT_BESIDE_LABEL = "[&>span>span+span]:ml-0 [&>span]:gap-1.5";

interface HintFieldProps {
    label: string;
    /** What the value means, in the tooltip next to the label. */
    hint?: ReactNode;
    className?: string;
    children: ReactNode;
}

/** A labelled control with its explanation in a tooltip next to the label. */
export function HintField({ label, hint, className, children }: HintFieldProps) {
    return (
        <Field
            label={label}
            as="group"
            className={cn(HINT_BESIDE_LABEL, className)}
            annotation={hint && <Hint term={label}>{hint}</Hint>}
        >
            {children}
        </Field>
    );
}

interface NumberFieldProps extends Omit<HintFieldProps, "children"> {
    value: number | null;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    /** Whole numbers only. */
    whole?: boolean;
    /** The most decimals shown; the stored value keeps its own. */
    decimals?: number;
    validate?: (value: number) => boolean;
    placeholder?: string;
    onClear?: () => void;
}

/** A number with its bounds. Text that is not an accepted value yet is kept but not reported. */
export function NumberField({
    label,
    hint,
    className,
    value,
    onChange,
    whole = false,
    decimals = 4,
    validate = whole ? Number.isInteger : undefined,
    ...input
}: NumberFieldProps) {
    return (
        <HintField label={label} hint={hint} {...(className && { className })}>
            <NumberInput
                aria-label={label}
                value={value === null ? null : Number(value.toFixed(decimals))}
                onValueChange={onChange}
                validate={validate}
                {...(whole && { step: 1 })}
                {...input}
            />
        </HintField>
    );
}

/** A value the library or the other fields decide, laid out like a field but not editable. */
export function Readout({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
    return (
        <HintField label={label} hint={hint}>
            <output className="flex min-h-7 items-center whitespace-nowrap font-mono text-xs tabular-nums text-fg">
                {children}
            </output>
        </HintField>
    );
}

/** Shown for a value that is not known yet. */
export const UNKNOWN = "–";
