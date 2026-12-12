import { useCallback, useEffect, useRef } from "react";
import { toast } from "@vitavision/ui";
import { v4 as uuidv4 } from "uuid";

import { useEditorStore } from "../../../store/editor/useEditorStore";

/** What a `FileDrop` does with the images it is given, in the two places the editor takes them. */
export function useImageFiles() {
    const addGalleryImage = useEditorStore((s) => s.addGalleryImage);
    const setImage = useEditorStore((s) => s.setImage);

    // The blob URL of the image last opened onto the canvas: opening another orphans it, so it is revoked then.
    const openedUrlRef = useRef<string | null>(null);
    useEffect(
        () => () => {
            // The store revokes blob URLs it still holds when the editor is left; this one is already out of it.
            if (openedUrlRef.current && useEditorStore.getState().imageSrc !== openedUrlRef.current) {
                URL.revokeObjectURL(openedUrlRef.current);
            }
        },
        [],
    );

    /** Gallery: every image becomes a gallery entry. */
    const addToGallery = useCallback(
        (files: File[]) => {
            for (const file of files) {
                addGalleryImage({ id: uuidv4(), src: URL.createObjectURL(file), name: file.name, sampleId: "upload" });
            }
        },
        [addGalleryImage],
    );

    /** Canvas: the first image replaces the one on the canvas. */
    const openOnCanvas = useCallback(
        (files: File[]) => {
            const file = files[0];
            if (!file) return;
            if (openedUrlRef.current) URL.revokeObjectURL(openedUrlRef.current);
            const url = URL.createObjectURL(file);
            openedUrlRef.current = url;
            const img = new Image();
            // `setImage` clears the view; the stage opens the new image fit.
            img.onload = () => setImage(url, img.width, img.height, file.name);
            img.onerror = () => toast({ title: "Failed to load image", tone: "error" });
            img.src = url;
        },
        [setImage],
    );

    const onReject = useCallback(() => toast({ title: "Only image files can be opened here", tone: "error" }), []);

    return { addToGallery, openOnCanvas, onReject };
}
