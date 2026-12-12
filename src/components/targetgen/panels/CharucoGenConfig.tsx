import { Field, InfoHint, NumberInput, Section, Select } from "@vitavision/ui";
import { choiceProps, fieldGridClass, numberInputProps, type ChoiceOption } from "../../../lib/fieldBindings";
import { arucoDictionaryLabel, sortArucoDictionaries } from "../arucoDictionaries";
import type { CharucoConfig, TargetGeneratorAction } from "../types";

interface Props {
    config: CharucoConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /**
     * The library's dictionary names (`list_aruco_dictionaries()`). Injected rather than
     * fetched here: reading them goes through the WASM worker, which a design-synced panel
     * must not import. Until they arrive (or in a design render, where they never do) the
     * list holds only the current dictionary.
     */
    dictionaries?: readonly string[] | undefined;
}

export default function CharucoGenConfig({ config, dispatch, dictionaries }: Props) {
    const update = (partial: Partial<CharucoConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });
    const dictionaryOptions: ChoiceOption<string>[] = sortArucoDictionaries(dictionaries ?? [config.dictionary]).map(
        (name) => ({ value: name, label: arucoDictionaryLabel(name) }),
    );

    return (
        <>
            <Section title="ChArUco Board">
                <div className={fieldGridClass(2)}>
                    <Field
                        label="Rows"
                        as="group"
                        annotation={<InfoHint label="About rows">Total board rows (squares)</InfoHint>}
                    >
                        <NumberInput
                            aria-label="Rows"
                            {...numberInputProps(config.rows, (v) => update({ rows: v ?? 8 }))}
                            min={2}
                            max={100}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Cols"
                        as="group"
                        annotation={<InfoHint label="About cols">Total board columns (squares)</InfoHint>}
                    >
                        <NumberInput
                            aria-label="Cols"
                            {...numberInputProps(config.cols, (v) => update({ cols: v ?? 11 }))}
                            min={2}
                            max={100}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Square size"
                        as="group"
                        annotation={
                            <InfoHint label="About square size">Physical size of each square in millimeters</InfoHint>
                        }
                    >
                        <NumberInput
                            unit="mm"
                            aria-label="Square size"
                            {...numberInputProps(config.squareSizeMm, (v) => update({ squareSizeMm: v ?? 20 }))}
                            min={1}
                            max={500}
                            step={0.5}
                        />
                    </Field>
                    <Field
                        label="Marker ratio"
                        as="group"
                        annotation={<InfoHint label="About marker ratio">Marker size relative to square</InfoHint>}
                    >
                        <NumberInput
                            aria-label="Marker ratio"
                            {...numberInputProps(config.markerSizeRel, (v) => update({ markerSizeRel: v ?? 0.75 }))}
                            min={0.1}
                            max={0.99}
                            step={0.05}
                        />
                    </Field>
                    <div className="col-span-2">
                        <Field
                            label="Dictionary"
                            as="group"
                            annotation={
                                <InfoHint label="About dictionary">
                                    ArUco marker dictionary — NxN is the bit grid size, number is the pool size
                                </InfoHint>
                            }
                        >
                            <Select
                                aria-label="Dictionary"
                                {...choiceProps(config.dictionary, dictionaryOptions, (v) => update({ dictionary: v }))}
                            />
                        </Field>
                    </div>
                    <Field
                        label="Border bits"
                        as="group"
                        annotation={
                            <InfoHint label="About border bits">Black border width around each marker in bits</InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Border bits"
                            {...numberInputProps(config.borderBits, (v) => update({ borderBits: v ?? 1 }))}
                            min={0}
                            max={16}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Inner square"
                        as="group"
                        annotation={
                            <InfoHint label="About inner square">
                                White square inside black squares (0 = off). For laser calibration targets.
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Inner square"
                            {...numberInputProps(config.innerSquareRel, (v) => update({ innerSquareRel: v ?? 0 }))}
                            min={0}
                            max={0.95}
                            step={0.05}
                        />
                    </Field>
                </div>
            </Section>
            <p className="text-[11px] text-fg-muted mt-2">
                Board layout is compatible with OpenCV ChArUco conventions.
            </p>
        </>
    );
}
