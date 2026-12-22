import type { UiGroup } from "@vitavision/forms";

import { boardUi, chessDetectorPaths, chessboardKnobPaths, chessboardTuningPath } from "../../chessDetectorUi";
import { schema } from "./schema";

const groups: UiGroup[] = [
    { id: "chessboard", title: "Chessboard detector", fields: chessboardKnobPaths("params") },
    { id: "corners", title: "Corner detector", collapsible: true, fields: chessDetectorPaths("chess") },
    { id: "advanced", title: "Advanced", collapsible: true, fields: [chessboardTuningPath("params")] },
];

/** The chessboard sweep varies the detector's parameters and takes the corner detector as it is set here. */
const sweepGroups: UiGroup[] = [{ id: "corners", title: "Corner detector", fields: chessDetectorPaths("chess") }];

export const { hiddenPaths, ui, sweepUi } = boardUi({
    schema,
    groups,
    sweepGroups,
    chessboardPrefix: "params",
    fields: {},
});
