import { Checkbox, Disclosure, Field, InfoHint, NumberInput, Section, SegmentedControl, Select } from "@vitavision/ui";
import { choiceProps, fieldGridClass, numberInputProps, type ChoiceOption } from "../../../lib/fieldBindings";
import { RINGGRID_LATTICE_DEFAULTS } from "../reducer";
import type {
    RingGridConfig,
    RingGridLattice,
    RingGridMarking,
    RingGridProfile,
    TargetGeneratorAction,
} from "../types";

interface Props {
    config: RingGridConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

const PROFILE_OPTIONS: ChoiceOption<RingGridProfile>[] = [
    { value: "baseline", label: "Baseline" },
    { value: "extended", label: "Extended" },
];

const LATTICE_OPTIONS: ChoiceOption<RingGridLattice>[] = [
    { value: "hex", label: "Hex" },
    { value: "rect", label: "Rect" },
];

const MARKING_OPTIONS: ChoiceOption<RingGridMarking>[] = [
    { value: "coded", label: "Coded" },
    { value: "plain", label: "Plain" },
];

export default function RingGridGenConfig({ config, dispatch }: Props) {
    const update = (partial: Partial<RingGridConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });
    const hex = config.lattice === "hex";
    const coded = config.marking === "coded";

    return (
        <>
            <Section title="Ring Grid">
                <div className={fieldGridClass(2)}>
                    <Field
                        label="Lattice"
                        as="group"
                        annotation={
                            <InfoHint label="About lattice">
                                Hex packs the markers in staggered rows; rect lays them out on a square grid. Switching
                                loads that lattice&rsquo;s default grid size and pitch.
                            </InfoHint>
                        }
                    >
                        <SegmentedControl
                            aria-label="Lattice"
                            {...choiceProps(config.lattice, LATTICE_OPTIONS, (v) =>
                                update(RINGGRID_LATTICE_DEFAULTS[v]),
                            )}
                        />
                    </Field>
                    <Field
                        label="Markers"
                        as="group"
                        annotation={
                            <InfoHint label="About markers">
                                Coded rings carry a 16-sector ID, so any part of the board identifies itself. Plain
                                rings carry none and are labelled by lattice position.
                            </InfoHint>
                        }
                    >
                        <SegmentedControl
                            aria-label="Markers"
                            {...choiceProps(config.marking, MARKING_OPTIONS, (v) => update({ marking: v }))}
                        />
                    </Field>
                    <Field
                        label="Rows"
                        as="group"
                        annotation={<InfoHint label="About rows">Number of marker rows</InfoHint>}
                    >
                        <NumberInput
                            aria-label="Rows"
                            {...numberInputProps(config.rows, (v) => update({ rows: v ?? 15 }))}
                            min={1}
                            max={50}
                            step={1}
                        />
                    </Field>
                    {hex ? (
                        <Field
                            label="Long row cols"
                            as="group"
                            annotation={
                                <InfoHint label="About long row cols">Number of columns in the longest row</InfoHint>
                            }
                        >
                            <NumberInput
                                aria-label="Long row cols"
                                {...numberInputProps(config.longRowCols, (v) => update({ longRowCols: v ?? 14 }))}
                                min={1}
                                max={50}
                                step={1}
                            />
                        </Field>
                    ) : (
                        <Field
                            label="Cols"
                            as="group"
                            annotation={<InfoHint label="About cols">Number of marker columns</InfoHint>}
                        >
                            <NumberInput
                                aria-label="Cols"
                                {...numberInputProps(config.cols, (v) => update({ cols: v ?? 12 }))}
                                min={1}
                                max={50}
                                step={1}
                            />
                        </Field>
                    )}
                    <Field
                        label="Pitch"
                        as="group"
                        annotation={
                            <InfoHint label="About pitch">
                                {hex
                                    ? "Axial hex pitch in millimeters; neighbouring markers are pitch × √3 apart"
                                    : "Center-to-center spacing between neighbouring markers in millimeters"}
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            unit="mm"
                            aria-label="Pitch"
                            {...numberInputProps(config.pitchMm, (v) => update({ pitchMm: v ?? 8 }))}
                            min={2}
                            max={50}
                            step={0.5}
                        />
                    </Field>
                    {coded && (
                        <Field
                            label="Codebook profile"
                            as="group"
                            annotation={
                                <InfoHint label="About codebook profile">
                                    Baseline: 893 markers (min cyclic Hamming dist 2). Extended: 2180 markers (min dist
                                    1).
                                </InfoHint>
                            }
                        >
                            <Select
                                aria-label="Codebook profile"
                                {...choiceProps(config.profile, PROFILE_OPTIONS, (v) => update({ profile: v }))}
                            />
                        </Field>
                    )}
                    {!coded && (
                        <Checkbox
                            label="Origin dots"
                            checked={config.originDots}
                            onCheckedChange={(checked) => update({ originDots: checked })}
                        />
                    )}
                </div>
            </Section>
            <Disclosure summary="Marker geometry">
                <div className={fieldGridClass(2)}>
                    <Field
                        label="Outer radius"
                        as="group"
                        annotation={
                            <InfoHint label="About outer radius">Outer ring center radius in millimeters</InfoHint>
                        }
                    >
                        <NumberInput
                            unit="mm"
                            aria-label="Outer radius"
                            {...numberInputProps(config.markerOuterRadiusMm, (v) =>
                                update({ markerOuterRadiusMm: v ?? 5.6 }),
                            )}
                            min={0.5}
                            max={25}
                            step={0.1}
                        />
                    </Field>
                    <Field
                        label="Inner radius"
                        as="group"
                        annotation={
                            <InfoHint label="About inner radius">Inner ring center radius in millimeters</InfoHint>
                        }
                    >
                        <NumberInput
                            unit="mm"
                            aria-label="Inner radius"
                            {...numberInputProps(config.markerInnerRadiusMm, (v) =>
                                update({ markerInnerRadiusMm: v ?? 3.2 }),
                            )}
                            min={0.5}
                            max={25}
                            step={0.1}
                        />
                    </Field>
                    {coded && (
                        <Field
                            label="Ring width"
                            as="group"
                            annotation={
                                <InfoHint label="About ring width">Stroke width of both concentric rings</InfoHint>
                            }
                        >
                            <NumberInput
                                unit="mm"
                                aria-label="Ring width"
                                {...numberInputProps(config.markerRingWidthMm, (v) =>
                                    update({ markerRingWidthMm: v ?? 0.8 }),
                                )}
                                min={0.1}
                                max={5}
                                step={0.05}
                            />
                        </Field>
                    )}
                </div>
            </Disclosure>
            {coded && (
                <Disclosure summary="Advanced">
                    <div className={fieldGridClass(2)}>
                        <Field
                            label="Code period"
                            as="group"
                            annotation={
                                <InfoHint label="About code period">
                                    Code only every k-th cell along both lattice axes; the others are drawn as plain
                                    rings of the same size. 1 codes every cell. A sparse code fits a bigger board into
                                    the codebook.
                                </InfoHint>
                            }
                        >
                            <NumberInput
                                aria-label="Code period"
                                {...numberInputProps(config.codePeriod, (v) => update({ codePeriod: v ?? 1 }))}
                                min={1}
                                max={50}
                                step={1}
                            />
                        </Field>
                    </div>
                </Disclosure>
            )}
        </>
    );
}
