export const fmtCoord = (v: number): string => v.toFixed(2);
/** Scores below 1 (confidences such as ringgrid's 0.04–0.40) keep three decimals; larger responses keep one. */
export const fmtScore = (v: number): string => (Math.abs(v) < 1 ? v.toFixed(3) : v.toFixed(1));
