import { SchemaValueForm } from "@vitavision/forms";
import { Field, SegmentedControl, Switch, byDensity, useDensity } from "@vitavision/ui";

import type { AlgorithmConfigFormProps } from "../types";
import { initialConfig, radonConfig } from "./config";
import { schema } from "./schema";
import { PROPAGATED_UNCERTAINTY, radonUi, strategyOf, uncertaintyOn, ui, type DetectorStrategy } from "./ui";

const STRATEGIES: { value: DetectorStrategy; label: string }[] = [
    { value: "chess", label: "ChESS" },
    { value: "radon", label: "Radon" },
];

/**
 * The chess-corners form: a ChESS | Radon switch over the `DetectorConfig` form of the selected
 * strategy. The two read some knobs differently (`threshold` is an absolute response floor for
 * ChESS and a fraction of the frame maximum for Radon), so switching loads that strategy's whole
 * default document rather than carrying values across: the editor's ChESS start
 * (`initialConfig`) or the library's `DetectorConfig.radon()`. The one exception is the
 * uncertainty switch, which means the same for both and is kept.
 */
export function StrategyConfigForm({ config, onChange, disabled, modal }: AlgorithmConfigFormProps<unknown>) {
    const strategy = strategyOf(config);
    const size = byDensity(useDensity(), "md", "sm");

    const document = config as Record<string, unknown>;
    const choose = (next: string) => {
        if (next === strategy) return;
        const start = structuredClone(next === "radon" ? radonConfig : initialConfig);
        onChange(uncertaintyOn(config) ? { ...start, uncertainty: document.uncertainty } : start);
    };

    return (
        <div className="space-y-4">
            <Field label="Detector" as="group">
                <SegmentedControl
                    aria-label="Detector"
                    size={size}
                    value={strategy}
                    options={STRATEGIES}
                    onValueChange={choose}
                    disabled={disabled}
                />
            </Field>
            <Switch
                label="Uncertainty"
                checked={uncertaintyOn(config)}
                onCheckedChange={(on) =>
                    onChange({ ...document, uncertainty: on ? structuredClone(PROPAGATED_UNCERTAINTY) : "off" })
                }
                disabled={disabled}
            />
            <SchemaValueForm
                key={strategy}
                schema={schema}
                value={config}
                onValueChange={onChange}
                ui={strategy === "radon" ? radonUi : ui}
                columns={modal ? 2 : 1}
                disabled={disabled}
            />
        </div>
    );
}
