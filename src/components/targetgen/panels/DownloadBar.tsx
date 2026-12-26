import { useEffect, useState } from "react";
import { Aperture, Download, Archive, Maximize, Camera } from "lucide-react";
import JSZip from "jszip";
import { Button, Callout, toast } from "@vitavision/ui";
import { supportsCameraView } from "../../../lib/camsim/targetGeometry";
import { CALIBRATE_TITLE } from "../../../lib/calibrateLink";
import { downloadBlob } from "../../../lib/downloadBlob";
import { rasterizeSvgToPng } from "../pngRasterizer";
import { realisedTarget, screenDownloadBase } from "../screenTarget";
import FullscreenTarget from "./FullscreenTarget";
import { useFullscreenWarnings } from "./useFullscreenWarnings";
import type { TargetConfig, PageConfig, TargetGeneratorState } from "../types";

function buildFilename(state: TargetGeneratorState, ext: string): string {
    const t = state.target;
    let dims: string;
    switch (t.targetType) {
        case "chessboard":
            dims = `${t.config.innerRows}x${t.config.innerCols}`;
            break;
        case "charuco":
            dims = `${t.config.rows}x${t.config.cols}`;
            break;
        case "markerboard":
            dims = `${t.config.innerRows}x${t.config.innerCols}`;
            break;
        case "ringgrid":
            dims = `${t.config.rows}x${t.config.longRowCols}`;
            break;
        case "puzzleboard":
            dims = `${t.config.rows}x${t.config.cols}`;
            break;
        case "puzzlepole":
            dims = `${t.config.circumferenceSquares}x${t.config.axialSquares}`;
            break;
    }
    return `vitavision_${t.targetType}_${dims}.${ext}`;
}

/** Opens the calibration page with the target filled in; not shown for a target it does not take. */
function CalibrateButton({
    target,
    calibrate,
    disabled,
}: {
    target: TargetConfig;
    calibrate: OpenCalibration | undefined;
    disabled: boolean;
}) {
    if (!calibrate || target.targetType === "puzzlepole") return null;
    return (
        <Button
            className="w-full"
            onClick={() => calibrate(target)}
            disabled={disabled}
            title="Calibrate from photos of this target"
            icon={<Aperture />}
        >
            {CALIBRATE_TITLE}
        </Button>
    );
}

/**
 * Screen medium: the native-resolution PNG plus its JSON sidecar (realised
 * geometry). SVG, DXF and print downloads do not apply to a screen target.
 */
function ScreenDownloads({
    state,
    calibrate,
}: {
    state: TargetGeneratorState;
    calibrate: OpenCalibration | undefined;
}) {
    const result = state.screenResult;
    const [shownUrl, setShownUrl] = useState<string>();
    const warnings = useFullscreenWarnings(result?.widthPx ?? 0, result?.heightPx ?? 0);
    const disabled = state.validation.errors.length > 0 || !result;
    const base = screenDownloadBase(state.target, state.screen);

    // The object URL lives exactly as long as the fullscreen view.
    useEffect(() => {
        if (!shownUrl) return;
        return () => URL.revokeObjectURL(shownUrl);
    }, [shownUrl]);
    const showFullscreen = () => {
        if (!result) return;
        setShownUrl(URL.createObjectURL(new Blob([new Uint8Array(result.png)], { type: "image/png" })));
    };

    const savePng = () => {
        if (!result) return;
        // Copy into a fresh ArrayBuffer-backed view: Blob parts reject SharedArrayBuffer-typed views.
        downloadBlob(new Blob([new Uint8Array(result.png)], { type: "image/png" }), `${base}.png`);
    };
    const saveJson = () => {
        if (!result) return;
        downloadBlob(new Blob([result.sidecarJson], { type: "application/json" }), `${base}.json`);
    };
    const saveBoth = () => {
        savePng();
        saveJson();
    };

    return (
        <div className="space-y-2">
            <Button
                variant="primary"
                className="w-full"
                onClick={saveBoth}
                disabled={disabled}
                title="Download the PNG and its JSON sidecar"
                icon={<Archive />}
            >
                Download PNG + JSON
            </Button>
            <div className="grid grid-cols-2 gap-2">
                <Button onClick={savePng} disabled={disabled} title="Download PNG" icon={<Download />}>
                    PNG
                </Button>
                <Button onClick={saveJson} disabled={disabled} title="Download JSON sidecar" icon={<Download />}>
                    JSON
                </Button>
            </div>
            <p className="text-[11px] leading-5 text-fg-muted">
                Keep the JSON next to the PNG: it records the realised geometry to calibrate with.
            </p>
            <Button
                className="w-full"
                onClick={showFullscreen}
                disabled={disabled || !document.fullscreenEnabled}
                title={
                    document.fullscreenEnabled
                        ? "Show the target full screen at one image pixel per screen pixel"
                        : "Fullscreen is not available in this browser"
                }
                icon={<Maximize />}
            >
                Show fullscreen
            </Button>
            <CalibrateButton
                target={result ? realisedTarget(state.target, result.geometry) : state.target}
                calibrate={calibrate}
                disabled={disabled}
            />
            {result && warnings.length > 0 && (
                <Callout tone="warning" title="Not a 1:1 match for this display" className="text-xs">
                    <ul className="flex flex-col gap-1">
                        {warnings.map((w) => (
                            <li key={w}>{w}</li>
                        ))}
                    </ul>
                </Callout>
            )}
            {shownUrl && result && (
                <FullscreenTarget
                    src={shownUrl}
                    widthPx={result.widthPx}
                    heightPx={result.heightPx}
                    onExit={() => setShownUrl(undefined)}
                />
            )}
        </div>
    );
}

/**
 * Produces the DXF for a target. Injected rather than imported so this stays a
 * presentational component: `generateDxf` reaches the WASM worker proxy, and
 * every component exported from `.design-sync/ds-entry.tsx` renders in
 * isolation on claude.ai/design with no worker and no .wasm asset served. A
 * static import would make the whole preview card render blank with nothing in
 * any log (`scripts/validate-ds-boundary.ts` is what catches that).
 *
 * Optional for the same reason: with no generator wired in, the DXF and ZIP
 * buttons simply disable rather than throwing on click.
 */
export type DxfGenerator = (target: TargetConfig, page: PageConfig) => Promise<string>;

/**
 * Opens the editor on a simulated camera view of the target. Injected for the same reason as
 * `DxfGenerator`: it renders through the WASM worker and navigates. Without it the action is
 * not shown.
 */
export type OpenInEditor = (target: TargetConfig, page: PageConfig) => Promise<void>;

/** Opens the calibration page for photos of the target. Injected because it navigates; without it the action is not shown. */
export type OpenCalibration = (target: TargetConfig) => void;

interface Props {
    state: TargetGeneratorState;
    generateDxf?: DxfGenerator | undefined;
    openInEditor?: OpenInEditor | undefined;
    calibrate?: OpenCalibration | undefined;
}

export default function DownloadBar({ state, generateDxf, openInEditor, calibrate }: Props) {
    const hasErrors = state.validation.errors.length > 0;
    const svg = state.previewSvg;
    const [generatingDxf, setGeneratingDxf] = useState(false);
    const [zipping, setZipping] = useState(false);
    const [opening, setOpening] = useState(false);

    const handleSvg = () => {
        if (!svg) return;
        downloadBlob(new Blob([svg], { type: "image/svg+xml" }), buildFilename(state, "svg"));
    };

    // Deliberately rasterizes the app's own preview SVG (which already has
    // the scale line spliced in when enabled) rather than the WASM bundle's
    // `png_bytes`. The library's PNG carries a correct `pHYs` print-scale
    // chunk, but it is rendered from the library's SVG before the app-side
    // scale line overlay exists, so using it here would silently drop the
    // scale line from PNG exports. Switching to `png_bytes` is a possible
    // future optimisation, not something overlooked.
    const handlePng = async () => {
        if (!svg) return;
        const blob = await rasterizeSvgToPng(svg, state.page.pngDpi);
        downloadBlob(blob, buildFilename(state, "png"));
    };

    const handleDxf = async () => {
        if (!generateDxf) return;
        setGeneratingDxf(true);
        try {
            const dxf = await generateDxf(state.target, state.page);
            downloadBlob(new Blob([dxf], { type: "application/dxf" }), buildFilename(state, "dxf"));
        } catch (error) {
            console.error("Failed to generate DXF", error);
        } finally {
            setGeneratingDxf(false);
        }
    };

    const handleJson = () => {
        const json = JSON.stringify({ target: state.target, page: state.page }, null, 2);
        downloadBlob(new Blob([json], { type: "application/json" }), buildFilename(state, "json"));
    };

    const handleZip = async () => {
        if (!svg || !generateDxf) return;
        setZipping(true);
        try {
            const zip = new JSZip();
            const base = buildFilename(state, "").replace(/\.$/, "");
            zip.file(`${base}.svg`, svg);
            zip.file(`${base}.json`, JSON.stringify({ target: state.target, page: state.page }, null, 2));
            zip.file(`${base}.dxf`, await generateDxf(state.target, state.page));
            const pngBlob = await rasterizeSvgToPng(svg, state.page.pngDpi);
            zip.file(`${base}.png`, pngBlob);
            const zipBlob = await zip.generateAsync({ type: "blob" });
            downloadBlob(zipBlob, `${base}.zip`);
        } catch (error) {
            console.error("Failed to build ZIP bundle", error);
        } finally {
            setZipping(false);
        }
    };

    const handleOpenInEditor = async () => {
        if (!openInEditor) return;
        setOpening(true);
        try {
            await openInEditor(state.target, state.page);
        } catch (error) {
            setOpening(false);
            toast({
                title: `Could not open the camera view: ${error instanceof Error ? error.message : String(error)}`,
                tone: "error",
            });
        }
    };

    if (state.medium === "screen") return <ScreenDownloads state={state} calibrate={calibrate} />;

    const disabled = hasErrors || !svg || generatingDxf || zipping;
    // DXF and the ZIP bundle both need the injected generator.
    const dxfDisabled = disabled || !generateDxf;

    return (
        <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
                <Button onClick={handleSvg} disabled={disabled} title="Download SVG" icon={<Download />}>
                    SVG
                </Button>
                <Button onClick={() => void handlePng()} disabled={disabled} title="Download PNG" icon={<Download />}>
                    PNG
                </Button>
                <Button onClick={handleJson} disabled={disabled} title="Download config JSON" icon={<Download />}>
                    JSON
                </Button>
                <Button
                    onClick={() => void handleDxf()}
                    disabled={dxfDisabled}
                    title="Download DXF"
                    icon={<Download />}
                >
                    DXF
                </Button>
            </div>
            <Button
                variant="primary"
                className="w-full"
                onClick={() => void handleZip()}
                disabled={dxfDisabled}
                loading={zipping}
                title="Download all formats as ZIP"
                icon={<Archive />}
            >
                {zipping ? "Bundling…" : "Download All (ZIP)"}
            </Button>
            {openInEditor && supportsCameraView(state.target) && (
                <Button
                    className="w-full"
                    onClick={() => void handleOpenInEditor()}
                    disabled={disabled || opening}
                    loading={opening}
                    title="See the target through a camera and detect it in the editor"
                    icon={<Camera />}
                >
                    Open in editor
                </Button>
            )}
            <CalibrateButton target={state.target} calibrate={calibrate} disabled={disabled} />
        </div>
    );
}
