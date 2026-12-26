import { fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import LabPage from "./LabPage";
import LabsIndex from "./LabsIndex";

vi.mock("@clerk/clerk-react", () => ({
    useAuth: () => ({ isLoaded: true, isSignedIn: false }),
    useUser: () => ({ isLoaded: true, user: null }),
}));

const fixtures = vi.hoisted(() => ({
    labs: [
        {
            slug: "native-lab",
            frontmatter: {
                title: "Native lab",
                summary: "Runs in the editor.",
                group: "calibration",
                mode: "native",
                order: 1,
                languages: ["rust", "wasm"],
                links: {
                    repo: "https://github.com/example/native",
                    demo: "https://example.github.io/native/demo/",
                    crates: "https://crates.io/crates/native",
                },
                algorithms: ["chessboard", "charuco"],
                builtOn: ["external-lab"],
                relatedAtlas: ["some-algorithm"],
                relatedPosts: ["a-post"],
                cover: "images/labs/native-lab.webp",
            },
        },
        {
            slug: "external-lab",
            frontmatter: {
                title: "External lab",
                summary: "Links to a book.",
                group: "detection-targets",
                mode: "external",
                order: 1,
                languages: ["typescript"],
                links: { repo: "https://github.com/example/external", docs: "https://example.github.io/external/" },
            },
        },
        {
            slug: "tool-lab",
            frontmatter: {
                title: "Tool lab",
                summary: "Runs on a page of its own.",
                group: "calibration",
                mode: "native",
                order: 2,
                languages: ["rust"],
                links: { repo: "https://github.com/example/tool" },
                tool: "calibrate",
            },
        },
        {
            slug: "draft-lab",
            frontmatter: {
                title: "Draft lab",
                summary: "Not published.",
                group: "tooling",
                mode: "external",
                order: 1,
                languages: ["python"],
                links: { repo: "https://github.com/example/draft", demo: "https://example.github.io/draft/" },
                builtOn: ["native-lab"],
                draft: true,
            },
        },
    ],
}));

vi.mock("../generated/content-index.ts", () => ({
    labPages: fixtures.labs,
    demoPages: [
        {
            slug: "an-explainer",
            frontmatter: {
                title: "An explainer",
                date: "2026-01-01",
                summary: "An interactive figure.",
                tags: ["feature-detection"],
                category: "interactive-figure",
                access: "public",
            },
        },
    ],
    algorithmPages: [{ slug: "some-algorithm", frontmatter: { title: "Some algorithm" } }],
    modelPages: [],
    conceptPages: [],
    blogPosts: [{ slug: "a-post", frontmatter: { title: "A post" } }],
}));

vi.mock("../generated/lab-loaders.ts", () => ({
    labHtmlLoaders: {
        "native-lab": () => Promise.resolve({ html: "<p>Native body.</p>" }),
        "external-lab": () => Promise.resolve({ html: "<p>External body.</p>" }),
        "tool-lab": () => Promise.resolve({ html: "<p>Tool body.</p>" }),
    },
}));

function renderAt(path: string) {
    return render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/labs" element={<LabsIndex />} />
                    <Route path="/labs/:slug" element={<LabPage />} />
                </Routes>
            </MemoryRouter>
        </HelmetProvider>,
    );
}

describe("LabsIndex", () => {
    it("groups labs under their headings in hub order and lists the explainers last", () => {
        renderAt("/labs");
        const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(headings.slice(0, 3)).toEqual(["Detection & targets", "Calibration", "Explainers"]);

        const calibration = screen.getByRole("region", { name: "Calibration" });
        expect(within(calibration).getByRole("link", { name: "Native lab" })).toHaveAttribute(
            "href",
            "/labs/native-lab",
        );
        expect(within(calibration).getAllByText("Runs here")).toHaveLength(2);

        const detection = screen.getByRole("region", { name: "Detection & targets" });
        expect(within(detection).getByText("Docs")).toBeInTheDocument();
        expect(within(detection).getByText("TypeScript")).toBeInTheDocument();
    });

    it("hides draft labs and groups that end up empty", () => {
        renderAt("/labs");
        expect(screen.queryByText("Draft lab")).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Tooling" })).not.toBeInTheDocument();
    });

    it("maps the labs that build on one another, leaving drafts off", () => {
        renderAt("/labs");
        const map = screen.getByRole("navigation", { name: "Library map" });
        const [native] = within(map).getAllByRole("link", { name: "Native lab" });
        expect(native).toHaveAttribute("href", "/labs/native-lab");
        expect(within(map).getAllByRole("link", { name: "External lab" }).length).toBeGreaterThan(0);
        expect(within(map).queryByText("Draft lab")).not.toBeInTheDocument();
    });

    it("emphasises a node on the first tap and leaves the page only on the second", () => {
        renderAt("/labs");
        const map = screen.getByRole("navigation", { name: "Library map" });
        const chip = within(map)
            .getAllByRole("link", { name: "Native lab" })
            .find((link) => link.closest("svg") === null)!;
        fireEvent.pointerDown(chip, { pointerType: "touch" });
        fireEvent.click(chip);
        expect(screen.getByRole("heading", { level: 1, name: "Labs" })).toBeInTheDocument();
        expect(chip).toHaveClass("underline");
        fireEvent.pointerDown(chip, { pointerType: "touch" });
        fireEvent.click(chip);
        expect(screen.queryByRole("heading", { level: 1, name: "Labs" })).not.toBeInTheDocument();
    });

    it("gives a cover a text alternative", () => {
        renderAt("/labs");
        expect(screen.getByAltText(/Native lab running on a sample image/)).toHaveAttribute(
            "src",
            "/content/images/labs/native-lab.webp",
        );
    });
});

describe("LabPage", () => {
    it("deep-links a native lab into the editor once per algorithm, with its sample image and the lab", async () => {
        renderAt("/labs/native-lab");
        expect(await screen.findByText("Native body.")).toBeInTheDocument();

        expect(screen.getByRole("link", { name: "Chessboard in the workbench" })).toHaveAttribute(
            "href",
            "/editor?algo=chessboard&sample=chessboard&lab=native-lab",
        );
        expect(screen.getByRole("link", { name: "ChArUco in the workbench" })).toHaveAttribute(
            "href",
            "/editor?algo=charuco&sample=charuco&lab=native-lab",
        );

        const repo = screen.getByRole("link", { name: /^Repo/ });
        expect(repo).toHaveAttribute("href", "https://github.com/example/native");
        expect(repo).toHaveAttribute("target", "_blank");
        expect(repo).toHaveAttribute("rel", "noopener noreferrer");
        expect(screen.getByRole("link", { name: /^Demo/ })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /^crates\.io/ })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /^PyPI/ })).not.toBeInTheDocument();

        expect(screen.getByRole("link", { name: "Some algorithm" })).toHaveAttribute("href", "/atlas/some-algorithm");
        expect(screen.getByRole("link", { name: "A post" })).toHaveAttribute("href", "/blog/a-post");
        expect(screen.getByRole("heading", { name: "Built on" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "External lab" })).toHaveAttribute("href", "/labs/external-lab");
        expect(screen.queryByRole("heading", { name: "Used by" })).not.toBeInTheDocument();
    });

    it("links a lab that has its own page on this site to that page", async () => {
        renderAt("/labs/tool-lab");
        expect(await screen.findByText("Tool body.")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Calibrate a camera" })).toHaveAttribute("href", "/tools/calibrate");
        expect(screen.queryByRole("link", { name: /workbench/ })).not.toBeInTheDocument();
    });

    it("offers an external lab's book as its primary action and no editor link", async () => {
        renderAt("/labs/external-lab");
        expect(await screen.findByText("External body.")).toBeInTheDocument();

        const book = screen.getByRole("link", { name: /^Read the book/ });
        expect(book).toHaveAttribute("href", "https://example.github.io/external/");
        expect(book).toHaveAttribute("target", "_blank");
        expect(screen.queryByRole("link", { name: /workbench/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "In the Atlas" })).not.toBeInTheDocument();
        // The draft lab built on native-lab stays hidden; native-lab is built on this one.
        expect(screen.getByRole("link", { name: "Native lab" })).toHaveAttribute("href", "/labs/native-lab");
        expect(screen.queryByRole("heading", { name: "Built on" })).not.toBeInTheDocument();
    });

    it("renders the not-found state for an unknown or draft lab", () => {
        const { unmount } = renderAt("/labs/missing");
        expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
        unmount();
        renderAt("/labs/draft-lab");
        expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
    });
});
