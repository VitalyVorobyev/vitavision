import { useCallback, useEffect, useRef } from "react";
import { toast } from "@vitavision/ui";
import { v4 as uuidv4 } from "uuid";

import { useEditorStore, type GalleryImage } from "../../../store/editor/useEditorStore";

/** Decode an image, to know that it can be shown and how large it is. */
export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Cannot load ${src}`));
        image.src = src;
    });
}

/** What the page does with the images a `FileDrop` gives it: each goes to the gallery, and a single one opens. */
export function useImageFiles() {
    const { addGalleryImage, setImage, setGalleryMode } = useEditorStore.getState();

    // The store drops the uploads when the page is left; one that decodes after that must not come back.
    const mountedRef = useRef(false);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const openFiles = useCallback(
        async (files: File[]) => {
            for (const file of files) {
                const src = URL.createObjectURL(file);
                try {
                    const { width, height } = await loadImage(src);
                    if (!mountedRef.current) {
                        URL.revokeObjectURL(src);
                        return;
                    }
                    const image: GalleryImage = { id: uuidv4(), src, name: file.name, sampleId: "upload" };
                    addGalleryImage(image);
                    if (files.length === 1) setImage(src, width, height, image.name, image.sampleId);
                    else setGalleryMode(true);
                } catch {
                    URL.revokeObjectURL(src);
                    toast({ title: `Cannot open ${file.name}`, tone: "error" });
                }
            }
        },
        [addGalleryImage, setImage, setGalleryMode],
    );

    const onReject = useCallback(() => toast({ title: "Only image files can be opened here", tone: "error" }), []);

    return { openFiles, onReject };
}
