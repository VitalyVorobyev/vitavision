import { act, fireEvent, render, screen } from "@testing-library/react";
import { lazy, Suspense } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RouteErrorBoundary from "./RouteErrorBoundary";
import { installStaleChunkReload } from "../../lib/staleChunk";

const chunkError = new Error("Failed to fetch dynamically imported module");
const preloadError = () => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));

function renderApp(initial = "/") {
    const Broken = lazy(() => Promise.reject(chunkError));
    return render(
        <MemoryRouter initialEntries={[initial]}>
            <Link to="/broken">Open broken</Link>
            <Link to="/fine">Open fine</Link>
            <RouteErrorBoundary>
                <Suspense fallback="Loading">
                    <Routes>
                        <Route path="/" element={<h1>Start</h1>} />
                        <Route path="/fine" element={<h1>Fine</h1>} />
                        <Route path="/broken" element={<Broken />} />
                    </Routes>
                </Suspense>
            </RouteErrorBoundary>
        </MemoryRouter>,
    );
}

describe("RouteErrorBoundary", () => {
    const logged = vi.fn();

    beforeEach(() => {
        sessionStorage.clear();
        logged.mockClear();
        vi.spyOn(console, "error").mockImplementation(logged);
    });
    afterEach(() => vi.restoreAllMocks());

    it("shows one sentence, Reload and a link home, and logs the error", async () => {
        renderApp();
        fireEvent.click(screen.getByText("Open broken"));

        expect(await screen.findByRole("alert")).toHaveTextContent("This page could not be loaded.");
        expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
        expect(logged).toHaveBeenCalledWith("Page failed:", chunkError, expect.any(String));
    });

    it("clears the error when the location changes", async () => {
        renderApp("/broken");
        await screen.findByRole("alert");

        fireEvent.click(screen.getByText("Open fine"));
        expect(await screen.findByRole("heading", { name: "Fine" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).toBeNull();

        fireEvent.click(screen.getByText("Open broken"));
        await screen.findByRole("alert");
        fireEvent.click(screen.getByRole("link", { name: "Home" }));
        expect(await screen.findByRole("heading", { name: "Start" })).toBeInTheDocument();
    });

    it("shows no error while the page is reloading", async () => {
        const reload = vi.fn();
        const stop = installStaleChunkReload(reload);
        preloadError();
        renderApp("/broken");
        expect(await screen.findByRole("status", { name: "Loading" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).toBeNull();
        expect(reload).toHaveBeenCalledTimes(1);
        stop();
    });

    it("keeps a standing page and offers the reload when one of its parts fails", async () => {
        renderApp();
        act(() => {
            preloadError();
        });
        expect(screen.getByRole("heading", { name: "Start" })).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Part of this page could not be loaded.");
        expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();

        fireEvent.click(screen.getByText("Open fine"));
        await screen.findByRole("heading", { name: "Fine" });
        expect(screen.queryByRole("alert")).toBeNull();
    });
});
