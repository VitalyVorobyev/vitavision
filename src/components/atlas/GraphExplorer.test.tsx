import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { beforeAll, describe, expect, it, vi } from "vitest";
import GraphExplorer from "./GraphExplorer";

beforeAll(() => {
    // jsdom implements neither; the pan/zoom viewport (useViewport) needs both.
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

function renderExplorer(focusSlug: string, url = "/atlas?view=graph") {
    return render(
        <MemoryRouter initialEntries={[url]}>
            <TooltipProvider>
                <GraphExplorer focusSlug={focusSlug} />
            </TooltipProvider>
        </MemoryRouter>,
    );
}

describe("GraphExplorer (desktop canvas)", () => {
    it("renders the focused entry as the center card", () => {
        renderExplorer("fpn");
        expect(screen.getByRole("link", { name: "Open Feature Pyramid Network (FPN)" })).toBeInTheDocument();
    });

    it("recenters on a neighbor card click, then returns via Ctrl+[", () => {
        renderExplorer("fpn");

        // "fpn" feeds_into "mask-rcnn" — its neighbor card sits on the east lane.
        const neighbor = screen.getByRole("button", { name: /Mask R-CNN/ });
        fireEvent.click(neighbor);

        expect(screen.getByRole("link", { name: "Open Mask R-CNN" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open Feature Pyramid Network (FPN)" })).toBeNull();

        fireEvent.keyDown(window, { key: "[", ctrlKey: true });

        expect(screen.getByRole("link", { name: "Open Feature Pyramid Network (FPN)" })).toBeInTheDocument();
    });

    it("names the relation, its confidence and its caution while a neighbour is picked out", () => {
        renderExplorer("orb-slam");
        fireEvent.focus(screen.getByRole("button", { name: /^PTAM/ }));
        const panel = within(screen.getByRole("complementary"));
        expect(panel.getByText("generalises")).toBeInTheDocument();
        expect(panel.getByText(/Medium confidence\./)).toBeInTheDocument();
        expect(panel.getByText(/Adds loop closing/)).toBeInTheDocument();
    });

    it("drops the neighbours whose only relations are switched off", () => {
        renderExplorer("orb-slam", "/atlas?view=graph&hide=compared_with");
        expect(screen.queryByRole("button", { name: /^LSD-SLAM/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("switch", { name: "Compared with" }));
        expect(screen.getByRole("button", { name: /^LSD-SLAM/ })).toBeInTheDocument();
    });
});
