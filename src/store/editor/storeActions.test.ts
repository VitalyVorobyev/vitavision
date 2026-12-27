import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SimulatedView } from "../../lib/camsim/view";
import { useEditorStore, type Feature, type LineFeature, type RegionFeature } from "./useEditorStore";

const initial = useEditorStore.getState();
const store = () => useEditorStore.getState();
const revoked = vi.fn();

beforeEach(() => {
    revoked.mockClear();
    // jsdom has none.
    URL.revokeObjectURL = revoked;
});
afterEach(() => useEditorStore.setState(initial, true));

const found = (id: string, algorithmId: string): Feature => ({
    id,
    type: "point",
    source: "algorithm",
    algorithmId,
    x: 10,
    y: 20,
});
const line = (id: string): LineFeature => ({ id, type: "line", source: "manual", points: [0, 0, 50, 0] });

describe("replaceAlgorithmFeatures", () => {
    const ids = () => store().features.map((f) => f.id);

    it("swaps one algorithm's features and leaves the others", () => {
        store().replaceAlgorithmFeatures("chess-corners", [found("a1", "")]);
        store().replaceAlgorithmFeatures("chessboard", [found("b1", "")]);
        store().replaceAlgorithmFeatures("chess-corners", [found("a2", ""), found("a3", "")]);
        expect(ids()).toEqual(["b1", "a2", "a3"]);
        expect(store().features.map((f) => f.algorithmId)).toEqual(["chessboard", "chess-corners", "chess-corners"]);
    });

    it("deselects a feature it replaced and no other", () => {
        store().replaceAlgorithmFeatures("chess-corners", [found("a1", "")]);
        store().setSelectedFeatureId("a1");
        store().replaceAlgorithmFeatures("chessboard", [found("b1", "")]);
        expect(store().selectedFeatureId).toBe("a1");
        store().replaceAlgorithmFeatures("chess-corners", []);
        expect(store().selectedFeatureId).toBeNull();
    });
});

describe("regions", () => {
    const drawn = (algorithmId: string): RegionFeature | null | undefined => store().regions[algorithmId];

    beforeEach(() => store().setImage("a.png", 10, 10, "a", "plate"));

    it("a sample's region is given once and selected", () => {
        store().seedRegion("caliper", line("seed"));
        expect(drawn("caliper")?.id).toBe("seed");
        expect(store().selectedFeatureId).toBe("seed");
        store().seedRegion("caliper", line("again"));
        expect(drawn("caliper")?.id).toBe("seed");
    });

    it("a deleted, cleared or absent region is not brought back", () => {
        store().setSelectedAlgorithmId("caliper");
        store().seedRegion("caliper", line("seed"));
        store().setRegion(null);
        store().seedRegion("caliper", line("again"));
        expect(drawn("caliper")).toBeNull();

        store().setRegion(line("drawn"));
        store().clearFeatures();
        store().seedRegion("caliper", line("again"));
        expect(drawn("caliper")).toBeNull();

        store().seedRegion("shape-match", null);
        store().seedRegion("shape-match", line("again"));
        expect(drawn("shape-match")).toBeNull();
    });

    it("each algorithm keeps its own", () => {
        store().setSelectedAlgorithmId("caliper");
        store().setRegion(line("mine"));
        store().setSelectedAlgorithmId("shape-match");
        store().setRegion(null);
        expect(drawn("caliper")?.id).toBe("mine");
    });

    it("another image starts over", () => {
        store().seedRegion("caliper", null);
        store().setImage("b.png", 10, 10, "b", "plate");
        store().seedRegion("caliper", line("seed"));
        expect(drawn("caliper")?.id).toBe("seed");
    });

    it("choosing an algorithm puts the drawing tool down", () => {
        store().setActiveTool("REGION");
        store().setSelectedAlgorithmId("shape-match");
        expect(store().activeTool).toBe("SELECT");
    });
});

describe("enterLab", () => {
    const link = (key: string, algorithmId: string, config: unknown = null, sampleId: "charuco" | null = null) => ({
        key,
        algorithmId,
        config,
        sampleId,
    });
    const openResult = () => {
        store().setImage("/charuco.png", 10, 10, "ChArUco", "charuco");
        store().replaceAlgorithmFeatures("charuco", [found("c", "")]);
        store().setLastAlgorithmResult("charuco", {});
        store().setPanelMode("results");
    };

    it("applies a link once per navigation and keeps later edits", () => {
        store().enterLab("calib-targets", link("nav-1", "charuco", { a: 1 }, "charuco"));
        store().setSelectedAlgorithmId("chessboard");
        store().setAlgorithmConfig("chessboard", { value: { b: 2 }, sampleId: "charuco" });
        store().enterLab("calib-targets", link("nav-1", "charuco", { a: 1 }, "charuco"));
        expect(store()).toMatchObject({
            selectedAlgorithmId: "chessboard",
            algorithmConfigs: {
                charuco: { value: { a: 1 }, sampleId: "charuco" },
                chessboard: { value: { b: 2 }, sampleId: "charuco" },
            },
        });
        store().enterLab("calib-targets", link("nav-2", "puzzlepole"));
        expect(store()).toMatchObject({ selectedAlgorithmId: "puzzlepole", algorithmConfigs: {} });
    });

    it("closes the image of another lab with its results, whatever the link asks for", () => {
        for (const sampleId of [null, "charuco"] as const) {
            store().enterLab("calib-targets", link(`a-${sampleId}`, "charuco"));
            openResult();
            store().enterLab("radsym", link(`b-${sampleId}`, "radsym", null, sampleId));
            expect(store()).toMatchObject({
                imageSrc: null,
                features: [],
                lastAlgorithmResult: null,
                selectedAlgorithmId: "radsym",
                panelMode: "configure",
            });
        }
    });

    it("keeps the image and its results within the lab, unless the link names another sample", () => {
        store().enterLab("calib-targets", link("a", "charuco"));
        openResult();
        store().setGalleryMode(true);
        store().enterLab("calib-targets", link("b", "charuco", null, "charuco"));
        expect(store()).toMatchObject({ imageSrc: "/charuco.png", galleryMode: false, panelMode: "configure" });
        expect(store().features).toHaveLength(1);

        store().setImage("blob:mine", 10, 10, "mine.png");
        store().enterLab("calib-targets", link("c", "charuco", null, "charuco"));
        expect(store().imageSrc).toBeNull();
    });

    it("takes an image handed over by the target generator, with the link's config on it", () => {
        store().enterLab("radsym", link("a", "radsym"));
        openResult();
        const view = {} as SimulatedView;
        store().setSimulatedImage("blob:view", 20, 10, "Camera view", view);
        store().enterLab("ringgrid", link("b", "ringgrid", { board: 1 }));
        expect(store()).toMatchObject({
            labSlug: "ringgrid",
            imageSrc: "blob:view",
            simulation: view,
            galleryMode: false,
            features: [],
            selectedAlgorithmId: "ringgrid",
            algorithmConfigs: { ringgrid: { value: { board: 1 }, sampleId: "upload" } },
        });
        expect(revoked).not.toHaveBeenCalled();

        store().enterLab("radsym", link("c", "radsym"));
        expect(store()).toMatchObject({ imageSrc: null, simulation: null });
        expect(revoked).toHaveBeenCalledExactlyOnceWith("blob:view");
    });
});

describe("leaveLab", () => {
    it("revokes and drops the uploads, and the open image when it is one", () => {
        const samples = store().galleryImages;
        store().addGalleryImage({ id: "u", src: "blob:u", name: "u.png", sampleId: "upload" });
        store().addGalleryImage({ id: "v", src: "blob:v", name: "v.png", sampleId: "upload" });
        store().setImage("blob:u", 10, 10, "u.png");
        store().replaceAlgorithmFeatures("chessboard", [found("c", "")]);
        store().leaveLab();
        expect(revoked.mock.calls.flat()).toEqual(["blob:u", "blob:v"]);
        expect(store()).toMatchObject({ galleryImages: samples, imageSrc: null, features: [] });
    });

    it("keeps an open sample and its results", () => {
        store().setImage("/charuco.png", 10, 10, "ChArUco", "charuco");
        store().replaceAlgorithmFeatures("charuco", [found("c", "")]);
        store().leaveLab();
        expect(store().imageSrc).toBe("/charuco.png");
        expect(store().features).toHaveLength(1);
    });
});
