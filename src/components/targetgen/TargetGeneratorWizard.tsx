import { useState } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { Button, cn } from "@vitavision/ui";

import TargetTypeSelector from "./panels/TargetTypeSelector";
import TargetConfigPanel from "./panels/TargetConfigPanel";
import { MediumSwitch } from "./panels/ScreenConfig";
import TargetPreview from "./TargetPreview";
import { pixelPitchUm } from "./screenTarget";
import type { TargetGeneratorAction, TargetGeneratorState, TargetType } from "./types";
import type { PuzzlepolePeriod } from "./puzzlepole/geometry";
import type { OpenCalibration, OpenInLab } from "./panels/DownloadBar";
// Imported here, not in DownloadBar/TargetConfigPanel: both of those are synced
// to the design system and must not reach the WASM worker proxy at runtime.
import { generateDxf } from "./dxf";

export type TargetGeneratorStep = "target" | "pattern" | "page" | "export";

const STEPS: TargetGeneratorStep[] = ["target", "pattern", "page", "export"];

const TARGET_LABELS: Record<TargetType, string> = {
    chessboard: "Chessboard",
    charuco: "ChArUco",
    markerboard: "Marker board",
    ringgrid: "Ring grid",
    puzzleboard: "PuzzleBoard",
    puzzlepole: "PuzzlePole",
};

/** 40 px controls for a finger, on every ui control inside. */
const TOUCH_CONTROLS = cn(
    "[&_input[type=number]]:h-10 [&_[role=combobox]]:h-10",
    "[&_[role=radiogroup]]:h-10 [&_[role=radiogroup]>label]:flex [&_[role=radiogroup]>label]:h-full [&_[role=radiogroup]>label]:items-center",
    "[&_label:has([role=checkbox])]:min-h-10 [&_label:has([role=checkbox])]:items-center",
);

function stepLabel(step: TargetGeneratorStep, state: TargetGeneratorState): string {
    switch (step) {
        case "target":
            return "Target";
        case "pattern":
            return "Pattern";
        case "page":
            return state.medium === "screen" ? "Display" : "Page";
        case "export":
            return "Export";
    }
}

function summaryLine({ target, medium, screen, page }: TargetGeneratorState): string {
    const label = TARGET_LABELS[target.targetType];
    if (medium === "screen") {
        return `${label} • ${screen.widthPx} × ${screen.heightPx} px • ${pixelPitchUm(screen.pixelPitchMm)} µm pitch`;
    }
    const size =
        page.sizeKind === "custom" ? `${page.customWidthMm} × ${page.customHeightMm} mm` : page.sizeKind.toUpperCase();
    return `${label} • ${size} • ${page.orientation === "portrait" ? "Portrait" : "Landscape"}`;
}

export default function TargetGeneratorWizard({
    state,
    dispatch,
    isPhone,
    puzzlepolePeriods,
    arucoDictionaries,
    fillDisplay,
    openInLab,
    calibrate,
}: {
    state: TargetGeneratorState;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    isPhone: boolean;
    /** From `useOpenInLab`; handed to the synced config panel as a prop. */
    openInLab?: OpenInLab | undefined;
    calibrate?: OpenCalibration | undefined;
    /** From `useTargetGenerator`; handed to the synced config panel as a prop. */
    puzzlepolePeriods?: readonly PuzzlepolePeriod[] | undefined;
    arucoDictionaries?: readonly string[] | undefined;
    fillDisplay?: (() => void) | undefined;
}) {
    const [activeStep, setActiveStep] = useState<TargetGeneratorStep>("target");
    const [previewOpen, setPreviewOpen] = useState(!isPhone);

    const activeIndex = STEPS.indexOf(activeStep);
    const prevStep = STEPS[activeIndex - 1];
    const nextStep = STEPS[activeIndex + 1];
    const warningCount = state.validation.warnings.length;
    const errorCount = state.validation.errors.length;

    return (
        <div className="flex h-[calc(100vh-64px)] flex-col overflow-hidden animate-in fade-in bg-ground">
            <div className={cn("space-y-2 border-b border-line bg-surface px-4 py-2 sm:px-6", TOUCH_CONTROLS)}>
                <div className="flex items-center justify-between gap-3">
                    <h1 className="truncate text-base font-semibold tracking-tight">Target generator</h1>
                    <div className="w-44 shrink-0">
                        <MediumSwitch medium={state.medium} dispatch={dispatch} touch />
                    </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    {STEPS.map((step) => {
                        const active = step === activeStep;
                        return (
                            <Button
                                key={step}
                                size="md"
                                onClick={() => setActiveStep(step)}
                                aria-current={active ? "step" : undefined}
                                className={cn(
                                    "h-10 min-w-0 px-1",
                                    active ? "bg-signal/10 ring-signal" : "text-fg-muted",
                                )}
                            >
                                {stepLabel(step, state)}
                            </Button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <span>{summaryLine(state)}</span>
                    {(errorCount > 0 || warningCount > 0) && (
                        <span
                            className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2",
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
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-3 sm:px-6">
                    <section
                        aria-label={stepLabel(activeStep, state)}
                        className={cn("rounded-panel border border-line bg-surface shadow-sm", TOUCH_CONTROLS)}
                    >
                        {activeStep === "target" && (
                            <div className="p-3">
                                <TargetTypeSelector
                                    selected={state.target.targetType}
                                    dispatch={dispatch}
                                    layout="grid"
                                    medium={state.medium}
                                />
                            </div>
                        )}
                        {activeStep === "pattern" && (
                            <div className="[&_button[data-variant]]:min-h-10">
                                <TargetConfigPanel
                                    state={state}
                                    dispatch={dispatch}
                                    sections={["pattern"]}
                                    puzzlepolePeriods={puzzlepolePeriods}
                                    arucoDictionaries={arucoDictionaries}
                                    fillDisplay={fillDisplay}
                                />
                            </div>
                        )}
                        {activeStep === "page" && (
                            <TargetConfigPanel state={state} dispatch={dispatch} sections={["page"]} />
                        )}
                        {activeStep === "export" && (
                            <div className="[&_button[data-variant]]:min-h-10">
                                <TargetConfigPanel
                                    state={state}
                                    dispatch={dispatch}
                                    sections={["validation", "downloads"]}
                                    generateDxf={generateDxf}
                                    openInLab={openInLab}
                                    calibrate={calibrate}
                                />
                            </div>
                        )}
                    </section>

                    <div className="flex items-center justify-between gap-3">
                        <Button
                            size="md"
                            className="h-10 min-w-[7.5rem]"
                            onClick={() => prevStep && setActiveStep(prevStep)}
                            disabled={!prevStep}
                            icon={<ChevronLeft />}
                        >
                            Back
                        </Button>
                        <Button
                            variant="primary"
                            size="md"
                            className="h-10 min-w-[7.5rem]"
                            onClick={() => nextStep && setActiveStep(nextStep)}
                            disabled={!nextStep}
                        >
                            Next
                            <ChevronRight className="size-3.5" aria-hidden />
                        </Button>
                    </div>
                </div>
            </div>

            <div className="border-t border-line bg-surface">
                <div className="flex items-center justify-between px-4 py-1.5 sm:px-6">
                    <h2 className="text-sm font-medium">Preview</h2>
                    <Button
                        size="md"
                        className="h-10"
                        onClick={() => setPreviewOpen((open) => !open)}
                        aria-expanded={previewOpen}
                    >
                        {previewOpen ? "Hide preview" : "Show preview"}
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
