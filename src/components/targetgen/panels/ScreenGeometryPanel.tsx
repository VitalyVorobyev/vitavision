import { Section } from "@vitavision/ui";
import type { ScreenRenderResult } from "../types";
import DismissibleHint from "../../shared/DismissibleHint";
import Hint from "../../shared/Hint";
import { formatDecimals } from "./format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="font-mono tabular-nums text-fg">{children}</dd>
        </div>
    );
}

/**
 * The part of the drawn geometry, from the sidecar, that the pattern fields do not show.
 * Presentational: the result is computed by the generation flow and passed in through state.
 */
export default function ScreenGeometryPanel({ result }: { result: ScreenRenderResult | null }) {
    if (!result) return null;
    const g = result.geometry;
    const advice =
        g.kind === "grid"
            ? "The library snaps the square to whole pixels. Calibrate with the drawn square size, not the requested one; the JSON records it."
            : "The library fits the grid to the display. Calibrate with the fitted target in the JSON.";
    return (
        <Section title="Drawn geometry" hint={<Hint term="Drawn geometry">{advice}</Hint>}>
            <DismissibleHint id={`calibrate-with-${g.kind}`} title="Calibrate with these values">
                {advice}
            </DismissibleHint>
            <dl className="flex flex-col gap-1 text-xs">
                <Row label="Board origin">
                    ({formatDecimals(g.boardOriginPx[0], 2)}, {formatDecimals(g.boardOriginPx[1], 2)}) px
                </Row>
                {g.kind === "ringgrid" && g.codeBandWidthPx !== null && (
                    <Row label="Code band">{formatDecimals(g.codeBandWidthPx, 2)} px</Row>
                )}
            </dl>
        </Section>
    );
}
