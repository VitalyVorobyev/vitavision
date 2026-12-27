import { Section, Select } from "@vitavision/ui";
import { PUZZLE_MASTER_SQUARES } from "../puzzleboard/constants";
import type { PuzzlepoleConfig, TargetGeneratorAction } from "../types";
import {
    PUZZLEPOLE_MAX_AXIAL_SQUARES,
    PUZZLEPOLE_MIN_AXIAL_SQUARES,
    puzzlepoleBoardSizeMm,
    puzzlepoleCircumferences,
    puzzlepoleCylinderDiameterMm,
    puzzlepoleStartRows,
    type PuzzlepolePeriod,
} from "../puzzlepole/geometry";
import { FIELD_GRID, HintField, NumberField, Readout } from "./fields";

interface Props {
    config: PuzzlepoleConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /**
     * The library's supported `[circumference_squares, start_row]` pairs
     * (`puzzlepole_periods()`). Injected rather than fetched here: reading them
     * goes through the WASM worker, which a design-synced panel must not import.
     * Until they arrive (or in a design render, where they never do) the
     * circumference and start row fall back to plain number fields and
     * validation still rejects an unsupported value.
     */
    periods?: readonly PuzzlepolePeriod[] | undefined;
}

const AROUND_HINT = "Squares around the cylinder. Only a few values close seamlessly.";
const SEAM_HINT =
    "Master-pattern row the strip is cut from. Each listed row closes seamlessly for this number of squares around.";

export default function PuzzlepoleGenConfig({ config, dispatch, periods }: Props) {
    const update = (partial: Partial<PuzzlepoleConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });

    const circumferences = periods ? puzzlepoleCircumferences(periods) : [];
    const startRows = periods ? puzzlepoleStartRows(periods, config.circumferenceSquares) : [];
    const board = puzzlepoleBoardSizeMm(config);

    // A start row is only meaningful for one circumference, so changing the
    // circumference re-seats it on that circumference's first listed seam.
    const setCircumference = (circumferenceSquares: number) => {
        const first = periods ? puzzlepoleStartRows(periods, circumferenceSquares)[0] : undefined;
        update(first === undefined ? { circumferenceSquares } : { circumferenceSquares, startRow: first });
    };

    return (
        <Section title="PuzzlePole">
            <div className={FIELD_GRID}>
                {circumferences.length > 0 ? (
                    <HintField label="Around" hint={AROUND_HINT}>
                        <Select
                            aria-label="Around"
                            value={String(config.circumferenceSquares)}
                            options={circumferences.map((n) => ({ value: String(n), label: `${n} squares` }))}
                            onValueChange={(v) => setCircumference(Number(v))}
                        />
                    </HintField>
                ) : (
                    <NumberField
                        label="Around"
                        hint={AROUND_HINT}
                        value={config.circumferenceSquares}
                        onChange={setCircumference}
                        min={1}
                        whole
                    />
                )}
                {startRows.length > 0 ? (
                    <HintField label="Seam row" hint={SEAM_HINT}>
                        <Select
                            aria-label="Seam row"
                            value={String(config.startRow)}
                            options={startRows.map((n) => ({ value: String(n), label: String(n) }))}
                            onValueChange={(v) => update({ startRow: Number(v) })}
                        />
                    </HintField>
                ) : (
                    <NumberField
                        label="Seam row"
                        hint={SEAM_HINT}
                        value={config.startRow}
                        onChange={(startRow) => update({ startRow })}
                        min={0}
                        whole
                    />
                )}
                <NumberField
                    label="Along"
                    hint={`Squares along the cylinder axis, ${PUZZLEPOLE_MIN_AXIAL_SQUARES} to ${PUZZLEPOLE_MAX_AXIAL_SQUARES}`}
                    value={config.axialSquares}
                    onChange={(axialSquares) => update({ axialSquares })}
                    min={PUZZLEPOLE_MIN_AXIAL_SQUARES}
                    max={PUZZLEPOLE_MAX_AXIAL_SQUARES}
                    whole
                />
                <NumberField
                    label="Start col"
                    hint={`Column of the ${PUZZLE_MASTER_SQUARES} × ${PUZZLE_MASTER_SQUARES} master pattern the strip is cut from. Start column plus squares along plus one must stay within ${PUZZLE_MASTER_SQUARES}.`}
                    value={config.axialStartCol}
                    onChange={(axialStartCol) => update({ axialStartCol })}
                    min={0}
                    max={PUZZLE_MASTER_SQUARES - config.axialSquares - 1}
                    whole
                />
                <NumberField
                    label="Square size"
                    hint="Side of each square"
                    unit="mm"
                    value={config.squareSizeMm}
                    onChange={(squareSizeMm) => update({ squareSizeMm })}
                    min={1}
                    max={100}
                    step={0.5}
                />
                <NumberField
                    label="Dot diameter"
                    hint="Edge-dot diameter relative to the square, above 0 and at most 1. The library default is 1/3."
                    value={config.dotDiameterRel}
                    onChange={(dotDiameterRel) => update({ dotDiameterRel })}
                    min={0.05}
                    max={1}
                    step={0.05}
                />
                <Readout
                    label="Cylinder"
                    hint="Diameter of the cylinder the strip closes on: squares around × square size / π. Print at 100 % scale, then roll the strip around it."
                >
                    ⌀ {puzzlepoleCylinderDiameterMm(config).toFixed(1)} mm
                </Readout>
                <Readout
                    label="Strip"
                    hint="Size of the printed strip. The pattern adds a fixed 5 mm margin around it."
                >
                    {board.widthMm.toFixed(0)} × {board.heightMm.toFixed(0)} mm
                </Readout>
            </div>
        </Section>
    );
}
