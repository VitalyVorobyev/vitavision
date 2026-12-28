import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import SeoHead from "../components/seo/SeoHead";
import { TARGET_GENERATOR_SEO } from "../components/seo/pageSeo.ts";
import TargetTypeSelector from "../components/targetgen/panels/TargetTypeSelector";
import { MediumSwitch } from "../components/targetgen/panels/ScreenConfig";
import TargetConfigPanel from "../components/targetgen/panels/TargetConfigPanel";
import TargetPreview from "../components/targetgen/TargetPreview";
import TargetGeneratorWizard from "../components/targetgen/TargetGeneratorWizard";
import { useTargetGenerator } from "../components/targetgen/useTargetGenerator";
import { INITIAL_STATE } from "../components/targetgen/reducer";
// Injected into the synced config panel (it must not import the WASM-backed
// generator itself); without it the DXF and ZIP buttons stay disabled.
import { generateDxf } from "../components/targetgen/dxf";
import useOpenInLab from "../components/targetgen/useOpenInLab";
import type { TargetConfig } from "../components/targetgen/types";
import { calibrationTargetOf } from "../lib/calibration/target";
import { calibrateLink } from "../lib/calibration/targetParam";
import { DensityProvider } from "@vitavision/ui";
import useViewportMode from "../hooks/useViewportMode";
import { registerUnsavedWork } from "../lib/staleChunk";

export default function TargetGenerator() {
    const { state, dispatch, puzzlepolePeriods, arucoDictionaries, fillDisplay } = useTargetGenerator();
    const { isTouchPrimary, isPhone } = useViewportMode();
    const openInLab = useOpenInLab();
    const navigate = useNavigate();
    const calibrate = useCallback(
        (printed: TargetConfig) => {
            const target = calibrationTargetOf(printed);
            if (target) void navigate(calibrateLink(target));
        },
        [navigate],
    );

    // The reducer replaces these objects only when the user changes something.
    const edited =
        state.target !== INITIAL_STATE.target ||
        state.page !== INITIAL_STATE.page ||
        state.medium !== INITIAL_STATE.medium ||
        state.screen !== INITIAL_STATE.screen;
    useEffect(() => (edited ? registerUnsavedWork(() => true) : undefined), [edited]);

    return (
        <>
            <SeoHead {...TARGET_GENERATOR_SEO} />

            {isTouchPrimary ? (
                <TargetGeneratorWizard
                    key={isPhone ? "phone" : "touch"}
                    state={state}
                    dispatch={dispatch}
                    isPhone={isPhone}
                    puzzlepolePeriods={puzzlepolePeriods}
                    arucoDictionaries={arucoDictionaries}
                    fillDisplay={fillDisplay}
                    openInLab={openInLab}
                    calibrate={calibrate}
                />
            ) : (
                <div className="flex h-[calc(100vh-64px)] overflow-hidden animate-in fade-in">
                    <aside
                        aria-label="Target"
                        className="flex w-40 shrink-0 flex-col gap-3 overflow-y-auto border-r border-line bg-surface p-3 lg:w-56"
                    >
                        <MediumSwitch medium={state.medium} dispatch={dispatch} />
                        <TargetTypeSelector
                            selected={state.target.targetType}
                            dispatch={dispatch}
                            medium={state.medium}
                        />
                    </aside>

                    <TargetPreview state={state} dispatch={dispatch} />

                    <aside
                        aria-label="Settings"
                        className="w-80 shrink-0 overflow-y-auto border-l border-line bg-surface"
                    >
                        <DensityProvider value="compact">
                            <TargetConfigPanel
                                state={state}
                                dispatch={dispatch}
                                generateDxf={generateDxf}
                                openInLab={openInLab}
                                calibrate={calibrate}
                                puzzlepolePeriods={puzzlepolePeriods}
                                arucoDictionaries={arucoDictionaries}
                                fillDisplay={fillDisplay}
                            />
                        </DensityProvider>
                    </aside>
                </div>
            )}
        </>
    );
}
