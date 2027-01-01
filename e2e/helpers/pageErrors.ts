import type { Page } from "@playwright/test";

/** Collects the page's uncaught errors, for `expect(errors).toEqual([])` at the end of a spec. */
export function pageErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    return errors;
}
