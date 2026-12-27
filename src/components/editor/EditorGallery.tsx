import { useNavigate } from "react-router";
import { cn, focusRing, toast } from "@vitavision/ui";

import type { RunLab } from "../../hooks/useRunLab";
import { useEditorStore, type GalleryImage } from "../../store/editor/useEditorStore";
import { ALGORITHM_MANIFEST } from "./algorithms/registry";
import { loadImage } from "./hooks/useImageFiles";

/** The algorithm a sample opens with: the selected one if the sample is for it, else the lab's first that it is for. */
function algorithmFor(image: GalleryImage, lab: RunLab, selectedId: string): string {
    const suits = (id: string) => {
        const title = ALGORITHM_MANIFEST.find((entry) => entry.id === id)?.title;
        return title !== undefined && image.recommendedAlgorithms?.includes(title) === true;
    };
    return suits(selectedId) ? selectedId : (lab.algorithms.find(suits) ?? selectedId);
}

/** The lab's sample images, in the lab's order, then the user's own. */
export default function EditorGallery({ lab }: { lab: RunLab }) {
    const images = useEditorStore((s) => s.galleryImages);
    const navigate = useNavigate();

    const openSample = (image: GalleryImage) => {
        const { imageSrc, selectedAlgorithmId, setGalleryMode } = useEditorStore.getState();
        if (image.src === imageSrc) {
            setGalleryMode(false);
            return;
        }
        // Through the address, so that a reload and a copied link open the same sample.
        const algo = algorithmFor(image, lab, selectedAlgorithmId);
        void navigate({ search: `?${new URLSearchParams({ algo, sample: image.sampleId })}` }, { replace: true });
    };

    const openUpload = (image: GalleryImage) => {
        loadImage(image.src).then(
            ({ width, height }) =>
                useEditorStore.getState().setImage(image.src, width, height, image.name, image.sampleId),
            () => toast({ title: `Cannot open ${image.name}`, tone: "error" }),
        );
    };

    const tiles = [
        ...lab.samples.flatMap((id) => images.filter((image) => image.sampleId === id)),
        ...images.filter((image) => image.sampleId === "upload"),
    ];

    return (
        <div className="h-full overflow-y-auto bg-ground p-4 sm:p-8">
            <ul aria-label="Images" className="mx-auto grid max-w-5xl grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
                {tiles.map((image) => (
                    <li key={image.id}>
                        <button
                            type="button"
                            onClick={() => (image.sampleId === "upload" ? openUpload(image) : openSample(image))}
                            className={cn(
                                "w-full cursor-pointer overflow-hidden rounded-panel border border-line bg-surface text-left transition-colors hover:border-signal/50",
                                focusRing,
                            )}
                        >
                            <img src={image.src} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                            <span className="block truncate px-3 py-2.5 text-sm font-medium">{image.name}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
