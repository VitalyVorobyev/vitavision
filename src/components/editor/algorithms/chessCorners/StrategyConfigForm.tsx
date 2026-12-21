import { SchemaValueForm } from "@vitavision/forms";
import { Field, SegmentedControl, byDensity, useDensity } from "@vitavision/ui";

import type { AlgorithmConfigFormProps } from "../types";
import { initialConfig, radonConfig } from "./config";
import { schema } from "./schema";
import { radonUi, strategyOf, ui, type DetectorStrategy } from "./ui";

const STRATEGIES: { value: DetectorStrategy; label: string }[] = [
    { value: "chess", label: "ChESS" },
    { value: "radon", label: "Radon" },
];

/**
 * The chess-corners form: a ChESS | Radon switch over the `DetectorConfig` form of the selected
 * strategy. The two read some knobs differently (`threshold` is an absolute response floor for
 * ChESS and a fraction of the frame maximum for Radon), so switching loads that strategy's whole
 * default document rather than carrying values across: the editor's ChESS start
 * (`initialConfig`) or the library's `DetectorConfig.radon()`.
 */
export function StrategyConfigForm({ config, onChange, disabled, modal }: AlgorithmConfigFormProps<unknown>) {
    const strategy = strategyOf(config);
    const size = byDensity(useDensity(), "md", "sm");

    const choose = (next: string) => {
        if (next === strategy) return;
        onChange(structuredClone(next === "radon" ? radonConfig : initialConfig));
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
