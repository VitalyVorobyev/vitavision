import { describe, expect, it } from "vitest";
import { directed, formatOrder, orderOf, parseOrder } from "./tableOrder.ts";

describe("parseOrder / formatOrder", () => {
    const keys = ["name", "pages"] as const;

    it("round-trips a valid order", () => {
        const order = parseOrder("pages:desc", keys);
        expect(order).toEqual({ key: "pages", direction: "descending" });
        expect(formatOrder(order)).toBe("pages:desc");
        expect(formatOrder(parseOrder("name:asc", keys))).toBe("name:asc");
    });

    it("rejects empty, malformed and unknown-key values", () => {
        expect(parseOrder(null, keys)).toBeNull();
        expect(parseOrder("", keys)).toBeNull();
        expect(parseOrder("pages", keys)).toBeNull();
        expect(parseOrder("pages:up", keys)).toBeNull();
        expect(parseOrder("year:asc", keys)).toBeNull();
        expect(formatOrder(null)).toBe("");
    });

    it("leaves the default order out of the URL", () => {
        const fallback = { key: "pages", direction: "descending" } as const;
        expect(formatOrder({ key: "pages", direction: "descending" }, fallback)).toBe("");
        expect(formatOrder({ key: "pages", direction: "ascending" }, fallback)).toBe("pages:asc");
        expect(formatOrder({ key: "name", direction: "descending" }, fallback)).toBe("name:desc");
    });
});

describe("directed", () => {
    it("reverses the comparator for descending", () => {
        const cmp = (a: number, b: number) => a - b;
        expect([3, 1, 2].sort(directed(cmp, "ascending"))).toEqual([1, 2, 3]);
        expect([3, 1, 2].sort(directed(cmp, "descending"))).toEqual([3, 2, 1]);
    });
});

describe("orderOf", () => {
    it("narrows a header sort to the known keys", () => {
        const keys = ["name", "pages"] as const;
        expect(orderOf({ key: "pages", direction: "descending" }, keys)).toEqual({
            key: "pages",
            direction: "descending",
        });
        expect(orderOf({ key: "year", direction: "ascending" }, keys)).toBeNull();
        expect(orderOf(null, keys)).toBeNull();
    });
});
