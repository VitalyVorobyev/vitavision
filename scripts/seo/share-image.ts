import { readFileSync } from "node:fs";
import { join } from "node:path";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import VitavisionLogo from "../../src/components/shared/VitavisionLogo.tsx";
import { SHARE_IMAGE_SIZE, SITE_NAME } from "../../src/lib/content/publication.ts";

/**
 * Share images (og:image): the page's title on the site's dark ground, drawn as SVG and
 * rasterised by resvg. resvg-wasm rather than satori: it is one package without native
 * binaries, it reads the installed .woff2 files (satori and the native resvg-js do not),
 * and it measures text, which is all the layout this image needs.
 */

const ROOT = join(import.meta.dirname, "../..");
const MODULES = join(ROOT, "node_modules");
const SERIF_FILES = join(MODULES, "@fontsource-variable/source-serif-4/files");
const PLEX_FILES = join(MODULES, "@vitavision/ui/src/fonts");
const FONT_FILES = [
    ...["latin", "latin-ext", "greek"].map((subset) => join(SERIF_FILES, `source-serif-4-${subset}-wght-normal.woff2`)),
    ...["latin", "latin-ext"].map((subset) => join(PLEX_FILES, `ibm-plex-sans-${subset}-wght-normal.woff2`)),
];
const SERIF = "Source Serif 4";
const SANS = "IBM Plex Sans";

const MARGIN = 80;
const TEXT_WIDTH = SHARE_IMAGE_SIZE.width - 2 * MARGIN;
const TITLE_SIZES = [80, 72, 64, 56, 48];
const TITLE_LINES = 3;
const TITLE_LEADING = 1.16;

export interface ShareImage {
    title: string;
    /** The line above the title, e.g. "Algorithm · Geometry". */
    kicker: string;
}

/** Greedy line breaking: as many words per line as fit `maxWidth`. */
export function wrapText(text: string, maxWidth: number, measure: (line: string) => number): string[] {
    const lines: string[] = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
        const last = lines.at(-1);
        if (last !== undefined && measure(`${last} ${word}`) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
    }
    return lines;
}

/** The largest size at which the title fits the lines and the width there are. */
export function fitTitle(
    title: string,
    measure: (line: string, size: number) => number,
): { size: number; lines: string[] } {
    for (const size of TITLE_SIZES) {
        const lines = wrapText(title, TEXT_WIDTH, (line) => measure(line, size));
        if (lines.length <= TITLE_LINES && lines.every((line) => measure(line, size) <= TEXT_WIDTH)) {
            return { size, lines };
        }
    }
    throw new Error(`Share image: the title does not fit ${TITLE_LINES} lines: "${title}"`);
}

/** The custom properties declared in the first `selector { … }` rule of a stylesheet. */
export function readTokens(css: string, selector: string): Record<string, string> {
    const start = css.indexOf(`\n${selector} {`);
    const rule = css.slice(start, css.indexOf("\n}", start));
    return Object.fromEntries([...rule.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

function escapeXml(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function token(tokens: Record<string, string>, name: string): string {
    const value = tokens[name];
    if (value === undefined) throw new Error(`Share image: no --${name} in the stylesheet`);
    return value;
}

/** Loads the renderer, the fonts and the colours once; the returned function draws one PNG. */
export async function createShareImageRenderer(): Promise<(image: ShareImage) => Uint8Array> {
    await initWasm(readFileSync(join(MODULES, "@resvg/resvg-wasm/index_bg.wasm")));
    const font = {
        fontBuffers: FONT_FILES.map((file) => new Uint8Array(readFileSync(file))),
        defaultFontFamily: SERIF,
    };

    const dark = readTokens(readFileSync(join(MODULES, "@vitavision/ui/src/styles.css"), "utf-8"), ".dark");
    const site = readTokens(readFileSync(join(ROOT, "src/styles/editorial-tokens.css"), "utf-8"), ":root");
    const ground = token(dark, "ground");
    const fg = token(dark, "fg");
    const muted = token(dark, "fg-muted");
    const line = token(dark, "line");

    const { width, height } = SHARE_IMAGE_SIZE;
    const footer = height - MARGIN;
    const logo = renderToStaticMarkup(createElement(VitavisionLogo, { variant: "mark" }))
        .replace("<svg ", `<svg x="${MARGIN}" y="${footer - 40}" width="52" height="40" `)
        .replaceAll("currentColor", fg)
        .replaceAll("var(--ground)", ground)
        .replaceAll("var(--vv-brand-mark)", token(site, "vv-brand-mark"));

    const text = (content: string, x: number, y: number, size: number, family: string, fill: string) =>
        `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" fill="${fill}">${escapeXml(content)}</text>`;
    const svg = (body: string) =>
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;

    const measure = (content: string, size: number): number => {
        const probe = new Resvg(svg(text(content, 0, size, size, SERIF, fg)), { font });
        const measured = probe.getBBox()?.width ?? 0;
        probe.free();
        return measured;
    };

    return ({ title, kicker }) => {
        const { size, lines } = fitTitle(title, measure);
        const image = new Resvg(
            svg(
                [
                    `<rect width="${width}" height="${height}" fill="${ground}"/>`,
                    text(kicker, MARGIN, MARGIN + 28, 30, SANS, muted),
                    ...lines.map((content, i) =>
                        text(content, MARGIN, MARGIN + 64 + size + i * size * TITLE_LEADING, size, SERIF, fg),
                    ),
                    `<rect x="${MARGIN}" y="${footer - 72}" width="${TEXT_WIDTH}" height="1" fill="${line}"/>`,
                    logo,
                    text(SITE_NAME, MARGIN + 70, footer - 9, 30, SANS, fg),
                ].join(""),
            ),
            { font },
        );
        const rendered = image.render();
        const png = rendered.asPng();
        rendered.free();
        image.free();
        return png;
    };
}
