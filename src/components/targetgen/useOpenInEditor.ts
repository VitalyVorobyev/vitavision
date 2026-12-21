import { useCallback } from "react";
import { useNavigate } from "react-router";

import { useEditorStore } from "../../store/editor/useEditorStore";
import { buildDeepLinkSearch } from "../../hooks/useEditorDeepLink";
import { DEFAULT_EFFECTS, DEFAULT_POSE } from "../../lib/camsim/camera";
import { renderCameraView } from "../../lib/camsim/view";
import { ringgridTargetJsonWasm } from "../../lib/wasm/wasmWorkerProxy";
import { editorDetectionFor } from "./editorHandoff";
import type { OpenInEditor } from "./panels/DownloadBar";

const TITLES: Record<string, string> = {
    chessboard: "chessboard",
    charuco: "ChArUco",
    markerboard: "marker board",
    puzzleboard: "PuzzleBoard",
    ringgrid: "ring grid",
};

/**
 * Open the editor on a simulated camera view of a generated target, with its detector selected
 * and configured for the printed board. The image goes through the editor store (a blob: URL),
 * the algorithm and config through the editor's deep link, so a reload keeps the detector and
 * falls back to the gallery.
 */
export default function useOpenInEditor(): OpenInEditor {
    const navigate = useNavigate();
    return useCallback(
        async (target, page) => {
            const ringgridJson =
                target.targetType === "ringgrid" ? await ringgridTargetJsonWasm(target.config) : undefined;
            const detection = editorDetectionFor(target, ringgridJson);
            const rendered = await renderCameraView(target, page, DEFAULT_POSE, DEFAULT_EFFECTS);
            const store = useEditorStore.getState();
            const name = `Camera view: ${TITLES[target.targetType] ?? target.targetType}`;
            store.setSimulatedImage(rendered.url, rendered.width, rendered.height, name, rendered.view);
            store.setSelectedAlgorithmId(detection.algorithmId);
            store.setGalleryMode(false);
            void navigate(`/editor${buildDeepLinkSearch("", detection.algorithmId, detection.config)}`);
        },
        [navigate],
    );
}
