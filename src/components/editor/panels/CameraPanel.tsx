import { useEffect, useRef, useState } from "react";
import { Field, Panel, Slider, toast } from "@vitavision/ui";
import { useShallow } from "zustand/react/shallow";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import { POSE_LIMITS, type CameraEffects, type CameraPose } from "../../../lib/camsim/camera";
import { renderCameraView } from "../../../lib/camsim/view";

/** Wait this long after the last change before re-rendering (a render takes ~0.1 s). */
const RENDER_DEBOUNCE_MS = 150;

interface SliderRow<K extends string> {
    key: K;
    label: string;
    min: number;
    max: number;
    step: number;
    format: (v: number) => string;
}

const degrees = (v: number) => `${v.toFixed(0)}°`;
const offOr = (format: (v: number) => string) => (v: number) => (v === 0 ? "off" : format(v));

const POSE_ROWS: SliderRow<keyof CameraPose>[] = [
    { key: "tiltXDeg", label: "Tilt X", min: -POSE_LIMITS.tiltDeg, max: POSE_LIMITS.tiltDeg, step: 1, format: degrees },
    { key: "tiltYDeg", label: "Tilt Y", min: -POSE_LIMITS.tiltDeg, max: POSE_LIMITS.tiltDeg, step: 1, format: degrees },
    { key: "rollDeg", label: "Roll", min: -POSE_LIMITS.rollDeg, max: POSE_LIMITS.rollDeg, step: 1, format: degrees },
    {
        key: "fillPct",
        label: "Fill",
        min: POSE_LIMITS.fillPct.min,
        max: POSE_LIMITS.fillPct.max,
        step: 1,
        format: (v) => `${v.toFixed(0)}%`,
    },
];

const EFFECT_ROWS: SliderRow<keyof CameraEffects>[] = [
    {
        key: "blurSigmaPx",
        label: "Blur",
        min: 0,
        max: POSE_LIMITS.blurSigmaPx,
        step: 0.1,
        format: offOr((v) => `${v.toFixed(1)} px`),
    },
    {
        key: "noiseSigma",
        label: "Noise",
        min: 0,
        max: POSE_LIMITS.noiseSigma,
        step: 0.5,
        format: offOr((v) => v.toFixed(1)),
    },
    {
        key: "k1",
        label: "Lens k1",
        min: -POSE_LIMITS.k1,
        max: POSE_LIMITS.k1,
        step: 0.01,
        format: offOr((v) => v.toFixed(2)),
    },
];

function Rows<K extends string>({
    rows,
    values,
    onChange,
    disabled,
}: {
    rows: SliderRow<K>[];
    values: Record<K, number>;
    onChange: (key: K, value: number) => void;
    disabled: boolean;
}) {
    return rows.map((row) => (
        <Field key={row.key} label={row.label} as="group" layout="side">
            <Slider
                aria-label={row.label}
                value={values[row.key]}
                onValueChange={(v) => onChange(row.key, v)}
                min={row.min}
                max={row.max}
                step={row.step}
                disabled={disabled}
                readout={<span className="inline-block w-12 text-right font-mono">{row.format(values[row.key])}</span>}
            />
        </Field>
    ));
}

/**
 * The pose and the optional effects of a simulated camera view. A change re-renders the image
 * in the worker (debounced) and replaces it, which clears the previous run's results.
 */
export default function CameraPanel({ disabled }: { disabled: boolean }) {
    const { simulation, replaceSimulatedImage } = useEditorStore(
        useShallow((s) => ({ simulation: s.simulation, replaceSimulatedImage: s.replaceSimulatedImage })),
    );
    const [pose, setPose] = useState(simulation?.pose);
    const [effects, setEffects] = useState(simulation?.effects);
    const latest = useRef(0);

    useEffect(() => {
        const current = useEditorStore.getState().simulation;
        if (!current || !pose || !effects) return;
        if (current.pose === pose && current.effects === effects) return;
        const request = ++latest.current;
        let cancelled = false;
        const timer = setTimeout(() => {
            renderCameraView(current.target, current.page, pose, effects)
                .then((rendered) => {
                    if (cancelled || request !== latest.current) {
                        URL.revokeObjectURL(rendered.url);
                        return;
                    }
                    const previous = useEditorStore.getState().imageSrc;
                    replaceSimulatedImage(rendered.url, rendered.view);
                    if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
                })
                .catch((err: unknown) => {
                    if (!cancelled)
                        toast({
                            title: `Camera view failed: ${err instanceof Error ? err.message : String(err)}`,
                            tone: "error",
                        });
                });
        }, RENDER_DEBOUNCE_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [pose, effects, replaceSimulatedImage]);

    if (!pose || !effects) return null;

    return (
        <Panel title="Camera" bodyClassName="flex flex-col gap-2 [--field-label-w:4.5rem]">
            <Rows
                rows={POSE_ROWS}
                values={pose}
                onChange={(k, v) => setPose({ ...pose, [k]: v })}
                disabled={disabled}
            />
            <div className="border-t border-line" />
            <Rows
                rows={EFFECT_ROWS}
                values={effects}
                onChange={(k, v) => setEffects({ ...effects, [k]: v })}
                disabled={disabled}
            />
        </Panel>
    );
}
