import { describe, expect, it } from "vitest";
import { puzzleboardConfigErrors, puzzlepoleOptionalFieldErrors } from "./constants";
import { DEFAULT_PUZZLEBOARD, DEFAULT_PUZZLEPOLE } from "../reducer";

// Each boundary below was measured against calib-targets 0.18 (`render_target_bundle_json`):
// origin_row 494 + 7 rows renders, 495 throws "origin + size exceeds 501x501"; rows 3 throws
// "must be in [4, 501]"; dot_diameter_rel 1 renders, 0 and 1.01 throw "must be in (0, 1]";
// a 10-wide pole renders from axial_start_col 490 and throws "not a valid axial extent" from 491.
describe("puzzleboardConfigErrors", () => {
    it("accepts the defaults and a board that ends exactly on the master pattern's edge", () => {
        expect(puzzleboardConfigErrors(DEFAULT_PUZZLEBOARD)).toEqual([]);
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, originRow: 494, originCol: 491 })).toEqual([]);
    });

    it("rejects an origin that pushes the board off the master pattern", () => {
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, originRow: 495 }).join()).toMatch(
            /Origin row 495 plus 7 rows.*at most 494/,
        );
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, originCol: 492 }).join()).toMatch(
            /Origin column 492 plus 10 columns.*at most 491/,
        );
    });

    it("rejects fewer than 4 squares and non-whole origins", () => {
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, rows: 3 }).join()).toMatch(
            /Rows must be a whole number/,
        );
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, originCol: -1 })).toHaveLength(1);
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, originRow: 1.5 })).toHaveLength(1);
    });

    it("accepts a dot diameter in (0, 1] only", () => {
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, dotDiameterRel: 1 })).toEqual([]);
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, dotDiameterRel: 0 })).toHaveLength(1);
        expect(puzzleboardConfigErrors({ ...DEFAULT_PUZZLEBOARD, dotDiameterRel: 1.01 })).toHaveLength(1);
    });
});

describe("puzzlepoleOptionalFieldErrors", () => {
    it("accepts the defaults and the last start column that fits", () => {
        expect(puzzlepoleOptionalFieldErrors(DEFAULT_PUZZLEPOLE)).toEqual([]);
        expect(puzzlepoleOptionalFieldErrors({ ...DEFAULT_PUZZLEPOLE, axialStartCol: 490 })).toEqual([]);
    });

    it("rejects a strip that runs past the master pattern, with the largest start column", () => {
        expect(puzzlepoleOptionalFieldErrors({ ...DEFAULT_PUZZLEPOLE, axialStartCol: 491 }).join()).toMatch(
            /start column at most 490/,
        );
    });

    it("rejects a non-whole start column and a dot diameter outside (0, 1]", () => {
        expect(puzzlepoleOptionalFieldErrors({ ...DEFAULT_PUZZLEPOLE, axialStartCol: 2.5 })).toHaveLength(1);
        expect(puzzlepoleOptionalFieldErrors({ ...DEFAULT_PUZZLEPOLE, dotDiameterRel: 0 })).toHaveLength(1);
        expect(puzzlepoleOptionalFieldErrors({ ...DEFAULT_PUZZLEPOLE, dotDiameterRel: 1.5 })).toHaveLength(1);
    });
});
