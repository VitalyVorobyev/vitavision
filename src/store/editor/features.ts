import type { CornerWithCovariance, Feature } from "./editorTypes";

/** Whether a feature is a corner that carries a position covariance. */
export const hasCovariance = (feature: Feature): feature is CornerWithCovariance =>
    "covariance" in feature && feature.covariance !== undefined;
