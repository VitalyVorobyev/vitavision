// Ring grids and PuzzlePoles beyond the generator's defaults, for the unit tests and
// scripts/test-target-generators.ts.

import { DEFAULT_PUZZLEPOLE, DEFAULT_RINGGRID, INITIAL_STATE } from "../../components/targetgen/reducer";
import type { PageConfig, PuzzlepoleConfig, RingGridConfig } from "../../components/targetgen/types";

interface TargetCase<TConfig> {
    name: string;
    config: TConfig;
    page: PageConfig;
}

export const A4_LANDSCAPE: PageConfig = INITIAL_STATE.page;
const A4_PORTRAIT: PageConfig = { ...A4_LANDSCAPE, orientation: "portrait" };

export const RINGGRID_CASES: (TargetCase<RingGridConfig> & {
    /** The `target_preset_json` name this config rebuilds. */
    libraryPreset?: string;
})[] = [
    { name: "default", config: DEFAULT_RINGGRID, page: A4_LANDSCAPE },
    {
        name: "compact-10mm",
        config: {
            ...DEFAULT_RINGGRID,
            rows: 9,
            longRowCols: 8,
            pitchMm: 10,
            markerOuterRadiusMm: 6.5,
            markerInnerRadiusMm: 3.0,
            markerRingWidthMm: 1.0,
        },
        page: A4_LANDSCAPE,
    },
    {
        name: "large-extended",
        config: {
            ...DEFAULT_RINGGRID,
            rows: 34,
            longRowCols: 38,
            pitchMm: 3.5,
            markerOuterRadiusMm: 2.5,
            markerInnerRadiusMm: 1.1,
            markerRingWidthMm: 0.4,
            profile: "extended",
        },
        page: A4_LANDSCAPE,
    },
    {
        name: "library-default-hex",
        libraryPreset: "default_hex",
        config: {
            ...DEFAULT_RINGGRID,
            markerOuterRadiusMm: 4.8,
            markerInnerRadiusMm: 3.2,
            markerRingWidthMm: 1.152,
        },
        page: A4_LANDSCAPE,
    },
    {
        name: "library-rect-24x24",
        libraryPreset: "rect_24x24",
        config: {
            ...DEFAULT_RINGGRID,
            lattice: "rect",
            marking: "plain",
            rows: 24,
            cols: 24,
            pitchMm: 14,
            markerOuterRadiusMm: 5.6,
            markerInnerRadiusMm: 2.8,
            originDots: true,
        },
        page: { ...A4_LANDSCAPE, sizeKind: "custom", customWidthMm: 360, customHeightMm: 360 },
    },
];

export const PUZZLEPOLE_CASES: TargetCase<PuzzlepoleConfig>[] = [
    { name: "small", config: DEFAULT_PUZZLEPOLE, page: A4_LANDSCAPE },
    {
        name: "medium",
        config: { ...DEFAULT_PUZZLEPOLE, circumferenceSquares: 24, startRow: 75, axialSquares: 8 },
        page: A4_PORTRAIT,
    },
];
