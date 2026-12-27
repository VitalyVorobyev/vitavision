import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import {
    Badge,
    Button,
    Callout,
    cn,
    DensityProvider,
    Field,
    focusRing,
    NumberInput,
    Switch,
    Table,
    toast,
    ToggleChip,
    type Column,
} from "@vitavision/ui";

import {
    compareWithTruth,
    type CalibrationReport,
    type Coverage,
    type ParameterName,
} from "../../lib/calibration/report";
import type { CalibrationView } from "../../lib/calibration/session";
import {
    DEFAULT_SOLVE_OPTIONS,
    DISTORTION_TERMS,
    type ExportFormat,
    type SolveOptions,
} from "../../lib/calibration/solver";
import { WEAK_TILT_DEG } from "../../lib/calibration/tilt";
import { downloadBlob } from "../../lib/downloadBlob";
import { exportCalibrationWasm } from "../../lib/wasm/wasmWorkerProxy";
import Hint from "../shared/Hint";
import type { CalibrationRun } from "./useAutoCalibrate";
import { decimalsFor, fixed, NO_SIGMA_TEXT, problemText, px } from "./text";

const heading = "text-sm font-semibold tracking-tight";

type Truth = Readonly<Record<ParameterName, number>>;

interface ParameterRow {
    name: ParameterName;
    value: string;
    sigma: string;
    truth: string;
    error: string;
}

const numberColumn = (key: keyof ParameterRow, header: ReactNode): Column<ParameterRow> => ({
    key,
    header,
    numeric: true,
    cell: (row) => row[key],
});

const PARAMETER_COLUMNS: Column<ParameterRow>[] = [
    { key: "name", header: "", cell: (row) => <span className="font-mono">{row.name}</span> },
    numberColumn("value", "Value"),
    numberColumn(
        "sigma",
        <>
            σ <Hint term="σ">One standard deviation, estimated from the residuals.</Hint>
        </>,
    ),
];
const TRUTH_COLUMNS = [...PARAMETER_COLUMNS, numberColumn("truth", "Truth"), numberColumn("error", "Error")];

function ParameterTable({ report, truth }: { report: CalibrationReport; truth: Truth | null }) {
    const compared = truth && new Map(compareWithTruth(report, truth).map((c) => [c.name, c]));
    const rows = report.parameters
        .filter((p) => p.estimated)
        .map(({ name, value, sigma }): ParameterRow => {
            const isLength = !name.startsWith("k") && !name.startsWith("p");
            const decimals = decimalsFor(sigma, isLength ? 3 : 5);
            const known = compared?.get(name);
            return {
                name,
                value: fixed(value, decimals),
                sigma: sigma === null ? "" : fixed(sigma, decimals),
                truth: known ? fixed(known.truth, decimals) : "",
                error: known ? fixed(known.error, decimals) : "",
            };
        });
    return (
        <DensityProvider value="compact">
            <Table
                caption="Camera parameters"
                className="[&_table]:text-xs [&_td]:px-1 [&_td]:py-1 [&_th]:px-1 [&_th]:text-[11px]"
                rows={rows}
                rowKey={(row) => row.name}
                columns={truth ? TRUTH_COLUMNS : PARAMETER_COLUMNS}
            />
        </DensityProvider>
    );
}

/** The cells of the image that hold a point, as a small map of it. */
function CoverageMap({ coverage: { cols, rows, counts } }: { coverage: Coverage }) {
    return (
        <span
            role="img"
            aria-label={`${counts.filter((n) => n > 0).length} of ${counts.length} cells hold a point`}
            className="inline-grid gap-px"
            style={{ gridTemplateColumns: `repeat(${cols}, 0.5rem)` }}
        >
            {Array.from({ length: cols * rows }, (_, i) => (
                <span
                    key={i}
                    className={cn("h-2", counts[i]! > 0 ? "bg-fg-muted" : "ring-1 ring-line-strong ring-inset")}
                />
            ))}
        </span>
    );
}

function Fact({ term, hint, children }: { term: string; hint?: string; children: ReactNode }) {
    return (
        <>
            <dt className="text-fg-muted">
                {term} {hint && <Hint term={term}>{hint}</Hint>}
            </dt>
            <dd className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-right font-mono tabular-nums">
                {children}
            </dd>
        </>
    );
}

function Summary({
    report,
    views,
    stale,
    onSelect,
}: {
    report: CalibrationReport;
    views: readonly CalibrationView[];
    /** The photos there now are not the ones `report` came from. */
    stale: boolean;
    onSelect: (id: string) => void;
}) {
    const { frame, coverage } = report;
    const outliers = report.views.flatMap((v) => (v.outlier ? (views.find(({ id }) => id === v.id) ?? []) : []));
    return (
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
            <Fact
                term="RMS"
                hint="Root mean square distance between the detected points and where the camera puts them."
            >
                <span data-testid="calibration-rms">{px(report.rmsPx)} px</span>
            </Fact>
            <Fact term="Photos">
                {report.views.length}
                {!stale && ` of ${views.length}`}
            </Fact>
            <Fact term="Points">{report.pointCount}</Fact>
            <Fact term="Image size">
                {frame.width} × {frame.height}
            </Fact>
            <Fact term="Coverage" hint="Share of the image's cells that hold a point.">
                <CoverageMap coverage={coverage} />
                {(100 * coverage.share).toFixed(0)} %
            </Fact>
            <Fact
                term="Tilt"
                hint={`How far the photos are tilted, and in how many directions, as one angle. 15° to 30° is good; below ${WEAK_TILT_DEG}° the focal length is unreliable.`}
            >
                {report.weakTilt && <Badge tone="warning">Too little</Badge>}
                {report.effectiveTiltDeg.toFixed(0)}°
            </Fact>
            {outliers.length > 0 && (
                <Fact term="Outliers" hint="Photos whose RMS is far above that of the others.">
                    {outliers.map((view) => (
                        <button
                            key={view.id}
                            type="button"
                            className={cn(
                                "max-w-full truncate rounded-control text-warn underline underline-offset-2 pointer-coarse:py-2.5",
                                focusRing,
                            )}
                            onClick={() => onSelect(view.id)}
                        >
                            {view.name}
                        </button>
                    ))}
                </Fact>
            )}
        </dl>
    );
}

const DOWNLOADS: readonly { format: ExportFormat | "json"; label: string }[] = [
    { format: "opencv", label: "OpenCV" },
    { format: "ros", label: "ROS" },
    { format: "kalibr", label: "Kalibr" },
    { format: "json", label: "JSON" },
];

/** The library's result with what it does not know: the size of the images and which photo a pose belongs to. */
function resultJson({ calibration, frame, views }: CalibrationReport, photos: readonly CalibrationView[]): string {
    const names = new Map(photos.map((v) => [v.id, v.name]));
    const poses = calibration.cam_se3_target.map((pose, i) => ({ photo: names.get(views[i]!.id), ...pose }));
    const { width, height } = frame;
    return JSON.stringify({ width, height, ...calibration, cam_se3_target: poses }, null, 2);
}

function Downloads({
    report,
    views,
    disabled,
}: {
    report: CalibrationReport;
    views: readonly CalibrationView[];
    disabled: boolean;
}) {
    const save = async (format: ExportFormat | "json") => {
        const { calibration, frame } = report;
        if (format === "json") {
            const blob = new Blob([resultJson(report, views)], { type: "application/json" });
            downloadBlob(blob, "camera.json");
            return;
        }
        const { width, height } = frame;
        const { files } = await exportCalibrationWasm({ calibration, format, cameraId: "camera", width, height });
        for (const { file_name, text } of files) downloadBlob(new Blob([text], { type: "text/plain" }), file_name);
    };
    const onClick = (format: ExportFormat | "json", label: string) => {
        // Its distortion model has no place for it.
        if (format === "kalibr" && report.options.distortion.includes("k3")) {
            toast({ title: "Turn off k3 for Kalibr", tone: "warn" });
            return;
        }
        save(format).catch((error: unknown) => {
            const message = error instanceof Error ? error.message : String(error);
            toast({ title: `No ${label} file: ${message}`, tone: "error" });
        });
    };
    return (
        <div role="group" aria-label="Download" className="grid grid-cols-2 gap-2">
            {DOWNLOADS.map(({ format, label }) => (
                <Button
                    key={format}
                    className="pointer-coarse:h-11"
                    icon={<Download />}
                    disabled={disabled}
                    onClick={() => onClick(format, label)}
                >
                    {label}
                </Button>
            ))}
        </div>
    );
}

function Options({ options, onChange }: { options: SolveOptions; onChange: (options: SolveOptions) => void }) {
    // What the scale returns to when the loss is switched on again.
    const [scale, setScale] = useState(options.robustScalePx ?? DEFAULT_SOLVE_OPTIONS.robustScalePx ?? 1);
    return (
        <section className="space-y-3" aria-labelledby="calibrate-options">
            <h2 id="calibrate-options" className={heading}>
                Options
            </h2>
            <Field label="Distortion" as="group">
                <div className="flex flex-wrap gap-1.5">
                    {DISTORTION_TERMS.map((term) => (
                        <ToggleChip
                            key={term}
                            className="font-mono pointer-coarse:h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center"
                            checked={options.distortion.includes(term)}
                            onCheckedChange={(on) =>
                                onChange({
                                    ...options,
                                    distortion: DISTORTION_TERMS.filter((t) =>
                                        t === term ? on : options.distortion.includes(t),
                                    ),
                                })
                            }
                        >
                            {term}
                        </ToggleChip>
                    ))}
                </div>
            </Field>
            <div className="flex min-h-8 items-center gap-2 pointer-coarse:min-h-11">
                <Switch
                    label="Robust loss"
                    checked={options.robustScalePx !== null}
                    onCheckedChange={(on) => onChange({ ...options, robustScalePx: on ? scale : null })}
                />
                <Hint term="Robust loss">Points further off than this count less.</Hint>
                {options.robustScalePx !== null && (
                    <div className="ml-auto w-24">
                        <NumberInput
                            aria-label="Robust loss scale"
                            unit="px"
                            min={0.01}
                            max={100}
                            step={0.1}
                            value={options.robustScalePx}
                            onValueChange={(value) => {
                                setScale(value);
                                onChange({ ...options, robustScalePx: value });
                            }}
                        />
                    </div>
                )}
            </div>
        </section>
    );
}

interface ResultPanelProps {
    run: CalibrationRun;
    report: CalibrationReport | null;
    /** Something changed since `report`. */
    stale: boolean;
    /** The same, once no new solution is on its way: worth saying. */
    outdated: boolean;
    truth: Truth | null;
    views: readonly CalibrationView[];
    options: SolveOptions;
    onOptions: (options: SolveOptions) => void;
    onSelect: (id: string) => void;
}

/** The camera, how far to trust it, and what to do with it. */
export default function ResultPanel({
    run,
    report,
    stale,
    outdated,
    truth,
    views,
    options,
    onOptions,
    onSelect,
}: ResultPanelProps) {
    const { problem, phase } = run;
    return (
        <div className="space-y-5 p-4">
            <section className="space-y-4" aria-labelledby="calibrate-result">
                <div className="flex min-h-6 items-center justify-between gap-2">
                    <h2 id="calibrate-result" className={heading}>
                        Result
                    </h2>
                    {outdated && <Badge tone="warning">Out of date</Badge>}
                    {phase === "solving" && <span className="text-xs text-fg-muted">Solving…</span>}
                </div>
                {problem && (
                    <Callout
                        tone={problem.kind === "too-few-views" ? "warning" : "error"}
                        title={problemText(problem).title}
                        actions={
                            problem.kind === "solver-failed" && (
                                <Button size="sm" onClick={run.retry}>
                                    Solve again
                                </Button>
                            )
                        }
                    >
                        {problemText(problem).text}
                    </Callout>
                )}
                {report && (
                    <div className={cn("space-y-4 transition-opacity", outdated && "opacity-60")}>
                        <Summary report={report} views={views} stale={stale} onSelect={onSelect} />
                        <ParameterTable report={report} truth={truth} />
                        {report.noSigma && <p className="text-xs text-warn">No σ: {NO_SIGMA_TEXT[report.noSigma]}</p>}
                        <Downloads report={report} views={views} disabled={stale} />
                    </div>
                )}
            </section>
            <Options options={options} onChange={onOptions} />
        </div>
    );
}
