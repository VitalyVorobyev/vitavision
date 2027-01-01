/**
 * `content/narratives/example-draft.md` as the content build resolves it. The narrative is a draft,
 * so `src/generated/` has neither its module nor its index entry.
 */
import type { NarrativeFrontmatter, NarrativeIndexEntry, ResolvedNarrative } from "../../lib/content/schema.ts";

export const entry: NarrativeIndexEntry = {
    slug: "example-draft",
    title: "Example Narrative (draft fixture)",
    summary:
        "A minimal draft fixture exercising the narrative content kind's parse and validation paths — not intended for publication.",
    tagline: "Backend test fixture",
    date: "2026-08-23",
    stats: {
        nodes: 5,
        steps: 2,
        debt: 1,
    },
    areas: [
        {
            id: "foundations",
            label: "Foundations",
        },
        {
            id: "architectures",
            label: "Architectures",
        },
    ],
    domains: ["representation-learning"],
    preview: {
        "chess-paper": [0, 0],
        attn: [0.25, 0],
        "vit-node": [0.5, 1],
        "dinov2-node": [0.75, 1],
        "open-question": [1, 1],
    },
};

export const html =
    '<p>This is a minimal draft fixture for the narrative content kind. It exists to\nexercise the parse and validation paths end to end — a mix of atlas-page\nnodes (<code>vit</code>, <code>dinov2</code>, <code>attention-mechanism</code>), a paper-only "page debt" node\n(<code>bennett2013-chess</code>), and an open <code>question</code> node (<code>open-question</code>); one\n<code>prerequisite</code> edge and one <code>evolution</code> edge; an <code>overview</code> lens covering\nevery node; <code>walkthrough: reveal</code> so the second step reveals a node the first\nstep never showed; and two guided steps anchored to the <code>##</code> headings below,\nthe first carrying a <code>claim</code>. <code>draft: true</code> keeps it out of every published\nlisting.</p>\n<h2 id="attention-to-vit">Attention to ViT</h2>\n<p>Attention lets every position in a sequence attend to every other position\nbefore the block\'s feed-forward layer runs. ViT reuses the same mechanism\ndirectly on image patches: split the image into fixed-size patches, embed\nthem as tokens, and hand the sequence to a standard transformer encoder.</p>\n<h2 id="vit-to-dinov2">ViT to DINOv2</h2>\n<p>DINOv2 keeps the ViT backbone but trains it self-supervised at scale, so the\nresulting features transfer to dense downstream tasks without fine-tuning.</p>';

export const chapters: Record<string, string> = {
    "attention-to-vit":
        '<h2 id="attention-to-vit">Attention to ViT</h2>\n<p>Attention lets every position in a sequence attend to every other position\nbefore the block\'s feed-forward layer runs. ViT reuses the same mechanism\ndirectly on image patches: split the image into fixed-size patches, embed\nthem as tokens, and hand the sequence to a standard transformer encoder.</p>\n',
    "vit-to-dinov2":
        '<h2 id="vit-to-dinov2">ViT to DINOv2</h2>\n<p>DINOv2 keeps the ViT backbone but trains it self-supervised at scale, so the\nresulting features transfer to dense downstream tasks without fine-tuning.</p>',
};

export const narrative: ResolvedNarrative = {
    areas: [
        {
            id: "foundations",
            label: "Foundations",
        },
        {
            id: "architectures",
            label: "Architectures",
        },
    ],
    nodes: [
        {
            id: "attn",
            kind: "page",
            slug: "attention-mechanism",
            title: "Attention Mechanism",
            pageKind: "concept",
            path: "/atlas/attention-mechanism",
            area: "foundations",
            year: 2017,
            quality: "canonical",
            role: "prerequisite",
            takeaway: "Attention lets every token weigh every other token before the transformer block mixes them.",
        },
        {
            id: "chess-paper",
            kind: "paper",
            paperId: "bennett2013-chess",
            title: "ChESS corner detection",
            authorsShort: "S. Bennett & J. Lasenby",
            year: 2013,
            url: "https://arxiv.org/pdf/1301.5491v1",
            debt: true,
            area: "foundations",
            takeaway: "Included only to exercise a paper-only ('page debt') node in this fixture.",
        },
        {
            id: "vit-node",
            kind: "page",
            slug: "vit",
            title: "ViT",
            pageKind: "model",
            path: "/atlas/vit",
            area: "architectures",
            year: 2020,
            quality: "canonical",
            role: "milestone",
            takeaway: "Treats an image as a sequence of patches and feeds them through a standard transformer encoder.",
        },
        {
            id: "dinov2-node",
            kind: "page",
            slug: "dinov2",
            title: "DINOv2",
            pageKind: "model",
            path: "/atlas/dinov2",
            area: "architectures",
            year: 2023,
            quality: "canonical",
            role: "milestone",
            takeaway: "Self-supervised ViT features that transfer without fine-tuning.",
        },
        {
            id: "open-question",
            kind: "question",
            title: "Does patch-level pretraining still need a convolutional prior?",
            area: "architectures",
            takeaway:
                "DINOv2 suggests no, but the picture is not fully settled — included only to exercise the `question` node kind in this fixture.",
        },
    ],
    edges: [
        {
            from: "attn",
            to: "vit-node",
            type: "prerequisite",
        },
        {
            from: "vit-node",
            to: "dinov2-node",
            type: "evolution",
            label: "scales up",
        },
    ],
    lenses: [
        {
            id: "overview",
            title: "Overview",
            coords: {
                "chess-paper": [0, 0],
                attn: [1, 0],
                "vit-node": [2, 1],
                "dinov2-node": [3, 1],
                "open-question": [4, 1],
            },
        },
        {
            id: "timeline",
            title: "Timeline",
            coords: {
                attn: [4, 0],
                "chess-paper": [0, 0],
                "vit-node": [7, 1],
                "dinov2-node": [10, 1],
            },
        },
    ],
};

export const steps: NarrativeFrontmatter["steps"] = [
    {
        focus: ["attn", "vit-node"],
        title: "Attention to ViT",
        anchor: "attention-to-vit",
        claim: "Attention was already the general mechanism; ViT's contribution was refusing to specialize it for images.",
    },
    {
        focus: ["vit-node", "dinov2-node", "open-question"],
        title: "ViT to DINOv2",
        anchor: "vit-to-dinov2",
    },
];

export const walkthrough: "focus" | "reveal" = "reveal";
