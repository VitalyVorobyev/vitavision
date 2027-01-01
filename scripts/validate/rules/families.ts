/**
 * Rule 19: `content/families.yaml` assigns every published algorithm, model and concept page to
 * exactly one method family. Skipped when the context carries no file (in-memory test fixtures);
 * the disk loader reports a missing file itself.
 */
import { parse as parseYaml } from "yaml";

import { familiesFileSchema } from "../../../src/lib/content/familiesSchema.ts";
import type { Diagnostic, ParsedEntry, ValidationContext } from "../types.ts";

const FILE = "content/families.yaml";

/** `family "<id>"` for a zod issue path under `families[i]`, else the path itself. */
function issueSubject(data: unknown, path: readonly PropertyKey[]): string {
    const [root, index] = path;
    if (root !== "families" || typeof index !== "number") return path.map(String).join(".") || "file";
    const id = (data as { families: ({ id?: unknown } | null)[] }).families[index]?.id;
    const name = typeof id === "string" ? `family "${id}"` : `family #${index + 1}`;
    const field = path.slice(2).map(String).join(".");
    return field ? `${name} ${field}` : name;
}

export function familiesRule(ctx: ValidationContext): Diagnostic[] {
    if (ctx.familiesYamlText === null) return [];
    const diagnostics: Diagnostic[] = [];
    const error = (message: string) => diagnostics.push({ level: "error", message: `[${FILE}] ${message}` });

    let data: unknown;
    try {
        data = parseYaml(ctx.familiesYamlText);
    } catch (err) {
        error(`not valid YAML: ${String(err)}`);
        return diagnostics;
    }
    const parsed = familiesFileSchema.safeParse(data);
    if (!parsed.success) {
        for (const issue of parsed.error.issues) error(`${issueSubject(data, issue.path)}: ${issue.message}`);
        return diagnostics;
    }

    const pages = new Map<string, { entry: ParsedEntry; path: string }>();
    const kinds: [string, ParsedEntry[]][] = [
        ["algorithms", ctx.algoEntries],
        ["models", ctx.modelEntries],
        ["concepts", ctx.conceptEntries],
    ];
    for (const [dir, entries] of kinds) {
        for (const entry of entries) pages.set(entry.slug, { entry, path: `content/${dir}/${entry.file}` });
    }

    const ids = new Set<string>();
    const familyOf = new Map<string, string>();
    for (const family of parsed.data.families) {
        if (ids.has(family.id)) error(`family id "${family.id}" is used twice — rename one of them`);
        ids.add(family.id);
        for (const slug of family.pages) {
            const first = familyOf.get(slug);
            if (first !== undefined) {
                error(`page "${slug}" is listed in family "${first}" and in "${family.id}" — keep one entry`);
                continue;
            }
            familyOf.set(slug, family.id);
            const page = pages.get(slug);
            if (!page) {
                error(`family "${family.id}": unknown page "${slug}" — no algorithm, model or concept has this slug`);
            } else if (page.entry.isDraft) {
                error(
                    `family "${family.id}": page "${slug}" (${page.path}) is a draft or dev page — remove it until it is published`,
                );
            }
        }
    }

    for (const [slug, { entry, path }] of pages) {
        if (!entry.isDraft && !familyOf.has(slug)) {
            error(`page "${slug}" (${path}) is in no family — add it to the pages of one family`);
        }
    }

    return diagnostics;
}
