import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFTS_URL, draftUrl, fetchPrivate, setDraftsLink } from "../../lib/privateDrafts.ts";
import Navbar from "./Navbar";

const navbar = (
    <MemoryRouter>
        <TooltipProvider>
            <Navbar />
        </TooltipProvider>
    </MemoryRouter>
);

describe("the navbar's Drafts link", () => {
    const fetchMock = vi.fn<typeof fetch>();

    beforeEach(() => {
        localStorage.clear();
        fetchMock.mockReset();
        fetchMock.mockImplementation(() =>
            Promise.resolve(new Response("[]", { headers: { "content-type": "application/json" } })),
        );
        vi.stubGlobal("fetch", fetchMock);
        vi.stubGlobal("matchMedia", (query: string) => ({
            matches: false,
            media: query,
            addEventListener() {},
            removeEventListener() {},
        }));
    });
    afterEach(() => vi.unstubAllGlobals());

    it("is absent for a visitor who never opened the drafts, and nothing is requested", () => {
        render(navbar);
        fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
        expect(screen.getAllByRole("link", { name: "Blog" })).toHaveLength(2);
        expect(screen.queryByRole("link", { name: "Drafts" })).not.toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("appears on desktop and mobile once the list has loaded, and goes away on sign-out", async () => {
        render(navbar);
        await act(() => fetchPrivate(draftUrl("a")));
        expect(screen.queryByRole("link", { name: "Drafts" })).not.toBeInTheDocument();

        await act(() => fetchPrivate(DRAFTS_URL));
        expect(screen.getByRole("link", { name: "Drafts" })).toHaveAttribute("href", "/private");
        fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
        const mobile = screen.getByRole("dialog", { name: "Mobile navigation" });
        expect(within(mobile).getByRole("link", { name: "Drafts" })).toHaveAttribute("href", "/private");

        act(() => setDraftsLink(false));
        expect(screen.queryByRole("link", { name: "Drafts" })).not.toBeInTheDocument();
    });

    it("is left to the browser to follow, as a full page load", () => {
        setDraftsLink(true);
        render(navbar);
        // The router cancels the click of its own links; this one it must not touch.
        let handledByRouter: boolean | undefined;
        const onClick = (event: MouseEvent) => {
            handledByRouter = event.defaultPrevented;
            event.preventDefault();
        };
        window.addEventListener("click", onClick);
        fireEvent.click(screen.getByRole("link", { name: "Drafts" }));
        window.removeEventListener("click", onClick);
        expect(handledByRouter).toBe(false);
    });

    it("is never in the prerendered markup", () => {
        setDraftsLink(true);
        expect(renderToString(navbar)).not.toContain("Drafts");
    });
});
