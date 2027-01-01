import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "../../../lib/atlas/atlasFamilies";
import FamilyView from "./FamilyView";

const view = atlasFamilyMap().view("slam-and-sfm")!;

function Url() {
    return <div data-testid="url">{useLocation().search}</div>;
}

function renderView(wide: boolean, query = "", familyId = "slam-and-sfm") {
    return render(
        <MemoryRouter initialEntries={[`/atlas?view=graph&family=${familyId}${query}`]}>
            <TooltipProvider>
                <FamilyView familyId={familyId} wide={wide} />
            </TooltipProvider>
            <Url />
        </MemoryRouter>,
    );
}
const url = () => screen.getByTestId("url").textContent;
const chart = () => within(screen.getByRole("group", { name: "SLAM and structure from motion by year" }));
const told = () => within(screen.getByRole("list", { name: "Relations between the pages" })).getAllByRole("listitem");

describe("FamilyView, wide", () => {
    it("has a box for every page, a sentence for every edge and the linked families", () => {
        renderView(true);
        expect(screen.getByRole("heading", { name: "SLAM and structure from motion" })).toBeInTheDocument();
        expect(chart().getAllByRole("button")).toHaveLength(view.nodes.length);
        expect(told()).toHaveLength(view.edges.length);
        expect(told().map((li) => li.textContent)).toContain("ORB-SLAM is extended by ORB-SLAM2");
        const linked = within(screen.getByRole("region", { name: "Links to other families" }));
        expect(linked.getByRole("link", { name: "Camera pose" })).toHaveAttribute(
            "href",
            "/atlas?view=graph&family=camera-pose",
        );
    });

    it("selects a page into the URL, with its relations and the ways on", () => {
        renderView(true);
        fireEvent.click(chart().getByRole("button", { name: /^ORB-SLAM, / }));
        expect(url()).toBe("?view=graph&family=slam-and-sfm&select=orb-slam");
        const panel = within(screen.getByRole("complementary", { name: "Selected page" }));
        expect(panel.getByRole("link", { name: "Open page" })).toHaveAttribute("href", "/atlas/orb-slam");
        expect(panel.getByRole("link", { name: "Neighbours" })).toHaveAttribute(
            "href",
            "/atlas?view=graph&focus=orb-slam",
        );
        expect(panel.getByText(/Adds loop closing/)).toBeInTheDocument();
        expect(chart().getByRole("button", { name: /^ORB-SLAM2, / })).toHaveAttribute("data-status", "near");
        expect(chart().getByRole("button", { name: /^KinectFusion, / })).toHaveAttribute("data-status", "off");

        fireEvent.click(panel.getByRole("button", { name: "Close" }));
        expect(url()).toBe("?view=graph&family=slam-and-sfm");
    });

    it("switches an edge type off and on again through the URL", () => {
        renderView(true);
        const toggle = () => fireEvent.click(screen.getByRole("switch", { name: "Prerequisite" }));
        toggle();
        expect(url()).toBe("?view=graph&family=slam-and-sfm&hide=prerequisite");
        expect(told()).toHaveLength(view.edges.filter((e) => e.type !== "prerequisite").length);
        toggle();
        expect(told()).toHaveLength(view.edges.length);
    });

    it("says that there is no such family", () => {
        renderView(true, "", "nope");
        expect(screen.getByText("No family “nope”.")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Map" })).toHaveAttribute("href", "/atlas?view=graph");
    });
});

describe("FamilyView, narrow", () => {
    it("lists the pages by year, each edge told once", () => {
        renderView(false);
        const list = within(screen.getByRole("list", { name: "Pages by year" }));
        expect(list.getByText("Foundations")).toBeInTheDocument();
        expect(list.getByText("2007")).toBeInTheDocument();
        expect(list.getAllByRole("link", { name: /^Neighbours of / })).toHaveLength(view.nodes.length);
        const phrases = list.getAllByText(/^(is |has |extends|generalises|feeds into)/);
        expect(phrases).toHaveLength(view.edges.length);
    });
});
