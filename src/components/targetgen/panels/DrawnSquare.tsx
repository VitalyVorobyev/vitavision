import type { ScreenGeometry } from "../types";
import { Readout, UNKNOWN } from "./fields";
import { formatDecimals } from "./format";

/** The square the screen renderer drew: a whole number of pixels, so not quite the requested size. */
export default function DrawnSquare({ geometry }: { geometry: ScreenGeometry | null }) {
    return (
        <Readout
            label="Drawn square"
            hint="The library snaps the square to a whole number of pixels, and shrinks it when the board does not fit the display. Calibrate with this size, not the requested one."
        >
            {geometry?.kind === "grid"
                ? `${geometry.squareSizePx} px = ${formatDecimals(geometry.squareSizeMm)} mm`
                : UNKNOWN}
        </Readout>
    );
}
