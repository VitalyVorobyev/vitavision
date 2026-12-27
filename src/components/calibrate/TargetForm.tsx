import { useEffect, useState } from "react";
import { Checkbox, Disclosure, Field, NumberInput, SegmentedControl, Select } from "@vitavision/ui";

import {
    CALIBRATION_TARGET_KINDS,
    defaultCalibrationTarget,
    type CalibrationTarget,
} from "../../lib/calibration/target";
import { TARGET_FIELDS, TARGET_LABELS, type NumberField } from "../../lib/calibration/targetFields";
import { choiceProps, fieldGridClass, SEGMENTS_FILL } from "../../lib/fieldBindings";
import { arucoDictionariesWasm } from "../../lib/wasm/wasmWorkerProxy";
import { arucoDictionaryLabel, sortArucoDictionaries } from "../targetgen/arucoDictionaries";
import { defaultCircles, RINGGRID_LATTICE_DEFAULTS } from "../targetgen/reducer";
import { RINGGRID_CODING_OPTIONS, ringgridCoding, ringgridCodingFields } from "../targetgen/ringgridTarget";
import type { MarkerBoardConfig } from "../targetgen/types";

const KIND_OPTIONS = CALIBRATION_TARGET_KINDS.map((kind) => ({ value: kind, label: TARGET_LABELS[kind] }));

/** `target` with some of its config replaced. A marker board's circles follow its size, as in the generator. */
function withConfig(target: CalibrationTarget, partial: Record<string, unknown>): CalibrationTarget {
    const config = { ...target.config, ...partial };
    if (target.kind === "markerboard" && ("innerRows" in partial || "innerCols" in partial)) {
        const { innerRows, innerCols } = config as MarkerBoardConfig;
        return {
            kind: target.kind,
            config: { ...(config as MarkerBoardConfig), circles: defaultCircles(innerRows, innerCols) },
        };
    }
    return { kind: target.kind, config } as CalibrationTarget;
}

interface Props {
    target: CalibrationTarget;
    onChange: (target: CalibrationTarget) => void;
}

function NumberFields({ target, onChange, fields }: Props & { fields: readonly NumberField[] }) {
    const config = target.config as unknown as Record<string, number>;
    return fields
        .filter((field) => field.when?.(target) ?? true)
        .map(({ key, label, unit, min, max, step }) => (
            <Field key={key} label={label}>
                <NumberInput
                    value={config[key] ?? null}
                    onValueChange={(value) => onChange(withConfig(target, { [key]: value }))}
                    min={min}
                    max={max}
                    // Any decimals pass; `step` is what the arrows add, and 1 marks a count.
                    step={step}
                    {...(step === 1 && { validate: Number.isInteger })}
                    {...(unit && { unit })}
                />
            </Field>
        ));
}

function DictionaryField({ value, onChange }: { value: string; onChange: (dictionary: string) => void }) {
    const [names, setNames] = useState<readonly string[]>([]);
    useEffect(() => {
        let left = false;
        arucoDictionariesWasm()
            .then((list) => {
                if (!left) setNames(list);
            })
            .catch((error: unknown) => console.error("Could not load ArUco dictionaries:", error));
        return () => {
            left = true;
        };
    }, []);
    const known = names.includes(value) ? names : [...names, value];
    const options = sortArucoDictionaries(known).map((name) => ({ value: name, label: arucoDictionaryLabel(name) }));
    return (
        <Field label="Dictionary" as="group" className="col-span-2">
            <Select aria-label="Dictionary" {...choiceProps(value, options, onChange)} />
        </Field>
    );
}

function CircleFields({ target, onChange }: Props & { target: Extract<CalibrationTarget, { kind: "markerboard" }> }) {
    const { circles, innerRows, innerCols } = target.config;
    const set = (index: number, axis: "i" | "j", value: number) => {
        const next = circles.map((c, n) => (n === index ? { cell: { ...c.cell, [axis]: value } } : c));
        onChange(withConfig(target, { circles: next }));
    };
    return circles.flatMap(({ cell }, index) =>
        (["i", "j"] as const).map((axis) => (
            <Field key={`${index}-${axis}`} label={`Circle ${index + 1} ${axis === "i" ? "row" : "col"}`}>
                <NumberInput
                    value={cell[axis]}
                    onValueChange={(value) => set(index, axis, value)}
                    min={0}
                    max={axis === "i" ? innerRows : innerCols}
                    step={1}
                    validate={Number.isInteger}
                />
            </Field>
        )),
    );
}

/** Which target was photographed, and its size: only what the detector or the scale needs. */
export default function TargetForm({ target, onChange }: Props) {
    const update = (partial: Record<string, unknown>) => onChange(withConfig(target, partial));
    const fields = TARGET_FIELDS[target.kind];
    const more = fields.filter((f) => f.more);
    return (
        <div className="space-y-3">
            <div className={fieldGridClass(2)}>
                <Field label="Target" as="group" className="col-span-2">
                    <Select
                        aria-label="Target"
                        {...choiceProps(target.kind, KIND_OPTIONS, (kind) => {
                            if (kind !== target.kind) onChange(defaultCalibrationTarget(kind));
                        })}
                    />
                </Field>
                {target.kind === "ringgrid" && (
                    <>
                        <Field label="Lattice" as="group">
                            <SegmentedControl
                                aria-label="Lattice"
                                className={SEGMENTS_FILL}
                                value={target.config.lattice}
                                options={[
                                    { value: "hex", label: "Hex" },
                                    { value: "rect", label: "Rect" },
                                ]}
                                onValueChange={(v) => update(RINGGRID_LATTICE_DEFAULTS[v === "rect" ? "rect" : "hex"])}
                            />
                        </Field>
                        <Field label="Markers" as="group">
                            <SegmentedControl
                                aria-label="Markers"
                                className={SEGMENTS_FILL}
                                {...choiceProps(ringgridCoding(target.config), RINGGRID_CODING_OPTIONS, (coding) =>
                                    update(ringgridCodingFields(coding, target.config.codePeriod)),
                                )}
                            />
                        </Field>
                    </>
                )}
                <NumberFields target={target} onChange={onChange} fields={fields.filter((f) => !f.more)} />
                {target.kind === "charuco" && (
                    <DictionaryField
                        value={target.config.dictionary}
                        onChange={(dictionary) => update({ dictionary })}
                    />
                )}
                {target.kind === "ringgrid" && target.config.marking === "plain" && (
                    <Checkbox
                        className="self-end pb-1.5"
                        label="Origin dots"
                        checked={target.config.originDots}
                        onCheckedChange={(originDots) => update({ originDots })}
                    />
                )}
            </div>
            {(more.length > 0 || target.kind === "markerboard") && (
                <Disclosure summary={target.kind === "markerboard" ? "Circles" : "More"}>
                    <div className={fieldGridClass(2)}>
                        <NumberFields target={target} onChange={onChange} fields={more} />
                        {target.kind === "markerboard" && <CircleFields target={target} onChange={onChange} />}
                        {target.kind === "ringgrid" && target.config.marking === "coded" && (
                            <Field label="Codebook profile" as="group">
                                <SegmentedControl
                                    aria-label="Codebook profile"
                                    value={target.config.profile}
                                    options={[
                                        { value: "baseline", label: "Baseline" },
                                        { value: "extended", label: "Extended" },
                                    ]}
                                    onValueChange={(profile) => update({ profile })}
                                />
                            </Field>
                        )}
                    </div>
                </Disclosure>
            )}
        </div>
    );
}
