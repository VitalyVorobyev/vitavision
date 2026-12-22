import { SchemaValueForm, type JsonSchema, type RenderField, type UiSchema } from "@vitavision/forms";
import { Switch } from "@vitavision/ui";

import { sweepOn, withoutSweep, withSweep } from "../../../lib/wasm/worker/sweep";
import { uncertaintyOn, withUncertainty } from "./chessDetectorUi";
import type { AlgorithmConfigFormProps, ConfigDocument } from "./types";

/** What a board detector's form is made of: its package schema and the two `UiSchema`s of its `boardUi`. */
export interface BoardFormSpec {
    schema: JsonSchema;
    ui: UiSchema;
    /** Shown while the sweep is on: only the fields the sweep reads. */
    sweepUi: UiSchema;
    renderField?: RenderField;
}

/**
 * The form of the five calib-targets detectors: the multi-config sweep and the position uncertainty
 * as switches, over the schema form of the library's document. `sweep` is the app's own key beside
 * the document (`sweep.ts`), so the schema form edits the config without it and every edit puts it back.
 */
export function BoardConfigForm({
    schema,
    ui,
    sweepUi,
    renderField,
    config,
    onChange,
    disabled,
    modal,
}: BoardFormSpec & AlgorithmConfigFormProps<unknown>) {
    const stored = config as ConfigDocument;
    const sweep = sweepOn(stored);
    const chess = stored.chess as ConfigDocument;

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2">
                <Switch
                    label="Multi-config sweep"
                    checked={sweep}
                    onCheckedChange={(on) => onChange(withSweep(stored, on))}
                    disabled={disabled}
                />
                <Switch
                    label="Uncertainty"
                    checked={uncertaintyOn(chess)}
                    onCheckedChange={(on) => onChange({ ...stored, chess: withUncertainty(chess, on) })}
                    disabled={disabled}
                />
            </div>
            <SchemaValueForm
                schema={schema}
                value={withoutSweep(stored)}
                onValueChange={(next) => onChange(withSweep(next as ConfigDocument, sweep))}
                ui={sweep ? sweepUi : ui}
                columns={modal ? 2 : 1}
                disabled={disabled}
                renderField={renderField}
            />
        </div>
    );
}
