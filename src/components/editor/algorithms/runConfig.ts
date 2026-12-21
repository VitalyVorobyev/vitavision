/*
 * What a result needs from the config of its run after the run (the heatmap is computed from the
 * same config, a diagnostic may read it): `runWasm` keeps that config on the result it returns.
 * The key is radsym's long-standing `_heatmapConfig`.
 */

const KEY = "_heatmapConfig";

/** `result` with the run's `config` kept on it. */
export function keepRunConfig<T>(result: T, config: unknown): T {
    (result as Record<string, unknown>)[KEY] = config;
    return result;
}

/** The config a run kept on its result (`{}` when it kept none). */
export function runConfigOf(result: unknown): Record<string, unknown> {
    const config = (result as Record<string, unknown> | null)?.[KEY];
    return config !== null && typeof config === "object" ? (config as Record<string, unknown>) : {};
}
