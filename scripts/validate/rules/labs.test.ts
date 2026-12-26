import { describe, it, expect } from "vitest";
import { createTestContext } from "../context.ts";
import { schemasRule } from "./schemas.ts";
import { labsRule } from "./labs.ts";
import { crossRefsRule } from "./cross-refs.ts";
import { imagesRule } from "./images.ts";
import { linksRule } from "./links.ts";
import { labSlug } from "../../lib/content-kinds.ts";
import type { MarkdownDirEntry } from "../../lib/content-kinds.ts";

const native = {
    title: "Chess corners",
    summary: "Detects chessboard X-junctions.",
    group: "detection-targets",
    order: 1,
    languages: ["rust", "wasm"],
    mode: "native",
    links: { repo: "https://github.com/VitalyVorobyev/chess-corners-rs" },
    algorithms: ["chess-corners"],
};

const external = {
    title: "Lab UI",
    summary: "Shared components for the lab apps.",
    group: "tooling",
    order: 1,
    languages: ["typescript"],
    mode: "external",
    links: { repo: "https://github.com/VitalyVorobyev/lab-ui", demo: "https://vitalyvorobyev.github.io/lab-ui/" },
};

function lab(file: string, data: Record<string, unknown>, content = "body"): MarkdownDirEntry {
    return { file, slug: labSlug(file), data, content };
}

function atlasPage(file: string): MarkdownDirEntry {
    return {
        file,
        slug: file.replace(/\.md$/, ""),
        data: { title: "T", date: "2020-01-01", summary: "S", tags: ["classical"] },
        content: "body",
    };
}

describe("lab frontmatter (schemasRule)", () => {
    it("accepts a native lab", () => {
        const ctx = createTestContext({ labs: [lab("chess-corners.md", native)] });
        expect(schemasRule(ctx)).toEqual([]);
    });

    it("accepts an external lab", () => {
        const ctx = createTestContext({ labs: [lab("lab-ui.md", external)] });
        expect(schemasRule(ctx)).toEqual([]);
    });

    it("accepts an external lab with only docs", () => {
        const ctx = createTestContext({
            labs: [
                lab("x.md", { ...external, links: { repo: external.links.repo, docs: "https://example.org/book/" } }),
            ],
        });
        expect(schemasRule(ctx)).toEqual([]);
    });

    it("rejects a native lab without algorithms and without a tool", () => {
        const { algorithms: _algorithms, ...withoutAlgorithms } = native;
        const ctx = createTestContext({ labs: [lab("chess-corners.md", withoutAlgorithms)] });
        expect(schemasRule(ctx)).toEqual([
            {
                level: "error",
                message:
                    "[chess-corners.md] lab frontmatter: algorithms — native labs must list at least one editor algorithm id, or name a tool",
            },
        ]);
        const empty = createTestContext({ labs: [lab("chess-corners.md", { ...native, algorithms: [] })] });
        expect(schemasRule(empty)).toHaveLength(1);
        const tool = createTestContext({
            labs: [lab("calibration-rs.md", { ...withoutAlgorithms, tool: "calibrate" })],
        });
        expect(schemasRule(tool)).toEqual([]);
    });

    it("rejects an external lab with neither demo nor docs", () => {
        const ctx = createTestContext({
            labs: [lab("lab-ui.md", { ...external, links: { repo: external.links.repo } })],
        });
        expect(schemasRule(ctx)).toEqual([
            {
                level: "error",
                message: "[lab-ui.md] lab frontmatter: links — external labs need links.demo or links.docs",
            },
        ]);
    });

    it("rejects unknown keys, long summaries, non-https links and unknown groups", () => {
        const ctx = createTestContext({
            labs: [
                lab("a.md", { ...native, version: "1.0" }),
                lab("b.md", { ...native, summary: "x".repeat(161) }),
                lab("c.md", { ...native, links: { repo: "http://github.com/VitalyVorobyev/x" } }),
                lab("d.md", { ...native, group: "misc" }),
            ],
        });
        const errors = schemasRule(ctx).map((d) => d.message);
        expect(errors).toHaveLength(4);
        expect(errors[0]).toContain("[a.md]");
        expect(errors[1]).toContain("[b.md] lab frontmatter: summary");
        expect(errors[2]).toContain("[c.md] lab frontmatter: links.repo");
        expect(errors[3]).toContain("[d.md] lab frontmatter: group");
    });
});

describe("labsRule", () => {
    it("passes for ids the editor knows", () => {
        const ctx = createTestContext({
            labs: [
                lab("calib-targets.md", {
                    ...native,
                    algorithms: ["chessboard", "charuco", "markerboard", "puzzleboard"],
                }),
            ],
        });
        expect(labsRule(ctx)).toEqual([]);
    });

    it("flags an unknown editor algorithm id", () => {
        const ctx = createTestContext({ labs: [lab("chess-corners.md", { ...native, algorithms: ["chess-corner"] })] });
        const diagnostics = labsRule(ctx);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0]?.message).toContain("[chess-corners.md] unknown editor algorithm id: chess-corner");
    });
});

describe("lab cross-references", () => {
    it("flags an unknown relatedAtlas slug and an unknown relatedPosts slug", () => {
        const ctx = createTestContext({
            algorithms: [atlasPage("chess-corners.md")],
            labs: [
                lab("chess-corners.md", {
                    ...native,
                    relatedAtlas: ["chess-corners", "ghost"],
                    relatedPosts: ["ghost-post"],
                }),
            ],
        });
        expect(crossRefsRule(ctx)).toEqual([
            {
                level: "error",
                message: "[chess-corners.md] broken relatedAtlas reference: ghost (atlas slug not found)",
            },
            {
                level: "error",
                message: "[chess-corners.md] broken relatedPosts reference: ghost-post (blog slug not found)",
            },
        ]);
    });

    it("checks the cover image exists", () => {
        const present = createTestContext({
            labs: [lab("chess-corners.md", { ...native, cover: "images/labs/chess-corners.webp" })],
            images: ["labs/chess-corners.webp"],
        });
        expect(imagesRule(present)).toEqual([]);
        const missing = createTestContext({
            labs: [lab("chess-corners.md", { ...native, cover: "images/labs/chess-corners.webp" })],
        });
        expect(imagesRule(missing)).toEqual([
            {
                level: "error",
                message:
                    "[chess-corners.md] image not found: images/labs/chess-corners.webp (expected at content/images/labs/chess-corners.webp)",
            },
        ]);
    });

    it("resolves /labs links in bodies", () => {
        const ctx = createTestContext({
            labs: [
                lab("a.md", native, "See [hub](/labs) and [b](/labs/b) and [c](/labs/missing)."),
                lab("b.md", external),
            ],
        });
        expect(linksRule(ctx)).toEqual([
            { level: "error", message: "[a.md] broken link: /labs/missing (lab slug not found)" },
        ]);
    });
});
