import { Button, NumberInput, Section } from "@vitavision/ui";
import type { MarkerBoardConfig, CircleSpec, TargetGeneratorAction } from "../types";
import { defaultCircles } from "../reducer";
import Hint from "../../shared/Hint";
import { FIELD_GRID, NumberField } from "./fields";

interface Props {
    config: MarkerBoardConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

export default function MarkerBoardGenConfig({ config, dispatch }: Props) {
    const update = (partial: Partial<MarkerBoardConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });

    const updateCircleCell = (idx: number, axis: "i" | "j", value: number) => {
        const next = config.circles.map((c, n) => (n === idx ? { cell: { ...c.cell, [axis]: value } } : c)) as [
            CircleSpec,
            CircleSpec,
            CircleSpec,
        ];
        update({ circles: next });
    };

    /** Polarity label for display: derived from square color. */
    const polarityLabel = (c: CircleSpec) => ((c.cell.i + c.cell.j) % 2 === 0 ? "white" : "black");

    return (
        <>
            <Section title="Marker board">
                <div className={FIELD_GRID}>
                    <NumberField
                        label="Inner rows"
                        hint="Number of inner corner rows"
                        value={config.innerRows}
                        onChange={(innerRows) => update({ innerRows })}
                        min={1}
                        max={100}
                        whole
                    />
                    <NumberField
                        label="Inner cols"
                        hint="Number of inner corner columns"
                        value={config.innerCols}
                        onChange={(innerCols) => update({ innerCols })}
                        min={1}
                        max={100}
                        whole
                    />
                    <NumberField
                        label="Square size"
                        hint="Physical size of each square"
                        unit="mm"
                        value={config.squareSizeMm}
                        onChange={(squareSizeMm) => update({ squareSizeMm })}
                        min={1}
                        max={500}
                        step={0.5}
                    />
                    <NumberField
                        label="Circle diameter"
                        hint="Circle diameter relative to the square"
                        value={config.circleDiameterRel}
                        onChange={(circleDiameterRel) => update({ circleDiameterRel })}
                        min={0.1}
                        max={0.99}
                        step={0.05}
                    />
                </div>
            </Section>

            <Section
                title="Circles"
                hint={
                    <Hint term="Circles">
                        Click a square on the preview to move the nearest circle there. A circle is white on a black
                        square and black on a white one.
                    </Hint>
                }
                actions={
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => update({ circles: defaultCircles(config.innerRows, config.innerCols) })}
                    >
                        Reset
                    </Button>
                }
            >
                <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-x-3 gap-y-1.5 text-[11px]">
                    <span className="font-medium">Row</span>
                    <span className="font-medium">Col</span>
                    <span />
                    {config.circles.map((circle, idx) => (
                        // oxlint-disable-next-line react/no-array-index-key -- rows are edited in place by index; a value-derived key would remount the inputs and drop focus while typing
                        <div key={idx} className="contents">
                            <NumberInput
                                aria-label={`Circle ${idx + 1} row`}
                                value={circle.cell.i}
                                onValueChange={(v) => updateCircleCell(idx, "i", v)}
                                validate={Number.isInteger}
                                min={0}
                                max={config.innerRows}
                                step={1}
                            />
                            <NumberInput
                                aria-label={`Circle ${idx + 1} col`}
                                value={circle.cell.j}
                                onValueChange={(v) => updateCircleCell(idx, "j", v)}
                                validate={Number.isInteger}
                                min={0}
                                max={config.innerCols}
                                step={1}
                            />
                            <span className="w-8 text-fg-muted">{polarityLabel(circle)}</span>
                        </div>
                    ))}
                </div>
            </Section>
        </>
    );
}
