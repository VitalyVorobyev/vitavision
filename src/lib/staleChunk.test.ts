import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installStaleChunkReload, isReloading, registerUnsavedWork } from "./staleChunk";

const preloadError = () => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));

describe("stale chunk reload", () => {
    const reload = vi.fn();
    let stop = () => {};
    /** A fresh page load of the same tab: new listener, same session storage. */
    const loadPage = () => {
        stop();
        stop = installStaleChunkReload(reload);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime("2026-12-26T12:00:00Z");
        sessionStorage.clear();
        reload.mockClear();
        loadPage();
    });

    afterEach(() => {
        stop();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("reloads once, however many chunks fail", () => {
        preloadError();
        preloadError();
        expect(reload).toHaveBeenCalledTimes(1);
        expect(isReloading()).toBe(true);
    });

    it("does not reload again when the chunk still fails after the reload", () => {
        preloadError();
        loadPage();
        preloadError();
        expect(reload).toHaveBeenCalledTimes(1);
        expect(isReloading()).toBe(false);
    });

    it("reloads again for a later deploy", () => {
        preloadError();
        loadPage();
        vi.advanceTimersByTime(6 * 60_000);
        preloadError();
        expect(reload).toHaveBeenCalledTimes(2);
    });

    it("does not reload over unsaved work", () => {
        const remove = registerUnsavedWork(() => true);
        preloadError();
        expect(reload).not.toHaveBeenCalled();
        expect(isReloading()).toBe(false);

        remove();
        preloadError();
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it("does not reload when the reload cannot be recorded", () => {
        vi.stubGlobal("sessionStorage", {
            getItem: () => {
                throw new DOMException("denied", "SecurityError");
            },
        });
        preloadError();
        expect(reload).not.toHaveBeenCalled();
    });

    it("does not reload offline", () => {
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        preloadError();
        expect(reload).not.toHaveBeenCalled();
    });
});

describe("the run page's store as unsaved work", () => {
    const reload = vi.fn();
    let stop = () => {};

    beforeEach(() => {
        sessionStorage.clear();
        reload.mockClear();
        stop = installStaleChunkReload(reload);
    });
    afterEach(() => stop());

    it("holds the reload back for results and uploads, not for a sample", async () => {
        const { useEditorStore } = await import("../store/editor/useEditorStore");
        const { setImage, addGalleryImage, replaceAlgorithmFeatures, clearFeatures } = useEditorStore.getState();

        replaceAlgorithmFeatures("chess-corners", [{ id: "p", type: "point", source: "algorithm", x: 1, y: 2 }]);
        preloadError();
        expect(reload).not.toHaveBeenCalled();
        clearFeatures();

        const samples = useEditorStore.getState().galleryImages;
        addGalleryImage({ id: "u", src: "blob:upload", name: "upload.png", sampleId: "upload" });
        preloadError();
        expect(reload).not.toHaveBeenCalled();
        useEditorStore.setState({ galleryImages: samples });

        setImage("/chessboard.png", 10, 10, "Chessboard", "chessboard");
        preloadError();
        expect(reload).toHaveBeenCalledTimes(1);
    });
});
