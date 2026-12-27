import { Checkbox, Section, SegmentedControl, Select } from "@vitavision/ui";
import { choiceProps, SEGMENTS_FILL, type ChoiceOption } from "../../../lib/fieldBindings";
import DismissibleHint from "../../shared/DismissibleHint";
import { ringgridLatticeFields } from "../reducer";
import { RINGGRID_CODING_OPTIONS, ringgridCoding, ringgridCodingFields } from "../ringgridTarget";
import { ringgridDiameterFields, ringgridDrawnMarkerDiameterMm } from "../screenTarget";
import type { RingGridConfig, RingGridLattice, RingGridProfile, ScreenGeometry, TargetGeneratorAction } from "../types";
import { FIELD_GRID, HintField, NumberField, Readout, UNKNOWN } from "./fields";
import { formatDecimals } from "./format";

interface Props {
    config: RingGridConfig;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /** Screen medium: what the library drew, `null` until rendered. `undefined` in Print. */
    screenGeometry?: ScreenGeometry | null | undefined;
}

const PROFILE_OPTIONS: ChoiceOption<RingGridProfile>[] = [
    { value: "baseline", label: "Baseline" },
    { value: "extended", label: "Extended" },
];

const LATTICE_OPTIONS: ChoiceOption<RingGridLattice>[] = [
    { value: "hex", label: "Hex" },
    { value: "rect", label: "Rect" },
];

const FITTED_HINT =
    "The library fits rows and columns to the display. The ring diameter and the pitch decide how many fit; a full code stops at the codebook's size.";

export default function RingGridGenConfig({ config, dispatch, screenGeometry }: Props) {
    const update = (partial: Partial<RingGridConfig>) => dispatch({ type: "UPDATE_CONFIG", partial });
    const screen = screenGeometry !== undefined;
    const drawn = screenGeometry?.kind === "ringgrid" ? screenGeometry : null;
    const hex = config.lattice === "hex";
    const coding = ringgridCoding(config);

    return (
        <Section title="Ring grid">
            {screen && (
                <DismissibleHint id="ringgrid-fitted" title="Fitted to the display">
                    The library fits rows and columns to the display. Ring diameter and pitch decide how many fit.
                </DismissibleHint>
            )}
            <div className={FIELD_GRID}>
                <HintField
                    label="Lattice"
                    hint="Hex packs the markers in staggered rows; rect lays them out on a square grid. Switching loads that lattice's default grid size and pitch."
                >
                    <SegmentedControl
                        aria-label="Lattice"
                        className={SEGMENTS_FILL}
                        {...choiceProps(config.lattice, LATTICE_OPTIONS, (lattice) =>
                            update(ringgridLatticeFields(config, lattice, screen)),
                        )}
                    />
                </HintField>
                <HintField
                    label="Markers"
                    hint="Coded rings carry an ID, so any part of the board identifies itself. Sparse codes only every n-th cell and draws plain rings between, which fits a bigger board into the codebook. Plain rings carry no ID and are labelled by lattice position."
                >
                    <SegmentedControl
                        aria-label="Markers"
                        className={SEGMENTS_FILL}
                        {...choiceProps(coding, RINGGRID_CODING_OPTIONS, (v) =>
                            update(ringgridCodingFields(v, config.codePeriod)),
                        )}
                    />
                </HintField>
                {coding === "plain" ? (
                    <Checkbox
                        className="col-span-2 py-1"
                        label="Origin dots"
                        checked={config.originDots}
                        onCheckedChange={(originDots) => update({ originDots })}
                    />
                ) : (
                    <HintField
                        label="Codebook profile"
                        hint="Baseline: 893 codes (min cyclic Hamming distance 2). Extended: 2180 codes (min distance 1)."
                    >
                        <Select
                            aria-label="Codebook profile"
                            {...choiceProps(config.profile, PROFILE_OPTIONS, (profile) => update({ profile }))}
                        />
                    </HintField>
                )}
                {coding === "sparse" && (
                    <NumberField
                        label="Code every"
                        hint="Code every n-th cell along both lattice axes; the others are plain rings of the same size."
                        value={config.codePeriod}
                        onChange={(codePeriod) => update({ codePeriod })}
                        min={2}
                        max={50}
                        whole
                    />
                )}
                {screen ? (
                    <div className="col-span-2 grid grid-cols-3 gap-x-3">
                        <Readout label="Rows" hint={FITTED_HINT}>
                            {drawn?.rows ?? UNKNOWN}
                        </Readout>
                        <Readout label="Cols" hint={FITTED_HINT}>
                            {drawn?.columns ?? UNKNOWN}
                        </Readout>
                        <Readout label="Marker count">{drawn?.markerCount ?? UNKNOWN}</Readout>
                    </div>
                ) : (
                    <>
                        <NumberField
                            className="col-start-1"
                            label="Rows"
                            hint="Number of marker rows"
                            value={config.rows}
                            onChange={(rows) => update({ rows })}
                            min={1}
                            max={100}
                            whole
                        />
                        {hex ? (
                            <NumberField
                                label="Long row cols"
                                hint="Number of markers in the longest row"
                                value={config.longRowCols}
                                onChange={(longRowCols) => update({ longRowCols })}
                                min={1}
                                max={100}
                                whole
                            />
                        ) : (
                            <NumberField
                                label="Cols"
                                hint="Number of marker columns"
                                value={config.cols}
                                onChange={(cols) => update({ cols })}
                                min={1}
                                max={100}
                                whole
                            />
                        )}
                    </>
                )}
                {screen ? (
                    <>
                        <NumberField
                            label="Ring diameter"
                            hint="Outer edge to outer edge. The radii, the ring width and the pitch scale with it, and the grid refits."
                            unit="mm"
                            value={ringgridDrawnMarkerDiameterMm(config)}
                            onChange={(mm) => update(ringgridDiameterFields(config, mm))}
                            min={0}
                            step={0.5}
                            validate={(mm) => mm > 0}
                        />
                        <Readout label="Drawn ring">
                            {drawn ? `${formatDecimals(drawn.drawnMarkerDiameterPx, 2)} px` : UNKNOWN}
                        </Readout>
                    </>
                ) : (
                    <NumberField
                        label="Outer radius"
                        hint="Radius of the outer ring's centre line"
                        unit="mm"
                        value={config.markerOuterRadiusMm}
                        onChange={(markerOuterRadiusMm) => update({ markerOuterRadiusMm })}
                        min={0.1}
                        max={50}
                        step={0.1}
                    />
                )}
                <NumberField
                    label="Inner radius"
                    hint="Radius of the inner ring's centre line"
                    unit="mm"
                    value={config.markerInnerRadiusMm}
                    onChange={(markerInnerRadiusMm) => update({ markerInnerRadiusMm })}
                    min={0.1}
                    max={50}
                    step={0.1}
                />
                <NumberField
                    label="Pitch"
                    hint={
                        hex
                            ? "Axial hex pitch; neighbouring markers are pitch × √3 apart"
                            : "Centre-to-centre spacing between neighbouring markers"
                    }
                    unit="mm"
                    value={config.pitchMm}
                    onChange={(pitchMm) => update({ pitchMm })}
                    min={0.5}
                    max={100}
                    step={0.5}
                />
                {coding !== "plain" && (
                    <NumberField
                        label="Ring width"
                        hint="Stroke width of both rings"
                        unit="mm"
                        value={config.markerRingWidthMm}
                        onChange={(markerRingWidthMm) => update({ markerRingWidthMm })}
                        min={0.05}
                        max={10}
                        step={0.05}
                    />
                )}
            </div>
        </Section>
    );
}
