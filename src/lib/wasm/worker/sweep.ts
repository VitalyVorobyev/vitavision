/**
 * The multi-config sweep of the calib-targets detectors: instead of one detection with the user's
 * parameters, the library's preset configs for the board are tried and the best result is kept
 * (`detect_*_best`).
 *
 * The editor stores the choice as a top-level `sweep: true` beside the library's own keys and
 * leaves the key out when it is off, so a config without it is exactly the library's document.
 * The key is the app's: it never reaches the library or the schema form.
 */

type ConfigRecord = Record<string, unknown>;

/** Whether a stored board-detector config asks for the sweep. */
export const sweepOn = (config: ConfigRecord): boolean => config.sweep === true;

/** The library's document of a stored config: everything but the `sweep` key. */
export function withoutSweep(config: ConfigRecord): ConfigRecord {
    if (!("sweep" in config)) return config;
    const { sweep: _sweep, ...document } = config;
    return document;
}

/** `document` as the editor stores it, with the sweep on or off. */
export const withSweep = (document: ConfigRecord, on: boolean): ConfigRecord =>
    on ? { ...withoutSweep(document), sweep: true } : withoutSweep(document);

/**
 * The library's sweep presets, set to the user's target.
 *
 * Two things in a preset follow the user's (completed) `params`:
 *
 * - the target spec under `key`. `charuco_sweep_for_board` and `puzzleboard_sweep_for_board` take only
 *   part of it and fill in the rest (cell size 1, origin 0, one border bit), so the corners'
 *   target positions would come back in the wrong units;
 * - `chess.uncertainty`, which adds the position covariances and does not change what is found.
 */
export function sweepConfigs(presets: unknown, key: "board" | "pole", params: ConfigRecord): ConfigRecord[] {
    const { uncertainty } = params.chess as ConfigRecord;
    return (presets as ConfigRecord[]).map((preset) => ({
        ...preset,
        [key]: params[key],
        chess: { ...(preset.chess as ConfigRecord), uncertainty },
    }));
}
