import { useState } from "react";

import { useEditorStore, type OverlayToggles, type PanelMode } from "../../../store/editor/useEditorStore";
import { useShallow } from "zustand/react/shallow";
import { DensityProvider, Panel, SegmentedControl, ToggleChip } from "@vitavision/ui";
import type { RunLab } from "../../../hooks/useRunLab";
import { overlayTogglesOf } from "../overlay/targetDetection";

import ConfigurePanel from "./ConfigurePanel";
import FeatureListPanel from "./FeatureListPanel";
import ResultsPanel from "./ResultsPanel";

const MODES: { key: PanelMode; label: string }[] = [
    { key: "configure", label: "Configure" },
    { key: "results", label: "Results" },
];

type TouchPanelTab = PanelMode | "features";

/** A segmented strip that fills its row, one equal segment per option. */
const FULL_WIDTH_SEGMENTS = "flex w-full [&>label]:flex-1 [&>label]:text-center";

function ModeToggle({ value, onChange }: { value: PanelMode; onChange: (m: PanelMode) => void }) {
    return (
        <SegmentedControl
            aria-label="Panel"
            value={value}
            options={MODES.map(({ key, label }) => ({ value: key, label }))}
            onValueChange={(next) => {
                const mode = MODES.find(({ key }) => key === next);
                if (mode) onChange(mode.key);
            }}
            className={FULL_WIDTH_SEGMENTS}
        />
    );
}

/* ── overlay toggle controls ─────────────────────────────────── */

const TOGGLE_LABELS: Record<keyof OverlayToggles, string> = { edges: "Grid edges", labels: "Labels" };

function OverlayTogglePanel({ toggles }: { toggles: (keyof OverlayToggles)[] }) {
    const { overlayToggles, setOverlayToggle } = useEditorStore(
        useShallow((s) => ({
            overlayToggles: s.overlayToggles,
            setOverlayToggle: s.setOverlayToggle,
        })),
    );

    return (
        <div className="flex flex-wrap gap-1.5">
            {toggles.map((key) => (
                <ToggleChip
                    key={key}
                    checked={overlayToggles[key]}
                    onCheckedChange={(checked) => setOverlayToggle(key, checked)}
                >
                    {TOGGLE_LABELS[key]}
                </ToggleChip>
            ))}
        </div>
    );
}

/* ── main panel ──────────────────────────────────────────────── */

export default function EditorRightPanel({ lab, variant = "desktop" }: { lab: RunLab; variant?: "desktop" | "touch" }) {
    const { panelMode, setPanelMode, lastAlgorithmResult } = useEditorStore(
        useShallow((s) => ({
            panelMode: s.panelMode,
            setPanelMode: s.setPanelMode,
            lastAlgorithmResult: s.lastAlgorithmResult,
        })),
    );
    const [touchTabOverride, setTouchTabOverride] = useState<"features" | null>(null);
    const touchTab: TouchPanelTab = touchTabOverride ?? panelMode;

    const toggles = overlayTogglesOf(lastAlgorithmResult?.algorithmId);

    if (variant === "touch") {
        const tabs: { key: TouchPanelTab; label: string }[] = [
            { key: "configure", label: "Configure" },
            { key: "results", label: "Results" },
            { key: "features", label: "Features" },
        ];

        return (
            // Touch keeps ui's comfortable density: its controls are finger-sized.
            <div className="flex h-full flex-col overflow-hidden">
                <div className="border-b border-line px-4 py-3">
                    <SegmentedControl
                        aria-label="Panel"
                        value={touchTab}
                        options={tabs.map(({ key, label }) => ({ value: key, label }))}
                        onValueChange={(next) => {
                            if (next === "features") {
                                setTouchTabOverride("features");
                            } else if (next === "configure" || next === "results") {
                                setTouchTabOverride(null);
                                setPanelMode(next);
                            }
                        }}
                        className={FULL_WIDTH_SEGMENTS}
                    />
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4">
                    <div className="space-y-4">
                        {touchTab === "configure" && <ConfigurePanel lab={lab} />}
                        {touchTab === "results" && <ResultsPanel />}
                        {touchTab === "features" && (
                            <>
                                {toggles.length > 0 && (
                                    <Panel title="Overlay">
                                        <OverlayTogglePanel toggles={toggles} />
                                    </Panel>
                                )}
                                <Panel title="Features">
                                    <FeatureListPanel />
                                </Panel>
                            </>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // The width is the shell's: `AppShell` puts this panel in a resizable `SplitPane`.
    return (
        <DensityProvider value="compact">
            <div className="flex h-full w-full flex-col bg-ground p-4 pl-3">
                <div className="mb-4 shrink-0">
                    <ModeToggle value={panelMode} onChange={setPanelMode} />
                </div>
                <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
                    {panelMode === "configure" && <ConfigurePanel lab={lab} />}
                    {panelMode === "results" && <ResultsPanel />}

                    {toggles.length > 0 && (
                        <Panel title="Overlay">
                            <OverlayTogglePanel toggles={toggles} />
                        </Panel>
                    )}

                    <Panel title="Features">
                        <FeatureListPanel />
                    </Panel>
                </div>
            </div>
        </DensityProvider>
    );
}
