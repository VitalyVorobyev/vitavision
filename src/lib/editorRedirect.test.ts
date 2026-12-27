import { describe, expect, it } from "vitest";
import { editorRedirect } from "./editorRedirect";

describe("editorRedirect", () => {
    it.each([
        ["?algo=ringgrid&sample=ringgrid-plain", "/labs/ringgrid/run?algo=ringgrid&sample=ringgrid-plain"],
        [
            "?algo=charuco&sample=charuco&config=eyJhIjoxfQ",
            "/labs/calib-targets/run?algo=charuco&sample=charuco&config=eyJhIjoxfQ",
        ],
        ["?algo=caliper&sample=plate&lab=vision-metrology", "/labs/vision-metrology/run?algo=caliper&sample=plate"],
        // The algorithm decides, not a lab that does not run it.
        ["?algo=radsym&lab=ringgrid&utm=x", "/labs/radsym/run?algo=radsym&utm=x"],
        ["?lab=calib-targets", "/labs/calib-targets/run"],
        ["?lab=calib-targets&sample=charuco", "/labs/calib-targets/run?sample=charuco"],
        ["?sample=charuco", "/labs/calib-targets/run?sample=charuco&algo=charuco"],
        ["?sample=ringgrid", "/labs/ringgrid/run?sample=ringgrid&algo=ringgrid"],
        ["?sample=ringgrid-plain", "/labs/ringgrid/run?sample=ringgrid-plain&algo=ringgrid"],
        ["?lab=lab-ui&sample=laser", "/labs/vision-metrology/run?sample=laser&algo=laser-stripe"],
    ])("%s", (search, target) => {
        expect(editorRedirect(search)).toBe(target);
    });

    it.each(["", "?algo=nope&sample=chessboard", "?algo=constructor", "?lab=lab-ui", "?sample=upload", "?utm=x"])(
        "goes to the labs for %j",
        (search) => {
            expect(editorRedirect(search, "#x")).toBe("/labs");
        },
    );

    it("keeps the hash", () => {
        expect(editorRedirect("?algo=radsym", "#view")).toBe("/labs/radsym/run?algo=radsym#view");
    });
});
