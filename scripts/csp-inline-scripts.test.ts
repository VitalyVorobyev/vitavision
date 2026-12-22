import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

// The browser blocks an inline script whose hash the CSP does not list, and says so only in the
// console. Reformatting index.html is enough to change the hash.
describe("the CSP lists index.html's inline scripts", () => {
    const html = read("index.html");
    const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        ([, text]) => `'sha256-${createHash("sha256").update(text!).digest("base64")}'`,
    );

    it("finds the theme script", () => expect(hashes).toHaveLength(1));
    it.each(["index.html", "public/_headers"])("in %s", (path) => {
        const scriptSrc = /script-src[^;]*/.exec(read(path))?.[0] ?? "";
        expect(scriptSrc.match(/'sha256-[^']+'/g)).toEqual(hashes);
    });
});
