import { DownloadBar } from "vitcv";
import type { ChessboardConfig } from "../../src/components/targetgen/types";
import { A4_LANDSCAPE, defaultTarget, settledState } from "../fixtures/targetgen";

// Real desktop usage nests DownloadBar inside TargetConfigPanel's `w-80`
// right rail (src/pages/TargetGenerator.tsx), with `p-3` around it.
function Rail({ children }: { children: React.ReactNode }) {
    return (
        <div style={{ width: 320 }} className="border-l border-line bg-raised/20 p-3">
            {children}
        </div>
    );
}

export const Ready = () => {
    // The default chessboard on A4: a settled, download-ready run.
    return (
        <Rail>
            <DownloadBar state={settledState(defaultTarget("chessboard"))} />
        </Rail>
    );
};

export const Blocked = () => {
    // Board too large for the page: the fit check reports "does not fit the printable
    // area", which disables every button.
    const config: ChessboardConfig = { innerRows: 9, innerCols: 13, squareSizeMm: 50, innerSquareRel: 0 };
    return (
        <Rail>
            <DownloadBar state={settledState({ targetType: "chessboard", config }, A4_LANDSCAPE)} />
        </Rail>
    );
};
