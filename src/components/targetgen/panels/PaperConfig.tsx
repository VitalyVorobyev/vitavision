import { Checkbox, Section, SegmentedControl } from "@vitavision/ui";
import { choiceProps, SEGMENTS_FILL, type ChoiceOption } from "../../../lib/fieldBindings";
import type { PageConfig, Orientation, PageSizeKind, TargetGeneratorAction } from "../types";
import { FIELD_GRID, HintField, NumberField } from "./fields";

const PAGE_SIZE_OPTIONS: ChoiceOption<PageSizeKind>[] = [
    { value: "a4", label: "A4" },
    { value: "letter", label: "Letter" },
    { value: "custom", label: "Custom" },
];

const ORIENTATION_OPTIONS: ChoiceOption<Orientation>[] = [
    { value: "portrait", label: "Portrait" },
    { value: "landscape", label: "Landscape" },
];

interface Props {
    page: PageConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

export default function PaperConfig({ page, dispatch }: Props) {
    const update = (partial: Partial<PageConfig>) => dispatch({ type: "UPDATE_PAGE", partial });

    return (
        <Section title="Page">
            <div className={FIELD_GRID}>
                <HintField label="Size" hint="Paper size: A4 is 210 × 297 mm, Letter 8.5 × 11 in">
                    <SegmentedControl
                        aria-label="Size"
                        className={SEGMENTS_FILL}
                        {...choiceProps(page.sizeKind, PAGE_SIZE_OPTIONS, (sizeKind) => update({ sizeKind }))}
                    />
                </HintField>
                <HintField label="Orientation" hint="Portrait (tall) or landscape (wide) page">
                    <SegmentedControl
                        aria-label="Orientation"
                        className={SEGMENTS_FILL}
                        {...choiceProps(page.orientation, ORIENTATION_OPTIONS, (orientation) =>
                            update({ orientation }),
                        )}
                    />
                </HintField>
                {page.sizeKind === "custom" && (
                    <>
                        <NumberField
                            label="Width"
                            hint="Page width in portrait orientation"
                            unit="mm"
                            value={page.customWidthMm}
                            onChange={(customWidthMm) => update({ customWidthMm })}
                            min={10}
                            max={2000}
                            step={1}
                        />
                        <NumberField
                            label="Height"
                            hint="Page height in portrait orientation"
                            unit="mm"
                            value={page.customHeightMm}
                            onChange={(customHeightMm) => update({ customHeightMm })}
                            min={10}
                            max={2000}
                            step={1}
                        />
                    </>
                )}
                <NumberField
                    label="Margin"
                    hint="Smallest margin around the board on every side"
                    unit="mm"
                    value={page.marginMm}
                    onChange={(marginMm) => update({ marginMm })}
                    min={0}
                    max={100}
                    step={1}
                />
                <NumberField
                    label="PNG DPI"
                    hint="Resolution of the PNG download, in dots per inch"
                    value={page.pngDpi}
                    onChange={(pngDpi) => update({ pngDpi })}
                    min={72}
                    max={1200}
                    whole
                />
                <Checkbox
                    className="col-span-2"
                    label="Show scale line"
                    checked={page.showScaleLine}
                    onCheckedChange={(showScaleLine) => update({ showScaleLine })}
                />
            </div>
        </Section>
    );
}
