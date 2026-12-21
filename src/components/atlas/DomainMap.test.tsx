import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { describe, expect, it } from "vitest";
import DomainMap from "./DomainMap";

function Location() {
    const location = useLocation();
    return <output data-testid="location">{location.pathname + location.search}</output>;
}

function renderMap(url: string, wide: boolean) {
    return render(
        <MemoryRouter initialEntries={[url]}>
            <TooltipProvider>
                <Routes>
                    <Route
                        path="/atlas"
                        element={
                            <>
                                <DomainMap wide={wide} />
                                <Location />
                            </>
                        }
                    />
                </Routes>
            </TooltipProvider>
        </MemoryRouter>,
    );
}

const location = () => screen.getByTestId("location").textContent;

describe("DomainMap", () => {
    it("draws one named cluster per domain on wide screens", () => {
        const { container } = renderMap("/atlas?view=graph", true);
        const names = [...container.querySelectorAll("svg a")].map((a) => a.getAttribute("aria-label"));
        expect(names).toHaveLength(12);
        expect(names).toContainEqual(expect.stringMatching(/^Geometry, \d+ pages$/));
    });

    it("selects a domain into the URL and lists its pages by kind, each opening the focused graph", () => {
        const { container } = renderMap("/atlas?view=graph", true);
        fireEvent.click(container.querySelector('svg a[aria-label^="Depth,"]')!);
        expect(location()).toBe("/atlas?view=graph&domain=depth");
        const panel = container.querySelector<HTMLElement>("aside")!;
        expect(within(panel).getByRole("heading", { level: 2, name: "Depth" })).toBeInTheDocument();
        expect(within(panel).getByRole("link", { name: "KinectFusion" })).toHaveAttribute(
            "href",
            "/atlas?view=graph&focus=kinectfusion",
        );
        // A second click on the selected cluster clears it.
        fireEvent.click(container.querySelector('svg a[aria-label^="Depth,"]')!);
        expect(location()).toBe("/atlas?view=graph");
    });

    it("on narrow screens opens the selected domain's pages under it, from the URL", () => {
        renderMap("/atlas?view=graph&domain=depth", false);
        expect(screen.getByRole("link", { name: /^Depth, \d+ pages$/ })).toHaveAttribute("aria-current", "true");
        expect(screen.getByRole("link", { name: "MiDaS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Zhang's Planar Camera Calibration" })).toBeNull();
    });
});
