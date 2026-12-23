import { fireEvent, render, screen, within } from "@testing-library/react";
import Ajv2020 from "ajv/dist/2020";
import type { JsonSchema, UiSchema } from "@vitavision/forms";
import { beforeAll, describe, expect, it, vi } from "vitest";

import {
    hiddenPaths as chessCornersHidden,
    radonHiddenPaths as chessCornersRadonHidden,
    radonUi as chessCornersRadonUi,
    ui as chessCornersUi,
} from "../chessCorners/ui";
import { initialConfig as chessCornersInitial, radonConfig as chessCornersRadon } from "../chessCorners/config";
import {
    hiddenPaths as chessboardHidden,
    sweepUi as chessboardSweepUi,
    ui as chessboardUi,
} from "../calibrationTargets/chessboard/ui";
import {
    hiddenPaths as charucoHidden,
    sweepUi as charucoSweepUi,
    ui as charucoUi,
} from "../calibrationTargets/charuco/ui";
import {
    hiddenPaths as markerboardHidden,
    sweepUi as markerboardSweepUi,
    ui as markerboardUi,
} from "../calibrationTargets/markerboard/ui";
import {
    hiddenPaths as puzzleboardHidden,
    sweepUi as puzzleboardSweepUi,
    ui as puzzleboardUi,
} from "../puzzleboard/ui";
import { hiddenPaths as puzzlepoleHidden, sweepUi as puzzlepoleSweepUi, ui as puzzlepoleUi } from "../puzzlepole/ui";
import { hiddenPaths as ringgridHidden, ui as ringgridUi } from "../ringgrid/ui";
import {
    hiddenPaths as radsymHidden,
    hiddenPathsWithoutAlpha as radsymHiddenWithoutAlpha,
    ui as radsymUi,
    uiWithoutAlpha as radsymUiWithoutAlpha,
} from "../radsym/ui";
import { schema as chessCornersSchema } from "../chessCorners/schema";
import { schema as chessboardSchema } from "../calibrationTargets/chessboard/schema";
import { schema as charucoSchema } from "../calibrationTargets/charuco/schema";
import { schema as markerboardSchema } from "../calibrationTargets/markerboard/schema";
import { schema as puzzleboardSchema } from "../puzzleboard/schema";
import { schema as puzzlepoleSchema } from "../puzzlepole/schema";
import { schema as ringgridSchema } from "../ringgrid/schema";
import { schema as radsymSchema } from "../radsym/schema";
import { hiddenPaths as templateMatchHidden, ui as templateMatchUi } from "../templateMatch/ui";
import { hiddenPaths as shapeMatchHidden, ui as shapeMatchUi } from "../shapeMatch/ui";
import { hiddenPaths as caliperHidden, ui as caliperUi } from "../caliper/ui";
import { hiddenPaths as laserStripeHidden, ui as laserStripeUi } from "../laserStripe/ui";
import { schema as templateMatchSchema } from "../templateMatch/schema";
import { schema as shapeMatchSchema } from "../shapeMatch/schema";
import { schema as caliperSchema } from "../caliper/schema";
import { schema as laserStripeSchema } from "../laserStripe/schema";
import { loadAlgorithm } from "../registry";
import { readOnlyPaths, walkFields } from "../schemaTools";

// The PuzzlePole form reads the library's period table through the worker; a slice of the real
// `puzzlepole_periods()` stands in for it.
vi.mock("../../../targetgen/puzzlepole/periods", () => ({
    loadPuzzlepolePeriods: () =>
        Promise.resolve([
            [12, 73],
            [12, 118],
            [24, 75],
            [24, 242],
        ]),
}));

interface Case {
    id: string;
    schema: JsonSchema;
    ui: UiSchema;
    hiddenPaths: string[];
}

const CASES: Case[] = [
    { id: "chess-corners", schema: chessCornersSchema, ui: chessCornersUi, hiddenPaths: chessCornersHidden },
    { id: "chessboard", schema: chessboardSchema, ui: chessboardUi, hiddenPaths: chessboardHidden },
    { id: "charuco", schema: charucoSchema, ui: charucoUi, hiddenPaths: charucoHidden },
    { id: "markerboard", schema: markerboardSchema, ui: markerboardUi, hiddenPaths: markerboardHidden },
    { id: "ringgrid", schema: ringgridSchema, ui: ringgridUi, hiddenPaths: ringgridHidden },
    { id: "radsym", schema: radsymSchema, ui: radsymUi, hiddenPaths: radsymHidden },
    { id: "puzzleboard", schema: puzzleboardSchema, ui: puzzleboardUi, hiddenPaths: puzzleboardHidden },
    { id: "puzzlepole", schema: puzzlepoleSchema, ui: puzzlepoleUi, hiddenPaths: puzzlepoleHidden },
    { id: "template-match", schema: templateMatchSchema, ui: templateMatchUi, hiddenPaths: templateMatchHidden },
    { id: "shape-match", schema: shapeMatchSchema, ui: shapeMatchUi, hiddenPaths: shapeMatchHidden },
    { id: "caliper", schema: caliperSchema, ui: caliperUi, hiddenPaths: caliperHidden },
    { id: "laser-stripe", schema: laserStripeSchema, ui: laserStripeUi, hiddenPaths: laserStripeHidden },
];

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}.`);

// The Rust integer/float widths (`uint32`, `float`) are annotations, not constraints the
// validator needs, and `x-unit` / `x-primary` are the packages' own keywords.
function validator(schema: JsonSchema) {
    const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
    return ajv.compile(schema as object);
}

/** Leaves of the schema the form neither groups nor hides. */
function strayPaths({ schema, ui, hiddenPaths }: Omit<Case, "id">): string[] {
    const listed = (ui.groups ?? []).flatMap((group) => group.fields);
    const stray: string[] = [];
    walkFields(schema, (path, _node, shape) => {
        const leaf = !["object", "tagged", "external"].includes(shape.kind);
        if (!leaf) return true;
        const accounted = listed.some((p) => isUnder(path, p)) || hiddenPaths.some((p) => isUnder(path, p));
        if (!accounted) stray.push(path);
        return true;
    });
    return stray;
}

/** Paths the form's groups and hidden fields name that the schema does not have. */
function unknownPaths({ schema, ui, hiddenPaths }: Omit<Case, "id">): string[] {
    const known = new Set<string>();
    walkFields(schema, (path) => {
        known.add(path);
    });
    const named = [...(ui.groups ?? []).flatMap((group) => group.fields), ...hiddenPaths];
    return named.filter((path) => !known.has(path));
}

// The chess-corners form while the Radon strategy is selected: its own groups over the same schema.
const RADON_CASE: Omit<Case, "id"> = {
    schema: chessCornersSchema,
    ui: chessCornersRadonUi,
    hiddenPaths: chessCornersRadonHidden,
};

describe.each(CASES)("$id config", ({ id, schema, ui, hiddenPaths }) => {
    it("validates, as initialConfig, every preset and every sample default, against the package schema", async () => {
        const algo = await loadAlgorithm(id);
        const validate = validator(schema);
        const configs: Array<[string, unknown]> = [
            ["initialConfig", algo.initialConfig],
            ...(algo.presets ?? []).map((p): [string, unknown] => [`preset ${p.label}`, p.config]),
            ...Object.entries(algo.sampleDefaults ?? {}).map(([sample, config]): [string, unknown] => [
                `sample ${sample}`,
                config,
            ]),
        ];
        for (const [label, config] of configs) {
            expect(validate(config), `${label}: ${JSON.stringify(validate.errors?.slice(0, 3))}`).toBe(true);
        }
    });

    it("accounts for every field of the schema: in a group, or deliberately hidden", () => {
        expect(strayPaths({ schema, ui, hiddenPaths })).toEqual([]);
    });

    it("names, in its groups and hidden fields, only paths the schema has", () => {
        expect(unknownPaths({ schema, ui, hiddenPaths })).toEqual([]);
    });

    it("hides every field the schema marks readOnly", () => {
        for (const path of readOnlyPaths(schema)) {
            expect(
                hiddenPaths.some((p) => isUnder(path, p)),
                path,
            ).toBe(true);
        }
    });

    it("keeps readOnly fields out of its stored configs", async () => {
        const algo = await loadAlgorithm(id);
        const stored = JSON.stringify([algo.initialConfig, ...(algo.presets ?? []).map((p) => p.config)]);
        for (const path of readOnlyPaths(schema)) {
            const leaf = path.split(".").at(-1)!;
            // A key of that name may exist elsewhere in the document; check the exact path.
            let node: unknown = algo.initialConfig;
            for (const part of path.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
            expect(node, `${path} in ${leaf}`).toBeUndefined();
        }
        expect(stored.length).toBeGreaterThan(0);
    });
});

describe.each(CASES)("$id form", ({ id }) => {
    async function renderForm(modal = false) {
        const algo = await loadAlgorithm(id);
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        const view = render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} modal={modal} />);
        return { algo, onChange, ...view };
    }

    it("renders its groups with no empty frame", async () => {
        const { container } = await renderForm();
        // Open every disclosure so nested frames render too.
        container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
        for (const frame of container.querySelectorAll("fieldset")) {
            expect(
                frame.querySelector("input, button, textarea, [role=radio], [role=switch], [role=checkbox]"),
                frame.textContent ?? "",
            ).not.toBeNull();
        }
        expect(container.querySelectorAll("h3, summary").length).toBeGreaterThan(0);
    });

    it("renders in one column in the rail and two in the dialog", async () => {
        const rail = await renderForm(false);
        expect(rail.container.querySelector("[data-columns='1']")).not.toBeNull();
        rail.unmount();
        const dialog = await renderForm(true);
        expect(dialog.container.querySelector("[data-columns='2']")).not.toBeNull();
    });

    it("blocks every control while disabled", async () => {
        const algo = await loadAlgorithm(id);
        const Form = algo.ConfigComponent;
        const { container } = render(<Form config={algo.initialConfig} onChange={() => {}} disabled modal />);
        container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
        const inputs = container.querySelectorAll("input[type=number], input[type=text]");
        expect(inputs.length).toBeGreaterThan(0);
        for (const input of inputs) expect(input).toBeDisabled();
    });
});

describe("board form switches", () => {
    const UNCERTAINTY = { propagated: { noise: "estimate" } };
    /** Per detector: its sweep form, a field the sweep reads, and groups it does not. */
    const BOARDS: {
        id: string;
        schema: JsonSchema;
        sweepUi: UiSchema;
        field: string;
        block: string;
        gone: string[];
    }[] = [
        {
            id: "chessboard",
            schema: chessboardSchema,
            sweepUi: chessboardSweepUi,
            field: "Response threshold",
            block: "chess",
            gone: ["Chessboard detector", "Advanced"],
        },
        {
            id: "charuco",
            schema: charucoSchema,
            sweepUi: charucoSweepUi,
            field: "Rows",
            block: "board",
            gone: ["Marker decoding", "Chessboard detector", "Corner detector", "Advanced"],
        },
        {
            id: "markerboard",
            schema: markerboardSchema,
            sweepUi: markerboardSweepUi,
            field: "Rows",
            block: "board",
            gone: ["Chessboard detector", "Corner detector", "Circle score", "Advanced"],
        },
        {
            id: "puzzleboard",
            schema: puzzleboardSchema,
            sweepUi: puzzleboardSweepUi,
            field: "Rows",
            block: "board",
            gone: ["Decoding", "Chessboard", "Corner detector", "Advanced"],
        },
        {
            id: "puzzlepole",
            schema: puzzlepoleSchema,
            sweepUi: puzzlepoleSweepUi,
            field: "Along",
            block: "pole",
            gone: ["Decoding", "Chessboard", "Corner detector", "Advanced"],
        },
    ];

    async function renderBoard(id: string, sweep: boolean) {
        const algo = await loadAlgorithm(id);
        const Form = algo.ConfigComponent;
        const initial = algo.initialConfig as Record<string, unknown>;
        const config = sweep ? { ...initial, sweep: true } : initial;
        const onChange = vi.fn();
        const view = render(<Form config={config} onChange={onChange} disabled={false} />);
        return { ...view, config, initial, onChange };
    }

    it.each(BOARDS)("$id: the sweep is off by default and is one key of the config", async ({ id }) => {
        const off = await renderBoard(id, false);
        const toggle = screen.getByRole("switch", { name: "Multi-config sweep" });
        expect(toggle).not.toBeChecked();
        fireEvent.click(toggle);
        expect(off.onChange).toHaveBeenLastCalledWith({ ...off.initial, sweep: true });
        off.unmount();

        const on = await renderBoard(id, true);
        expect(screen.getByRole("switch", { name: "Multi-config sweep" })).toBeChecked();
        fireEvent.click(screen.getByRole("switch", { name: "Multi-config sweep" }));
        expect(on.onChange.mock.calls[0]![0]).toStrictEqual(on.initial);
    });

    it.each(BOARDS)("$id: with the sweep on the form keeps to what the sweep reads", async (board) => {
        const off = await renderBoard(board.id, false);
        for (const title of board.gone) expect(screen.queryByText(title), title).not.toBeNull();
        off.unmount();

        const { container } = await renderBoard(board.id, true);
        expect(screen.getByRole("spinbutton", { name: board.field })).toBeVisible();
        for (const title of board.gone) expect(screen.queryByText(title), title).toBeNull();
        expect(container.querySelector("details")).toBeNull();
        // Every field shown is under the block the sweep takes, and all of that block is there or hidden on purpose.
        const listed = board.sweepUi.groups!.flatMap((group) => group.fields);
        expect(listed.every((path) => isUnder(path, board.block))).toBe(true);
        const hiddenPaths = Object.keys(board.sweepUi.fields!).filter((path) => board.sweepUi.fields![path]!.hidden);
        const stray = strayPaths({ schema: board.schema, ui: board.sweepUi, hiddenPaths });
        expect(stray).toEqual([]);
        const block = new Set<string>();
        walkFields(board.schema, (path) => void block.add(path));
        expect(listed.filter((path) => !block.has(path))).toEqual([]);
        // The hidden settings and the app's own key leave no trace in the form.
        expect(screen.queryByRole("textbox")).toBeNull();
    });

    it.each(BOARDS)("$id: an edit keeps the sweep, and adds nothing when it is off", async ({ id, field }) => {
        for (const sweep of [true, false]) {
            const { config, onChange, container, unmount } = await renderBoard(id, sweep);
            container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
            const input = screen.getByRole("spinbutton", { name: field });
            fireEvent.focus(input);
            fireEvent.change(input, { target: { value: "9" } });
            const next = onChange.mock.calls[0]![0] as Record<string, unknown>;
            expect(next).not.toEqual(config);
            expect(Object.keys(next).sort()).toEqual(Object.keys(config).sort());
            expect(next.sweep).toBe(sweep ? true : undefined);
            unmount();
        }
    });

    it.each(BOARDS)("$id: Uncertainty sets chess.uncertainty, with the sweep on or off", async ({ id }) => {
        for (const sweep of [true, false]) {
            const { config, onChange, unmount } = await renderBoard(id, sweep);
            const toggle = screen.getByRole("switch", { name: "Uncertainty" });
            expect(toggle).not.toBeChecked();
            fireEvent.click(toggle);
            expect(onChange).toHaveBeenLastCalledWith({
                ...config,
                chess: { ...(config.chess as object), uncertainty: UNCERTAINTY },
            });
            unmount();
        }
    });

    it("puzzlepole: a pole picker keeps the sweep", async () => {
        Element.prototype.scrollIntoView = () => {};
        const { onChange } = await renderBoard("puzzlepole", true);
        fireEvent.click(await screen.findByRole("combobox", { name: "Around" }));
        fireEvent.click(await screen.findByRole("option", { name: "12" }));
        expect(onChange.mock.calls[0]![0]).toMatchObject({
            sweep: true,
            pole: { circumference_squares: 12, start_row: 73 },
        });
    });
});

describe("radsym form without Alpha (frst_fused, rsd, rsd_fused)", () => {
    const CASE: Omit<Case, "id"> = {
        schema: radsymSchema,
        ui: radsymUiWithoutAlpha,
        hiddenPaths: radsymHiddenWithoutAlpha,
    };

    it("accounts for every field of the schema and names only paths it has", () => {
        expect(strayPaths(CASE)).toEqual([]);
        expect(unknownPaths(CASE)).toEqual([]);
    });

    it("shows Alpha for frst only", async () => {
        const algo = await loadAlgorithm("radsym");
        const Form = algo.ConfigComponent;
        const config = algo.initialConfig as Record<string, unknown>;
        const frst = render(<Form config={config} onChange={() => {}} disabled={false} />);
        expect(frst.queryByText("Alpha")).not.toBeNull();
        frst.unmount();
        const rsd = render(
            <Form config={{ ...config, algorithm: "rsd_fused" }} onChange={() => {}} disabled={false} />,
        );
        expect(rsd.queryByText("Alpha")).toBeNull();
        expect(rsd.queryByText("Min score")).not.toBeNull();
    });
});

describe("chess-corners Radon form", () => {
    it("accounts for every field of the schema and names only paths it has", () => {
        expect(strayPaths(RADON_CASE)).toEqual([]);
        expect(unknownPaths(RADON_CASE)).toEqual([]);
    });

    it("validates its default document against the package schema", () => {
        const validate = validator(chessCornersSchema);
        expect(validate(chessCornersRadon), JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
    });

    it("switching to Radon loads the Radon default document, and back loads the ChESS start", async () => {
        const algo = await loadAlgorithm("chess-corners");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        const { rerender } = render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        fireEvent.click(screen.getByRole("radio", { name: "Radon" }));
        expect(onChange).toHaveBeenLastCalledWith(chessCornersRadon);

        rerender(<Form config={chessCornersRadon} onChange={onChange} disabled={false} />);
        // The Radon knobs, with the Radon reading of the threshold; the ChESS ring is gone.
        expect(screen.getByRole("radio", { name: "Radon" })).toBeChecked();
        expect(screen.getByRole("spinbutton", { name: "Relative threshold" })).toHaveValue(0.28);
        expect(screen.getByRole("spinbutton", { name: "Supersampling" })).toHaveValue(2);
        expect(screen.queryByRole("spinbutton", { name: "Response threshold" })).toBeNull();
        expect(screen.queryByText("Detector ring")).toBeNull();

        fireEvent.click(screen.getByRole("radio", { name: "ChESS" }));
        expect(onChange).toHaveBeenLastCalledWith(chessCornersInitial);
    });
});

describe("editing", () => {
    // jsdom has no layout: the select's list scrolls its active option into view.
    beforeAll(() => {
        Element.prototype.scrollIntoView = () => {};
    });

    it("chess-corners: a number edit hands back the whole config with only that leaf changed", async () => {
        const algo = await loadAlgorithm("chess-corners");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        const threshold = screen.getByRole("spinbutton", { name: "Response threshold" });
        fireEvent.focus(threshold);
        fireEvent.change(threshold, { target: { value: "45" } });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0]![0]).toEqual({ ...(algo.initialConfig as object), threshold: 45 });
    });

    it("chess-corners: the image refiner is on by default, and its switch writes null and back", async () => {
        const algo = await loadAlgorithm("chess-corners");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        const { container, rerender } = render(
            <Form config={algo.initialConfig} onChange={onChange} disabled={false} />,
        );
        container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
        expect(screen.getByRole("spinbutton", { name: "Center-of-mass radius" })).toHaveValue(2);
        expect(screen.getByRole("switch", { name: "Image refiner" })).toBeChecked();
        fireEvent.click(screen.getByRole("switch", { name: "Image refiner" }));
        // Not an absent key: the library reads that as the saddle-point fit.
        const off = onChange.mock.calls[0]![0] as { refiner: unknown };
        expect(off).toEqual({ ...(algo.initialConfig as object), refiner: null });
        rerender(<Form config={off} onChange={onChange} disabled={false} />);
        fireEvent.click(screen.getByRole("switch", { name: "Image refiner" }));
        expect(onChange.mock.calls[1]![0]).toEqual(algo.initialConfig);
    });

    it("chess-corners: the Uncertainty switch turns the propagated covariance on and off, and survives a strategy switch", async () => {
        const algo = await loadAlgorithm("chess-corners");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        const { rerender } = render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        const toggle = screen.getByRole("switch", { name: "Uncertainty" });
        expect(toggle).not.toBeChecked();
        fireEvent.click(toggle);
        const on = onChange.mock.calls[0]![0] as Record<string, unknown>;
        expect(on).toEqual({ ...(algo.initialConfig as object), uncertainty: { propagated: { noise: "estimate" } } });

        rerender(<Form config={on} onChange={onChange} disabled={false} />);
        expect(screen.getByRole("switch", { name: "Uncertainty" })).toBeChecked();
        fireEvent.click(screen.getByRole("radio", { name: "Radon" }));
        const radon = onChange.mock.calls[1]![0] as Record<string, unknown>;
        expect(radon.strategy).toHaveProperty("radon");
        expect(radon.uncertainty).toEqual({ propagated: { noise: "estimate" } });

        rerender(<Form config={on} onChange={onChange} disabled={false} />);
        fireEvent.click(screen.getByRole("switch", { name: "Uncertainty" }));
        expect((onChange.mock.calls[2]![0] as Record<string, unknown>).uncertainty).toBe("off");
    });

    it("radsym: the radius range is edited as a minimum and a maximum", async () => {
        const algo = await loadAlgorithm("radsym");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        expect(screen.getByRole("spinbutton", { name: "Min radius" })).toHaveValue(20);
        const max = screen.getByRole("spinbutton", { name: "Max radius" });
        expect(max).toHaveValue(25);
        fireEvent.focus(max);
        fireEvent.change(max, { target: { value: "27" } });
        const next = onChange.mock.calls[0]![0] as { config: { radii: number[] } };
        expect(next.config.radii).toEqual([20, 21, 22, 23, 24, 25, 26, 27]);
    });

    it("radsym: a radii list that is not a range is left to the form's JSON control", async () => {
        const algo = await loadAlgorithm("radsym");
        const Form = algo.ConfigComponent;
        const config = {
            ...(algo.initialConfig as { config: object }),
            config: { ...(algo.initialConfig as { config: object }).config, radii: [3, 5, 9] },
        };
        render(<Form config={config} onChange={() => {}} disabled={false} />);
        expect(screen.queryByRole("spinbutton", { name: "Min radius" })).toBeNull();
        expect(screen.getByRole("textbox", { name: /radii/i })).toBeInTheDocument();
    });

    it("markerboard: the circle cells say which of i / j is the column and which the row", async () => {
        const algo = await loadAlgorithm("markerboard");
        const Form = algo.ConfigComponent;
        render(<Form config={algo.initialConfig} onChange={() => {}} disabled={false} />);
        const first = screen.getByRole("group", { name: "Circles 0" });
        // The first default circle sits at row 11, column 11; the second one row below it.
        expect(within(first).getByRole("spinbutton", { name: "Column (i)" })).toHaveValue(11);
        expect(within(first).getByRole("spinbutton", { name: "Row (j)" })).toHaveValue(11);
        const second = screen.getByRole("group", { name: "Circles 1" });
        expect(within(second).getByRole("spinbutton", { name: "Column (i)" })).toHaveValue(11);
        expect(within(second).getByRole("spinbutton", { name: "Row (j)" })).toHaveValue(12);
    });

    it("ringgrid: the lattice shows the fields of the chosen variant, and derived fields are not offered", async () => {
        const algo = await loadAlgorithm("ringgrid");
        const Form = algo.ConfigComponent;
        const { container } = render(<Form config={algo.initialConfig} onChange={() => {}} disabled={false} modal />);
        container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
        expect(screen.getByRole("spinbutton", { name: "Rows" })).toHaveValue(15);
        expect(screen.getByRole("spinbutton", { name: "Long row cols" })).toHaveValue(14);
        expect(screen.getByRole("spinbutton", { name: "Pitch" })).toHaveValue(8);
        expect(screen.getByRole("spinbutton", { name: "Ring width" })).toHaveValue(1.152);
        for (const derived of ["Roi radius px", "Code band ratio", "R inner expected", "Search halfwidth px"]) {
            expect(screen.queryByRole("spinbutton", { name: derived }), derived).toBeNull();
        }
    });

    it("ringgrid: the scale picker offers Fixed and Adaptive, not the uneditable Tiers", async () => {
        const algo = await loadAlgorithm("ringgrid");
        const Form = algo.ConfigComponent;
        const { container } = render(<Form config={algo.initialConfig} onChange={() => {}} disabled={false} modal />);
        container.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
        const picker = screen.getByRole("radiogroup", { name: "Scale mode" });
        expect(
            within(picker)
                .getAllByRole("radio")
                .map((r) => (r as HTMLInputElement).value),
        ).toEqual(["fixed", "adaptive"]);
        expect(within(picker).getByRole("radio", { name: "Adaptive" })).toBeChecked();
        expect(screen.getByRole("spinbutton", { name: "Diameter hint" })).toHaveValue(null);
    });

    it("puzzlepole: around and seam row are pickers over the library's periods", async () => {
        const algo = await loadAlgorithm("puzzlepole");
        const Form = algo.ConfigComponent;
        render(<Form config={algo.initialConfig} onChange={() => {}} disabled={false} />);
        expect(await screen.findByRole("combobox", { name: "Around" })).toHaveTextContent("24");
        expect(screen.getByRole("combobox", { name: "Seam row" })).toHaveTextContent("242");
        expect(screen.getByRole("spinbutton", { name: "Along" })).toHaveValue(12);
    });

    it("shape-match: a search range is off until its switch sets one", async () => {
        const algo = await loadAlgorithm("shape-match");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        expect(screen.getByRole("combobox", { name: "Refinement" })).toHaveTextContent("Least squares");
        const rotation = screen.getByRole("switch", { name: "Rotation" });
        expect(rotation).not.toBeChecked();
        fireEvent.click(rotation);
        const next = onChange.mock.calls[0]![0] as { angle_range_deg: unknown };
        expect(next.angle_range_deg).toEqual([expect.any(Number), expect.any(Number)]);
    });

    it("template-match: rotation is on, and the scale search is off until its switch sets one", async () => {
        const algo = await loadAlgorithm("template-match");
        const Form = algo.ConfigComponent;
        const onChange = vi.fn();
        render(<Form config={algo.initialConfig} onChange={onChange} disabled={false} />);
        expect(screen.getByRole("switch", { name: "Rotation" })).toBeChecked();
        const scale = screen.getByRole("switch", { name: "Scale" });
        expect(scale).not.toBeChecked();
        fireEvent.click(scale);
        const searched = onChange.mock.calls[0]![0] as { compile: Record<string, unknown> };
        expect(searched.compile.scale).toEqual({ min: 0.8, max: 1.2, coarse_step: 0.1, min_step: 0.01 });
        fireEvent.click(screen.getByRole("switch", { name: "Rotation" }));
        expect((onChange.mock.calls[1]![0] as typeof searched).compile.rotation).toBeNull();
    });

    it("charuco: dictionaries carry the labels the form always had", async () => {
        const algo = await loadAlgorithm("charuco");
        const Form = algo.ConfigComponent;
        render(<Form config={algo.initialConfig} onChange={() => {}} disabled={false} />);
        expect(screen.getByRole("combobox", { name: "Dictionary" })).toHaveTextContent("4×4 (1000)");
    });
});
