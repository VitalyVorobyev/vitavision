import type { TargetGeneratorAction, TargetGeneratorState } from "./types";
import PrintStage from "./preview/PrintStage";
import ScreenStage from "./preview/ScreenStage";

interface Props {
    state: TargetGeneratorState;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

export default function TargetPreview({ state, dispatch }: Props) {
    return (
        <div className="relative h-full min-w-0 flex-1 overflow-hidden">
            {state.medium === "screen" ? (
                <ScreenStage state={state} />
            ) : (
                <PrintStage state={state} dispatch={dispatch} />
            )}
        </div>
    );
}
