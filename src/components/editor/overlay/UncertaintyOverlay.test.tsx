import { render } from "@testing-library/react";
import type { EllipseSetItem } from "@vitavision/stage2d";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hasCovariance } from "../../../store/editor/features";
import type { Feature } from "../../../store/editor/useEditorStore";
import UncertaintyOverlay, { UNCERTAINTY_SCALE } from "./UncertaintyOverlay";

const drawn = vi.hoisted(() => vi.fn());
vi.mock("@vitavision/stage2d", () => ({
    EllipseSet: (props: { items: EllipseSetItem[] }) => {
        drawn(props.items);
        return null;
    },
}));

const covariance = { xx: 0.04, xy: 0, yy: 0.01 };
const base = { source: "algorithm", x: 10, y: 20 } as const;
const FEATURES: Feature[] = [
    { ...base, id: "board", type: "point", covariance },
    { ...base, id: "puzzle", type: "labeled_point", score: 1, gridIndex: { i: 0, j: 0 }, masterId: 1, covariance },
    {
        ...base,
        id: "chess",
        type: "directed_point",
        score: 1,
        axes: [
            { dx: 1, dy: 0 },
            { dx: 0, dy: 1 },
        ],
        covariance,
    },
    { ...base, id: "without", type: "point" },
    { ...base, id: "circle", type: "circle", radius: 3 },
];

describe("UncertaintyOverlay", () => {
    beforeEach(() => drawn.mockClear());

    it("draws the magnified ellipse of every corner that carries a covariance, whatever its type", () => {
        render(<UncertaintyOverlay corners={FEATURES.filter(hasCovariance)} />);
        const items = drawn.mock.calls[0]![0] as EllipseSetItem[];
        expect(items.map((item) => item.id)).toEqual(["board", "puzzle", "chess"]);
        for (const item of items) {
            expect(item).toMatchObject({ x: 10, y: 20, angle: 0 });
            expect(item.rx).toBeCloseTo(0.2 * UNCERTAINTY_SCALE);
            expect(item.ry).toBeCloseTo(0.1 * UNCERTAINTY_SCALE);
        }
    });

    it("draws nothing without a covariance", () => {
        render(<UncertaintyOverlay corners={[]} />);
        expect(drawn).not.toHaveBeenCalled();
    });
});
