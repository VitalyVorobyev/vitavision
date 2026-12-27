import { describe, expect, it } from "vitest";

import { serializeFeatures } from "./featureIo";
import type { Feature } from "../../store/editor/useEditorStore";

describe("serializeFeatures", () => {
    it("writes version 3 and the frame at the top level, and leaves out the internal keys", () => {
        const region: Feature = {
            id: "r",
            type: "line",
            source: "manual",
            points: [10.5, 20.5, 30, 40],
            color: "#00ffff",
        };
        const corner: Feature = {
            id: "c",
            type: "point",
            source: "algorithm",
            algorithmId: "chessboard",
            runId: "run",
            x: 1,
            y: 2,
            meta: { kind: "chessboard", grid: { i: 3, j: 4 } },
        };
        expect(serializeFeatures([region, corner])).toEqual({
            version: 3,
            frame: "image_px_center",
            features: [
                { type: "line", points: [10.5, 20.5, 30, 40], color: "#00ffff" },
                { type: "point", x: 1, y: 2, meta: { grid: { i: 3, j: 4 } } },
            ],
        });
    });
});
