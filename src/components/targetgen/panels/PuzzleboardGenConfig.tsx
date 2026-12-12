import { Disclosure, Field, InfoHint, NumberInput, Section } from "@vitavision/ui";
import { fieldGridClass, numberInputProps } from "../../../lib/fieldBindings";
import {
    PUZZLE_DEFAULT_DOT_DIAMETER_REL,
    PUZZLE_MASTER_SQUARES,
    PUZZLEBOARD_MIN_SQUARES,
} from "../puzzleboard/constants";
import type { PuzzleboardConfig, TargetGeneratorAction } from "../types";

interface Props {
    config: PuzzleboardConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

export default function PuzzleboardGenConfig({ config, dispatch }: Props) {
    const update = (partial: Partial<PuzzleboardConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });

    return (
        <>
            <Section title="PuzzleBoard">
                <div className={fieldGridClass(2)}>
                    <Field
                        label="Rows"
                        as="group"
                        annotation={
                            <InfoHint label="About rows">
                                Number of square rows on the board ({PUZZLEBOARD_MIN_SQUARES} to {PUZZLE_MASTER_SQUARES}
                                , the master pattern&rsquo;s period)
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Rows"
                            {...numberInputProps(config.rows, (v) => update({ rows: v ?? 7 }))}
                            min={PUZZLEBOARD_MIN_SQUARES}
                            max={PUZZLE_MASTER_SQUARES}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Cols"
                        as="group"
                        annotation={
                            <InfoHint label="About cols">
                                Number of square columns on the board ({PUZZLEBOARD_MIN_SQUARES} to{" "}
                                {PUZZLE_MASTER_SQUARES}, the master pattern&rsquo;s period)
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Cols"
                            {...numberInputProps(config.cols, (v) => update({ cols: v ?? 10 }))}
                            min={PUZZLEBOARD_MIN_SQUARES}
                            max={PUZZLE_MASTER_SQUARES}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Cell size"
                        as="group"
                        annotation={
                            <InfoHint label="About cell size">Side length of each square cell in millimeters</InfoHint>
                        }
                    >
                        <NumberInput
                            unit="mm"
                            aria-label="Cell size"
                            {...numberInputProps(config.cellSizeMm, (v) => update({ cellSizeMm: v ?? 15 }))}
                            min={1}
                            max={100}
                            step={0.5}
                        />
                    </Field>
                </div>
            </Section>
            <Disclosure summary="Advanced">
                <div className={fieldGridClass(2)}>
                    <Field
                        label="Origin row"
                        as="group"
                        annotation={
                            <InfoHint label="About origin row">
                                Row of the {PUZZLE_MASTER_SQUARES} × {PUZZLE_MASTER_SQUARES} master pattern the board is
                                cut from. Origin row plus rows must stay within {PUZZLE_MASTER_SQUARES}.
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Origin row"
                            {...numberInputProps(config.originRow, (v) => update({ originRow: v ?? 0 }))}
                            min={0}
                            max={PUZZLE_MASTER_SQUARES - config.rows}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Origin col"
                        as="group"
                        annotation={
                            <InfoHint label="About origin col">
                                Column of the master pattern the board is cut from. Origin column plus cols must stay
                                within {PUZZLE_MASTER_SQUARES}.
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Origin col"
                            {...numberInputProps(config.originCol, (v) => update({ originCol: v ?? 0 }))}
                            min={0}
                            max={PUZZLE_MASTER_SQUARES - config.cols}
                            step={1}
                        />
                    </Field>
                    <Field
                        label="Dot diameter"
                        as="group"
                        annotation={
                            <InfoHint label="About dot diameter">
                                Edge-dot diameter as a fraction of the square side, above 0 and at most 1. The library
                                default is 1/3.
                            </InfoHint>
                        }
                    >
                        <NumberInput
                            aria-label="Dot diameter"
                            {...numberInputProps(Number(config.dotDiameterRel.toFixed(4)), (v) =>
                                update({ dotDiameterRel: v ?? PUZZLE_DEFAULT_DOT_DIAMETER_REL }),
                            )}
                            min={0.05}
                            max={1}
                            step={0.05}
                        />
                    </Field>
                </div>
            </Disclosure>
            <p className="text-xs text-fg-muted px-1">The margin (5 mm) is fixed by the upstream pattern.</p>
        </>
    );
}
