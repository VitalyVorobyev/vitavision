import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Sparkles, Maximize2 } from "lucide-react";
import { Button, Callout, Dialog, DialogClose, Panel, Select, SkeletonRows, toast } from "@vitavision/ui";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import type { AlgorithmConfigEntry, SampleId } from "../../../store/editor/useEditorStore";
import { useShallow } from "zustand/react/shallow";

import type { RunLab } from "../../../hooks/useRunLab";
import type { RunRegion } from "../../../lib/types";
import Hint from "../../shared/Hint";
import { ALGORITHM_MANIFEST, loadAlgorithm } from "../algorithms/registry";
import { describeRegion, sampleRegion } from "../algorithms/region";
import type { AlgorithmPreset, AlgorithmSummaryEntry, RegionSpec } from "../algorithms/types";
import useAlgorithmRunner, { stageLabel } from "../algorithms/useAlgorithmRunner";
import { useLoadedAlgorithm } from "../algorithms/useLoadedAlgorithm";
import { useRunRegion } from "../algorithms/useRunRegion";
import { useDeepLinkSync } from "../../../hooks/useEditorDeepLink";
import { mergeConfig } from "../../../lib/wasm/worker/util";
import CameraPanel from "./CameraPanel";
import useTruthSummary from "./useTruthSummary";

const resolveConfig = (
    entries: Record<string, AlgorithmConfigEntry>,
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

const manifestOf = (id: string) => ALGORITHM_MANIFEST.find((entry) => entry.id === id);

/** The lab's algorithms to choose from, or the name of its only one. */
function AlgorithmPicker({ lab, value, onChange }: { lab: RunLab; value: string; onChange: (id: string) => void }) {
    const options = lab.algorithms.map((id) => ({ value: id, label: manifestOf(id)?.title ?? id }));
    if (options.length === 1) return <p className="text-sm font-medium text-fg">{options[0]?.label}</p>;
    return <Select aria-label="Algorithm" value={value} options={options} onValueChange={onChange} />;
}

export default function ConfigurePanel({ lab }: { lab: RunLab }) {
    const {
        imageSrc,
        imageName,
        imageSampleId,
        simulation,
        hasResult,
        selectedAlgorithmId,
        algorithmConfigs,
        setAlgorithmConfig,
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
            simulation: s.simulation,
            hasResult: s.lastAlgorithmResult !== null,
            selectedAlgorithmId: s.selectedAlgorithmId,
            algorithmConfigs: s.algorithmConfigs,
            setAlgorithmConfig: s.setAlgorithmConfig,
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

    const { syncToUrl } = useDeepLinkSync();

    const [configModalOpen, setConfigModalOpen] = useState(false);

    const algorithm = useLoadedAlgorithm(selectedAlgorithmId);
    const runRegion = useRunRegion(algorithm);

    useEffect(() => {
        if (imageSrc === null || !algorithm?.region) return;
        seedRegion(algorithm.id, sampleRegion(algorithm, imageSampleId));
    }, [imageSrc, imageSampleId, algorithm, seedRegion]);

    const runner = useAlgorithmRunner();

    const manifestEntry = manifestOf(selectedAlgorithmId);

    const ConfigComponent = algorithm?.ConfigComponent ?? null;
    const config = algorithm
        ? resolveConfig(
              algorithmConfigs,
              algorithm.id,
              imageSampleId,
              algorithm.initialConfig,
              algorithm.sampleDefaults,
          )
        : undefined;

    const handleConfigChange = useCallback(
        (next: unknown) => {
            if (!algorithm) return;
            setAlgorithmConfig(algorithm.id, { value: next, sampleId: imageSampleId });
            syncToUrl(
                algorithm.id,
                next,
                resolveConfig({}, algorithm.id, imageSampleId, algorithm.initialConfig, algorithm.sampleDefaults),
            );
        },
        [algorithm, imageSampleId, setAlgorithmConfig, syncToUrl],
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
                resolveConfig(algorithmConfigs, id, imageSampleId, algo.initialConfig, algo.sampleDefaults),
                resolveConfig({}, id, imageSampleId, algo.initialConfig, algo.sampleDefaults),
            );
        });
    };

    const truthRows = useTruthSummary();

    const handleRun = async () => {
        if (!algorithm) return;
        const { labSlug: labAtRun, imageSrc: imageAtRun } = useEditorStore.getState();
        const usedRegion = runRegion?.resolved ?? undefined;
        const output = await runner.runAlgorithm({
            algorithm,
            config,
            imageSrc,
            imageName,
            region: usedRegion,
        });

        // The image was replaced, or another lab opened, while the run was in flight: its result belongs there.
        const now = useEditorStore.getState();
        if (!output || now.imageSrc !== imageAtRun || now.labSlug !== labAtRun) return;

        try {
            const mappedFeatures = algorithm.toFeatures(output.result, output.runId);
            replaceAlgorithmFeatures(algorithm.id, mappedFeatures);
            const firstFeature = mappedFeatures[0];
            // A selected region stays selected: it is what the next run reads, and what the user moves.
            const regionId = now.regions[algorithm.id]?.id;
            const keepsRegion = regionId !== undefined && now.selectedFeatureId === regionId;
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

    return (
        <>
            {simulation && <CameraPanel disabled={runner.isRunning} />}

            <Panel
                title="Algorithm"
                bodyClassName="space-y-2"
                actions={manifestEntry && <Hint term={manifestEntry.title}>{manifestEntry.description}</Hint>}
            >
                <AlgorithmPicker lab={lab} value={selectedAlgorithmId} onChange={handleSelectAlgorithm} />
                {manifestEntry?.blogSlug && (
                    <Link
                        to={`/blog/${manifestEntry.blogSlug}`}
                        className="block text-xs text-signal underline hover:text-signal-strong"
                    >
                        How it works
                    </Link>
                )}
            </Panel>

            {algorithm?.presets && algorithm.presets.length > 0 && (
                <Panel title="Presets">
                    <PresetPicker presets={algorithm.presets} onSelect={handleConfigChange} />
                </Panel>
            )}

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
                {runRegion && (
                    <RegionRow
                        spec={runRegion.spec}
                        resolved={runRegion.resolved}
                        disabled={runner.isRunning}
                        onDraw={() => setActiveTool("REGION")}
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
                    title={`${manifestEntry?.title ?? ""} Configuration`}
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

            <Panel title="Run">
                <RunSection
                    runner={runner}
                    canRun={canRun}
                    onRun={() => void handleRun()}
                    summary={hasResult ? [...runner.summary, ...truthRows] : []}
                />
            </Panel>
        </>
    );
}

/** The region the next run reads, or the button that starts drawing one. */
function RegionRow({
    spec,
    resolved,
    disabled,
    onDraw,
}: {
    spec: RegionSpec;
    resolved: RunRegion | null;
    disabled: boolean;
    onDraw: () => void;
}) {
    return (
        <div data-testid="run-region" className="flex min-h-7 items-center justify-between gap-2 text-xs">
            <span className="text-fg-muted">{spec.label}</span>
            {resolved ? (
                <span className="font-medium text-fg tabular-nums">{describeRegion(resolved)}</span>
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

function RunSection({
    runner,
    canRun,
    onRun,
    summary,
}: {
    runner: ReturnType<typeof useAlgorithmRunner>;
    canRun: boolean;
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
