import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Badge, Button, cn, DensityProvider, Disclosure, Progress, Tabs, toast } from "@vitavision/ui";
import { AppShell, FileDrop } from "@vitavision/workbench";
import { useShallow } from "zustand/react/shallow";

import PhotoStage from "../components/calibrate/PhotoStage";
import PhotoTable from "../components/calibrate/PhotoTable";
import ResultPanel from "../components/calibrate/ResultPanel";
import TargetForm from "../components/calibrate/TargetForm";
import { problemText, px } from "../components/calibrate/text";
import { useAutoCalibrate, type CalibrationRun } from "../components/calibrate/useAutoCalibrate";
import SeoHead from "../components/seo/SeoHead";
import { CALIBRATE_SEO } from "../components/seo/pageSeo.ts";
import useMediaQuery from "../hooks/useMediaQuery";
import useViewportMode from "../hooks/useViewportMode";
import type { CalibrationReport } from "../lib/calibration/report";
import { pointsOf } from "../lib/calibration/session";
import type { CalibrationTarget } from "../lib/calibration/target";
import { targetSummary } from "../lib/calibration/targetFields";
import { decodeTarget, encodeTarget, TARGET_PARAM } from "../lib/calibration/targetParam";
import { CALIBRATE_TITLE } from "../lib/calibrateLink";
import { useCalibrationStore } from "../store/calibration/useCalibrationStore";

/** The viewport below the navbar, as the editor's shell. */
const SHELL = "h-[calc(100dvh-64px)] animate-in fade-in";

type TabId = "photos" | "view" | "result";
const TABS: { id: TabId; label: string }[] = [
    { id: "photos", label: "Photos" },
    { id: "view", label: "View" },
    { id: "result", label: "Result" },
];

/** What is going on, in one line, and the way to stop it or go on. */
function RunStatus({ run, report }: { run: CalibrationRun; report: CalibrationReport | null }) {
    const { phase, done, total, cancelled } = run;
    const loading = phase === "loading-sample";
    const working = loading || phase === "detecting";
    const text = working
        ? `${loading ? "Loading" : "Detecting"} ${done} of ${total}`
        : phase === "solving"
          ? "Solving…"
          : cancelled
            ? `Cancelled at ${done} of ${total}`
            : run.problem
              ? problemText(run.problem).title
              : report && `RMS ${px(report.rmsPx)} px from ${report.views.length} photos`;
    return (
        <div
            className={cn(
                "flex h-10 min-w-0 items-center gap-3 text-xs text-fg-muted lg:h-auto",
                // The panels say these on a wide screen; a screen reader hears them there too.
                !working && !cancelled && "lg:sr-only",
            )}
        >
            {/* The count would be read out photo by photo: only the kind of work is announced. */}
            <span role="status" className={cn(working && "sr-only")}>
                {working ? (loading ? "Loading the sample" : "Detecting") : text}
            </span>
            {working && (
                <>
                    <span aria-hidden className="whitespace-nowrap tabular-nums">
                        {text}
                    </span>
                    <Progress
                        className="w-28"
                        aria-label={loading ? "Loading the sample" : "Detecting"}
                        value={done}
                        max={total}
                    />
                    <Button size="sm" className="pointer-coarse:h-10" onClick={run.cancel}>
                        Cancel
                    </Button>
                </>
            )}
            {cancelled && (
                <Button size="sm" className="pointer-coarse:h-10" onClick={run.resume}>
                    Detect
                </Button>
            )}
        </div>
    );
}

export default function Calibrate() {
    const { target, options, views, report, stale, truth, loadingSample } = useCalibrationStore(
        useShallow((s) => ({
            target: s.target,
            options: s.options,
            views: s.views,
            report: s.report,
            stale: s.stale,
            truth: s.truth,
            loadingSample: s.loadingSample,
        })),
    );
    const { addFiles, loadSample, removeView, setExcluded, setTarget, setOptions, clear } =
        useCalibrationStore.getState();
    const run = useAutoCalibrate();

    const [params, setParams] = useSearchParams();
    const linked = params.get(TARGET_PARAM);
    // A link brings its target; the address then follows the form, so a reload keeps the target and
    // coming back to the page does not undo an edit.
    useEffect(() => {
        const next = decodeTarget(linked);
        if (linked !== null && !next) {
            toast({ id: "calibrate-link", title: "The link's target is not readable", tone: "warn" });
            setParams({}, { replace: true });
        }
        const { target: current, setTarget: apply } = useCalibrationStore.getState();
        if (next && encodeTarget(next) !== encodeTarget(current)) apply(next);
    }, [linked, setParams]);
    const changeTarget = (next: CalibrationTarget) => {
        setTarget(next);
        run.resume();
        setParams({ [TARGET_PARAM]: encodeTarget(next) }, { replace: true });
    };

    const wide = useMediaQuery("(min-width: 1024px)", true);
    const roomy = useMediaQuery("(min-width: 1280px)", true);
    const { isTouchPrimary } = useViewportMode();
    const [tab, setTab] = useState<TabId>("photos");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const index = Math.max(
        0,
        views.findIndex((v) => v.id === selectedId),
    );
    const selected = views[index] ?? null;
    const open = (id: string) => {
        setSelectedId(id);
        if (wide) return;
        setTab("view");
        // The row or button that opened it is hidden now, and would leave the focus nowhere.
        document.getElementById("calibrate-tab-view")?.focus();
    };
    const step = (by: number) => {
        const to = views[index + by];
        return to ? () => setSelectedId(to.id) : null;
    };

    // The first result is what the photos were added for: show it, unless the user has moved on.
    const [hadReport, setHadReport] = useState(report !== null);
    if (hadReport !== (report !== null)) {
        setHadReport(report !== null);
        if (report && tab === "photos") setTab("result");
        if (!report) setTab("photos");
    }

    const add = (files: File[]) => {
        addFiles(files);
        run.resume();
    };
    /** The sample's end brings the target from before it back. */
    const restoreAddress = () =>
        setParams({ [TARGET_PARAM]: encodeTarget(useCalibrationStore.getState().target) }, { replace: true });
    const sample = () => {
        run.resume();
        setParams({}, { replace: true });
        loadSample().catch((error: unknown) => {
            restoreAddress();
            toast({
                title: `No sample: ${error instanceof Error ? error.message : String(error)}`,
                tone: "error",
            });
        });
    };
    const remove = (id: string) => {
        // The neighbour takes the selection.
        if (id === selected?.id) setSelectedId((views[index + 1] ?? views[index - 1])?.id ?? null);
        removeView(id);
    };

    const cancel = () => {
        run.cancel();
        if (loadingSample) restoreAddress();
    };

    const active = views.length > 0 || loadingSample;
    // With the last photo the control that removed it goes too: the focus moves on to adding photos.
    const wasActive = useRef(active);
    const pickerRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (wasActive.current && !active && document.activeElement === document.body) {
            pickerRef.current?.querySelector("button")?.focus();
        }
        wasActive.current = active;
    }, [active]);

    // A new solution is a moment away: no need to call the old one out of date for that long.
    const outdated = report !== null && stale && run.phase !== "solving";
    const picker = (
        <div ref={pickerRef}>
            <FileDrop
                overlay
                accept="image/*"
                buttonLabel={active ? "Add photos…" : "Choose photos…"}
                overlayMessage="Drop photos to add them"
                onFiles={add}
                onReject={(files) =>
                    toast({
                        title: files.length === 1 ? "Not an image" : `${files.length} files are not images`,
                        tone: "error",
                    })
                }
                className="pointer-coarse:h-11"
            />
        </div>
    );
    const header = (
        <div className="flex flex-wrap items-center gap-x-4 px-3 pt-1.5 lg:h-11 lg:flex-nowrap lg:pt-0">
            <h1 className="flex h-11 min-w-0 flex-1 items-center truncate text-sm font-medium lg:flex-none">
                {CALIBRATE_TITLE}
            </h1>
            {active && (
                <>
                    <div className="order-last basis-full lg:order-none lg:flex-1 lg:basis-0">
                        <RunStatus run={{ ...run, cancel }} report={report} />
                    </div>
                    <div className="flex items-center gap-2">
                        {picker}
                        <Button variant="ghost" className="pointer-coarse:h-11" onClick={clear}>
                            Clear
                        </Button>
                    </div>
                </>
            )}
        </div>
    );

    if (!active) {
        const form = (
            <div className="p-4">
                <TargetForm target={target} onChange={changeTarget} />
            </div>
        );
        const drop = (
            <div className="grid place-items-center p-4 lg:h-full">
                <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-panel border-2 border-dashed border-line-strong px-6 py-12 text-center lg:py-20">
                    <p className="text-sm">Drop 10 to 20 photos of the target</p>
                    <div className="flex flex-wrap justify-center gap-2">
                        {picker}
                        <Button className="pointer-coarse:h-11" onClick={sample}>
                            Load sample
                        </Button>
                    </div>
                    <p className="text-xs text-fg-muted">Photos stay on this device.</p>
                </div>
            </div>
        );
        return (
            <>
                <SeoHead {...CALIBRATE_SEO} />
                <AppShell
                    className={SHELL}
                    header={header}
                    {...(wide && { left: form, leftLabel: "Target", leftSize: { defaultSize: 320, minSize: 280 } })}
                    main={
                        wide ? (
                            drop
                        ) : (
                            <div className="h-full overflow-y-auto">
                                {form}
                                {drop}
                            </div>
                        )
                    }
                />
            </>
        );
    }

    const found = views.filter((v) => pointsOf(v).length > 0).length;
    const photos = (
        <div className="space-y-4 p-4">
            <Disclosure summary={targetSummary(target)}>
                <TargetForm target={target} onChange={changeTarget} />
            </Disclosure>
            <section aria-labelledby="calibrate-photos" className="@container">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                    <h2 id="calibrate-photos" className="text-sm font-semibold tracking-tight">
                        Photos
                    </h2>
                    {/* A wide screen says so beside, at the result. */}
                    {outdated && !wide && <Badge tone="warning">Out of date</Badge>}
                    <p className="text-xs text-fg-muted tabular-nums">
                        Target found in {found} of {views.length}
                    </p>
                </div>
                <PhotoTable
                    views={views}
                    report={report}
                    selectedId={selected?.id ?? null}
                    onSelect={open}
                    onExclude={setExcluded}
                    outdated={outdated}
                    selectionFollowsFocus={wide}
                    onRemove={remove}
                />
            </section>
        </div>
    );
    const stage = selected && (
        <PhotoStage
            view={selected}
            report={report}
            outdated={outdated}
            badge={!wide}
            onExclude={setExcluded}
            onStep={{ back: step(-1), on: step(1) }}
        />
    );
    const result = (
        <ResultPanel
            run={run}
            report={report}
            stale={stale}
            outdated={outdated}
            truth={truth}
            views={views}
            options={options}
            onOptions={setOptions}
            onSelect={open}
        />
    );

    return (
        <>
            <SeoHead {...CALIBRATE_SEO} />
            <DensityProvider value={isTouchPrimary ? "comfortable" : "compact"}>
                {wide ? (
                    <AppShell
                        className={SHELL}
                        header={header}
                        left={photos}
                        leftLabel="Photos"
                        leftSize={{ defaultSize: roomy ? 360 : 320, minSize: 280 }}
                        main={stage}
                        right={result}
                        rightLabel="Result"
                        rightSize={{ defaultSize: roomy ? 360 : 320, minSize: 300 }}
                    />
                ) : (
                    <AppShell
                        className={SHELL}
                        header={header}
                        main={
                            <div className="flex h-full flex-col">
                                <Tabs
                                    items={TABS}
                                    active={tab}
                                    onSelect={setTab}
                                    label="Calibration"
                                    idPrefix="calibrate"
                                    className="mx-3 my-2 grid shrink-0 grid-cols-3 [&>button]:justify-center pointer-coarse:[&>button]:h-10"
                                />
                                {TABS.map(({ id }) => (
                                    <div
                                        key={id}
                                        role="tabpanel"
                                        id={`calibrate-panel-${id}`}
                                        aria-labelledby={`calibrate-tab-${id}`}
                                        hidden={id !== tab}
                                        className="min-h-0 flex-1 overflow-y-auto border-t border-line"
                                    >
                                        {/* The stage measures itself, so it is there only while it is shown. */}
                                        {id === "photos" ? photos : id === "result" ? result : tab === "view" && stage}
                                    </div>
                                ))}
                            </div>
                        }
                    />
                )}
            </DensityProvider>
        </>
    );
}
