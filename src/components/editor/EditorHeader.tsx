import { Link } from "react-router";
import { cn, focusRing } from "@vitavision/ui";
import { FileDrop } from "@vitavision/workbench";

import type { EditorLab } from "../../hooks/useEditorLab";

interface EditorHeaderProps {
    /** What the editor is showing: "Gallery", or the open image. */
    title: string;
    /** The lab the editor is scoped to, for the way back. */
    lab: EditorLab | null;
    /** Called with the accepted images of a pick or a drop anywhere in the window. */
    onFiles: (files: File[]) => void;
    onReject: () => void;
    /** Whether a pick or drop brings several images (the gallery) or replaces the one open. */
    multiple: boolean;
}

/** The shell's top line: the way back to the lab, where the editor is, and the image opener. */
export default function EditorHeader({ title, lab, onFiles, onReject, multiple }: EditorHeaderProps) {
    return (
        <div className="flex h-10 items-center gap-3 px-3">
            {lab && (
                <>
                    <Link
                        to={`/labs/${lab.slug}`}
                        className={cn(
                            "inline-flex h-7 items-center rounded-control text-sm text-fg-muted transition-colors hover:text-fg",
                            focusRing,
                        )}
                    >
                        <span aria-hidden>&larr;&nbsp;</span>
                        {lab.title}
                    </Link>
                    <span aria-hidden className="h-4 w-px bg-line" />
                </>
            )}
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{title}</p>
            <FileDrop
                overlay
                accept="image/*"
                multiple={multiple}
                buttonLabel={multiple ? "Upload images…" : "Open image…"}
                overlayMessage={multiple ? "Drop images to add them" : "Drop an image to open it"}
                onFiles={onFiles}
                onReject={onReject}
            />
        </div>
    );
}
