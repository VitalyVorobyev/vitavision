import { Section } from "@vitavision/ui";
import { PUZZLE_MASTER_SQUARES, PUZZLEBOARD_MIN_SQUARES, PUZZLEBOARD_QUIET_ZONE_MM } from "../puzzleboard/constants";
import type { PuzzleboardConfig, ScreenGeometry, TargetGeneratorAction } from "../types";
import DrawnSquare from "./DrawnSquare";
import FillDisplayButton from "./FillDisplayButton";
import { FIELD_GRID, NumberField } from "./fields";

interface Props {
    config: PuzzleboardConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /** Screen medium: what the library drew, `null` until rendered. `undefined` in Print. */
    screenGeometry?: ScreenGeometry | null | undefined;
    /** Screen medium: fills the display with squares. Without it the button is not shown. */
    fillDisplay?: (() => void) | undefined;
}

export default function PuzzleboardGenConfig({ config, dispatch, screenGeometry, fillDisplay }: Props) {
    const update = (partial: Partial<PuzzleboardConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });

    return (
        <Section title="PuzzleBoard">
            <div className={FIELD_GRID}>
                <NumberField
                    label="Rows"
                    hint={`Board rows, in squares: ${PUZZLEBOARD_MIN_SQUARES} to ${PUZZLE_MASTER_SQUARES}, the period of the master pattern`}
                    value={config.rows}
                    onChange={(rows) => update({ rows })}
                    min={PUZZLEBOARD_MIN_SQUARES}
                    max={PUZZLE_MASTER_SQUARES}
                    whole
                />
                <NumberField
                    label="Cols"
                    hint={`Board columns, in squares: ${PUZZLEBOARD_MIN_SQUARES} to ${PUZZLE_MASTER_SQUARES}, the period of the master pattern`}
                    value={config.cols}
                    onChange={(cols) => update({ cols })}
                    min={PUZZLEBOARD_MIN_SQUARES}
                    max={PUZZLE_MASTER_SQUARES}
                    whole
                />
                <NumberField
                    label="Cell size"
                    hint={
                        screenGeometry === undefined
                            ? `Side of each square. The pattern adds a fixed ${PUZZLEBOARD_QUIET_ZONE_MM} mm margin around the board.`
                            : "Side of each square"
                    }
                    unit="mm"
                    value={config.cellSizeMm}
                    onChange={(cellSizeMm) => update({ cellSizeMm })}
                    min={1}
                    max={100}
                    step={0.5}
                />
                {screenGeometry !== undefined && <DrawnSquare geometry={screenGeometry} />}
                {fillDisplay && <FillDisplayButton fillDisplay={fillDisplay} />}
                <NumberField
                    label="Dot diameter"
                    hint="Edge-dot diameter relative to the square, above 0 and at most 1. The library default is 1/3."
                    value={config.dotDiameterRel}
                    onChange={(dotDiameterRel) => update({ dotDiameterRel })}
                    min={0.05}
                    max={1}
                    step={0.05}
                />
                {/* The two origins share a row. */}
                <NumberField
                    className="col-start-1"
                    label="Origin row"
                    hint={`Row of the ${PUZZLE_MASTER_SQUARES} × ${PUZZLE_MASTER_SQUARES} master pattern the board is cut from. Origin row plus rows must stay within ${PUZZLE_MASTER_SQUARES}.`}
                    value={config.originRow}
                    onChange={(originRow) => update({ originRow })}
                    min={0}
                    max={PUZZLE_MASTER_SQUARES - config.rows}
                    whole
                />
                <NumberField
                    label="Origin col"
                    hint={`Column of the master pattern the board is cut from. Origin column plus cols must stay within ${PUZZLE_MASTER_SQUARES}.`}
                    value={config.originCol}
                    onChange={(originCol) => update({ originCol })}
                    min={0}
                    max={PUZZLE_MASTER_SQUARES - config.cols}
                    whole
                />
            </div>
        </Section>
    );
}
