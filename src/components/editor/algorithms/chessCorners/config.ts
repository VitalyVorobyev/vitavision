import {
    CHESS_CORNERS_DEFAULTS,
    CHESS_CORNERS_FAST,
    CHESS_CORNERS_THOROUGH,
    RADON_DEFAULTS,
} from "../chessDetectorDefaults";
import type { AlgorithmPreset, ConfigDocument } from "../types";

/**
 * The config is the package's `DetectorConfig` document, as `schemas/detector_config.json`
 * describes it. The editor starts from the library default, the middle of its three levels.
 */
export const initialConfig: ConfigDocument = CHESS_CORNERS_DEFAULTS;

/** What switching the form to Radon loads: the library's `DetectorConfig.radon()`, unchanged. */
export const radonConfig: ConfigDocument = RADON_DEFAULTS;

/** The library's three speed levels, with the square sizes its documentation gives for each. */
export const presets: AlgorithmPreset[] = [
    { label: "Fast", description: "Squares of about 14 px and up", config: structuredClone(CHESS_CORNERS_FAST) },
    { label: "Balanced", description: "Squares of about 7 px and up", config: structuredClone(initialConfig) },
    { label: "Thorough", description: "Squares of about 5 px and up", config: structuredClone(CHESS_CORNERS_THOROUGH) },
];
