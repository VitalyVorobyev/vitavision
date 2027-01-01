import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftUrl, DRAFTS_URL, fetchPrivate } from "./privateDrafts.ts";

const json = (data: unknown) =>
    new Response(JSON.stringify(data), { headers: { "content-type": "application/json; charset=utf-8" } });
const html = (status: number) =>
    new Response("<!doctype html><title>VitaVision</title>", { status, headers: { "content-type": "text/html" } });
/** What `fetch` gives for a redirect under `redirect: "manual"`; the constructor cannot make one. */
const opaqueRedirect = () => ({ type: "opaqueredirect", status: 0, ok: false, headers: new Headers() }) as Response;

describe("fetchPrivate", () => {
    const fetchMock = vi.fn<typeof fetch>();
    const reload = vi.fn();

    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
        fetchMock.mockReset();
        reload.mockReset();
        vi.stubGlobal("fetch", fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it("returns the data and does not follow redirects by itself", async () => {
        fetchMock.mockResolvedValue(json([{ slug: "a" }]));
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "ok", data: [{ slug: "a" }] });
        expect(fetchMock).toHaveBeenCalledWith(DRAFTS_URL, { redirect: "manual" });
        expect(reload).not.toHaveBeenCalled();
    });

    it.each([404, 200])("takes an HTML body with status %i for a missing file", async (status) => {
        fetchMock.mockResolvedValue(html(status));
        expect(await fetchPrivate(draftUrl("gone"), reload)).toEqual({ status: "not-found" });
    });

    it("reports a server error, broken JSON and a network error as failed", async () => {
        fetchMock.mockResolvedValueOnce(html(500));
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "failed" });
        fetchMock.mockResolvedValueOnce(new Response("{", { headers: { "content-type": "application/json" } }));
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "failed" });
        fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "failed" });
        expect(reload).not.toHaveBeenCalled();
    });

    it("reloads once for an expired session, then fails instead of looping", async () => {
        fetchMock.mockImplementation(() => Promise.resolve(opaqueRedirect()));
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "loading" });
        expect(reload).toHaveBeenCalledTimes(1);

        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "failed" });
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it("reloads again when a later session expires", async () => {
        fetchMock.mockResolvedValueOnce(opaqueRedirect());
        await fetchPrivate(DRAFTS_URL, reload);
        fetchMock.mockResolvedValueOnce(json([]));
        await fetchPrivate(DRAFTS_URL, reload);
        fetchMock.mockResolvedValueOnce(opaqueRedirect());
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "loading" });
        expect(reload).toHaveBeenCalledTimes(2);
    });

    it("does not reload when the reload cannot be recorded", async () => {
        vi.stubGlobal("sessionStorage", {
            getItem: () => {
                throw new DOMException("denied", "SecurityError");
            },
        });
        fetchMock.mockResolvedValue(opaqueRedirect());
        expect(await fetchPrivate(DRAFTS_URL, reload)).toEqual({ status: "failed" });
        expect(reload).not.toHaveBeenCalled();
    });
});
