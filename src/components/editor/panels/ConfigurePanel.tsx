import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Check, ChevronDown, Sparkles, Maximize2, X } from "lucide-react";
import {
    Button,
    Callout,
    Dialog,
    DialogClose,
    DropdownMenu,
    MenuItem,
    MenuLabel,
    MenuSeparator,
    Panel,
    Select,
    SkeletonRows,
    toast,
} from "@vitavision/ui";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import type { SampleId } from "../../../store/editor/useEditorStore";
import { useShallow } from "zustand/react/shallow";

import { ALGORITHM_MANIFEST, loadAlgorithm } from "../algorithms/registry";
import { describeRegion, REGION_TOOLS, sampleRegion, type ResolvedRegion } from "../algorithms/region";
import type { RegionSpec } from "../algorithms/types";
import useAlgorithmRunner, { stageLabel } from "../algorithms/useAlgorithmRunner";
import { useLoadedAlgorithm } from "../algorithms/useLoadedAlgorithm";
import { useRunRegion } from "../algorithms/useRunRegion";
import { useDeepLinkSync } from "../../../hooks/useEditorDeepLink";
import useEditorLab from "../../../hooks/useEditorLab";
import { mergeConfig } from "../../../lib/wasm/worker/util";
import CameraPanel from "./CameraPanel";
import useTruthSummary from "./useTruthSummary";

type ConfigEntry = { value: unknown; sampleId: SampleId };

const resolveConfig = (
    entries: Record<string, ConfigEntry>,
    algorithmId: string,
    sampleId: SampleId,
    initialConfig: unknown,
    sampleDefaults: Partial<Record<SampleId, unknown>> | undefined,
): unknown => {
    const entry = entries[algorithmId];
    if (entry?.sampleId === sampleId) {
        return entry.value;
    }
    const defaults = sampleDefaults?.[sampleId];
    return defaults !== undefined
        ? mergeConfig(initialConfig as Record<string, unknown>, defaults as Record<string, unknown>)
        : initialConfig;
};

/**
 * Focuses the element once, when it mounts. Module-level so the ref is stable: an inline
 * callback would be called again on every render and pull focus out of the fields.
 */
const focusOnMount = (node: HTMLElement | null) => node?.focus();

const ALGORITHM_OPTIONS = ALGORITHM_MANIFEST.map((algo) => ({ value: algo.id, label: algo.title }));

function AlgorithmMenuItems({
    ids,
    value,
    onChange,
}: {
    ids: readonly string[];
    value: string;
    onChange: (id: string) => void;
}) {
    return ids.map((id) => (
        <MenuItem key={id} icon={id === value ? <Check /> : undefined} onSelect={() => onChange(id)}>
            {ALGORITHM_MANIFEST.find((algo) => algo.id === id)?.title ?? id}
        </MenuItem>
    ));
}

/**
 * Every registered algorithm in one list. Opened from a lab (`?lab=`), the lab's algorithms lead
 * under its title and the rest follow as "Other libraries": a `Select` has no group headings, so
 * that case is a menu, which does.
 */
function AlgorithmPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
    const lab = useEditorLab();
    if (!lab) {
        return <Select aria-label="Algorithm" value={value} options={ALGORITHM_OPTIONS} onValueChange={onChange} />;
    }
    const others = ALGORITHM_MANIFEST.map((algo) => algo.id).filter((id) => !lab.algorithms.includes(id));
    const current = ALGORITHM_MANIFEST.find((algo) => algo.id === value)?.title ?? value;
    return (
        <DropdownMenu
            trigger={
                <Button
                    variant="secondary"
                    className="w-full justify-between font-normal"
                    aria-label={`Algorithm: ${current}`}
                >
                    <span className="truncate">{current}</span>
                    <ChevronDown aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
                </Button>
            }
        >
            <MenuLabel>{lab.title}</MenuLabel>
            <AlgorithmMenuItems ids={lab.algorithms} value={value} onChange={onChange} />
            {others.length > 0 && (
                <>
                    <MenuSeparator />
                    <MenuLabel>Other libraries</MenuLabel>
                    <AlgorithmMenuItems ids={others} value={value} onChange={onChange} />
                </>
            )}
        </DropdownMenu>
    );
}

export default function ConfigurePanel() {
    const {
        imageSrc,
        imageName,
        imageSampleId,
        galleryImages,
        simulation,
        hasResult,
        selectedAlgorithmId,
        replaceAlgorithmFeatures,
        setSelectedFeatureId,
        setSelectedAlgorithmId,
        setPanelMode,
        setLastAlgorithmResult,
        addRunToHistory,
        seedRegion,
        setActiveTool,
    } = useEditorStore(
        useShallow((s) => ({
            imageSrc: s.imageSrc,
            imageName: s.imageName,
            imageSampleId: s.imageSampleId,
            galleryImages: s.galleryImages,
            simulation: s.simulation,
            hasResult: s.lastAlgorithmResult !== null,
            selectedAlgorithmId: s.selectedAlgorithmId,
            replaceAlgorithmFeatures: s.replaceAlgorithmFeatures,
            setSelectedFeatureId: s.setSelectedFeatureId,
            setSelectedAlgorithmId: s.setSelectedAlgorithmId,
            setPanelMode: s.setPanelMode,
            setLastAlgorithmResult: s.setLastAlgorithmResult,
            addRunToHistory: s.addRunToHistory,
            seedRegion: s.seedRegion,
            setActiveTool: s.setActiveTool,
        })),
    );

    const { initialState, syncToUrl } = useDeepLinkSync();
    const configSampleId: SampleId =
        imageSrc === null && initialState.sampleId !== null ? initialState.sampleId : imageSampleId;

    // didSeedFromUrl: run once per mount (useRef instead of module-level variable
    // so it resets if the user navigates away and returns — URL may have changed).
    const didSeedFromUrlRef = useRef(false);
    useEffect(() => {
        if (!didSeedFromUrlRef.current) {
            didSeedFromUrlRef.current = true;
            if (initialState.algorithmId !== selectedAlgorithmId) {
                setSelectedAlgorithmId(initialState.algorithmId);
            }
        }
        // Empty deps: intentional — we only want this to run once on mount.
        // didSeedFromUrlRef is a ref (stable), and the initial* values from useDeepLinkSync
        // are derived from URL search params at construction time and do not change.
    }, []); // oxlint-disable-line react/exhaustive-deps -- run once on mount (see comment above)

    const [configEntries, setConfigEntries] = useState<Record<string, ConfigEntry>>(() => {
        if (initialState.config !== null) {
            return {
                [initialState.algorithmId]: {
                    value: initialState.config,
                    sampleId: initialState.sampleId ?? imageSampleId,
                },
            };
        }
        return {};
    });
    const [configModalOpen, setConfigModalOpen] = useState(false);

    const algorithm = useLoadedAlgorithm(selectedAlgorithmId);
    const runRegion = useRunRegion(algorithm);

    useEffect(() => {
        if (imageSrc === null || !algorithm?.region) return;
        const { features } = useEditorStore.getState();
        seedRegion(algorithm.id, sampleRegion(algorithm, imageSampleId, features));
    }, [imageSrc, imageSampleId, algorithm, seedRegion]);

    const runner = useAlgorithmRunner();

    const manifestEntry = useMemo(
        // ALGORITHM_MANIFEST is a non-empty static list, so index 0 always exists.
        () => ALGORITHM_MANIFEST.find((e) => e.id === selectedAlgorithmId) ?? ALGORITHM_MANIFEST[0]!,
        [selectedAlgorithmId],
    );

    const ConfigComponent = algorithm?.ConfigComponent ?? null;
    const config = algorithm
        ? resolveConfig(configEntries, algorithm.id, configSampleId, algorithm.initialConfig, algorithm.sampleDefaults)
        : undefined;

    const handleConfigChange = useCallback(
        (next: unknown) => {
            if (!algorithm) return;
            setConfigEntries((current) => ({
                ...current,
                [algorithm.id]: { value: next, sampleId: configSampleId },
            }));
            syncToUrl(
                algorithm.id,
                next,
                resolveConfig({}, algorithm.id, configSampleId, algorithm.initialConfig, algorithm.sampleDefaults),
            );
        },
        [algorithm, configSampleId, syncToUrl],
    );

    const activeGalleryImage = useMemo(
        () => galleryImages.find((img) => img.sampleId === imageSampleId && imageSrc !== null) ?? null,
        [galleryImages, imageSampleId, imageSrc],
    );

    const canRun =
        imageSrc !== null &&
        !runner.isRunning &&
        algorithm !== null &&
        (runRegion === null || runRegion.resolved !== null);

    const handleSelectAlgorithm = (id: string) => {
        setSelectedAlgorithmId(id);
        runner.clearError();
        // Load the new algorithm and sync URL once it resolves.
        // We don't block the selection on the load — the picker updates immediately.
        void loadAlgorithm(id).then((algo) => {
            // If the user has since picked a different algorithm, don't let
            // this stale resolution overwrite the URL with the older selection.
            // Reading from the store at resolution time avoids the closure
            // capturing a stale `selectedAlgorithmId`.
            if (id !== useEditorStore.getState().selectedAlgorithmId) return;
            syncToUrl(
                id,
                resolveConfig(configEntries, id, configSampleId, algo.initialConfig, algo.sampleDefaults),
                resolveConfig({}, id, configSampleId, algo.initialConfig, algo.sampleDefaults),
            );
        });
    };

    const truthRows = useTruthSummary();

    const handleRun = async () => {
        if (!algorithm) return;
        const imageAtRun = useEditorStore.getState().imageSrc;
        const usedRegion = runRegion?.resolved ?? null;
        const output = await runner.runAlgorithm({
            algorithm,
            config,
            imageSrc,
            imageName,
            region: usedRegion?.region,
        });

        // A camera view re-rendered while the run was in flight: the result belongs to the old image.
        if (!output || useEditorStore.getState().imageSrc !== imageAtRun) return;

        try {
            const mappedFeatures = algorithm.toFeatures(output.result, output.runId);
            replaceAlgorithmFeatures(algorithm.id, mappedFeatures);
            const firstFeature = mappedFeatures[0];
            // A selected region stays selected: it is what the next run reads, and what the user moves.
            const keepsRegion =
                usedRegion !== null && useEditorStore.getState().selectedFeatureId === usedRegion.featureId;
            if (firstFeature && !keepsRegion) {
                setSelectedFeatureId(firstFeature.id);
            }

            const summaryEntries = algorithm.summary(output.result);
            setLastAlgorithmResult(algorithm.id, output.result);
            addRunToHistory({
                runId: output.runId,
                algorithmId: algorithm.id,
                algorithmTitle: algorithm.title,
                summary: summaryEntries,
                featureCount: mappedFeatures.length,
                timestamp: Date.now(),
            });
            setPanelMode("results");
        } catch (err) {
            toast({
                title: `Failed to process algorithm results: ${err instanceof Error ? err.message : "unknown error"}`,
                tone: "error",
            });
        }
    };

    const hasHint =
        activeGalleryImage !== null &&
        imageSrc !== null &&
        (activeGalleryImage.description || (activeGalleryImage.recommendedAlgorithms?.length ?? 0) > 0);

    return (
        <>
            {/* Section 1: No-image hint OR sample context card */}
            {imageSrc === null ? (
                <div className="rounded-panel border border-dashed border-line p-4 text-center">
                    <p className="text-xs text-fg-muted leading-relaxed">
                        Open an image from the gallery to get started.
                    </p>
                </div>
            ) : (
                hasHint && <HintCard image={activeGalleryImage} onSelectAlgorithm={handleSelectAlgorithm} />
            )}

            {simulation && <CameraPanel disabled={runner.isRunning} />}

            {/* Section 2: Algorithm selector */}
            <Panel title="Algorithm" bodyClassName="space-y-2">
                <AlgorithmPicker value={selectedAlgorithmId} onChange={handleSelectAlgorithm} />
                <p className="text-xs text-fg-muted leading-relaxed">
                    {manifestEntry.description}
                    {manifestEntry.blogSlug && (
                        <>
                            {" "}
                            <Link
                                to={`/blog/${manifestEntry.blogSlug}`}
                                className="text-signal underline hover:text-signal-strong"
                            >
                                Learn more
                            </Link>
                        </>
                    )}
                </p>
            </Panel>

            {/* Section 3: Presets (if available) */}
            {algorithm?.presets && algorithm.presets.length > 0 && (
                <Panel title="Presets">
                    <PresetPicker presets={algorithm.presets} onSelect={handleConfigChange} />
                </Panel>
            )}

            {/* Section 4: Config */}
            <Panel
                title="Configuration"
                bodyClassName="flex flex-col gap-3"
                actions={
                    <Button
                        variant="ghost"
                        size="sm"
                        className="size-6 px-0"
                        onClick={() => setConfigModalOpen(true)}
                        aria-label="Expand configuration"
                        disabled={algorithm === null}
                        icon={<Maximize2 />}
                    />
                }
            >
                {runRegion && imageSrc !== null && (
                    <RegionRow
                        spec={runRegion.spec}
                        resolved={runRegion.resolved}
                        disabled={runner.isRunning}
                        onDraw={() => setActiveTool(REGION_TOOLS[runRegion.spec.shape])}
                    />
                )}
                {ConfigComponent && config !== undefined ? (
                    <ConfigComponent config={config} onChange={handleConfigChange} disabled={runner.isRunning} />
                ) : (
                    <SkeletonRows rows={4} />
                )}
            </Panel>

            {/* The same form with room for two columns: it edits the same config, so every
                change applies at once and closing is the only action. */}
            {ConfigComponent && config !== undefined && (
                <Dialog
                    open={configModalOpen}
                    onOpenChange={setConfigModalOpen}
                    title={`${manifestEntry.title} Configuration`}
                    description="Changes apply as you make them."
                    className="w-[min(42rem,calc(100vw-2rem))]"
                    footer={
                        <DialogClose asChild>
                            <Button variant="primary">Done</Button>
                        </DialogClose>
                    }
                >
                    {/* Focus lands on the form itself, not on its first field's help mark: a
                        tooltip opening with the dialog would cover the description, and the
                        first Escape would close the tooltip instead of the dialog. */}
                    <div ref={focusOnMount} tabIndex={-1} className="mt-4 flex flex-col gap-3 pr-1 outline-none">
                        <ConfigComponent
                            config={config}
                            onChange={handleConfigChange}
                            disabled={runner.isRunning}
                            modal
                        />
                    </div>
                </Dialog>
            )}

            {/* Section 5: Run + status + summary */}
            <Panel title="Run">
                <RunSection
                    runner={runner}
                    canRun={canRun}
                    hasImage={imageSrc !== null}
                    onRun={() => void handleRun()}
                    summary={hasResult ? [...runner.summary, ...truthRows] : []}
                />
            </Panel>
        </>
    );
}

// --- Sub-components to keep ConfigurePanel render body under 40 lines ---

import type { AlgorithmPreset, AlgorithmSummaryEntry } from "../algorithms/types";

/** The region the next run reads, or the button that starts drawing one. */
function RegionRow({
    spec,
    resolved,
    disabled,
    onDraw,
}: {
    spec: RegionSpec;
    resolved: ResolvedRegion | null;
    disabled: boolean;
    onDraw: () => void;
}) {
    return (
        <div data-testid="run-region" className="flex min-h-7 items-center justify-between gap-2 text-xs">
            <span className="text-fg-muted">{spec.label}</span>
            {resolved ? (
                <span className="font-medium text-fg tabular-nums">{describeRegion(resolved.region)}</span>
            ) : (
                <Button size="sm" onClick={onDraw} disabled={disabled}>
                    {spec.shape === "box" ? "Draw a box" : "Draw a line"}
                </Button>
            )}
        </div>
    );
}

function PresetPicker({ presets, onSelect }: { presets: AlgorithmPreset[]; onSelect: (config: unknown) => void }) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
                <Button key={preset.label} size="sm" onClick={() => onSelect(preset.config)} title={preset.description}>
                    {preset.label}
                </Button>
            ))}
        </div>
    );
}

function HintCardInner({
    image,
    onSelectAlgorithm,
}: {
    image: { name: string; description?: string; recommendedAlgorithms?: string[] };
    onSelectAlgorithm: (id: string) => void;
}) {
    const [dismissed, setDismissed] = useState(false);

    if (dismissed) return null;

    return (
        <div className="rounded-panel border border-line bg-surface p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-fg leading-tight">{image.name}</p>
                <Button
                    variant="ghost"
                    size="sm"
                    className="-mt-1 -mr-1 size-6 px-0"
                    onClick={() => setDismissed(true)}
                    aria-label="Dismiss"
                    icon={<X />}
                />
            </div>
            {image.description && <p className="text-xs text-fg-muted leading-relaxed">{image.description}</p>}
            {(image.recommendedAlgorithms?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                    <span className="text-[10px] text-fg-muted self-center">Try:</span>
                    {image.recommendedAlgorithms!.map((name) => {
                        const match = ALGORITHM_MANIFEST.find((a) => a.title === name);
                        return (
                            <Button
                                key={name}
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-signal hover:text-signal-strong"
                                onClick={() => match && onSelectAlgorithm(match.id)}
                                disabled={!match}
                            >
                                {name}
                            </Button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/** Wrapper that resets dismissed state when the image changes via key prop. */
function HintCard(props: {
    image: { name: string; description?: string; recommendedAlgorithms?: string[] };
    onSelectAlgorithm: (id: string) => void;
}) {
    return <HintCardInner key={props.image.name} {...props} />;
}

function RunSection({
    runner,
    canRun,
    hasImage,
    onRun,
    summary,
}: {
    runner: ReturnType<typeof useAlgorithmRunner>;
    canRun: boolean;
    hasImage: boolean;
    onRun: () => void;
    /** The last run's summary rows; empty once its result is gone (a new image, cleared features). */
    summary: AlgorithmSummaryEntry[];
}) {
    return (
        <div className="space-y-2.5">
            <Button
                variant="primary"
                size="md"
                className="w-full"
                onClick={onRun}
                disabled={!canRun}
                loading={runner.isRunning}
                icon={<Sparkles />}
            >
                {runner.isRunning ? "Running…" : "Run Algorithm"}
            </Button>

            {runner.isRunning && <p className="text-[11px] text-center text-fg-muted">{stageLabel(runner.stage)}</p>}

            {!runner.isRunning && (
                <p className="text-[10px] text-center text-fg-muted">
                    {hasImage ? "Client-side (WASM)" : "Load an image to run"}
                </p>
            )}

            {runner.error && (
                <Callout tone="error" className="text-xs">
                    {runner.error}
                </Callout>
            )}

            {summary.length > 0 && (
                <div className="space-y-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                        Last Run
                    </span>
                    <div className="rounded-panel border border-line bg-raised px-3 py-2">
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                            {summary.map((entry) => (
                                <div key={entry.label} className="flex items-baseline gap-1.5">
                                    <span className="text-[11px] text-fg-muted">{entry.label}</span>
                                    <span className="text-sm font-semibold text-fg tabular-nums">{entry.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
