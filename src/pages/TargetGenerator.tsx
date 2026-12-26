import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import SeoHead from "../components/seo/SeoHead";
import { TARGET_GENERATOR_SEO } from "../components/seo/pageSeo.ts";
import TargetTypeSelector from "../components/targetgen/panels/TargetTypeSelector";
import TargetConfigPanel from "../components/targetgen/panels/TargetConfigPanel";
import TargetPreview from "../components/targetgen/TargetPreview";
import TargetGeneratorWizard from "../components/targetgen/TargetGeneratorWizard";
import { useTargetGenerator } from "../components/targetgen/useTargetGenerator";
import { INITIAL_STATE } from "../components/targetgen/reducer";
// Injected into the synced config panel (it must not import the WASM-backed
// generator itself); without it the DXF and ZIP buttons stay disabled.
import { generateDxf } from "../components/targetgen/dxf";
import useOpenInEditor from "../components/targetgen/useOpenInEditor";
import type { TargetConfig } from "../components/targetgen/types";
import { calibrationTargetOf } from "../lib/calibration/target";
import { calibrateLink } from "../lib/calibration/targetParam";
import { DensityProvider } from "@vitavision/ui";
import useViewportMode from "../hooks/useViewportMode";
import { registerUnsavedWork } from "../lib/staleChunk";

export default function TargetGenerator() {
    const { state, dispatch, puzzlepolePeriods, arucoDictionaries } = useTargetGenerator();
    const { isTouchPrimary, isPhone } = useViewportMode();
    const openInEditor = useOpenInEditor();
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
                    openInEditor={openInEditor}
                    calibrate={calibrate}
                />
            ) : (
                <div className="flex h-[calc(100vh-64px)] overflow-hidden animate-in fade-in">
                    <div className="w-40 lg:w-56 border-r border-line bg-surface overflow-y-auto shrink-0">
                        <TargetTypeSelector
                            selected={state.target.targetType}
                            dispatch={dispatch}
                            medium={state.medium}
                        />
                    </div>

                    <TargetPreview state={state} dispatch={dispatch} />

                    <div className="w-80 border-l border-line bg-surface overflow-y-auto shrink-0">
                        <DensityProvider value="compact">
                            <TargetConfigPanel
                                state={state}
                                dispatch={dispatch}
                                generateDxf={generateDxf}
                                openInEditor={openInEditor}
                                calibrate={calibrate}
                                puzzlepolePeriods={puzzlepolePeriods}
                                arucoDictionaries={arucoDictionaries}
                            />
                        </DensityProvider>
                    </div>
                </div>
            )}
        </>
    );
}
