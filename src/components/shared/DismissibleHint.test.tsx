import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import DismissibleHint from "./DismissibleHint";

const hint = (id: string) => (
    <DismissibleHint id={id} title="Title">
        Text
    </DismissibleHint>
);
const closeButton = () => screen.getByRole("button", { name: "Close hint: Title" });

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
});

describe("DismissibleHint", () => {
    it("closes, and remembers it under its own id", () => {
        render(hint("a"));
        fireEvent.click(closeButton());
        expect(screen.queryByText("Text")).toBeNull();
        expect(window.localStorage.getItem("vitavision:hint-closed:a")).not.toBeNull();
        render(hint("b"));
        expect(screen.getByText("Text")).toBeTruthy();
    });

    it("stays away when an earlier visit closed it", () => {
        window.localStorage.setItem("vitavision:hint-closed:c", "1");
        render(hint("c"));
        expect(screen.queryByText("Text")).toBeNull();
    });

    it("still closes when the browser refuses storage", () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("denied");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("denied");
        });
        render(hint("d"));
        fireEvent.click(closeButton());
        expect(screen.queryByText("Text")).toBeNull();
    });

    it("renders nothing on the server", () => {
        expect(renderToString(hint("e"))).toBe("");
    });
});
