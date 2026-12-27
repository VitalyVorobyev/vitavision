import { memo, useMemo, useState } from "react";
import { ImageStage, PIXEL_CENTRE, StageToolbar, type StageView } from "@vitavision/stage2d";

import { markerboardCellAt, moveNearestCircle } from "../previewInteractions";
import { resolvePageDimensions } from "../svg/paperConstants";
import type { TargetGeneratorAction, TargetGeneratorState } from "../types";
import { computeBoardDims } from "./boardDims";
import { Readings, TOUCH_TOOLBAR } from "./StageParts";

/** One stage pixel is one CSS pixel of the page, so 100 % is its physical size. */
const CSS_PX_PER_MM = 96 / 25.4;
const FIT = { padding: 20 };

/** The SVG is laid out at the zoomed size, never scaled as a bitmap, so it stays sharp. */
const PageLayer = memo(function PageLayer({ svg }: { svg: string }) {
    return (
        <div
            className="absolute inset-0 bg-white shadow-lg [&>svg]:block [&>svg]:size-full"
            // oxlint-disable-next-line react/no-danger -- SVG is produced locally by the calib-targets/ringgrid WASM renderers from numeric config, never from user-supplied markup
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
});

function mm(width: number, height: number): string {
    return `${Math.max(0, width).toFixed(1)} × ${Math.max(0, height).toFixed(1)} mm`;
}

interface Props {
    state: TargetGeneratorState;
    dispatch: React.Dispatch<TargetGeneratorAction>;
}

function PageStage({ state, dispatch }: Props) {
    const [view, setView] = useState<StageView | null>(null);
    const { target } = state;
    const page = useMemo(() => resolvePageDimensions(state.page), [state.page]);
    const board = computeBoardDims(state);
    const image = useMemo(
        () => ({ width: page.widthMm * CSS_PX_PER_MM, height: page.heightMm * CSS_PX_PER_MM }),
        [page.widthMm, page.heightMm],
    );

    const moveCircle = (point: { x: number; y: number }) => {
        if (target.targetType !== "markerboard") return;
        const cell = markerboardCellAt(target.config, page, {
            x: (point.x + PIXEL_CENTRE) / CSS_PX_PER_MM,
            y: (point.y + PIXEL_CENTRE) / CSS_PX_PER_MM,
        });
        const circles = cell && moveNearestCircle(target.config.circles, cell);
        if (circles) dispatch({ type: "UPDATE_CONFIG", partial: { circles } });
    };
    const picksCells = target.targetType === "markerboard";

    return (
        <ImageStage
            image={image}
            view={view}
            onView={setView}
            initialView="fit"
            fit={FIT}
            label="Print preview"
            className={picksCells ? "cursor-crosshair rounded-none border-0" : "rounded-none border-0"}
            // Two quick clicks move two circles.
            doubleClickFit={!picksCells}
            onBackgroundClick={(_, point) => moveCircle(point)}
            toolbar={<StageToolbar className={TOUCH_TOOLBAR} />}
            readout={
                <Readings
                    items={[
                        ...(board.w > 0 ? [{ term: "Board", value: mm(board.w, board.h) }] : []),
                        { term: "Page", value: mm(page.widthMm, page.heightMm), wideOnly: true },
                        {
                            term: "Printable",
                            value: mm(page.widthMm - 2 * page.marginMm, page.heightMm - 2 * page.marginMm),
                            wideOnly: true,
                        },
                    ]}
                />
            }
        >
            <PageLayer svg={state.previewSvg} />
        </ImageStage>
    );
}

/** The printed page. Keyed by its size: a new page opens fitted, a new pattern keeps the view. */
export default function PrintStage(props: Props) {
    const { widthMm, heightMm } = resolvePageDimensions(props.state.page);
    return <PageStage key={`${widthMm}x${heightMm}`} {...props} />;
}
