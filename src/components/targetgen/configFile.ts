import { defaultConfigForType } from "./reducer";
import type { PageConfig, TargetConfig } from "./types";

/** The JSON download. Files written before a field existed do not have it. */
interface ConfigFile {
    target?: { targetType?: TargetConfig["targetType"]; config?: object };
    page?: Partial<PageConfig>;
}

/**
 * The target and page of a saved config JSON, with the fields an older file lacks at their
 * defaults. `null` when the target or the page is missing; throws when `text` is not JSON.
 */
export function parseConfigFile(text: string): { target: TargetConfig; page: PageConfig } | null {
    const data = JSON.parse(text) as ConfigFile | null;
    const { targetType, config } = data?.target ?? {};
    if (!targetType || !config || !data?.page) return null;
    return {
        target: { targetType, config: { ...defaultConfigForType(targetType), ...config } } as TargetConfig,
        page: { pngDpi: 300, showScaleLine: true, ...data.page } as PageConfig,
    };
}
