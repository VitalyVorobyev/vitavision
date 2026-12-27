import type { Feature } from "../../store/editor/useEditorStore";

/** The format version an exported file declares. */
const FEATURE_FILE_VERSION = 3;

/** The coordinate frame an exported file declares: the centre of pixel `i` is at `i`, as in the detectors. */
const FEATURE_FILE_FRAME = "image_px_center";

/** Internal fields stripped from JSON export. */
const INTERNAL_KEYS = new Set(["id", "runId", "algorithmId", "source"]);

/** Meta fields to keep in export (rendering-relevant only). */
const EXPORT_META_KEYS = new Set(["grid", "polarity"]);

function stripForExport(feature: Feature): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(feature)) {
        if (INTERNAL_KEYS.has(key)) continue;
        if (key === "meta" && value && typeof value === "object") {
            const meta: Record<string, unknown> = {};
            for (const [mk, mv] of Object.entries(value as Record<string, unknown>)) {
                if (EXPORT_META_KEYS.has(mk) && mv !== undefined && mv !== null) {
                    meta[mk] = mv;
                }
            }
            if (Object.keys(meta).length > 0) {
                out.meta = meta;
            }
            continue;
        }
        if (value !== undefined) {
            out[key] = value;
        }
    }
    return out;
}

/** The exported document: the features with the file format version they are written in. */
interface FeatureFile {
    version: typeof FEATURE_FILE_VERSION;
    frame: typeof FEATURE_FILE_FRAME;
    features: Record<string, unknown>[];
}

export function serializeFeatures(features: Feature[]): FeatureFile {
    return { version: FEATURE_FILE_VERSION, frame: FEATURE_FILE_FRAME, features: features.map(stripForExport) };
}

/** Hand `value` to the browser as a JSON file download. */
export function downloadJson(value: unknown, filename: string) {
    const dataStr = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(value, null, 2))}`;
    const link = document.createElement("a");
    link.setAttribute("href", dataStr);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
}

export function exportFeaturesAsJson(features: Feature[]) {
    downloadJson(serializeFeatures(features), "vitavision_features.json");
}
