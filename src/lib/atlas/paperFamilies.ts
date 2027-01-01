/**
 * The method families a registry paper belongs to, and the family filter's options.
 *
 * A paper belongs to the families of the pages it is the primary source of. A paper that no page is
 * built on belongs to a family that holds at least half of the pages citing it, and more than one of
 * them unless only one page cites it. Otherwise it has no family: one citation among several says
 * little (Group Normalization is cited by a robot policy).
 */
import { atlasFamilies, familyOfPage } from "../../generated/families.ts";
import type { ScholarlyPaper } from "./scholarlyTypes.ts";

export type PaperPages = Pick<ScholarlyPaper, "primaryPages" | "citingPages">;

/** `ids` without repeats, in the order of content/families.yaml. */
function inFamilyOrder(ids: Iterable<string>): string[] {
    const present = new Set(ids);
    return atlasFamilies.filter((f) => present.has(f.id)).map((f) => f.id);
}

export function familiesOfPaper(
    paper: PaperPages | undefined,
    familyOf: Readonly<Record<string, string>> = familyOfPage,
): string[] {
    if (!paper) return [];
    const families = (slugs: readonly string[]) => slugs.flatMap((slug) => familyOf[slug] ?? []);
    if (paper.primaryPages.length > 0) return inFamilyOrder(families(paper.primaryPages));
    const citing = families(paper.citingPages);
    if (citing.length === 1) return citing;
    return inFamilyOrder(
        citing.filter((id) => {
            const count = citing.filter((other) => other === id).length;
            return count > 1 && 2 * count >= citing.length;
        }),
    );
}

/** The families of any of `paperIds`. */
export function familiesOfPapers(paperIds: readonly string[], papers: Readonly<Record<string, PaperPages>>): string[] {
    return inFamilyOrder(paperIds.flatMap((id) => familiesOfPaper(papers[id])));
}

const LABELS = new Map(atlasFamilies.map((f) => [f.id, f.label]));

export const isFamily = (id: string): boolean => LABELS.has(id);
export const familyLabel = (id: string): string => LABELS.get(id) ?? id;

/** Options for the families of the rows that reach `domain` (`""` for any), and the one chosen. */
export function familyOptions(
    rows: readonly { families: string[]; domains: string[] }[],
    domain: string,
    chosen: string,
): { value: string; label: string }[] {
    const offered = rows.filter((r) => !domain || r.domains.includes(domain)).flatMap((r) => r.families);
    return inFamilyOrder(chosen ? [...offered, chosen] : offered).map((id) => ({ value: id, label: familyLabel(id) }));
}
