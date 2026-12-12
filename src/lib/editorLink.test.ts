import { describe, expect, it } from "vitest";
import { ALGORITHM_MANIFEST } from "../components/editor/algorithms/registry";
import { EDITOR_ALGORITHM_SAMPLES, buildEditorLink } from "./editorLink";

describe("editorLink", () => {
    it("has a sample for exactly the algorithms the editor registers", () => {
        expect(Object.keys(EDITOR_ALGORITHM_SAMPLES).sort()).toEqual(ALGORITHM_MANIFEST.map((a) => a.id).sort());
    });

    it("preselects the algorithm and its sample image", () => {
        expect(buildEditorLink("ringgrid")).toBe("/editor?algo=ringgrid&sample=ringgrid");
        expect(buildEditorLink("chess-corners")).toBe("/editor?algo=chess-corners&sample=chessboard");
    });

    it("falls back to the algorithm alone for an id without a sample", () => {
        expect(buildEditorLink("unknown")).toBe("/editor?algo=unknown");
    });
});
