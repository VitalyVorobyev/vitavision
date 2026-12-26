import { cleanup, render } from "@testing-library/react";
import { act } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import SeoHead from "./SeoHead.tsx";

const all = (selector: string) => [...document.head.querySelectorAll(selector)];
const attribute = (selector: string, name: string) => all(selector).map((tag) => tag.getAttribute(name));

function renderAt(path: string) {
    const router = createMemoryRouter(
        [
            { path: "/blog", element: <SeoHead title="Blog" description="Posts" /> },
            { path: "/atlas/:slug", element: <SeoHead title="Harris" description="Corners" ogType="article" /> },
            { path: "/covered", element: <SeoHead title="Covered" ogImage="/content/cover.png" /> },
            { path: "*", element: <SeoHead title="Page not found" noindex /> },
        ],
        { initialEntries: [path] },
    );
    render(<RouterProvider router={router} />);
    return router;
}

describe("SeoHead", () => {
    afterEach(() => {
        cleanup(); // before the head is emptied: React removes its own tags from it
        document.head.innerHTML = "";
    });

    it("replaces the prerendered tags and follows client-side navigation", async () => {
        document.head.innerHTML =
            '<title data-prerendered>Harris | VitaVision</title><meta data-prerendered name="description" content="Corners">' +
            '<link data-prerendered rel="canonical" href="https://vitavision.dev/atlas/harris"><meta name="viewport" content="x">';
        const router = renderAt("/atlas/harris");

        expect(all("title").map((tag) => tag.textContent)).toEqual(["Harris | VitaVision"]);
        expect(attribute('meta[name="description"]', "content")).toEqual(["Corners"]);
        expect(attribute('link[rel="canonical"]', "href")).toEqual(["https://vitavision.dev/atlas/harris"]);
        expect(all('meta[name="viewport"]')).toHaveLength(1);

        await act(() => router.navigate("/blog?tag=x"));

        expect(all("title").map((tag) => tag.textContent)).toEqual(["Blog | VitaVision"]);
        expect(attribute('meta[name="description"]', "content")).toEqual(["Posts"]);
        expect(attribute('link[rel="canonical"]', "href")).toEqual(["https://vitavision.dev/blog"]);
        expect(attribute('meta[property="og:url"]', "content")).toEqual(["https://vitavision.dev/blog"]);
    });

    it("drops the trailing slash from the canonical link", () => {
        renderAt("/atlas/harris/");
        expect(attribute('link[rel="canonical"]', "href")).toEqual(["https://vitavision.dev/atlas/harris"]);
    });

    it("prefers a cover image to the generated share image", () => {
        renderAt("/covered");
        expect(attribute('meta[property="og:image"]', "content")).toEqual(["https://vitavision.dev/content/cover.png"]);
        expect(all('meta[property="og:image:width"]')).toHaveLength(0);
    });

    it("keeps a missing page out of search results", () => {
        renderAt("/nope");
        expect(attribute('meta[name="robots"]', "content")).toEqual(["noindex"]);
        expect(all('link[rel="canonical"]')).toHaveLength(0);
    });
});
