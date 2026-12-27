import { describe, expect, it } from "vitest";
import { radonConfig } from "../components/editor/algorithms/chessCorners/config";
import { ALGORITHM_MANIFEST } from "../components/editor/algorithms/registry";
import { readDeepLink } from "../hooks/useEditorDeepLink";
import { getRunLab } from "../hooks/useRunLab";
import { ALGORITHM_SAMPLES, buildLabRunLink, isRunLab, labOfAlgorithm, RUN_LABS } from "./labRunLink";

const registered = ALGORITHM_MANIFEST.map((entry) => entry.id).sort();

describe("labRunLink", () => {
    it("has a sample and exactly one lab for each registered algorithm", () => {
        expect(Object.keys(ALGORITHM_SAMPLES).sort()).toEqual(registered);
        expect(
            Object.values(RUN_LABS)
                .flatMap((lab): readonly string[] => lab.algorithms)
                .sort(),
        ).toEqual(registered);
    });

    it("opens the algorithm's lab with the algorithm and its sample image", () => {
        expect(buildLabRunLink("ringgrid")).toBe("/labs/ringgrid/run?algo=ringgrid&sample=ringgrid");
        expect(buildLabRunLink("charuco")).toBe("/labs/calib-targets/run?algo=charuco&sample=charuco");
    });

    it("carries a named preset as the config the run page reads back", () => {
        const [path, search] = buildLabRunLink("chess-corners", "radon").split("?");
        expect(path).toBe("/labs/chess-corners/run");
        expect(readDeepLink(new URLSearchParams(search), getRunLab("chess-corners"))).toEqual({
            algorithmId: "chess-corners",
            sampleId: "chessboard",
            config: radonConfig,
        });
    });

    it("goes to the labs for an algorithm no lab runs", () => {
        expect(buildLabRunLink("unknown")).toBe("/labs");
        expect(labOfAlgorithm("constructor")).toBeNull();
        expect(isRunLab("constructor")).toBe(false);
    });
});
