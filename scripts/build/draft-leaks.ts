/**
 * Checks that nothing the public can download contains text of a draft. Used by postbuild.ts on
 * `dist/` (without `dist/private/`) and `src/generated/`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import type { MarkdownDirEntry } from "../lib/content-kinds.ts";

export interface DraftText {
    file: string;
    /** The title, unless it is too short to tell a draft from a page on the same subject ("PuzzleBoard"). */
    title?: string;
    /**
     * The longest run of plain words on one line of the body. It has no markup, so rendering and escaping
     * keep it. Absent for a body with hardly any text.
     */
    phrase?: string;
}

const MIN_TITLE_WORDS = 3;
const MIN_PHRASE_WORDS = 6;
const BINARY = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".woff", ".woff2", ".ttf", ".wasm", ".zip"]);

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** The text to look for, one record per entry with `draft: true` or `dev: true`. */
export function draftTexts(entries: MarkdownDirEntry[]): DraftText[] {
    return entries
        .filter(({ data }) => data.draft === true || data.dev === true)
        .map(({ file, data, content }) => {
            const runs = content.match(/[A-Za-z]+(?: [A-Za-z]+)+/g) ?? [];
            const phrase = runs.reduce((longest, run) => (words(run) > words(longest) ? run : longest), "");
            const title = String(data.title);
            return {
                file,
                ...(words(title) >= MIN_TITLE_WORDS && { title }),
                ...(words(phrase) >= MIN_PHRASE_WORDS && { phrase }),
            };
        });
}

/** What `text` gives away, as one message per draft and kind of text. */
export function leaksIn(text: string, drafts: DraftText[]): string[] {
    return drafts.flatMap(({ file, title, phrase }) => [
        ...(title !== undefined && text.includes(title) ? [`title of ${file}`] : []),
        ...(phrase !== undefined && text.includes(phrase) ? [`text of ${file} ("${phrase}")`] : []),
    ]);
}

/** Scans the text files under `dir`; `skip` names directories directly under it to leave out. */
export function leaksUnder(dir: string, drafts: DraftText[], skip: string[] = []): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return skip.includes(entry.name) ? [] : leaksUnder(path, drafts);
        if (BINARY.has(extname(entry.name).toLowerCase())) return [];
        return leaksIn(readFileSync(path, "utf-8"), drafts).map((leak) => `${path}: ${leak}`);
    });
}
