import type { Page } from "@playwright/test";

/**
 * Collects the page's uncaught errors, for `expect(errors).toEqual([])` at the end of a spec.
 * CI builds with a placeholder key whose host does not exist, so the sign-in script gives up
 * loading after some seconds: that error is about the key, and only a slow run lives to see it.
 */
export function pageErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("pageerror", (e) => {
        if (!String(e).includes("failed_to_load_clerk_js")) errors.push(String(e));
    });
    return errors;
}
