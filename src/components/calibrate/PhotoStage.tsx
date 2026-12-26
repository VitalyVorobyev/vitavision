import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
    ImageLayer,
    ImageStage,
    PointSet,
    StageLayersMenu,
    StageReadout,
    StageToolbar,
    VectorField,
    type PointSetItem,
    type StageView,
} from "@vitavision/stage2d";
import { Badge, Button, cn, IconButton } from "@vitavision/ui";

import type { ImageFrame } from "../../lib/calibration/orientation";
import type { CalibrationReport, ViewReport } from "../../lib/calibration/report";
import { pointsOf, type CalibrationView } from "../../lib/calibration/session";
import { residualScale, residualVectors } from "./residuals";
import { px, reasonText } from "./text";

/** The photo with its points and residuals. Keyed by the photo, so each one opens fitted. */
function AnnotatedPhoto({
    view,
    frame,
    result,
    scale,
}: {
    view: CalibrationView;
    frame: ImageFrame;
    result: ViewReport | undefined;
    scale: number;
}) {
    const [stageView, setStageView] = useState<StageView | null>(null);
    const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
    const [visible, setVisible] = useState({ points: true, residuals: true });
    const items = useMemo<PointSetItem[]>(
        () => pointsOf(view).map(({ imagePx: [x, y] }, id) => ({ id, x, y })),
        [view],
    );
    const { anchors, vectors } = useMemo(() => residualVectors(result?.residuals ?? []), [result]);
    const residualsLabel = `Residuals ×${scale}`;
    return (
        <ImageStage
            image={frame}
            view={stageView}
            onView={setStageView}
            initialView="fit"
            label={view.name}
            onHover={setCursor}
            className="rounded-none border-0"
            toolbar={
                <StageToolbar className="pointer-coarse:[&>button]:size-10 pointer-coarse:[&>div>button]:h-10">
                    <StageLayersMenu
                        layers={[
                            { id: "points", label: "Points", visible: visible.points, disabled: items.length === 0 },
                            {
                                id: "residuals",
                                label: residualsLabel,
                                visible: visible.residuals,
                                disabled: anchors.length === 0,
                            },
                        ]}
                        onVisibleChange={(id, next) => setVisible((v) => ({ ...v, [id]: next }))}
                    />
                </StageToolbar>
            }
            readout={
                <StageReadout
                    cursor={cursor}
                    extra={visible.residuals && anchors.length > 0 ? residualsLabel : undefined}
                />
            }
        >
            <ImageLayer src={view.src} alt={view.name} />
            {visible.points && <PointSet items={items} kind="plus" pickable={false} label="Detected points" />}
            {visible.residuals && (
                <VectorField
                    anchors={anchors}
                    vectors={vectors}
                    scale={scale}
                    role="model"
                    pickable={false}
                    label={residualsLabel}
                />
            )}
        </ImageStage>
    );
}

function Reading({ term, className, children }: { term: string; className?: string; children: ReactNode }) {
    return (
        <div className={cn("flex gap-x-1.5", className)}>
            <dt className="text-fg-muted">{term}</dt>
            <dd className="font-mono tabular-nums">{children}</dd>
        </div>
    );
}

interface PhotoStageProps {
    view: CalibrationView;
    report: CalibrationReport | null;
    /** The report's numbers no longer belong to the photos as they are. */
    outdated: boolean;
    /** Say so here: no other panel in view does. */
    badge: boolean;
    onExclude: (id: string, excluded: boolean) => void;
    /** Go to the photo before (-1) or after (1); null when there is none. */
    onStep: { back: (() => void) | null; on: (() => void) | null };
}

/** The selected photo, large: what was found in it and how well the camera explains it. */
export default function PhotoStage({ view, report, outdated, badge, onExclude, onStep }: PhotoStageProps) {
    const result = view.status === "detected" ? report?.views.find((v) => v.id === view.id) : undefined;
    const scale = useMemo(() => (report ? residualScale(report) : 1), [report]);
    const unreadable = view.reason?.kind === "cannot-decode";
    return (
        <div className="flex h-full min-h-0 flex-col bg-surface">
            <div className="@container flex min-h-11 items-center gap-1 border-b border-line px-2">
                <IconButton
                    label="Previous photo"
                    icon={<ChevronLeft />}
                    className="pointer-coarse:size-11"
                    disabled={!onStep.back}
                    onClick={() => onStep.back?.()}
                />
                <IconButton
                    label="Next photo"
                    icon={<ChevronRight />}
                    className="pointer-coarse:size-11"
                    disabled={!onStep.on}
                    onClick={() => onStep.on?.()}
                />
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5 px-1 py-1">
                    <h2 className="max-w-full truncate text-sm font-medium">{view.name}</h2>
                    {result && outdated && badge && <Badge tone="warning">Out of date</Badge>}
                    {view.reason ? (
                        <p className="text-xs text-defect">{reasonText(view.reason)}</p>
                    ) : view.status === "excluded" ? (
                        <p className="text-xs text-fg-muted">Excluded</p>
                    ) : (
                        result && (
                            <dl className={cn("flex gap-x-3 text-xs whitespace-nowrap", outdated && "opacity-60")}>
                                <Reading term="RMS">{px(result.rmsPx)} px</Reading>
                                <Reading term="Max">{px(result.maxPx)} px</Reading>
                                <Reading term="Tilt" className="hidden @md:flex">
                                    {result.tiltDeg.toFixed(0)}°
                                </Reading>
                            </dl>
                        )
                    )}
                </div>
                {view.status !== "unusable" && (
                    <Button
                        size="sm"
                        className="pointer-coarse:h-11"
                        onClick={() => onExclude(view.id, !view.excluded)}
                    >
                        {view.excluded ? "Include" : "Exclude"}
                    </Button>
                )}
            </div>
            <div className={cn("relative min-h-0 flex-1", !view.frame && "bg-canvas")}>
                {view.frame ? (
                    <AnnotatedPhoto key={view.id} view={view} frame={view.frame} result={result} scale={scale} />
                ) : (
                    // Not decoded yet, or over the size limit: the browser can still show it.
                    !unreadable && (
                        <img src={view.src} alt={view.name} className="absolute inset-0 size-full object-contain" />
                    )
                )}
            </div>
        </div>
    );
}
