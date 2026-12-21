import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import AtlasPost from "./AtlasPost";

vi.mock("@clerk/clerk-react", () => ({
    useAuth: () => ({ isLoaded: true, isSignedIn: true }),
    useUser: () => ({ isLoaded: true, user: { publicMetadata: { role: "admin" } } }),
    // oxlint-disable-next-line typescript/no-explicit-any
    SignInButton: ({ children }: { children: any }) => <>{children}</>,
}));

function renderAt(path: string) {
    return render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/atlas/:slug" element={<AtlasPost />} />
                </Routes>
            </MemoryRouter>
        </HelmetProvider>,
    );
}

describe("AtlasPost", () => {
    it("loads generated algorithm html and structured data on the client", async () => {
        renderAt("/atlas/harris-corner-detector");

        expect(screen.getByRole("heading", { name: "Harris Corner Detector" })).toBeInTheDocument();

        expect(await screen.findByText(/intensity varies strongly in two independent directions/i)).toBeInTheDocument();
        expect(screen.queryByText("Vitaly Vorobyev")).toBeNull();
        expect(screen.getByText("2026-04-15")).toBeInTheDocument();
        expect(document.querySelector("article[data-atlas-slug]")?.getAttribute("data-atlas-kind")).toBe("algorithm");

        const jsonLd = document.querySelector('script[type="application/ld+json"]');
        expect(jsonLd?.textContent).toContain('"@type":"TechArticle"');
        expect(jsonLd?.textContent).toContain('"headline":"Harris Corner Detector"');
    });

    it("offers the editor CTA on an algorithm with an editor algorithm", () => {
        renderAt("/atlas/chess-corners");
        expect(screen.getByRole("link", { name: /Try in the editor/ })).toBeInTheDocument();
    });

    it("renders a model page with its badges and implementations", async () => {
        renderAt("/atlas/alexnet");

        expect(screen.getByRole("heading", { name: "AlexNet" })).toBeInTheDocument();
        expect(screen.getByText("cnn")).toBeInTheDocument();
        expect(screen.getAllByText("pytorch/vision").length).toBeGreaterThan(0);
        expect(screen.getByRole("link", { name: /Back to atlas/ })).toHaveAttribute("href", "/atlas?kind=model");
        expect(screen.queryByRole("link", { name: /Try in the editor/ })).toBeNull();
        expect(await screen.findByText(/produces a 1000-dimensional probability vector/)).toBeInTheDocument();
        expect(document.querySelector("article[data-atlas-slug]")?.getAttribute("data-atlas-kind")).toBe("model");
    });

    it("renders a concept page", async () => {
        renderAt("/atlas/bundle-adjustment");

        expect(screen.getByRole("heading", { name: "Bundle Adjustment" })).toBeInTheDocument();
        expect(await screen.findByText(/joint refinement of all camera parameters/i)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Back to atlas/ })).toHaveAttribute("href", "/atlas");
        expect(document.querySelector("article[data-atlas-slug]")?.getAttribute("data-atlas-kind")).toBe("concept");
    });

    it("renders NotFound for an unknown slug", () => {
        renderAt("/atlas/no-such-page");
        expect(screen.queryByRole("article")).toBeNull();
        expect(document.querySelector("article")).toBeNull();
    });
});
