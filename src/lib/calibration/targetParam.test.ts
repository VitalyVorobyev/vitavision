import { describe, expect, it } from "vitest";

import { CALIBRATION_TARGET_KINDS, defaultCalibrationTarget, type CalibrationTarget } from "./target";
import { targetSummary } from "./targetFields";
import { calibrateLink, decodeTarget, encodeTarget, TARGET_PARAM } from "./targetParam";

const charuco = defaultCalibrationTarget("charuco") as Extract<CalibrationTarget, { kind: "charuco" }>;

/** The text of a charuco target with some of its config replaced by what no form can produce. */
const broken = (config: object) => encodeTarget({ ...charuco, config: { ...charuco.config, ...config } });

describe("a target in the page's address", () => {
    it.each(CALIBRATION_TARGET_KINDS)("%s survives the way through a link", (kind) => {
        const target = defaultCalibrationTarget(kind);
        const url = new URL(calibrateLink(target), "https://example.org");
        expect(url.pathname).toBe("/tools/calibrate");
        expect(decodeTarget(url.searchParams.get(TARGET_PARAM))).toEqual(target);
    });

    it("the edited numbers come through", () => {
        const target = { ...charuco, config: { ...charuco.config, rows: 5, squareSizeMm: 29.87 } };
        expect(decodeTarget(encodeTarget(target))).toEqual(target);
    });

    it("a sparse ring grid scaled on the screen comes through with readable sizes", () => {
        const ring = defaultCalibrationTarget("ringgrid") as Extract<CalibrationTarget, { kind: "ringgrid" }>;
        const third = { ...ring.config, codePeriod: 4, pitchMm: 8 / 3, rows: 140 };
        expect(decodeTarget(encodeTarget({ ...ring, config: third }))).toEqual({
            ...ring,
            config: { ...third, pitchMm: 2.66667 },
        });
        expect(decodeTarget(encodeTarget({ ...ring, config: { ...third, codePeriod: 0 } }))).toBeNull();
    });

    it.each([
        ["nothing", null],
        ["other text", "chessboard"],
        ["an unknown kind", '{"kind":"puzzlepole","config":{}}'],
        ["a number out of range", broken({ squareSizeMm: -1 })],
        ["a fraction of a row", broken({ rows: 5.5 })],
        ["text for a number", broken({ rows: "5" })],
    ])("%s is no target", (_, text) => {
        expect(decodeTarget(text)).toBeNull();
    });

    it("one line names the target", () => {
        expect(targetSummary(charuco)).toMatch(/^ChArUco \d+ × \d+, [\d.]+ mm$/);
    });
});
