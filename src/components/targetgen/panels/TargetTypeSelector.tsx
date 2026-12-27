import { useRef } from "react";
import { Grid3X3, QrCode, CircleDot, Target, Puzzle, Cylinder, Upload, type LucideIcon } from "lucide-react";
import type { TargetType, TargetGeneratorAction, Medium } from "../types";
import { isScreenSupported } from "../screenTarget";
import { parseConfigFile } from "../configFile";
import { Button, cn, toast, Tooltip } from "@vitavision/ui";
import Hint from "../../shared/Hint";

const TARGET_TYPES: { id: TargetType; label: string; description: string; icon: LucideIcon }[] = [
    {
        id: "chessboard",
        label: "Chessboard",
        description: "Plain checkerboard for camera calibration",
        icon: Grid3X3,
    },
    {
        id: "charuco",
        label: "ChArUco",
        description: "Checkerboard with an ArUco marker in every white square, readable when partly hidden",
        icon: QrCode,
    },
    {
        id: "markerboard",
        label: "Marker board",
        description: "Checkerboard with three circles that fix its orientation",
        icon: CircleDot,
    },
    {
        id: "ringgrid",
        label: "Ring grid",
        description: "Concentric rings on a hex or square lattice: coded, sparsely coded or plain",
        icon: Target,
    },
    {
        id: "puzzleboard",
        label: "PuzzleBoard",
        description: "Checkerboard with a position code in the edges between squares",
        icon: Puzzle,
    },
    {
        id: "puzzlepole",
        label: "PuzzlePole",
        description: "PuzzleBoard strip for a cylinder, identifiable from every side",
        icon: Cylinder,
    },
];

const PRINT_ONLY = "Print only: not available as a screen target";

interface Props {
    selected: TargetType;
    dispatch: React.Dispatch<TargetGeneratorAction>;
    /**
     * `stack`: one row per type, its description in the row's hover tooltip. `grid`: two columns
     * for touch, with a help mark on each type, since a finger has no hover.
     */
    layout?: "stack" | "grid";
    /**
     * With `"screen"`, the kinds the screen renderers do not support (marker
     * board, PuzzlePole) are disabled rather than hidden, with the reason in the
     * tooltip. A kind that is already selected stays selected; the validation
     * message then explains the problem.
     */
    medium?: Medium;
}

export default function TargetTypeSelector({ selected, dispatch, layout = "stack", medium = "print" }: Props) {
    const fileRef = useRef<HTMLInputElement>(null);
    const grid = layout === "grid";

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        const file = input.files?.[0];
        if (!file) return;
        try {
            const loaded = parseConfigFile(await file.text());
            if (loaded) dispatch({ type: "LOAD_CONFIG", ...loaded });
            else toast({ title: "Invalid config file: missing target or page fields.", tone: "error" });
        } catch {
            toast({ title: "Failed to parse JSON config file.", tone: "error" });
        }
        // Reset so re-importing the same file works
        input.value = "";
    };

    return (
        <div className="flex flex-col gap-3">
            <div role="group" aria-label="Target type" className={cn("grid gap-1", grid && "grid-cols-2 gap-2")}>
                {TARGET_TYPES.map(({ id, label, description, icon: Icon }) => {
                    const active = selected === id;
                    const unavailable = medium === "screen" && !isScreenSupported(id);
                    const explanation = unavailable ? PRINT_ONLY : description;
                    const button = (
                        <Button
                            variant={active ? "secondary" : "ghost"}
                            aria-pressed={active}
                            // Not `disabled`: a disabled button gets no pointer or focus, so no tooltip.
                            aria-disabled={unavailable || undefined}
                            onClick={() => {
                                if (!unavailable) dispatch({ type: "SET_TARGET_TYPE", targetType: id });
                            }}
                            className={cn(
                                "w-full justify-start px-2",
                                grid && "h-11 pr-9",
                                active && "bg-signal/10 text-fg ring-signal hover:bg-signal/10",
                                unavailable && "cursor-not-allowed opacity-45",
                            )}
                            icon={<Icon className={active ? "text-signal" : undefined} />}
                        >
                            <span className="truncate">{label}</span>
                        </Button>
                    );
                    return grid ? (
                        <div key={id} className="relative">
                            {button}
                            <span className="absolute inset-y-0 right-3 flex items-center">
                                <Hint term={label}>{explanation}</Hint>
                            </span>
                        </div>
                    ) : (
                        <Tooltip key={id} content={explanation}>
                            {button}
                        </Tooltip>
                    );
                })}
            </div>

            <Button
                size={grid ? "md" : "sm"}
                className={cn(grid && "h-10")}
                onClick={() => fileRef.current?.click()}
                title="Load a JSON saved by this page"
                icon={<Upload />}
            >
                Import config
            </Button>
            <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleImport(e)}
            />
        </div>
    );
}
