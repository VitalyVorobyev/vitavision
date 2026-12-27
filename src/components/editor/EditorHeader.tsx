import { Images } from "lucide-react";
import { Link } from "react-router";
import { Button, cn, focusRing } from "@vitavision/ui";
import { FileDrop } from "@vitavision/workbench";

import type { RunLab } from "../../hooks/useRunLab";
import { useImageFiles } from "./hooks/useImageFiles";

interface EditorHeaderProps {
    /** The lab the page belongs to, for the way back. */
    lab: RunLab;
    /** The open image; `null` in the gallery. */
    imageName: string | null;
    /** Leave the image for the gallery. */
    onGallery: () => void;
}

/** The shell's top line: the way back to the lab, the open image, and the two ways to another one. */
export default function EditorHeader({ lab, imageName, onGallery }: EditorHeaderProps) {
    const { openFiles, onReject } = useImageFiles();
    return (
        <div className="flex h-10 items-center gap-2 px-3 pointer-coarse:h-12 pointer-coarse:[&_button]:h-11">
            <Link
                to={`/labs/${lab.slug}`}
                className={cn(
                    "inline-flex h-7 shrink-0 items-center rounded-control text-sm text-fg-muted transition-colors hover:text-fg pointer-coarse:h-11",
                    focusRing,
                )}
            >
                <span aria-hidden>&larr;&nbsp;</span>
                {lab.title}
            </Link>
            <span aria-hidden className="mx-1 h-4 w-px bg-line" />
            <h1 className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{imageName ?? "Images"}</h1>
            {imageName !== null && (
                <Button variant="ghost" size="sm" icon={<Images />} onClick={onGallery}>
                    Images
                </Button>
            )}
            <FileDrop
                overlay
                accept="image/*"
                buttonLabel="Open image…"
                overlayMessage="Drop to open"
                onFiles={(files) => void openFiles(files)}
                onReject={onReject}
            />
        </div>
    );
}
