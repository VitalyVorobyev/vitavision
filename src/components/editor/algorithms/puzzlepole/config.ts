import { CALIB_CHESS_DEFAULTS } from "../chessDetectorDefaults";
import { CHESSBOARD_DEFAULT_PARAMS } from "../calibrationTargets/chessboard/config";
import type { ConfigDocument } from "../types";

/*
 * The config is the package's `PuzzlePoleParams` document (`schemas/puzzlepole_params.json`),
 * which carries its own ChESS front-end under `chess`.
 */

/** The library defaults of `default_puzzlepole_params(..)` that do not depend on the pole. */
export const PUZZLEPOLE_DEFAULTS: ConfigDocument = {
    chess: CALIB_CHESS_DEFAULTS,
    chessboard: CHESSBOARD_DEFAULT_PARAMS,
    decode: {
        min_circumference_span: 5,
        min_axial_span: 8,
        min_bit_confidence: 0.15,
        max_bit_error_rate: 0.3,
        search_all_components: true,
        sample_radius_rel: 0.16666667,
        scoring_mode: { kind: "soft_log_likelihood" },
        symmetry_mode: { kind: "rotations" },
    },
};

/**
 * `default_puzzlepole_params(24, 12, 20)` unchanged: 24 pieces round, 12 along, 20 mm pieces, cut
 * at the library's canonical seam row for 24 (242). That is the pole of the sample image
 * (`public/puzzlepole.png`), so Run decodes it as it opens.
 */
export const initialConfig: ConfigDocument = {
    ...PUZZLEPOLE_DEFAULTS,
    pole: { circumference_squares: 24, start_row: 242, axial_start_col: 0, axial_squares: 12, cell_size_mm: 20 },
};
