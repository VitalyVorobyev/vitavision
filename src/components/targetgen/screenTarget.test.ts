import { afterEach, describe, it, expect, vi } from "vitest";
import {
    buildRinggridSidecar,
    detectDisplayPx,
    fullscreenWarnings,
    geometryFromCalibSidecar,
    geometryFromRinggridMetadata,
    isScreenSupported,
    oneToOneCssSize,
    pixelPitchMmFromUm,
    pixelPitchUm,
    realisedTarget,
    ringgridDiameterFields,
    ringgridDrawnMarkerDiameterMm,
    screenDownloadBase,
    toRinggridScreenOptions,
    toScreenOptions,
    toScreenTargetSpec,
} from "./screenTarget";
import { DEFAULT_RINGGRID, DEFAULT_PUZZLEBOARD, INITIAL_STATE, defaultConfigForType } from "./reducer";
import type { ChessboardConfig, ScreenGeometry, TargetConfig } from "./types";

const screen = { widthPx: 1920, heightPx: 1080, pixelPitchMm: 0.2745, marginPx: null };

describe("toScreenOptions", () => {
    it("sends exactly the library inputs and omits an unset margin", () => {
        expect(toScreenOptions(screen)).toEqual({ width_px: 1920, height_px: 1080, pixel_pitch_mm: 0.2745 });
        expect(toScreenOptions({ ...screen, marginPx: 3 })).toEqual({
            width_px: 1920,
            height_px: 1080,
            pixel_pitch_mm: 0.2745,
            margin_px: 3,
        });
    });
});

describe("pixel pitch in µm", () => {
    it("shows at most 2 decimals, without float noise", () => {
        expect(pixelPitchUm(0.25)).toBe(250);
        expect(pixelPitchUm(0.2745)).toBe(274.5);
        expect(pixelPitchUm(0.2768)).toBe(276.8);
        expect(pixelPitchUm(0.2768499)).toBe(276.85);
    });

    it("stores the mm the shown number means", () => {
        expect(pixelPitchMmFromUm(250)).toBe(0.25);
        expect(pixelPitchMmFromUm(274.5)).toBe(0.2745);
        expect(pixelPitchMmFromUm(276.854)).toBe(0.27685);
    });

    it("round-trips every 0.01 µm step", () => {
        for (let um = 200; um < 201; um += 0.01) {
            const shown = Number(um.toFixed(2));
            expect(pixelPitchUm(pixelPitchMmFromUm(shown))).toBe(shown);
        }
    });
});

describe("ringgridDiameterFields", () => {
    const plain = { ...DEFAULT_RINGGRID, marking: "plain" as const };

    it.each([
        ["coded", DEFAULT_RINGGRID],
        ["plain", plain],
    ])("draws %s markers at the asked diameter with the proportions kept", (_, config) => {
        const next = { ...config, ...ringgridDiameterFields(config, 5) };
        expect(ringgridDrawnMarkerDiameterMm(next)).toBeCloseTo(5, 12);
        for (const key of ["markerInnerRadiusMm", "markerRingWidthMm", "pitchMm"] as const) {
            expect(next[key] / next.markerOuterRadiusMm).toBeCloseTo(config[key] / config.markerOuterRadiusMm, 12);
        }
    });

    it("comes back to the start through any typed intermediate", () => {
        let config = DEFAULT_RINGGRID;
        for (const mm of [1, 18, 0.5, 12]) config = { ...config, ...ringgridDiameterFields(config, mm) };
        expect(config.pitchMm).toBeCloseTo(DEFAULT_RINGGRID.pitchMm, 9);
    });

    it.each([0, -3, Number.NaN, Infinity])("changes nothing for %s", (mm) => {
        expect(ringgridDiameterFields(DEFAULT_RINGGRID, mm)).toEqual({});
    });
});

describe("toScreenTargetSpec", () => {
    it("is the printable spec of the kind, without the page", () => {
        const cb = INITIAL_STATE.target.config as ChessboardConfig;
        expect(toScreenTargetSpec(INITIAL_STATE.target)).toEqual({
            kind: "chessboard",
            inner_rows: cb.innerRows,
            inner_cols: cb.innerCols,
            square_size_mm: cb.squareSizeMm,
        });
        const pb: TargetConfig = { targetType: "puzzleboard", config: DEFAULT_PUZZLEBOARD };
        expect(toScreenTargetSpec(pb)).toMatchObject({
            kind: "puzzle_board",
            square_size_mm: DEFAULT_PUZZLEBOARD.cellSizeMm,
        });
    });

    it.each(["markerboard", "puzzlepole", "ringgrid"] as const)("throws for %s", (t) => {
        const target = { targetType: t, config: defaultConfigForType(t) } as TargetConfig;
        expect(() => toScreenTargetSpec(target)).toThrow();
    });
});

describe("isScreenSupported", () => {
    it("supports chessboard, charuco, puzzleboard and ring grid only", () => {
        expect(["chessboard", "charuco", "puzzleboard", "ringgrid"].every((t) => isScreenSupported(t as never))).toBe(
            true,
        );
        expect(isScreenSupported("markerboard")).toBe(false);
        expect(isScreenSupported("puzzlepole")).toBe(false);
    });
});

describe("ring grid options", () => {
    it("uses the drawn marker diameter: 2 * (outer radius + half the ring width)", () => {
        expect(ringgridDrawnMarkerDiameterMm(DEFAULT_RINGGRID)).toBeCloseTo(12, 10);
        expect(toRinggridScreenOptions(DEFAULT_RINGGRID, { ...screen, marginPx: 2 })).toEqual({
            width_px: 1920,
            height_px: 1080,
            pixel_pitch_mm: 0.2745,
            margin_px: 2,
            marker_diameter_mm: 12,
        });
    });
});

describe("sidecars", () => {
    it("reads the realised square (not the requested) from the calib-targets sidecar", () => {
        const g = geometryFromCalibSidecar(
            JSON.stringify({
                screen: {},
                board_origin_px: [522, 211],
                requested_square_size_mm: 20,
                square_size_px: 73,
                target: { kind: "chessboard", square_size_mm: 20.0385 },
            }),
        );
        expect(g).toEqual({
            kind: "grid",
            squareSizePx: 73,
            squareSizeMm: 20.0385,
            requestedSquareSizeMm: 20,
            boardOriginPx: [522, 211],
        });
    });

    it("maps ringgrid metadata and keeps both metadata and the fitted spec in the sidecar", () => {
        const metadata = {
            screen: {},
            board_origin_px: [44.9, 35.5] as [number, number],
            rows: 22,
            columns: 34,
            marker_count: 737,
            drawn_marker_diameter_mm: 12,
            drawn_marker_diameter_px: 48,
            code_band_width_px: null,
        };
        expect(geometryFromRinggridMetadata(metadata)).toMatchObject({
            kind: "ringgrid",
            rows: 22,
            columns: 34,
            markerCount: 737,
            codeBandWidthPx: null,
        });
        const side = JSON.parse(buildRinggridSidecar(metadata, '{"schema":"ringgrid.target.v6"}')) as Record<
            string,
            unknown
        >;
        expect(side.metadata).toEqual(metadata);
        expect(side.target).toEqual({ schema: "ringgrid.target.v6" });
        expect(side.schema).toBe("vitavision.screen-target.ringgrid.v1");
    });
});

describe("realisedTarget", () => {
    it("takes the square size the screen shows", () => {
        const geometry: ScreenGeometry = {
            kind: "grid",
            squareSizePx: 73,
            squareSizeMm: 20.038461538,
            requestedSquareSizeMm: 20,
            boardOriginPx: [0, 0],
        };
        const drawn = realisedTarget(INITIAL_STATE.target, geometry);
        expect(drawn.config).toMatchObject({ innerRows: 7, innerCols: 10, squareSizeMm: 20.0385 });
    });

    it("takes the ring grid the library fitted to the screen", () => {
        const geometry: ScreenGeometry = {
            kind: "ringgrid",
            rows: 22,
            columns: 34,
            markerCount: 737,
            drawnMarkerDiameterPx: 48,
            drawnMarkerDiameterMm: 12,
            codeBandWidthPx: null,
            boardOriginPx: [0, 0],
        };
        const drawn = realisedTarget({ targetType: "ringgrid", config: DEFAULT_RINGGRID }, geometry);
        expect(drawn.config).toMatchObject({ rows: 22, longRowCols: 34, pitchMm: DEFAULT_RINGGRID.pitchMm });
    });
});

describe("screenDownloadBase", () => {
    it("names files <name>-screen-<w>x<h>", () => {
        expect(screenDownloadBase(INITIAL_STATE.target, screen)).toBe("vitavision_chessboard_7x10-screen-1920x1080");
        expect(screenDownloadBase({ targetType: "ringgrid", config: DEFAULT_RINGGRID }, screen)).toBe(
            "vitavision_ringgrid-screen-1920x1080",
        );
    });
});

describe("detectDisplayPx", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("multiplies the CSS screen size by the device pixel ratio", () => {
        vi.stubGlobal("devicePixelRatio", 2);
        vi.stubGlobal("screen", { width: 1280, height: 720 });
        expect(detectDisplayPx()).toEqual({ widthPx: 2560, heightPx: 1440 });
    });

    it("rounds fractional ratios and ignores a missing size", () => {
        vi.stubGlobal("devicePixelRatio", 1.25);
        vi.stubGlobal("screen", { width: 1536, height: 864 });
        expect(detectDisplayPx()).toEqual({ widthPx: 1920, heightPx: 1080 });
        vi.stubGlobal("screen", { width: 0, height: 0 });
        expect(detectDisplayPx()).toBeUndefined();
    });
});

describe("oneToOneCssSize", () => {
    it("divides the image by devicePixelRatio so each image pixel covers one device pixel", () => {
        expect(oneToOneCssSize({ widthPx: 1920, heightPx: 1080 }, 1)).toEqual({ width: 1920, height: 1080 });
        expect(oneToOneCssSize({ widthPx: 2880, heightPx: 1800 }, 2)).toEqual({ width: 1440, height: 900 });
    });
});

describe("fullscreenWarnings", () => {
    const image = { widthPx: 2880, heightPx: 1800 };

    it("is silent for a whole ratio and an image that matches the native size", () => {
        expect(fullscreenWarnings(image, { screenWidth: 1440, screenHeight: 900, devicePixelRatio: 2 })).toEqual([]);
        expect(
            fullscreenWarnings(
                { widthPx: 1920, heightPx: 1080 },
                { screenWidth: 1920, screenHeight: 1080, devicePixelRatio: 1 },
            ),
        ).toEqual([]);
    });

    it("warns about browser zoom or OS scaling when the ratio is not whole", () => {
        // 125 % scaling of a 1920 x 1080 panel: screen.width is 1536 CSS px, native size still matches.
        const warnings = fullscreenWarnings(
            { widthPx: 1920, heightPx: 1080 },
            { screenWidth: 1536, screenHeight: 864, devicePixelRatio: 1.25 },
        );
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toMatch(/1\.25×.*zoom or OS display scaling/);
    });

    it("tolerates float noise around a whole ratio", () => {
        expect(
            fullscreenWarnings(
                { widthPx: 1920, heightPx: 1080 },
                { screenWidth: 1920, screenHeight: 1080, devicePixelRatio: 1.0000000002 },
            ),
        ).toEqual([]);
    });

    it("says the border stays when the image is smaller than the display", () => {
        const warnings = fullscreenWarnings(image, { screenWidth: 1920, screenHeight: 1080, devicePixelRatio: 2 });
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toMatch(/2880 × 1800 px but this display is 3840 × 2160 px.*plain border/);
    });

    it("says the edges are cropped when the image is larger than the display", () => {
        const warnings = fullscreenWarnings(image, { screenWidth: 1280, screenHeight: 720, devicePixelRatio: 1 });
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toMatch(/cropped/);
    });

    it("reports both problems at once", () => {
        expect(fullscreenWarnings(image, { screenWidth: 1280, screenHeight: 720, devicePixelRatio: 1.5 })).toHaveLength(
            2,
        );
    });
});
