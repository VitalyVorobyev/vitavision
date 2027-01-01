import { createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "../../../lib/atlas/atlasFamilies";
import FamilyMap from "./FamilyMap";

const map = atlasFamilyMap();

function Url() {
    const { pathname, search } = useLocation();
    return <output>{pathname + search}</output>;
}

function renderMap(wide: boolean, url = "/atlas?view=graph") {
    return render(
        <MemoryRouter initialEntries={[url]}>
            <FamilyMap wide={wide} />
            <Url />
        </MemoryRouter>,
    );
}
const family = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name}, \\d+ pages`) });
const url = () => screen.getByRole("status").textContent;

/** A press and its click, as a browser sends them for `pointerType`; whether the click went through. */
function press(el: Element, pointerType: string): boolean {
    // jsdom has no PointerEvent, so the type is put on the event by hand.
    const down = createEvent.pointerDown(el);
    Object.defineProperty(down, "pointerType", { value: pointerType });
    fireEvent(el, down);
    return fireEvent.click(el, { detail: 1 });
}

describe("FamilyMap, wide", () => {
    it("draws every family with its page counts, linked to its view", () => {
        renderMap(true);
        for (const { id, label, total } of map.data.families) {
            const link = screen.getByRole("link", { name: new RegExp(`^${label}, ${total} pages: `) });
            expect(link).toHaveAttribute("href", `/atlas?view=graph&family=${id}`);
        }
    });

    it("picks out the focused family with its neighbours and says its name and counts", () => {
        renderMap(true);
        fireEvent.focus(family("SLAM and structure from motion"));
        const near = map.neighbours("slam-and-sfm");
        for (const { id, label } of map.data.families) {
            const status = id === "slam-and-sfm" ? "active" : near.has(id) ? "near" : "off";
            expect(family(label)).toHaveAttribute("data-status", status);
        }
        const total = map.data.families.find((f) => f.id === "slam-and-sfm")?.total;
        expect(screen.getByText(new RegExp(`^${total} pages · `))).toBeInTheDocument();
        fireEvent.blur(family("SLAM and structure from motion"));
        expect(family("Depth")).toHaveAttribute("data-status", "idle");
    });

    it("opens a family on the second tap: the first one picks it out", () => {
        renderMap(true);
        expect(press(family("Depth"), "touch")).toBe(false);
        expect(family("Depth")).toHaveAttribute("data-status", "active");
        expect(url()).toBe("/atlas?view=graph");
        press(family("Depth"), "touch");
        expect(url()).toBe("/atlas?view=graph&family=depth");
    });

    it("opens a family on one mouse click", () => {
        renderMap(true);
        press(family("Depth"), "mouse");
        expect(url()).toBe("/atlas?view=graph&family=depth");
    });

    it("picks out the domain of `?domain=` and ignores an unknown one", () => {
        const { unmount } = renderMap(true, "/atlas?view=graph&domain=calibration");
        expect(family("Camera models")).toHaveAttribute("data-status", "near");
        expect(family("Depth")).toHaveAttribute("data-status", "off");
        fireEvent.click(screen.getByRole("link", { name: "All domains" }));
        expect(url()).toBe("/atlas?view=graph");
        unmount();
        renderMap(true, "/atlas?view=graph&domain=nope");
        expect(family("Depth")).toHaveAttribute("data-status", "idle");
    });
});

describe("FamilyMap, narrow", () => {
    it("lists the families under their domain", () => {
        renderMap(false);
        const nav = within(screen.getByRole("navigation", { name: "Families" }));
        expect(nav.getByRole("heading", { name: "Calibration" })).toBeInTheDocument();
        expect(nav.getAllByRole("link", { name: /\d+ pages$/ })).toHaveLength(map.data.families.length);
    });
});
