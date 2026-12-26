import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, TriangleAlert } from "lucide-react";
import { Button, cn } from "@vitavision/ui";

import TargetTypeSelector from "./panels/TargetTypeSelector";
import TargetConfigPanel from "./panels/TargetConfigPanel";
import TargetPreview from "./TargetPreview";
import type { TargetGeneratorAction, TargetGeneratorState, TargetType } from "./types";
import type { PuzzlepolePeriod } from "./puzzlepole/geometry";
import type { OpenCalibration, OpenInEditor } from "./panels/DownloadBar";
import { presetsForType } from "./presets";
// Imported here, not in DownloadBar/TargetConfigPanel: both of those are synced
// to the design system and must not reach the WASM worker proxy at runtime.
import { generateDxf } from "./dxf";

export type TargetGeneratorStep = "target" | "pattern" | "page" | "export";

const STEPS: { key: TargetGeneratorStep; label: string; description: string }[] = [
    { key: "target", label: "Target", description: "Choose target type or import a saved configuration" },
    {
        key: "pattern",
        label: "Pattern",
        description: "Apply a preset, then adjust board geometry and target-specific settings",
    },
    { key: "page", label: "Page", description: "Choose print or screen, then set the paper or the display" },
    { key: "export", label: "Export", description: "Review validation and download files" },
];

const TARGET_LABELS: Record<TargetType, string> = {
    chessboard: "Chessboard",
    charuco: "ChArUco",
    markerboard: "Marker Board",
    ringgrid: "Ring Grid",
    puzzleboard: "PuzzleBoard",
    puzzlepole: "PuzzlePole",
};

function WizardStepCard({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-panel border border-line bg-surface shadow-sm">
            <div className="border-b border-line px-4 py-4 sm:px-5">
                <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
                <p className="mt-1 text-sm text-fg-muted">{description}</p>
            </div>
            <div className="p-1 sm:p-2">{children}</div>
        </section>
    );
}

function PresetRow({
    state,
    dispatch,
}: {
    state: TargetGeneratorState;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}) {
    const presets = presetsForType(state.target.targetType);
    const activePresetId = presets.find(
        (preset) =>
            JSON.stringify(preset.target) === JSON.stringify(state.target) &&
            JSON.stringify(preset.page) === JSON.stringify(state.page),
    )?.id;
    const activePreset = presets.find((preset) => preset.id === activePresetId) ?? null;

    return (
        <section className="rounded-panel border border-line bg-raised p-3">
            <div className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
                Presets
            </div>
            <div className="grid grid-cols-3 gap-2">
                {presets.map((preset) => {
                    const active = preset.id === activePresetId;
                    return (
                        <Button
                            key={preset.id}
                            onClick={() =>
                                dispatch({
                                    type: "LOAD_PRESET",
                                    target: preset.target,
                                    page: preset.page,
                                })
                            }
                            className={cn("h-10 min-w-0", active ? "bg-signal/10 ring-signal" : "text-fg-muted")}
                            aria-pressed={active}
                            title={preset.label}
                        >
                            <span className="block truncate">{preset.label}</span>
                        </Button>
                    );
                })}
            </div>
            <div className="mt-2 px-0.5 text-[11px] leading-5 text-fg-muted">
                {activePreset
                    ? `${activePreset.label}: ${activePreset.description}`
                    : "Pick a preset to load a ready-made starting point for this target type."}
            </div>
        </section>
    );
}

export default function TargetGeneratorWizard({
    state,
    dispatch,
    isPhone,
    puzzlepolePeriods,
    arucoDictionaries,
    openInEditor,
    calibrate,
}: {
    state: TargetGeneratorState;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    isPhone: boolean;
    /** From `useOpenInEditor`; handed to the synced config panel as a prop. */
    openInEditor?: OpenInEditor | undefined;
    calibrate?: OpenCalibration | undefined;
    /** From `useTargetGenerator`; handed to the synced config panel as a prop. */
    puzzlepolePeriods?: readonly PuzzlepolePeriod[] | undefined;
    arucoDictionaries?: readonly string[] | undefined;
}) {
    const [activeStep, setActiveStep] = useState<TargetGeneratorStep>("target");
    const [previewOpen, setPreviewOpen] = useState(!isPhone);

    const activeIndex = STEPS.findIndex((step) => step.key === activeStep);
    const canGoBack = activeIndex > 0;
    const canGoForward = activeIndex < STEPS.length - 1;
    const prevStep = canGoBack ? STEPS[activeIndex - 1] : undefined;
    const nextStep = canGoForward ? STEPS[activeIndex + 1] : undefined;
    const warningCount = state.validation.warnings.length;
    const errorCount = state.validation.errors.length;

    const summaryLine = useMemo(() => {
        if (state.medium === "screen") {
            const { widthPx, heightPx, pixelPitchMm } = state.screen;
            return `${TARGET_LABELS[state.target.targetType]} • Screen • ${widthPx} x ${heightPx} px • ${pixelPitchMm} mm pitch`;
        }
        const orientation = state.page.orientation === "portrait" ? "Portrait" : "Landscape";
        const page =
            state.page.sizeKind === "custom"
                ? `${state.page.customWidthMm} x ${state.page.customHeightMm} mm`
                : state.page.sizeKind.toUpperCase();
        return `${TARGET_LABELS[state.target.targetType]} • ${page} • ${orientation}`;
    }, [state.medium, state.screen, state.page, state.target.targetType]);

    return (
        <div className="flex h-[calc(100vh-64px)] flex-col overflow-hidden animate-in fade-in bg-ground">
            <div className="border-b border-line bg-surface px-4 py-2 sm:py-4 sm:px-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight">Target Generator</h1>
                        <p className="mt-1 hidden text-sm text-fg-muted sm:block">
                            Progressive touch workflow with the live preview always within reach.
                        </p>
                    </div>
                    <Button
                        size="md"
                        className="h-10 min-w-[8.75rem] sm:h-14"
                        onClick={() => setPreviewOpen((open) => !open)}
                        aria-expanded={previewOpen}
                        icon={previewOpen ? <EyeOff /> : <Eye />}
                    >
                        {previewOpen ? "Hide Preview" : "Show Preview"}
                    </Button>
                </div>

                <div className="mt-2 grid grid-cols-4 gap-1.5 sm:mt-4 sm:gap-2">
                    {STEPS.map((step, index) => {
                        const active = step.key === activeStep;
                        return (
                            <Button
                                key={step.key}
                                size="md"
                                onClick={() => setActiveStep(step.key)}
                                aria-current={active ? "step" : undefined}
                                className={cn(
                                    "h-auto min-w-0 flex-col items-start gap-0 px-2 py-1.5 text-left sm:px-3 sm:py-2",
                                    active ? "bg-signal/10 ring-signal" : "text-fg-muted",
                                )}
                            >
                                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
                                    Step {index + 1}
                                </span>
                                <span className="mt-0.5 text-sm font-medium sm:mt-1">{step.label}</span>
                            </Button>
                        );
                    })}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-fg-muted sm:mt-3">
                    <span>{summaryLine}</span>
                    {(errorCount > 0 || warningCount > 0) && (
                        <span
                            className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-1",
                                errorCount > 0 ? "bg-defect/10 text-defect" : "bg-warn/10 text-warn",
                            )}
                        >
                            <TriangleAlert size={12} />
                            {errorCount > 0
                                ? `${errorCount} error${errorCount > 1 ? "s" : ""}`
                                : `${warningCount} warning${warningCount > 1 ? "s" : ""}`}
                        </span>
                    )}
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4 sm:px-6">
                    {activeStep === "target" && (
                        <WizardStepCard
                            title="Choose the target"
                            description="Pick the board family first. Presets and detailed tuning live in the next step."
                        >
                            <TargetTypeSelector
                                selected={state.target.targetType}
                                dispatch={dispatch}
                                showPresets={false}
                                layout="grid"
                                medium={state.medium}
                            />
                        </WizardStepCard>
                    )}

                    {activeStep === "pattern" && (
                        <WizardStepCard
                            title="Pattern settings"
                            description="Apply a preset if useful, then tune the board geometry and the target-specific fields."
                        >
                            <div className="space-y-3">
                                <PresetRow state={state} dispatch={dispatch} />
                                <TargetConfigPanel
                                    state={state}
                                    dispatch={dispatch}
                                    sections={["pattern"]}
                                    puzzlepolePeriods={puzzlepolePeriods}
                                    arucoDictionaries={arucoDictionaries}
                                />
                            </div>
                        </WizardStepCard>
                    )}

                    {activeStep === "page" && (
                        <WizardStepCard
                            title={state.medium === "screen" ? "Display settings" : "Page settings"}
                            description={
                                state.medium === "screen"
                                    ? "Describe the monitor the target will be shown on: native resolution and pixel pitch."
                                    : "Define paper dimensions, orientation, margins, and export resolution."
                            }
                        >
                            <TargetConfigPanel state={state} dispatch={dispatch} sections={["page"]} />
                        </WizardStepCard>
                    )}

                    {activeStep === "export" && (
                        <WizardStepCard
                            title="Review and export"
                            description={
                                state.medium === "screen"
                                    ? "Check the realised geometry, then download the PNG and its JSON sidecar."
                                    : "Check validation messages, then download the target in the required file format."
                            }
                        >
                            <TargetConfigPanel
                                state={state}
                                dispatch={dispatch}
                                sections={["validation", "downloads"]}
                                generateDxf={generateDxf}
                                openInEditor={openInEditor}
                                calibrate={calibrate}
                            />
                        </WizardStepCard>
                    )}

                    <div className="flex items-center justify-between gap-3">
                        <Button
                            size="md"
                            className="h-10 min-w-[7.5rem]"
                            onClick={() => prevStep && setActiveStep(prevStep.key)}
                            disabled={!canGoBack}
                            icon={<ChevronLeft />}
                        >
                            Back
                        </Button>
                        <Button
                            variant="primary"
                            size="md"
                            className="h-10 min-w-[7.5rem]"
                            onClick={() => nextStep && setActiveStep(nextStep.key)}
                            disabled={!canGoForward}
                        >
                            Next
                            <ChevronRight className="size-3.5" aria-hidden />
                        </Button>
                    </div>
                </div>
            </div>

            <div className="border-t border-line bg-surface">
                <div className="flex items-center justify-between px-4 py-3 sm:px-6">
                    <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
                            Live Preview
                        </div>
                        <div className="mt-1 text-sm text-fg-muted">
                            {state.medium === "screen"
                                ? "The rendered screen PNG"
                                : "Current board, page, and printable area"}
                        </div>
                    </div>
                    <Button size="md" onClick={() => setPreviewOpen((open) => !open)} aria-expanded={previewOpen}>
                        {previewOpen ? "Collapse" : "Expand"}
                    </Button>
                </div>
                {previewOpen && (
                    <div className={`${isPhone ? "h-[18rem]" : "h-[22rem]"} flex border-t border-line`}>
                        <TargetPreview state={state} dispatch={dispatch} />
                    </div>
                )}
            </div>
        </div>
    );
}
