/**
 * The target in the calibration page's address (`?target=`), so a link from the target generator
 * brings the printed target along and a reload keeps it.
 */

import { CALIBRATE_PATH } from "../calibrateLink";
import { CALIBRATION_TARGET_KINDS, defaultCalibrationTarget, type CalibrationTarget } from "./target";
import { TARGET_FIELDS } from "./targetFields";

export const TARGET_PARAM = "target";

/** Numbers go in with six significant digits: a ring grid scaled in the generator has many more. */
export function encodeTarget({ kind, config }: CalibrationTarget): string {
    return JSON.stringify({ kind, ...config }, (_, value: unknown) =>
        typeof value === "number" ? Number(value.toPrecision(6)) : value,
    );
}

export function calibrateLink(target: CalibrationTarget): string {
    return `${CALIBRATE_PATH}?${new URLSearchParams({ [TARGET_PARAM]: encodeTarget(target) }).toString()}`;
}

/** The string fields with a fixed set of values; a dictionary name is checked by the detector. */
const CHOICES: Readonly<Record<string, readonly string[]>> = {
    lattice: ["hex", "rect"],
    marking: ["coded", "plain"],
    profile: ["baseline", "extended"],
};

const isCell = (value: unknown): boolean => {
    const { i, j } = (value as { cell?: { i?: unknown; j?: unknown } } | null)?.cell ?? {};
    return [i, j].every((v) => Number.isInteger(v) && (v as number) >= 0);
};

/** The target `encodeTarget` wrote; null for anything else, down to a number out of its bounds. */
export function decodeTarget(text: string | null): CalibrationTarget | null {
    let given: Record<string, unknown>;
    try {
        const parsed: unknown = JSON.parse(text ?? "null");
        if (typeof parsed !== "object" || parsed === null) return null;
        given = parsed as Record<string, unknown>;
    } catch {
        return null;
    }
    const kind = CALIBRATION_TARGET_KINDS.find((k) => k === given["kind"]);
    if (!kind) return null;
    const { config: defaults } = defaultCalibrationTarget(kind);
    const config: Record<string, unknown> = {};
    for (const [key, fallback] of Object.entries(defaults)) {
        const value = given[key];
        if (typeof value !== typeof fallback) return null;
        if (typeof value === "number") {
            const field = TARGET_FIELDS[kind].find((f) => f.key === key);
            if (!field) return null;
            if (value !== field.off && !(value >= field.min && value <= field.max)) return null;
            if (field.step === 1 && !Number.isInteger(value)) return null;
        }
        if (typeof value === "string" && CHOICES[key] && !CHOICES[key].includes(value)) return null;
        if (Array.isArray(fallback)) {
            if (!Array.isArray(value) || value.length !== fallback.length || !value.every(isCell)) return null;
        }
        config[key] = value;
    }
    return { kind, config } as unknown as CalibrationTarget;
}
