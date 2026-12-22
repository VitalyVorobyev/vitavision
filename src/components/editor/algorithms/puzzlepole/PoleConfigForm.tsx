import type { RenderField } from "@vitavision/forms";
import { Field, InfoHint, Select } from "@vitavision/ui";
import { useEffect, useState } from "react";

import {
    puzzlepoleCircumferences,
    puzzlepoleStartRows,
    type PuzzlepolePeriod,
} from "../../../targetgen/puzzlepole/geometry";
import { loadPuzzlepolePeriods } from "../../../targetgen/puzzlepole/periods";
import { BoardConfigForm } from "../BoardConfigForm";
import type { AlgorithmConfigFormProps } from "../types";
import { schema } from "./schema";
import { POLE_FIELD_HINTS, POLE_FIELD_LABELS, sweepUi, ui } from "./ui";

type Pole = { circumference_squares: number; start_row: number } & Record<string, unknown>;

/**
 * The PuzzlePole form. Its circumference and seam row are one choice: only the
 * `[circumference, start_row]` pairs the library lists (`puzzlepole_periods()`, the table the
 * target generator offers) close seamlessly, so once the table is loaded both are pickers, and
 * picking a circumference seats the seam on that circumference's first listed row, as the
 * generator does. Until it loads they are the schema's number fields.
 */
export function PoleConfigForm({ config, onChange, disabled, modal }: AlgorithmConfigFormProps<unknown>) {
    const [periods, setPeriods] = useState<readonly PuzzlepolePeriod[] | null>(null);

    useEffect(() => {
        let live = true;
        loadPuzzlepolePeriods().then(
            (loaded) => {
                if (live) setPeriods(loaded);
            },
            () => {
                // Keep the number fields; the worker reports an unsupported pair when it runs.
            },
        );
        return () => {
            live = false;
        };
    }, []);

    const document = config as { pole: Pole };
    const pole = document.pole;

    const renderField: RenderField = ({ path }) => {
        if (periods === null) return undefined;
        if (path === "pole.circumference_squares") {
            const options = puzzlepoleCircumferences(periods).map((n) => ({ value: String(n), label: String(n) }));
            return (
                <PoleSelect
                    path={path}
                    value={pole.circumference_squares}
                    options={options}
                    disabled={disabled}
                    onChoose={(circumference) => {
                        const seam = puzzlepoleStartRows(periods, circumference)[0] ?? pole.start_row;
                        onChange({
                            ...document,
                            pole: { ...pole, circumference_squares: circumference, start_row: seam },
                        });
                    }}
                />
            );
        }
        if (path === "pole.start_row") {
            const options = puzzlepoleStartRows(periods, pole.circumference_squares).map((n) => ({
                value: String(n),
                label: String(n),
            }));
            return (
                <PoleSelect
                    path={path}
                    value={pole.start_row}
                    options={options}
                    disabled={disabled}
                    onChoose={(seam) => onChange({ ...document, pole: { ...pole, start_row: seam } })}
                />
            );
        }
        return undefined;
    };

    return (
        <BoardConfigForm
            schema={schema}
            ui={ui}
            sweepUi={sweepUi}
            renderField={renderField}
            config={config}
            onChange={onChange}
            disabled={disabled}
            modal={modal}
        />
    );
}

function PoleSelect({
    path,
    value,
    options,
    disabled,
    onChoose,
}: {
    path: keyof typeof POLE_FIELD_HINTS;
    value: number;
    options: { value: string; label: string }[];
    disabled: boolean;
    onChoose: (value: number) => void;
}) {
    const label = POLE_FIELD_LABELS[path];
    return (
        <Field
            label={label}
            as="group"
            annotation={<InfoHint label={`About ${label}`}>{POLE_FIELD_HINTS[path]}</InfoHint>}
        >
            <Select
                aria-label={label}
                value={String(value)}
                options={options}
                disabled={disabled}
                onValueChange={(v) => onChoose(Number(v))}
            />
        </Field>
    );
}
