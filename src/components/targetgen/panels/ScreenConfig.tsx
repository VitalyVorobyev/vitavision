import { Section, SegmentedControl, Tooltip } from "@vitavision/ui";
import { choiceProps, SEGMENTS_FILL, type ChoiceOption } from "../../../lib/fieldBindings";
import DismissibleHint from "../../shared/DismissibleHint";
import Hint from "../../shared/Hint";
import { detectDisplayPx, pixelPitchMmFromUm, pixelPitchUm } from "../screenTarget";
import type { Medium, ScreenSettings, TargetGeneratorAction } from "../types";
import { FIELD_GRID, NumberField } from "./fields";

const MEDIUM_OPTIONS: ChoiceOption<Medium>[] = [
    { value: "print", label: "Print" },
    { value: "screen", label: "Screen" },
];

const MEDIUM_HINT =
    "Print makes a vector page (SVG, PNG, DXF) at a physical size. Screen makes a PNG in the display's own pixels, to show 1:1 on a monitor.";

interface MediumProps {
    medium: Medium;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /** Adds a help mark that opens on tap; without it the explanation is the switch's own tooltip. */
    touch?: boolean;
}

/** Print (paper) / Screen (pixel-native PNG for a monitor). It decides which target types are available. */
export function MediumSwitch({ medium, dispatch, touch = false }: MediumProps) {
    const control = (
        <SegmentedControl
            aria-label="Medium"
            size="md"
            className={SEGMENTS_FILL}
            {...choiceProps(medium, MEDIUM_OPTIONS, (v) =>
                // The display size is read here, at the event, never in render.
                dispatch({ type: "SET_MEDIUM", medium: v, displayPx: detectDisplayPx() }),
            )}
        />
    );
    if (touch) {
        return (
            <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">{control}</div>
                <Hint term="Medium">{MEDIUM_HINT}</Hint>
            </div>
        );
    }
    return (
        <Tooltip content={MEDIUM_HINT}>
            <div>{control}</div>
        </Tooltip>
    );
}

interface ScreenProps {
    screen: ScreenSettings;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

/** The display the screen target is rendered for: the library's own inputs. */
export default function ScreenConfig({ screen, dispatch }: ScreenProps) {
    const update = (partial: Partial<ScreenSettings>) => dispatch({ type: "UPDATE_SCREEN", partial });

    return (
        <Section
            title="Display"
            hint={
                <Hint term="Display">
                    Show the PNG at 100 % on this display, one image pixel per screen pixel. Scaling blurs the pattern
                    and changes its size.
                </Hint>
            }
        >
            <DismissibleHint id="screen-100-percent" title="Show the PNG at 100 %">
                One image pixel per screen pixel on this display. Scaling blurs the pattern and changes its size.
            </DismissibleHint>
            <div className={FIELD_GRID}>
                <NumberField
                    label="Width"
                    hint="Native horizontal resolution of the display. Prefilled from this browser; correct it for another display."
                    unit="px"
                    value={screen.widthPx}
                    onChange={(widthPx) => update({ widthPx })}
                    min={1}
                    whole
                />
                <NumberField
                    label="Height"
                    hint="Native vertical resolution of the display"
                    unit="px"
                    value={screen.heightPx}
                    onChange={(heightPx) => update({ heightPx })}
                    min={1}
                    whole
                />
                <NumberField
                    label="Pixel pitch"
                    hint="Distance between pixel centres, from the display's spec sheet: active width divided by horizontal pixel count. The browser cannot know it, so 250 µm is a placeholder. A wrong pitch scales every size in mm."
                    unit="µm"
                    value={pixelPitchUm(screen.pixelPitchMm)}
                    onChange={(um) => update({ pixelPitchMm: pixelPitchMmFromUm(um) })}
                    min={1}
                    step={1}
                    decimals={2}
                />
                <NumberField
                    label="Margin"
                    hint="Smallest white border around the board. Blank uses the library default: 1 px for squares, its own choice for ring grids."
                    unit="px"
                    placeholder="auto"
                    value={screen.marginPx}
                    onChange={(marginPx) => update({ marginPx })}
                    onClear={() => update({ marginPx: null })}
                    min={0}
                    whole
                />
            </div>
        </Section>
    );
}
