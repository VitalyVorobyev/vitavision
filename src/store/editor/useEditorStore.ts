import { useMemo } from "react";
import { create } from "zustand";
import type { StageView } from "@vitavision/stage2d";
import type {
    SampleId,
    Feature,
    GalleryImage,
    ToolType,
    PanelMode,
    OverlayVisibilityKey,
    OverlayToggles,
    RunHistoryEntry,
    AlgorithmConfigEntry,
    RegionFeature,
} from "./editorTypes";
import { SAMPLE_GALLERY_IMAGES } from "./galleryImages";
import type { SimulatedView } from "../../lib/camsim/view";
import type { HeatmapColormap, HeatmapImage } from "../../lib/heatmap";
import { registerUnsavedWork } from "../../lib/staleChunk";

// Re-export everything that used to live directly in this file so existing
// importers (types and helpers alike) keep working unchanged.
export type {
    ToolType,
    FeatureType,
    FeatureSource,
    SampleId,
    Point2D,
    GridCoords,
    GridCell,
    CellOffset,
    FeatureMeta,
    BaseFeature,
    PointFeature,
    LineFeature,
    PolylineFeature,
    BBoxFeature,
    DirectedAxis,
    DirectedPointFeature,
    RingMarkerEllipse,
    RingMarkerFeature,
    ArUcoMarkerFeature,
    CircleFeature,
    LabeledPointFeature,
    Feature,
    RegionFeature,
    GalleryImage,
    PanelMode,
    OverlayVisibilityKey,
    OverlayToggles,
    RunSummaryEntry,
    RunHistoryEntry,
    AlgorithmConfigEntry,
} from "./editorTypes";

const DEFAULT_OVERLAY_TOGGLES: OverlayToggles = {
    edges: true,
    labels: false,
};

const MAX_RUN_HISTORY = 20;

const DEFAULT_OVERLAY_VISIBILITY: Record<OverlayVisibilityKey, boolean> = {
    image: true,
    features: true,
    region: true,
    algorithmOverlay: true,
    uncertainty: true,
};

/** What a navigation to a lab's run page asks for. */
export interface LabLink {
    /** The router's key of the navigation. */
    key: string;
    algorithmId: string;
    config: unknown;
    sampleId: SampleId | null;
}

interface EditorState {
    /**
     * The lab the state belongs to; `null` before the first, and for an image handed over by the
     * target generator, which the next lab to open takes as its own.
     */
    labSlug: string | null;

    imageSrc: string | null;
    imageName: string | null;
    imageSampleId: SampleId;
    imageWidth: number;
    imageHeight: number;
    /** Set when the image is a simulated camera view of a generated target; null otherwise. */
    simulation: SimulatedView | null;

    activeTool: ToolType;
    selectedFeatureId: string | null;
    /** What the runs on this image found. */
    features: Feature[];
    /**
     * The region of each algorithm that reads one, by algorithm id, on this image. `null`: it had
     * one or was offered one (see `seedRegion`), and has none now.
     */
    regions: Record<string, RegionFeature | null>;

    /** The stage's view; `null` until the stage has been measured (it then opens fit). */
    view: StageView | null;

    galleryMode: boolean;
    galleryImages: GalleryImage[];

    panelMode: PanelMode;
    selectedAlgorithmId: string;
    /** Edited configs by algorithm id: kept here so they outlive the Configure view. */
    algorithmConfigs: Record<string, AlgorithmConfigEntry>;
    /** The router's key of the navigation whose link was last applied; `null` before the first. */
    appliedLinkKey: string | null;
    lastAlgorithmResult: { algorithmId: string; result: unknown } | null;
    runHistory: RunHistoryEntry[];
    overlayVisibility: Record<OverlayVisibilityKey, boolean>;
    featureGroupVisibility: Record<string, boolean>;
    overlayToggles: OverlayToggles;

    heatmapData: HeatmapImage | null;
    heatmapVisible: boolean;
    heatmapOpacity: number;
    heatmapColormap: HeatmapColormap;

    setImage: (src: string, width: number, height: number, name?: string, sampleId?: SampleId) => void;
    /** Open a simulated camera view: `setImage` plus the view it was rendered from. */
    setSimulatedImage: (src: string, width: number, height: number, name: string, simulation: SimulatedView) => void;
    /** Swap in a re-rendered view of the same size: keeps the stage view, drops results. */
    replaceSimulatedImage: (src: string, simulation: SimulatedView) => void;
    setActiveTool: (tool: ToolType) => void;
    setSelectedFeatureId: (id: string | null) => void;

    replaceAlgorithmFeatures: (algorithmId: string, features: Feature[]) => void;
    /** Draw, change or (`null`) delete the region of the selected algorithm. */
    setRegion: (region: RegionFeature | null) => void;
    /**
     * Give an algorithm its starting region on this image, selected, or none when it is `null`.
     * Once per algorithm and image, so a deleted region stays deleted.
     */
    seedRegion: (algorithmId: string, region: RegionFeature | null) => void;

    setView: (view: StageView | null) => void;

    setGalleryMode: (mode: boolean) => void;
    addGalleryImage: (img: GalleryImage) => void;

    setPanelMode: (mode: PanelMode) => void;
    setSelectedAlgorithmId: (id: string) => void;
    setAlgorithmConfig: (algorithmId: string, entry: AlgorithmConfigEntry) => void;
    /**
     * Start from a link to a lab: its algorithm and config, dropping earlier edits. An image of
     * another lab is closed with its results, and so is one the link's sample replaces. Once per
     * navigation: the same `key` again keeps what was changed since.
     */
    enterLab: (labSlug: string, link: LabLink) => void;
    /** Revoke the blob: URLs of the uploads and of a simulated view, and drop those images. */
    leaveLab: () => void;
    setLastAlgorithmResult: (algorithmId: string, result: unknown) => void;
    addRunToHistory: (entry: RunHistoryEntry) => void;
    clearFeatures: () => void;
    setFeatureGroupVisibility: (key: string, visible: boolean) => void;
    setOverlayVisibility: (key: OverlayVisibilityKey, visible: boolean) => void;
    setOverlayToggle: (key: keyof OverlayToggles, value: boolean) => void;

    setHeatmapData: (data: HeatmapImage | null) => void;
    setHeatmapVisible: (visible: boolean) => void;
    setHeatmapOpacity: (opacity: number) => void;
    setHeatmapColormap: (colormap: HeatmapColormap) => void;
}

/** A new image starts with no regions, results or overlays. */
const IMAGE_RESET = {
    view: null,
    simulation: null,
    activeTool: "SELECT",
    features: [],
    regions: {},
    selectedFeatureId: null,
    lastAlgorithmResult: null,
    runHistory: [],
    overlayVisibility: DEFAULT_OVERLAY_VISIBILITY,
    featureGroupVisibility: {},
    overlayToggles: DEFAULT_OVERLAY_TOGGLES,
    panelMode: "configure",
    heatmapData: null,
    heatmapVisible: false,
    heatmapOpacity: 0.5,
    heatmapColormap: "magma",
} satisfies Partial<EditorState>;

const NO_IMAGE = {
    ...IMAGE_RESET,
    imageSrc: null,
    imageName: null,
    imageSampleId: "upload",
    imageWidth: 0,
    imageHeight: 0,
} satisfies Partial<EditorState>;

const openedImage = (src: string, width: number, height: number, name?: string, sampleId?: SampleId) => ({
    ...IMAGE_RESET,
    imageSrc: src,
    imageName: name ?? null,
    imageSampleId: sampleId ?? "upload",
    imageWidth: width,
    imageHeight: height,
    galleryMode: false,
});

const isBlobUrl = (src: string | null): src is string => src?.startsWith("blob:") === true;

/** The open simulated view is in no gallery: whatever closes it revokes its URL. */
const revokeSimulated = ({ simulation, imageSrc }: EditorState) => {
    if (simulation && isBlobUrl(imageSrc)) URL.revokeObjectURL(imageSrc);
};

/** What a re-rendered simulated view drops: the results of the image it replaces. */
const RESULTS_RESET: Partial<EditorState> = {
    lastAlgorithmResult: null,
    runHistory: [],
    panelMode: "configure",
    heatmapData: null,
    heatmapVisible: false,
};

export const useEditorStore = create<EditorState>((set, get) => ({
    labSlug: null,

    ...NO_IMAGE,

    setImage: (...image) => {
        revokeSimulated(get());
        set(openedImage(...image));
    },
    setSimulatedImage: (src, width, height, name, simulation) => {
        revokeSimulated(get());
        set({ ...openedImage(src, width, height, name), simulation, labSlug: null });
    },
    replaceSimulatedImage: (src, simulation) =>
        set({ imageSrc: src, simulation, features: [], selectedFeatureId: null, ...RESULTS_RESET }),
    setActiveTool: (tool) => set({ activeTool: tool }),
    setSelectedFeatureId: (id) => set({ selectedFeatureId: id }),

    replaceAlgorithmFeatures: (algorithmId, features) =>
        set((state) => {
            const replaced = (feature: Feature) => feature.algorithmId === algorithmId;
            return {
                features: [
                    ...state.features.filter((feature) => !replaced(feature)),
                    ...features.map((feature): Feature => ({ ...feature, source: "algorithm", algorithmId })),
                ],
                selectedFeatureId: state.features.some((f) => replaced(f) && f.id === state.selectedFeatureId)
                    ? null
                    : state.selectedFeatureId,
            };
        }),

    setRegion: (region) => set((state) => ({ regions: { ...state.regions, [state.selectedAlgorithmId]: region } })),
    seedRegion: (algorithmId, region) =>
        set((state) =>
            algorithmId in state.regions
                ? state
                : {
                      regions: { ...state.regions, [algorithmId]: region },
                      ...(region && { selectedFeatureId: region.id }),
                  },
        ),

    setView: (view) => set({ view }),

    galleryMode: true,
    galleryImages: SAMPLE_GALLERY_IMAGES,
    setGalleryMode: (mode) => set({ galleryMode: mode }),
    addGalleryImage: (img) => set((state) => ({ galleryImages: [...state.galleryImages, img] })),

    selectedAlgorithmId: "chess-corners",
    algorithmConfigs: {},
    appliedLinkKey: null,

    setPanelMode: (mode) => set({ panelMode: mode }),
    setSelectedAlgorithmId: (id) => set({ selectedAlgorithmId: id, activeTool: "SELECT" }),
    setAlgorithmConfig: (algorithmId, entry) =>
        set((state) => ({ algorithmConfigs: { ...state.algorithmConfigs, [algorithmId]: entry } })),
    enterLab: (labSlug, { key, algorithmId, config, sampleId }) => {
        const state = get();
        if (state.labSlug === labSlug && state.appliedLinkKey === key) return;
        const ofAnotherLab = state.labSlug !== null && state.labSlug !== labSlug;
        const closes = ofAnotherLab || (sampleId !== null && sampleId !== state.imageSampleId);
        if (closes) revokeSimulated(state);
        const imageSampleId = closes ? NO_IMAGE.imageSampleId : state.imageSampleId;
        set({
            ...(closes && NO_IMAGE),
            labSlug,
            appliedLinkKey: key,
            selectedAlgorithmId: algorithmId,
            algorithmConfigs:
                config === null ? {} : { [algorithmId]: { value: config, sampleId: sampleId ?? imageSampleId } },
            panelMode: "configure",
            activeTool: "SELECT",
            galleryMode: sampleId === null && (closes || state.galleryMode),
        });
    },
    leaveLab: () => {
        const { galleryImages, imageSrc } = get();
        const urls = new Set([...galleryImages.map((image) => image.src), imageSrc].filter(isBlobUrl));
        if (urls.size === 0) return;
        for (const url of urls) URL.revokeObjectURL(url);
        set({
            galleryImages: galleryImages.filter((image) => !isBlobUrl(image.src)),
            ...(isBlobUrl(imageSrc) && NO_IMAGE),
        });
    },
    setLastAlgorithmResult: (algorithmId, result) =>
        set({
            lastAlgorithmResult: { algorithmId, result },
        }),
    addRunToHistory: (entry) =>
        set((state) => ({
            runHistory: [entry, ...state.runHistory].slice(0, MAX_RUN_HISTORY),
        })),
    clearFeatures: () =>
        set((state) => ({
            ...IMAGE_RESET,
            view: state.view,
            simulation: state.simulation,
            regions: { ...state.regions, [state.selectedAlgorithmId]: null },
        })),
    setFeatureGroupVisibility: (key, visible) =>
        set((state) => ({
            featureGroupVisibility: { ...state.featureGroupVisibility, [key]: visible },
        })),
    setOverlayVisibility: (key, visible) =>
        set((state) => ({
            overlayVisibility: { ...state.overlayVisibility, [key]: visible },
        })),
    setOverlayToggle: (key, value) =>
        set((state) => ({
            overlayToggles: { ...state.overlayToggles, [key]: value },
        })),

    setHeatmapData: (data) => set({ heatmapData: data }),
    setHeatmapVisible: (visible) => set({ heatmapVisible: visible }),
    setHeatmapOpacity: (opacity) => set({ heatmapOpacity: opacity }),
    setHeatmapColormap: (colormap) => set({ heatmapColormap: colormap }),
}));

/** The region of the selected algorithm, and every feature on the canvas: that region, then the results. */
export function useShownFeatures(): { region: RegionFeature | null; shown: Feature[] } {
    const region = useEditorStore((s) => s.regions[s.selectedAlgorithmId] ?? null);
    const features = useEditorStore((s) => s.features);
    return useMemo(() => ({ region, shown: region ? [region, ...features] : features }), [region, features]);
}

// Uploads and features live only in this store: a page reload loses them.
registerUnsavedWork(() => {
    const { imageSrc, galleryImages, features } = useEditorStore.getState();
    return features.length > 0 || isBlobUrl(imageSrc) || galleryImages.some((image) => isBlobUrl(image.src));
});
