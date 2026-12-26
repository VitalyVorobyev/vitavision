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
} from "./editorTypes";
import { normalizeFeature, normalizeImportedFeatures, isReadonlyFeature } from "./features";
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
    PolygonFeature,
    BBoxFeature,
    EllipseFeature,
    DirectedAxis,
    DirectedPointFeature,
    RingMarkerEllipse,
    RingMarkerFeature,
    ArUcoMarkerFeature,
    CircleFeature,
    LabeledPointFeature,
    Feature,
    GalleryImage,
    PanelMode,
    OverlayVisibilityKey,
    OverlayToggles,
    RunSummaryEntry,
    RunHistoryEntry,
    AlgorithmConfigEntry,
} from "./editorTypes";
export { normalizeImportedFeatures, isReadonlyFeature };

const DEFAULT_OVERLAY_TOGGLES: OverlayToggles = {
    edges: true,
    labels: false,
};

const MAX_RUN_HISTORY = 20;

const DEFAULT_OVERLAY_VISIBILITY: Record<OverlayVisibilityKey, boolean> = {
    image: true,
    features: true,
    annotations: true,
    algorithmOverlay: true,
    uncertainty: true,
};

interface EditorState {
    imageSrc: string | null;
    imageName: string | null;
    imageSampleId: SampleId;
    imageWidth: number;
    imageHeight: number;
    /** Set when the image is a simulated camera view of a generated target; null otherwise. */
    simulation: SimulatedView | null;

    activeTool: ToolType;
    toolVersion: number;
    selectedFeatureId: string | null;
    features: Feature[];
    /** The algorithms whose sample region has had its turn on this image (see `seedRegion`). */
    seededRegions: string[];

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
    /** Swap in a re-rendered view of the same size: keeps the stage view and manual features, drops results. */
    replaceSimulatedImage: (src: string, simulation: SimulatedView) => void;
    setActiveTool: (tool: ToolType) => void;
    setSelectedFeatureId: (id: string | null) => void;

    addFeature: (f: Feature) => void;
    updateFeature: (id: string, partial: Partial<Feature>) => void;
    deleteFeature: (id: string) => void;
    setFeatures: (features: Feature[]) => void;
    replaceAlgorithmFeatures: (algorithmId: string, features: Feature[]) => void;
    /**
     * Give an algorithm its starting region on this image: adds and selects `region`, or adds
     * nothing when it is `null`. Once per algorithm and image, so a deleted region stays deleted.
     */
    seedRegion: (algorithmId: string, region: Feature | null) => void;

    setView: (view: StageView | null) => void;

    setGalleryMode: (mode: boolean) => void;
    addGalleryImage: (img: GalleryImage) => void;

    setPanelMode: (mode: PanelMode) => void;
    setSelectedAlgorithmId: (id: string) => void;
    setAlgorithmConfig: (algorithmId: string, entry: AlgorithmConfigEntry) => void;
    /**
     * Start from a link's algorithm and config, dropping earlier edits. Once per navigation: opening
     * the Configure view again under the same `key` keeps what was changed since.
     */
    applyLink: (key: string, algorithmId: string, config: AlgorithmConfigEntry | null) => void;
    setLastAlgorithmResult: (algorithmId: string, result: unknown) => void;
    addRunToHistory: (entry: RunHistoryEntry) => void;
    clearRunHistory: () => void;
    clearFeatures: () => void;
    setFeatureGroupVisibility: (key: string, visible: boolean) => void;
    resetFeatureGroupVisibility: () => void;
    setOverlayVisibility: (key: OverlayVisibilityKey, visible: boolean) => void;
    setOverlayToggle: (key: keyof OverlayToggles, value: boolean) => void;

    setHeatmapData: (data: HeatmapImage | null) => void;
    setHeatmapVisible: (visible: boolean) => void;
    setHeatmapOpacity: (opacity: number) => void;
    setHeatmapColormap: (colormap: HeatmapColormap) => void;
}

/** Everything `setImage` resets: a new image starts with no features, results or overlays. */
const freshImageState = (
    src: string,
    width: number,
    height: number,
    name?: string,
    sampleId?: SampleId,
): Partial<EditorState> => ({
    view: null,
    imageSrc: src,
    imageName: name ?? null,
    imageSampleId: sampleId ?? "upload",
    imageWidth: width,
    imageHeight: height,
    simulation: null,
    features: [],
    seededRegions: [],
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
});

/** What a re-rendered simulated view drops: the results of the image it replaces. */
const RESULTS_RESET: Partial<EditorState> = {
    lastAlgorithmResult: null,
    runHistory: [],
    panelMode: "configure",
    heatmapData: null,
    heatmapVisible: false,
};

export const useEditorStore = create<EditorState>((set) => ({
    imageSrc: null,
    imageName: null,
    imageSampleId: "upload",
    imageWidth: 0,
    imageHeight: 0,
    simulation: null,

    activeTool: "SELECT",
    toolVersion: 0,
    selectedFeatureId: null,
    features: [],
    seededRegions: [],

    view: null,

    setImage: (src, width, height, name, sampleId) => set(freshImageState(src, width, height, name, sampleId)),
    setSimulatedImage: (src, width, height, name, simulation) =>
        set({ ...freshImageState(src, width, height, name), simulation }),
    replaceSimulatedImage: (src, simulation) =>
        set((state) => {
            const features = state.features.filter((feature) => feature.source !== "algorithm");
            return {
                imageSrc: src,
                simulation,
                features,
                selectedFeatureId: features.some((f) => f.id === state.selectedFeatureId)
                    ? state.selectedFeatureId
                    : null,
                ...RESULTS_RESET,
            };
        }),
    setActiveTool: (tool) =>
        set((state) => ({
            activeTool: tool,
            toolVersion: state.toolVersion + 1,
            selectedFeatureId: null,
        })),
    setSelectedFeatureId: (id) => set({ selectedFeatureId: id }),

    addFeature: (f) => set((state) => ({ features: [...state.features, normalizeFeature(f)] })),

    updateFeature: (id, partial) =>
        set((state) => ({
            features: state.features.map((feature) => {
                if (feature.id !== id || isReadonlyFeature(feature)) {
                    return feature;
                }
                return normalizeFeature({ ...feature, ...partial } as Feature);
            }),
        })),

    deleteFeature: (id) =>
        set((state) => {
            const feature = state.features.find((candidate) => candidate.id === id);
            if (!feature || isReadonlyFeature(feature)) {
                return state;
            }
            return {
                features: state.features.filter((candidate) => candidate.id !== id),
                selectedFeatureId: state.selectedFeatureId === id ? null : state.selectedFeatureId,
            };
        }),

    setFeatures: (features) => set({ features: features.map(normalizeFeature) }),

    replaceAlgorithmFeatures: (algorithmId, features) =>
        set((state) => {
            const retained = state.features.filter(
                (feature) => !(feature.source === "algorithm" && feature.algorithmId === algorithmId),
            );
            const incoming = features.map((feature) =>
                normalizeFeature({
                    ...feature,
                    source: "algorithm",
                    algorithmId,
                    readonly: true,
                }),
            );
            const selectedStillExists =
                state.selectedFeatureId !== null &&
                (retained.some((feature) => feature.id === state.selectedFeatureId) ||
                    incoming.some((feature) => feature.id === state.selectedFeatureId));
            return {
                features: [...retained, ...incoming],
                selectedFeatureId: selectedStillExists ? state.selectedFeatureId : null,
            };
        }),

    seedRegion: (algorithmId, region) =>
        set((state) => {
            if (state.seededRegions.includes(algorithmId)) return state;
            const seededRegions = [...state.seededRegions, algorithmId];
            if (!region) return { seededRegions };
            return {
                seededRegions,
                features: [...state.features, normalizeFeature(region)],
                selectedFeatureId: region.id,
            };
        }),

    setView: (view) => set({ view }),

    galleryMode: true,
    galleryImages: SAMPLE_GALLERY_IMAGES,
    setGalleryMode: (mode) => set({ galleryMode: mode }),
    addGalleryImage: (img) => set((state) => ({ galleryImages: [...state.galleryImages, img] })),

    panelMode: "configure",
    selectedAlgorithmId: "chess-corners",
    algorithmConfigs: {},
    appliedLinkKey: null,
    lastAlgorithmResult: null,
    runHistory: [],
    overlayVisibility: DEFAULT_OVERLAY_VISIBILITY,
    featureGroupVisibility: {},
    overlayToggles: DEFAULT_OVERLAY_TOGGLES,

    setPanelMode: (mode) => set({ panelMode: mode }),
    setSelectedAlgorithmId: (id) => set({ selectedAlgorithmId: id }),
    setAlgorithmConfig: (algorithmId, entry) =>
        set((state) => ({ algorithmConfigs: { ...state.algorithmConfigs, [algorithmId]: entry } })),
    applyLink: (key, algorithmId, config) =>
        set((state) =>
            state.appliedLinkKey === key
                ? state
                : {
                      appliedLinkKey: key,
                      selectedAlgorithmId: algorithmId,
                      algorithmConfigs: config ? { [algorithmId]: config } : {},
                  },
        ),
    setLastAlgorithmResult: (algorithmId, result) =>
        set({
            lastAlgorithmResult: { algorithmId, result },
        }),
    addRunToHistory: (entry) =>
        set((state) => ({
            runHistory: [entry, ...state.runHistory].slice(0, MAX_RUN_HISTORY),
        })),
    clearRunHistory: () => set({ runHistory: [] }),
    clearFeatures: () =>
        set({
            features: [],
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
        }),
    setFeatureGroupVisibility: (key, visible) =>
        set((state) => ({
            featureGroupVisibility: { ...state.featureGroupVisibility, [key]: visible },
        })),
    resetFeatureGroupVisibility: () => set({ featureGroupVisibility: {} }),
    setOverlayVisibility: (key, visible) =>
        set((state) => ({
            overlayVisibility: { ...state.overlayVisibility, [key]: visible },
        })),
    setOverlayToggle: (key, value) =>
        set((state) => ({
            overlayToggles: { ...state.overlayToggles, [key]: value },
        })),

    heatmapData: null,
    heatmapVisible: false,
    heatmapOpacity: 0.5,
    heatmapColormap: "magma",
    setHeatmapData: (data) => set({ heatmapData: data }),
    setHeatmapVisible: (visible) => set({ heatmapVisible: visible }),
    setHeatmapOpacity: (opacity) => set({ heatmapOpacity: opacity }),
    setHeatmapColormap: (colormap) => set({ heatmapColormap: colormap }),
}));

// Uploads and features live only in this store: a page reload loses them.
registerUnsavedWork(() => {
    const { imageSrc, galleryImages, features } = useEditorStore.getState();
    return (
        features.length > 0 ||
        imageSrc?.startsWith("blob:") === true ||
        galleryImages.some((image) => image.src.startsWith("blob:"))
    );
});
