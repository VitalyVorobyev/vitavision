/** At most `digits` decimals, no trailing zeros: 20.0385, 20, 12.5. */
export function formatDecimals(value: number, digits = 4): string {
    return String(Number(value.toFixed(digits)));
}
