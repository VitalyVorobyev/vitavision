import { create } from "zustand";

import type { PixelInfo } from "./usePixelSampler";

interface CursorReadoutState {
    /** The pixel under the pointer (image coordinates and colour), or `null` off the image. */
    pixel: PixelInfo | null;
    setPixel: (pixel: PixelInfo | null) => void;
}

/**
 * The pixel under the pointer, kept apart from the editor store: it changes on every pointer move,
 * and only the status bar reads it, so a move re-renders that one line and not the canvas.
 */
export const useCursorReadout = create<CursorReadoutState>((set) => ({
    pixel: null,
    setPixel: (pixel) => set({ pixel }),
}));
