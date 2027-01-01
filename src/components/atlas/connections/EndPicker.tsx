import { X } from "lucide-react";
import { IconButton } from "@vitavision/ui";
import { NodeFinder } from "../graph/NodeFinder.tsx";
import type { ConnectSource } from "./useConnectSource.tsx";

interface EndPickerProps {
    label: "From" | "To";
    /** The id in the URL; `""` when none is chosen. */
    value: string;
    source: ConnectSource;
    onChange: (id: string) => void;
}

/** One end of a connection: a search field, or what was chosen with a way to take it back. */
export function EndPicker({ label, value, source, onChange }: EndPickerProps) {
    const stop = value ? source.stop(value) : null;
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <div className="flex items-center gap-2">
                <span className="w-9 shrink-0 text-[13px] text-fg-muted">{label}</span>
                {stop ? (
                    <div className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-control border border-line-strong bg-surface pl-3 pr-1">
                        <span className="min-w-0 flex-1 py-1.5 text-[14px] leading-snug text-fg">{stop.title}</span>
                        <IconButton
                            label={`Change ${stop.title}`}
                            icon={<X />}
                            size="sm"
                            className="pointer-coarse:size-10"
                            onClick={() => onChange("")}
                        />
                    </div>
                ) : (
                    <NodeFinder
                        search={source.search}
                        onSelect={onChange}
                        placeholder={`${label}: find a ${source.noun}…`}
                        hotkey={false}
                        className="min-w-0 flex-1"
                    />
                )}
            </div>
            {value && !stop && (
                <p role="status" className="m-0 pl-11 text-[13px] text-fg-muted">
                    No {source.noun} “{value}”.
                </p>
            )}
        </div>
    );
}
