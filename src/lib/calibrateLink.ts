/**
 * Where the calibration page is and what a link to it says. No other imports: the Atlas and lab
 * pages use this without loading any calibration code.
 */

export const CALIBRATE_PATH = "/tools/calibrate";

/** The page's title, and the text of every link to it. */
export const CALIBRATE_TITLE = "Calibrate a camera";

/**
 * Atlas pages that offer the calibration page after the article. Listed here, not in their
 * frontmatter: the verification ledger holds a hash of each page's file, so a new field there would
 * mark a verified page stale.
 */
export const CALIBRATE_ATLAS_PAGES: ReadonlySet<string> = new Set([
    "zhang-planar-calibration",
    "camera-distortion-models",
]);
