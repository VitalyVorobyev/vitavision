/**
 * Presentation of the ArUco / AprilTag dictionary names the library lists
 * (`list_aruco_dictionaries()`, read through the worker). The library owns WHICH
 * dictionaries exist; this module only orders them and words their labels, with no WASM
 * import so the ChArUco panel (design-synced) can use it.
 */

const GRID_NAME = /^DICT_(\d)X(\d)_(\d+)$/;

const WORDS: Record<string, string> = {
    APRILTAG: "AprilTag",
    ARUCO: "ArUco",
    ORIGINAL: "Original",
};

/** `DICT_4X4_250` -> `4x4 (250)`, `DICT_APRILTAG_36h11` -> `AprilTag 36h11`; an unrecognised name stays as is. */
export function arucoDictionaryLabel(name: string): string {
    const grid = GRID_NAME.exec(name);
    if (grid) return `${grid[1]}x${grid[2]} (${grid[3]})`;
    if (!name.startsWith("DICT_")) return name;
    return name
        .slice("DICT_".length)
        .split("_")
        .map((word) => WORDS[word] ?? word)
        .join(" ");
}

/**
 * The bit-grid dictionaries first, by grid size then pool size (the library lists `..._100`
 * before `..._1000` before `..._250`), then every other family in the library's own order.
 */
export function sortArucoDictionaries(names: readonly string[]): string[] {
    const keyed = names.map((name, index) => {
        const grid = GRID_NAME.exec(name);
        return { name, index, grid: grid ? { bits: Number(grid[1]), pool: Number(grid[3]) } : null };
    });
    keyed.sort((a, b) => {
        if (a.grid && b.grid) return a.grid.bits - b.grid.bits || a.grid.pool - b.grid.pool;
        if (a.grid || b.grid) return a.grid ? -1 : 1;
        return a.index - b.index;
    });
    return keyed.map((k) => k.name);
}
