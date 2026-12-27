/** Titles and descriptions needed outside the page component that shows them. */

import { CALIBRATE_TITLE } from "../../lib/calibrateLink.ts";

export const DEFAULT_DESCRIPTION = "Computer vision algorithms, interactive tools, and technical deep dives.";

/** SeoHead props of a lab's run page: a tool, so it stays out of search results; the lab page is indexed. */
export function labRunSeo(lab: { title: string }) {
    return { title: `${lab.title} – run`, noindex: true };
}

/** Pages whose component cannot render on the server; entry-server.tsx prerenders a stand-in. */
export const TARGET_GENERATOR_SEO = {
    title: "Target Generator",
    description:
        "Generate calibration targets — chessboard, ChArUco, marker board, ring grid — with SVG, PNG, DXF, and ZIP downloads.",
};

export const CALIBRATE_SEO = {
    title: CALIBRATE_TITLE,
    description:
        "Camera matrix and distortion with their uncertainty, from photos of a printed target. Photos stay on your device; the result downloads for OpenCV, ROS and Kalibr.",
};
