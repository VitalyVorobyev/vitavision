import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { AlgorithmPreset, ConfigDocument } from "../types";

/*
 * The config is `{ algorithm, config }`. `config` is the package's `DetectCirclesConfig`
 * document (`schemas/detect_circles_config.json`); the proposal algorithm is an argument of
 * the WASM call of its own, not a field of that document, so the app holds it beside it.
 */

/** `default_config_json()` of @vitavision/radsym. */
export const RADSYM_DEFAULTS: ConfigDocument = {
    radii: [3, 5, 7, 9, 11],
    polarity: "Both",
    radius_hint: 10,
    min_score: 0,
    gradient_operator: "Sobel",
    roi: null,
    advanced: {
        frst: { alpha: 2, gradient_threshold: 0, smoothing_factor: 0.5 },
        nms: { radius: 5, threshold: 0, max_detections: 1000 },
        scoring: {
            sampling: { num_angular_samples: 64, num_radial_samples: 9 },
            annulus_margin: 0.3,
            min_samples: 8,
            weight_ringness: 0.6,
            weight_coverage: 0.4,
        },
        refinement: {
            max_iterations: 10,
            convergence_tol: 0.1,
            max_center_drift: 0.5,
            advanced: {
                annulus_margin: 0.3,
                radial_center: { patch_radius: 12, gradient_threshold: 0.0001 },
                sampling: { num_angular_samples: 64, num_radial_samples: 9 },
            },
        },
    },
};

/** The voting radii `min..=max` the editor's radius range stands for. */
export const radiusRange = (min: number, max: number): number[] =>
    Array.from({ length: Math.max(0, max - min + 1) }, (_, index) => min + index);

const base = (config: ConfigDocument): ConfigDocument => ({ algorithm: "frst", config });

/*
 * The editor's start is tuned on its sample, `public/ringgrid.png`: circles on the outer edge of
 * the dark rings (outer radius 20–25 px). The band is narrow on purpose: `frst` picks each
 * circle's radius from its scale map, which favours the smallest radius in the range, and the
 * other algorithms draw every circle at the middle of the range, so a narrow range is what keeps
 * the drawn radius honest. A support score of 0.85 keeps the rings (≥ 0.86) and drops the
 * background (≈ 0.65–0.75). The worker derives `radius_hint` and fixes the refinement
 * (`radsymDetectionConfig`).
 */
export const initialConfig: ConfigDocument = base(
    mergeConfig(RADSYM_DEFAULTS, {
        radii: radiusRange(20, 25),
        polarity: "Dark",
        min_score: 0.85,
        advanced: { frst: { smoothing_factor: 0.2 }, nms: { radius: 15, max_detections: 150 } },
    }),
);

const withConfig = (overrides: ConfigDocument, algorithm?: string): ConfigDocument => ({
    algorithm: algorithm ?? "frst",
    config: mergeConfig(initialConfig.config as ConfigDocument, overrides),
});

export const presets: AlgorithmPreset[] = [
    { label: "Ring outer edge", description: "Dark rings, radius 20–25 px", config: structuredClone(initialConfig) },
    {
        label: "Ring centre disc",
        description: "Bright centres, radius 9–12 px",
        config: withConfig({ radii: radiusRange(9, 12), polarity: "Bright", advanced: { nms: { radius: 12 } } }),
    },
    {
        label: "Fast (RSD)",
        description: "RSD fused on the outer edge",
        config: withConfig({}, "rsd_fused"),
    },
];
