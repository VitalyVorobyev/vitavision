import type { UiGroup, UiSchema } from "@vitavision/forms";

import {
    chessAdvancedPaths,
    chessDetectionPaths,
    chessDetectorFields,
    chessDetectorHidden,
    chessPyramidPath,
    radonAdvancedPaths,
    radonDetectionPaths,
    radonDetectorFields,
} from "../chessDetectorUi";
import { hidden, hideContainers } from "../schemaTools";
import { schema } from "./schema";

/** The detector strategy a `DetectorConfig` document selects. */
export type DetectorStrategy = "chess" | "radon";

/** The strategy of `config`: Radon when its `strategy` is the `radon` variant, else ChESS. */
export function strategyOf(config: unknown): DetectorStrategy {
    const strategy = (config as { strategy?: unknown } | null)?.strategy;
    return strategy !== null && typeof strategy === "object" && "radon" in strategy ? "radon" : "chess";
}

/** The library's propagated position uncertainty, with the image noise estimated per image. */
export const PROPAGATED_UNCERTAINTY = { propagated: { noise: "estimate" } } as const;

/**
 * Whether a `DetectorConfig` document asks for a position uncertainty (anything but `"off"`).
 * The form offers it as one switch (`StrategyConfigForm`), not as the schema's field.
 */
export const uncertaintyOn = (config: unknown): boolean => {
    const uncertainty = (config as { uncertainty?: unknown } | null)?.uncertainty;
    return uncertainty !== undefined && uncertainty !== "off";
};

const chessGroups: UiGroup[] = [
    { id: "detection", title: "Detection", fields: chessDetectionPaths("") },
    { id: "pyramid", title: "Pyramid", collapsible: true, fields: [chessPyramidPath("")] },
    { id: "advanced", title: "Advanced", collapsible: true, fields: chessAdvancedPaths("") },
];

const radonGroups: UiGroup[] = [
    { id: "detection", title: "Detection", fields: radonDetectionPaths() },
    { id: "pyramid", title: "Pyramid", collapsible: true, fields: [chessPyramidPath("")] },
    { id: "advanced", title: "Advanced", collapsible: true, fields: radonAdvancedPaths() },
];

/** Fields deliberately not offered by the ChESS form; the schema's other fields are all in a group. */
export const hiddenPaths: string[] = [...chessDetectorHidden("")];

/** Fields deliberately not offered by the Radon form: the same selector and switch. */
export const radonHiddenPaths: string[] = [...chessDetectorHidden("")];

/** The form while the ChESS strategy is selected. */
export const ui: UiSchema = {
    groups: chessGroups,
    fields: { ...chessDetectorFields(""), ...hidden(...hiddenPaths), ...hideContainers(schema, chessGroups) },
};

/** The form while the Radon strategy is selected. */
export const radonUi: UiSchema = {
    groups: radonGroups,
    fields: { ...radonDetectorFields(), ...hidden(...radonHiddenPaths), ...hideContainers(schema, radonGroups) },
};
