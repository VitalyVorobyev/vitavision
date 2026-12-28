import { Section, Select } from "@vitavision/ui";
import { choiceProps, type ChoiceOption } from "../../../lib/fieldBindings";
import { arucoDictionaryLabel, sortArucoDictionaries } from "../arucoDictionaries";
import type { CharucoConfig, ScreenGeometry, TargetGeneratorAction } from "../types";
import DrawnSquare from "./DrawnSquare";
import FillDisplayButton from "./FillDisplayButton";
import { FIELD_GRID, HintField, NumberField } from "./fields";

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
    /** Screen medium: what the library drew, `null` until rendered. `undefined` in Print. */
    screenGeometry?: ScreenGeometry | null | undefined;
    /** Screen medium: fills the display with squares. Without it the button is not shown. */
    fillDisplay?: (() => void) | undefined;
}

export default function CharucoGenConfig({ config, dispatch, dictionaries, screenGeometry, fillDisplay }: Props) {
    const update = (partial: Partial<CharucoConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });
    const dictionaryOptions: ChoiceOption<string>[] = sortArucoDictionaries(dictionaries ?? [config.dictionary]).map(
        (name) => ({ value: name, label: arucoDictionaryLabel(name) }),
    );

    return (
        <Section title="ChArUco">
            <div className={FIELD_GRID}>
                <NumberField
                    label="Rows"
                    hint="Board rows, in squares"
                    value={config.rows}
                    onChange={(rows) => update({ rows })}
                    min={2}
                    max={100}
                    whole
                />
                <NumberField
                    label="Cols"
                    hint="Board columns, in squares"
                    value={config.cols}
                    onChange={(cols) => update({ cols })}
                    min={2}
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
                    label="Marker ratio"
                    hint="Marker size relative to the square"
                    value={config.markerSizeRel}
                    onChange={(markerSizeRel) => update({ markerSizeRel })}
                    min={0.1}
                    max={0.99}
                    step={0.05}
                />
                <HintField
                    label="Dictionary"
                    hint="ArUco marker dictionary: N×N is the bit grid, the number is the pool size. The board layout follows OpenCV's ChArUco conventions."
                    className="col-span-2"
                >
                    <Select
                        aria-label="Dictionary"
                        {...choiceProps(config.dictionary, dictionaryOptions, (dictionary) => update({ dictionary }))}
                    />
                </HintField>
                <NumberField
                    label="Border bits"
                    hint="Width of the black border around each marker, in bits"
                    value={config.borderBits}
                    onChange={(borderBits) => update({ borderBits })}
                    min={0}
                    max={16}
                    whole
                />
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
