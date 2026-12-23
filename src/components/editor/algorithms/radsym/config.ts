import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { AlgorithmPreset, ConfigDocument } from "../types";

/*
 * The config is `{ algorithm, config }`. `config` is the package's `DetectCirclesConfig`
 * document (`schemas/detect_circles_config.json`). The proposal algorithm is held beside it: the
 * heatmap call takes it as an argument and ignores the document's `proposer`, and so does the
 * detection call the worker uses.
 */

/** `default_config_json()` of @vitavision/radsym. */
export const RADSYM_DEFAULTS: ConfigDocument = {
    radii: [3, 5, 7, 9, 11],
    polarity: "Both",
    radius_hint: 10,
    proposer: "frst",
    min_score: 0.5,
    gradient_operator: "Sobel",
    roi: null,
    advanced: {
        frst: { alpha: 2, gradient_threshold: 0, smoothing_factor: 0.5 },
        nms: { radius: 5, threshold: 0, max_detections: 1000 },
        scoring: { num_angular_samples: 64, annulus_margin: 0.3, min_samples: 8 },
        refinement: {
            max_iterations: 10,
            convergence_tol: 0.1,
            max_center_drift: 0.5,
            advanced: { annulus_margin: 0.3, gradient_threshold: 0.0001, num_angular_samples: 64 },
        },
    },
};

/** The voting radii `min..=max` the editor's radius range stands for. */
export const radiusRange = (min: number, max: number): number[] =>
    Array.from({ length: Math.max(0, max - min + 1) }, (_, index) => min + index);

const base = (config: ConfigDocument): ConfigDocument => ({ algorithm: "frst", config });

/*
 * The editor's start is tuned on its sample, `public/ringgrid.png`: circles on the outer edge of
 * the dark rings (outer radius 20–25 px). The range is narrow because the rings are close
 * together: over 8–40 px the votes of neighbours mix, and 81 circles are found instead of 120
 * (radsym 0.7.1). The library's min score of 0.5 separates them from the background: the rings
 * score 0.76 and more, everything else 0.11 and less.
 */
export const initialConfig: ConfigDocument = base(
    mergeConfig(RADSYM_DEFAULTS, {
        radii: radiusRange(20, 25),
        polarity: "Dark",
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
