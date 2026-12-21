import { describe, expect, it } from "vitest";
import {
    DOMAIN_MAP_GEOMETRY,
    aggregateDomains,
    drawnLinks,
    footprint,
    labelInside,
    layoutDomainMap,
    layoutQuality,
    linkThreshold,
    pagesByKind,
    type DomainEdgeInput,
    type DomainLink,
    type DomainPageInput,
} from "./domainMap";
import { atlasDomainMap } from "./atlasDomainMap";
import { contentGraph } from "../../generated/content-graph";
import { algorithmPages, conceptPages, modelPages } from "../../generated/content-index";

const page = (
    slug: string,
    kind: DomainPageInput["kind"],
    domain: string | undefined,
    extra: { title?: string; draft?: boolean } = {},
): DomainPageInput => ({ slug, kind, frontmatter: { title: extra.title ?? slug, domain, draft: extra.draft } });

const edges = (
    prerequisites: string[] = [],
    relations: { target: string; mirrored?: boolean }[] = [],
): DomainEdgeInput => ({ prerequisites, relations });

const PAGES: DomainPageInput[] = [
    page("homography", "concept", "geometry", { title: "Homography" }),
    page("dlt", "algorithm", "geometry", { title: "DLT" }),
    page("bundle-adjustment", "algorithm", "geometry", { title: "Bundle Adjustment" }),
    page("zhang", "algorithm", "calibration", { title: "Zhang" }),
    page("tsai", "algorithm", "calibration", { title: "Tsai" }),
    page("harris", "algorithm", "features", { title: "Harris" }),
    page("superpoint", "model", "features", { title: "SuperPoint" }),
    page("draft-page", "algorithm", "features", { draft: true }),
    page("no-domain", "concept", undefined),
];

const FORWARD: Record<string, DomainEdgeInput> = {
    dlt: edges(["homography"]), // within geometry
    zhang: edges(["homography", "dlt"], [{ target: "tsai" }]), // 2 × calibration–geometry, 1 within
    tsai: edges([], [{ target: "zhang", mirrored: true }]), // mirror of zhang → tsai: not counted
    harris: edges(["homography"], [{ target: "superpoint" }]), // features–geometry, within features
    superpoint: edges([], [{ target: "harris", mirrored: true }, { target: "zhang" }]), // features–calibration
    "draft-page": edges(["homography"]), // draft source: ignored
    "no-domain": edges(["homography"]), // no domain: ignored
    homography: edges(["missing-slug"]), // unknown target: ignored
};

describe("aggregateDomains", () => {
    const data = aggregateDomains(PAGES, FORWARD);

    it("counts published pages per domain and kind, leaving drafts and domain-less pages out", () => {
        expect(data.clusters.map((c) => [c.domain, c.total, c.byKind])).toEqual([
            ["geometry", 3, { algorithm: 2, model: 0, concept: 1 }],
            // calibration and features tie at 2: the canonical domain order puts features first.
            ["features", 2, { algorithm: 1, model: 1, concept: 0 }],
            ["calibration", 2, { algorithm: 2, model: 0, concept: 0 }],
        ]);
        expect(data.clusters[0]!.label).toBe("Geometry");
    });

    it("sorts each cluster's pages by title", () => {
        expect(data.clusters[0]!.pages.map((p) => p.title)).toEqual(["Bundle Adjustment", "DLT", "Homography"]);
    });

    it("counts each authored edge once, split into within and across, mirrored entries skipped", () => {
        expect(data.within).toBe(3); // dlt→homography, zhang→tsai, harris→superpoint
        expect(data.across).toBe(4);
        expect(data.links).toEqual([
            { a: "geometry", b: "calibration", relations: 0, prerequisites: 2, count: 2 },
            { a: "geometry", b: "features", relations: 0, prerequisites: 1, count: 1 },
            { a: "features", b: "calibration", relations: 1, prerequisites: 0, count: 1 },
        ]);
    });

    it("groups a cluster's pages by kind, empty kinds left out", () => {
        expect(pagesByKind(data.clusters[0]!).map((g) => [g.kind, g.pages.map((p) => p.slug)])).toEqual([
            ["algorithm", ["bundle-adjustment", "dlt"]],
            ["concept", ["homography"]],
        ]);
    });
});

const link = (a: string, b: string, count: number): DomainLink => ({ a, b, relations: 0, prerequisites: count, count });

describe("linkThreshold / drawnLinks", () => {
    it("is the median pair count", () => {
        expect(linkThreshold([link("a", "b", 9), link("a", "c", 1), link("b", "c", 4)])).toBe(4);
        expect(linkThreshold([link("a", "b", 9), link("a", "c", 2), link("b", "c", 4), link("c", "d", 1)])).toBe(3);
        expect(linkThreshold([])).toBe(Infinity);
    });

    it("draws the links at or above the median, plus each domain's strongest", () => {
        const clusters = ["a", "b", "c", "d"].map((domain) => ({
            domain,
            label: domain,
            total: 1,
            byKind: { algorithm: 1, model: 0, concept: 0 },
            pages: [],
        }));
        const links = [link("a", "b", 9), link("a", "c", 5), link("b", "c", 4), link("c", "d", 1)];
        // Median 4.5: a–b and a–c pass; d's only link (c–d) is its strongest, so it is drawn too.
        expect(drawnLinks({ clusters, links }).map((l) => `${l.a}-${l.b}`)).toEqual(["a-b", "a-c", "c-d"]);
    });
});

describe("layoutDomainMap", () => {
    const data = aggregateDomains(PAGES, FORWARD);
    const drawn = drawnLinks(data);

    it("is deterministic", () => {
        expect(layoutDomainMap(data, drawn)).toEqual(layoutDomainMap(data, drawn));
    });

    it("sizes clusters by area: r² / pages is the same for every cluster", () => {
        const layout = layoutDomainMap(data, drawn);
        const ratios = data.clusters.map((c) => layout.nodes.find((n) => n.domain === c.domain)!.r ** 2 / c.total);
        // Radii are rounded to 0.1 px, so the ratios agree to within a fraction of a percent.
        for (const ratio of ratios) expect(Math.abs(ratio / ratios[0]! - 1)).toBeLessThan(0.005);
        expect(Math.max(...layout.nodes.map((n) => n.r))).toBe(DOMAIN_MAP_GEOMETRY.maxRadius);
    });

    it("keeps every footprint inside the canvas", () => {
        const layout = layoutDomainMap(data, drawn);
        layout.nodes.forEach((node) => {
            const f = footprint(node, data.clusters.find((c) => c.domain === node.domain)!.label);
            expect(f.left).toBeGreaterThanOrEqual(0);
            expect(f.top).toBeGreaterThanOrEqual(0);
            expect(f.right).toBeLessThanOrEqual(layout.width);
            expect(f.bottom).toBeLessThanOrEqual(layout.height);
        });
    });

    it("puts a name inside its circle only when it fits", () => {
        expect(labelInside(100, "Geometry")).toBe(true);
        expect(labelInside(60, "Representation learning")).toBe(false);
        expect(labelInside(22, "Ok")).toBe(false);
    });
});

describe("atlasDomainMap (the generated Atlas)", () => {
    const map = atlasDomainMap();
    const published = [...algorithmPages, ...modelPages, ...conceptPages].filter((p) => !p.frontmatter.draft);

    it("places every published page in exactly one domain", () => {
        expect(map.data.clusters.reduce((n, c) => n + c.total, 0)).toBe(published.length);
        const slugs = map.data.clusters.flatMap((c) => c.pages.map((p) => p.slug));
        expect(new Set(slugs).size).toBe(published.length);
    });

    it("counts every authored edge between published pages", () => {
        const ok = new Set(published.map((p) => p.slug));
        let total = 0;
        for (const [slug, f] of Object.entries(contentGraph.forward)) {
            if (!ok.has(slug)) continue;
            total += f.prerequisites.filter((t) => ok.has(t)).length;
            total += f.relations.filter((r) => !r.mirrored && ok.has(r.target)).length;
        }
        expect(map.data.within + map.data.across).toBe(total);
    });

    it("draws a link for every domain and lays out without overlaps or links under clusters", () => {
        const linked = new Set(map.links.flatMap((l) => [l.a, l.b]));
        for (const c of map.data.clusters) expect(linked.has(c.domain)).toBe(true);
        const q = layoutQuality(map.data, map.links, map.layout);
        expect(q.overlaps).toBe(0);
        expect(q.linksUnder).toBe(0);
    });
});
