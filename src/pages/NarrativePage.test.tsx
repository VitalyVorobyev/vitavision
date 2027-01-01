import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { beforeAll, describe, expect, it, vi } from "vitest";
import NarrativePage from "./NarrativePage";

vi.mock("../generated/content-index.ts", async () => {
    const { entry } = await import("../test/fixtures/exampleNarrative.ts");
    return { narrativePages: [entry] };
});

vi.mock("../generated/narrative-loaders.ts", () => ({
    narrativeLoaders: { "example-draft": () => import("../test/fixtures/exampleNarrative.ts") },
}));

beforeAll(() => {
    // The map is arranged for the size of its frame, and jsdom has no layout.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(840);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(700);
    // jsdom implements neither; the canvas viewport needs both.
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("min-width: 1024px"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
});

function renderAt(url: string) {
    return render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[url]}>
                <TooltipProvider>
                    <Routes>
                        <Route path="/atlas/narratives/:slug" element={<NarrativePage />} />
                    </Routes>
                </TooltipProvider>
            </MemoryRouter>
        </HelmetProvider>,
    );
}

describe("NarrativePage", () => {
    it("renders the header, the constellation, and the full essay", async () => {
        renderAt("/atlas/narratives/example-draft");

        expect(screen.getByRole("heading", { name: /Example Narrative \(draft fixture\)/ })).toBeInTheDocument();
        expect(screen.getByText("5 stops · 2 chapters")).toBeInTheDocument();

        // Node chips come from the async narrative module.
        expect(await screen.findByRole("button", { name: /ViT/ })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /ChESS corner detection/ })).toBeInTheDocument();

        // Walkthrough starts collapsed; the full essay renders below the canvas.
        expect(screen.getByRole("button", { name: "Start the walkthrough" })).toBeInTheDocument();
        expect(screen.getByText(/minimal draft fixture for the narrative content kind/i)).toBeInTheDocument();
    });

    it("shows the step's chapter and dims unfocused nodes when ?step= is set", async () => {
        renderAt("/atlas/narratives/example-draft?step=2");

        expect(await screen.findByText("Step 2/2")).toBeInTheDocument();
        // The step's chapter slice is repeated in the rail alongside the full essay below.
        expect(screen.getAllByText(/DINOv2 keeps the ViT backbone/)).toHaveLength(2);

        // `attn` is not in step 2's focus, so its chip is dimmed.
        const chip = (id: string) => document.querySelector<HTMLElement>(`[data-narrative-node="${id}"]`);
        expect(chip("attn")?.style.opacity).toBe("0.26");
        expect(chip("vit-node")?.style.opacity).toBe("1");
    });

    it("opens the inspector for the node named in ?node=", async () => {
        renderAt("/atlas/narratives/example-draft?node=chess-paper");

        expect(await screen.findByRole("link", { name: /Read the paper/ })).toBeInTheDocument();
        expect(screen.getByText("S. Bennett & J. Lasenby")).toBeInTheDocument();
    });

    it("renders NotFound for an unknown slug", () => {
        renderAt("/atlas/narratives/does-not-exist");
        expect(screen.queryByText(/Example Narrative/)).toBeNull();
    });

    it("renders the question chip with the '?' glyph and opens the inspector with no link", async () => {
        renderAt("/atlas/narratives/example-draft?node=open-question");

        const chip = await screen.findByRole("button", {
            name: /Does patch-level pretraining still need a convolutional prior\?/,
        });
        expect(chip).toBeInTheDocument();

        // Inspector shows the "Question" kind label, the takeaway, and NO link/button.
        expect(await screen.findByText("Question")).toBeInTheDocument();
        expect(screen.getByText(/DINOv2 suggests no, but the picture is not fully settled/)).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Open page/ })).toBeNull();
        expect(screen.queryByRole("link", { name: /Read the paper/ })).toBeNull();
    });

    it("shows the step's claim as a lede in the rail", async () => {
        renderAt("/atlas/narratives/example-draft?step=1");

        expect(await screen.findByText("Step 1/2")).toBeInTheDocument();
        expect(screen.getByText(/Attention was already the general mechanism/)).toBeInTheDocument();
    });

    it("hides the not-yet-revealed question node in reveal mode at step 1", async () => {
        renderAt("/atlas/narratives/example-draft?step=1");

        await screen.findByText("Step 1/2");
        const chip = document.querySelector<HTMLElement>('[data-narrative-node="open-question"]');
        expect(chip?.style.opacity).toBe("0");
    });

    it("reveals the question node once step 2 first focuses it", async () => {
        renderAt("/atlas/narratives/example-draft?step=2");

        await screen.findByText("Step 2/2");
        const chip = document.querySelector<HTMLElement>('[data-narrative-node="open-question"]');
        expect(chip?.style.opacity).toBe("1");
    });
});
