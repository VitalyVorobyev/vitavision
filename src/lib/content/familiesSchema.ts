/** Shape of `content/families.yaml`: the named method families that partition the Atlas pages. */
import { z } from "zod";
import { domainValues } from "./schema.ts";

export const FAMILY_LABEL_MAX = 32;

const familySchema = z.strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "id is not kebab-case"),
    label: z
        .string()
        .min(1, "label is empty")
        .max(FAMILY_LABEL_MAX, `label is longer than ${FAMILY_LABEL_MAX} characters`),
    /** The map region the family is drawn in; a member page may have another `domain`. */
    domain: z.enum(domainValues),
    pages: z.array(z.string().min(1)).min(1, "family has no pages"),
});

export const familiesFileSchema = z.strictObject({ families: z.array(familySchema).min(1, "no families") });

export type AtlasFamily = z.infer<typeof familySchema>;
