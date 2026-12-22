import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useEditorStore, type Feature } from "../../../store/editor/useEditorStore";
import { loadAlgorithm } from "../algorithms/registry";
import type * as FeatureIo from "../featureIo";
import { downloadJson } from "../featureIo";
import FeatureListPanel from "./FeatureListPanel";
import ResultsPanel from "./ResultsPanel";

vi.mock("../featureIo", async (original) => ({
    ...(await original<typeof FeatureIo>()),
    downloadJson: vi.fn(),
}));

const initial = useEditorStore.getState();
beforeEach(() => vi.clearAllMocks());
afterEach(() => useEditorStore.setState(initial, true));

describe("Download JSON", () => {
    const raw = { config: { sweep: true, configs: [] }, result: null };
    const miss = {
        summary: { corner_count: 0, rings_seen: 0, runtime_ms: 4 },
        detection: { kind: "puzzlepole", corners: [] },
        decode: null,
        spec: null,
        quality: null,
        raw,
    };

    it("saves the library's own output of the run", async () => {
        await loadAlgorithm("puzzlepole");
        useEditorStore.setState({ lastAlgorithmResult: { algorithmId: "puzzlepole", result: miss } });
        render(<ResultsPanel />);
        fireEvent.click(screen.getByRole("button", { name: "Download JSON" }));
        expect(downloadJson).toHaveBeenCalledWith(
            { tool: "calib-targets", algorithm: "puzzlepole", time_ms: 4, ...raw },
            "vitavision_puzzlepole_result.json",
        );
    });

    it("is offered only by an algorithm that has one", async () => {
        await loadAlgorithm("chess-corners");
        const result = { summary: { count: 0, median_sigma_px: null, noise_sigma: null, runtime_ms: 1 }, corners: [] };
        useEditorStore.setState({ lastAlgorithmResult: { algorithmId: "chess-corners", result } });
        render(<ResultsPanel />);
        expect(screen.getByText("ChESS Corners Results")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Download JSON" })).toBeNull();
    });
});

describe("the selected corner", () => {
    it.each<Feature>([
        { id: "a", type: "point", source: "algorithm", x: 1, y: 2 },
        {
            id: "a",
            type: "labeled_point",
            source: "algorithm",
            x: 1,
            y: 2,
            score: 1,
            gridIndex: { i: 0, j: 0 },
            masterId: 1,
        },
    ])("shows σ major and σ minor of a $type with a covariance", (corner) => {
        const covariance = { xx: 0.04, xy: 0, yy: 0.01 };
        useEditorStore.setState({ features: [{ ...corner, covariance } as Feature], selectedFeatureId: "a" });
        render(<FeatureListPanel />);
        expect(screen.getByText("σ major").nextSibling).toHaveTextContent("0.200 px");
        expect(screen.getByText("σ minor").nextSibling).toHaveTextContent("0.100 px");
    });
});
