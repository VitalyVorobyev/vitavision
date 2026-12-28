import { Section } from "@vitavision/ui";
import type { ChessboardConfig, ScreenGeometry, TargetGeneratorAction } from "../types";
import DrawnSquare from "./DrawnSquare";
import FillDisplayButton from "./FillDisplayButton";
import { FIELD_GRID, NumberField } from "./fields";

interface Props {
    config: ChessboardConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /** Screen medium: what the library drew, `null` until rendered. `undefined` in Print. */
    screenGeometry?: ScreenGeometry | null | undefined;
    /** Screen medium: fills the display with squares. Without it the button is not shown. */
    fillDisplay?: (() => void) | undefined;
}

export default function ChessboardGenConfig({ config, dispatch, screenGeometry, fillDisplay }: Props) {
    const update = (partial: Partial<ChessboardConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });

    return (
        <Section title="Chessboard">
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
                {screenGeometry !== undefined && <DrawnSquare geometry={screenGeometry} />}
                {fillDisplay && <FillDisplayButton fillDisplay={fillDisplay} />}
                <NumberField
                    label="Inner square"
                    hint="White square inside the black squares, relative to the square (0 = off). For laser calibration targets."
                    value={config.innerSquareRel}
                    onChange={(innerSquareRel) => update({ innerSquareRel })}
                    min={0}
                    max={0.95}
                    step={0.05}
                />
            </div>
        </Section>
    );
}
