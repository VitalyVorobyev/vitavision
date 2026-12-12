import { describe, expect, it } from "vitest";
import { arucoDictionaryLabel, sortArucoDictionaries } from "./arucoDictionaries";

// The names `list_aruco_dictionaries()` returns on calib-targets 0.18, in the library's order.
const LIBRARY_ORDER = [
    "DICT_4X4_100",
    "DICT_4X4_1000",
    "DICT_4X4_250",
    "DICT_4X4_50",
    "DICT_5X5_100",
    "DICT_5X5_1000",
    "DICT_5X5_250",
    "DICT_5X5_50",
    "DICT_6X6_100",
    "DICT_6X6_1000",
    "DICT_6X6_250",
    "DICT_6X6_50",
    "DICT_7X7_100",
    "DICT_7X7_1000",
    "DICT_7X7_250",
    "DICT_7X7_50",
    "DICT_APRILTAG_16h5",
    "DICT_APRILTAG_25h9",
    "DICT_APRILTAG_36h10",
    "DICT_APRILTAG_36h11",
    "DICT_ARUCO_MIP_36h12",
    "DICT_ARUCO_ORIGINAL",
];

describe("arucoDictionaryLabel", () => {
    it.each([
        ["DICT_4X4_50", "4x4 (50)"],
        ["DICT_7X7_1000", "7x7 (1000)"],
        ["DICT_APRILTAG_16h5", "AprilTag 16h5"],
        ["DICT_APRILTAG_36h11", "AprilTag 36h11"],
        ["DICT_ARUCO_MIP_36h12", "ArUco MIP 36h12"],
        ["DICT_ARUCO_ORIGINAL", "ArUco Original"],
    ])("words %s as %s", (name, label) => {
        expect(arucoDictionaryLabel(name)).toBe(label);
    });

    it("leaves a name it does not recognise untouched", () => {
        expect(arucoDictionaryLabel("CUSTOM")).toBe("CUSTOM");
    });
});

describe("sortArucoDictionaries", () => {
    it("orders the bit-grid dictionaries by grid then pool size, then the other families as listed", () => {
        const sorted = sortArucoDictionaries(LIBRARY_ORDER);
        expect(sorted.slice(0, 5)).toEqual([
            "DICT_4X4_50",
            "DICT_4X4_100",
            "DICT_4X4_250",
            "DICT_4X4_1000",
            "DICT_5X5_50",
        ]);
        expect(sorted.slice(16)).toEqual(LIBRARY_ORDER.slice(16));
        expect(sorted).toHaveLength(LIBRARY_ORDER.length);
    });

    it("does not mutate its input", () => {
        const input = [...LIBRARY_ORDER];
        sortArucoDictionaries(input);
        expect(input).toEqual(LIBRARY_ORDER);
    });
});
