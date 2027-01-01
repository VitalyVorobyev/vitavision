import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import RelatedPosts from "./RelatedPosts";

const renderRelated = (slugs: string[]) =>
    render(
        <MemoryRouter>
            <RelatedPosts slugs={slugs} type="blog" />
        </MemoryRouter>,
    );

describe("RelatedPosts", () => {
    it("lists the published posts and leaves out a draft, which is not in the index", () => {
        renderRelated(["00-intro", "demo-blocks"]);
        expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/blog/00-intro"]);
    });

    it("renders nothing when every slug is a draft", () => {
        const { container } = renderRelated(["demo-blocks"]);
        expect(container).toBeEmptyDOMElement();
    });
});
