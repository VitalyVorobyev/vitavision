/** Titles and descriptions needed outside the page component that shows them. */

export const DEFAULT_DESCRIPTION = "Computer vision algorithms, interactive tools, and technical deep dives.";

/** Pages whose component cannot render on the server; entry-server.tsx prerenders a stand-in. */
export const EDITOR_SEO = {
    title: "Editor",
    description: "Interactive image annotation editor with computer vision algorithm runner.",
};

export const TARGET_GENERATOR_SEO = {
    title: "Target Generator",
    description:
        "Generate calibration targets — chessboard, ChArUco, marker board, ring grid — with SVG, PNG, DXF, and ZIP downloads.",
};
