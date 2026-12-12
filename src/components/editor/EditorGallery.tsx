import { useMemo } from "react";
import { useEditorStore } from "../../store/editor/useEditorStore";
import type { GalleryImage, SampleId } from "../../store/editor/useEditorStore";
import { useShallow } from "zustand/react/shallow";
import { Image as ImageIcon } from "lucide-react";
import { cn, focusRing, toast } from "@vitavision/ui";

import useEditorLab from "../../hooks/useEditorLab";

/** The lab's sample images first, in the lab's order; every other image keeps its place after them. */
function orderForLab(
    images: GalleryImage[],
    samples: readonly SampleId[],
): { first: GalleryImage[]; rest: GalleryImage[] } {
    const first = samples.flatMap((sampleId) => images.filter((image) => image.sampleId === sampleId));
    return { first, rest: images.filter((image) => !first.includes(image)) };
}

export default function EditorGallery() {
    const { galleryImages, setImage, setGalleryMode, setFeatures } = useEditorStore(
        useShallow((s) => ({
            galleryImages: s.galleryImages,
            setImage: s.setImage,
            setGalleryMode: s.setGalleryMode,
            setFeatures: s.setFeatures,
        })),
    );
    const lab = useEditorLab();
    const { first, rest } = useMemo(
        () => (lab ? orderForLab(galleryImages, lab.samples) : { first: [], rest: galleryImages }),
        [galleryImages, lab],
    );

    const handleSelectImage = (src: string, name: string, sampleId: SampleId) => {
        const img = new Image();
        img.src = src;
        img.onload = () => {
            setImage(src, img.width, img.height, name, sampleId);
            setFeatures([]);
            setGalleryMode(false);
        };
        img.onerror = () => {
            toast({ title: "Failed to load image", tone: "error" });
        };
    };

    const renderGrid = (images: GalleryImage[]) => (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            {images.map((img) => (
                <li key={img.id} className="flex">
                    <button
                        type="button"
                        onClick={() => handleSelectImage(img.src, img.name, img.sampleId)}
                        className={cn(
                            "group flex w-full cursor-pointer flex-col overflow-hidden rounded-panel border border-line bg-surface text-left transition-colors hover:border-signal/50",
                            focusRing,
                        )}
                    >
                        <div className="aspect-video relative overflow-hidden bg-raised flex items-center justify-center">
                            <img
                                src={img.src}
                                alt=""
                                loading="lazy"
                                className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none"
                            />
                        </div>
                        <div className="p-4 flex items-start gap-3">
                            <div className="p-2 bg-signal/10 rounded-control text-signal shrink-0 mt-0.5">
                                <ImageIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className="font-medium truncate block">{img.name}</span>
                                {img.description && (
                                    <p className="text-xs text-fg-muted mt-1 line-clamp-2">{img.description}</p>
                                )}
                            </div>
                        </div>
                    </button>
                </li>
            ))}
        </ul>
    );

    const sectionHeading = "mb-3 text-xs font-semibold uppercase tracking-wider text-fg-muted";

    return (
        <div className="h-full overflow-y-auto bg-ground p-4 sm:p-8">
            <div className="max-w-5xl mx-auto space-y-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Image Gallery</h1>
                    <p className="text-fg-muted mt-1">
                        Select an image to start exploring algorithms, or drop your own anywhere on the page.
                    </p>
                </div>

                {first.length > 0 && (
                    <section aria-label={`${lab?.title ?? "Lab"} samples`}>
                        <h2 className={sectionHeading}>{lab?.title} samples</h2>
                        {renderGrid(first)}
                    </section>
                )}
                {rest.length > 0 && (
                    <section aria-label={first.length > 0 ? "Other images" : "Images"}>
                        {first.length > 0 && <h2 className={sectionHeading}>Other images</h2>}
                        {renderGrid(rest)}
                    </section>
                )}
            </div>
        </div>
    );
}
