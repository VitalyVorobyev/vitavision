// NetworkToolbar — the card's own small toolbar row: person search + Labels
// select. Era and Domain come from the People view's filter row above the card,
// as do the Atlas title, tabs and the Directory|Network switch.

import { Select } from "@vitavision/ui";
import { PersonCombobox } from "./PersonCombobox.tsx";
import { LABEL_MODE_OPTIONS, type LabelMode } from "../../../lib/atlas/peopleNetwork.ts";
import type { ScholarlyIndex } from "../../../lib/atlas/scholarlyTypes.ts";
import type { AuthorsIndex } from "../../../generated/authors-index.ts";

export interface NetworkToolbarProps {
    scholarly: Pick<ScholarlyIndex, "authors">;
    authorsIdx: Pick<AuthorsIndex, "authors">;
    onSelectPerson: (id: string) => void;
    labelMode: LabelMode;
    onLabelModeChange: (mode: LabelMode) => void;
}

export function NetworkToolbar({
    scholarly,
    authorsIdx,
    onSelectPerson,
    labelMode,
    onLabelModeChange,
}: NetworkToolbarProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 border-b border-line">
            <PersonCombobox scholarly={scholarly} authorsIdx={authorsIdx} onSelect={onSelectPerson} />
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-sm text-fg-muted">
                    <span aria-hidden="true">Labels</span>
                    <Select
                        aria-label="Labels"
                        className="w-40"
                        value={labelMode}
                        options={LABEL_MODE_OPTIONS}
                        onValueChange={(v) => onLabelModeChange(v as LabelMode)}
                    />
                </div>
            </div>
        </div>
    );
}
