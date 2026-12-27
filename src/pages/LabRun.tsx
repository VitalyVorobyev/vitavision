import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { ButtonLink, toast } from "@vitavision/ui";
import { AppShell, SplitPane } from "@vitavision/workbench";
import { ArrowLeft } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import CanvasWorkspace from "../components/editor/CanvasWorkspace";
import EditorGallery from "../components/editor/EditorGallery";
import EditorHeader from "../components/editor/EditorHeader";
import EditorStatusBar from "../components/editor/EditorStatusBar";
import TouchFeatureNav from "../components/editor/TouchFeatureNav";
import { loadImage } from "../components/editor/hooks/useImageFiles";
import EditorRightPanel from "../components/editor/panels/EditorRightPanel";
import { labRunSeo } from "../components/seo/pageSeo.ts";
import SeoHead from "../components/seo/SeoHead.tsx";
import ErrorBoundary from "../components/ui/ErrorBoundary";
import { readDeepLink } from "../hooks/useEditorDeepLink";
import useRunLab, { type RunLab } from "../hooks/useRunLab";
import useViewportMode from "../hooks/useViewportMode";
import { SAMPLE_GALLERY_IMAGES } from "../store/editor/galleryImages";
import { useEditorStore } from "../store/editor/useEditorStore";
import NotFound from "./NotFound";

/** The shell fills the viewport under the site header (64 px); `AppShell` defaults to the whole of it. */
const SHELL = "h-[calc(100dvh-64px)] animate-in fade-in";

/** Where the shell remembers the right panel's width and the touch layouts' split sizes. */
const STORAGE_KEY = "vitavision-editor";

function PhoneNotice({ lab }: { lab: RunLab }) {
    return (
        <div className="flex h-[calc(100dvh-64px)] flex-col items-center justify-center gap-4 px-4 text-center animate-in fade-in">
            <h1 className="text-xl font-semibold tracking-tight">Open this page on a tablet or a computer</h1>
            <ButtonLink asChild icon={<ArrowLeft />}>
                <Link to={`/labs/${lab.slug}`}>{lab.title}</Link>
            </ButtonLink>
        </div>
    );
}

/** Take the store into `lab` with what the address asks for; `opening` while its sample is being loaded. */
function useLabSession(lab: RunLab): { ready: boolean; opening: boolean } {
    const [searchParams] = useSearchParams();
    const { key, search } = useLocation();
    const linkKey = `${key}${search}`;
    const link = useMemo(() => readDeepLink(searchParams, lab), [searchParams, lab]);
    const sample = SAMPLE_GALLERY_IMAGES.find((image) => image.sampleId === link.sampleId) ?? null;
    const [failed, setFailed] = useState<string | null>(null);

    const { ready, imageSrc } = useEditorStore(
        useShallow((s) => ({ ready: s.labSlug === lab.slug && s.appliedLinkKey === linkKey, imageSrc: s.imageSrc })),
    );

    useLayoutEffect(() => {
        useEditorStore.getState().enterLab(lab.slug, { ...link, sampleId: sample?.sampleId ?? null, key: linkKey });
    }, [lab, link, sample, linkKey]);

    const opening = ready && imageSrc === null && sample !== null && failed !== linkKey;
    useEffect(() => {
        if (!opening || !sample) return;
        let cancelled = false;
        loadImage(sample.src).then(
            ({ width, height }) => {
                if (cancelled) return;
                useEditorStore.getState().setImage(sample.src, width, height, sample.name, sample.sampleId);
            },
            () => {
                if (cancelled) return;
                toast({ title: `Cannot open ${sample.name}`, tone: "error" });
                setFailed(linkKey);
            },
        );
        return () => {
            cancelled = true;
        };
    }, [opening, sample, linkKey]);

    // Uploads and simulated views are released when the page is left. The release waits a task and is
    // skipped when the page is mounted again by then: StrictMode (dev) unmounts and remounts every
    // component once on mount, which would revoke an image the target generator has just handed over.
    const mountedRef = useRef(false);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            setTimeout(() => {
                if (!mountedRef.current) useEditorStore.getState().leaveLab();
            }, 0);
        };
    }, []);

    return { ready, opening };
}

function Workbench({ lab }: { lab: RunLab }) {
    const { ready, opening } = useLabSession(lab);
    const { galleryMode, setGalleryMode, imageSrc, imageName } = useEditorStore(
        useShallow((s) => ({
            galleryMode: s.galleryMode,
            setGalleryMode: s.setGalleryMode,
            imageSrc: s.imageSrc,
            imageName: s.imageName,
        })),
    );
    const { isPhone, isTouchTablet, isLandscape } = useViewportMode();

    if (isPhone) return <PhoneNotice lab={lab} />;

    const gallery = galleryMode || imageSrc === null;
    const header = (
        <EditorHeader
            lab={lab}
            imageName={gallery ? null : (imageName ?? "Image")}
            onGallery={() => setGalleryMode(true)}
        />
    );

    if (!ready || opening || gallery) {
        return <AppShell className={SHELL} header={header} main={ready && !opening && <EditorGallery lab={lab} />} />;
    }

    const canvasArea = (
        // Transparency-grid background: two 4×4 squares tiled in an 8×8 SVG.
        // Light: white bg / #e5e7eb squares. Dark: #181818 bg / #282828 squares.
        // The previous base64 encoded invalid path data (underscores as spaces +
        // a stray non-printable byte), so the pattern never rendered. Fixed here.
        <div className="relative h-full overflow-hidden bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI4IiBoZWlnaHQ9IjgiIGZpbGw9IiNmZmYiLz48cmVjdCB4PSIwIiB5PSIwIiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlN2ViIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2U1ZTdlYiIvPjwvc3ZnPg==')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI4IiBoZWlnaHQ9IjgiIGZpbGw9IiMxODE4MTgiLz48cmVjdCB4PSIwIiB5PSIwIiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjMjgyODI4Ii8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iIzI4MjgyOCIvPjwvc3ZnPg==')]">
            <ErrorBoundary>
                <CanvasWorkspace />
            </ErrorBoundary>
            <TouchFeatureNav />
        </div>
    );

    if (isTouchTablet) {
        return (
            <AppShell
                className={SHELL}
                header={header}
                main={
                    <SplitPane
                        orientation={isLandscape ? "horizontal" : "vertical"}
                        sizedPane="end"
                        defaultSize={isLandscape ? 320 : 384}
                        minSize={isLandscape ? 260 : 240}
                        maxSize={isLandscape ? "60%" : "75%"}
                        storageKey={`${STORAGE_KEY}:${isLandscape ? "touch-right" : "touch-bottom"}`}
                        aria-label="Resize algorithm panel"
                        key={isLandscape ? "landscape" : "portrait"}
                    >
                        {canvasArea}
                        <div className="h-full bg-ground">
                            <EditorRightPanel lab={lab} variant="touch" />
                        </div>
                    </SplitPane>
                }
                bottom={<EditorStatusBar />}
            />
        );
    }

    return (
        <AppShell
            className={SHELL}
            header={header}
            main={canvasArea}
            right={<EditorRightPanel lab={lab} />}
            rightLabel="Algorithm panel"
            rightSize={{ defaultSize: 320, minSize: 280, maxSize: 600 }}
            storageKey={STORAGE_KEY}
            bottom={<EditorStatusBar />}
        />
    );
}

/** `/labs/:slug/run`: the lab's algorithms on its sample images or the user's own. */
export default function LabRun() {
    const lab = useRunLab();
    if (!lab) return <NotFound />;
    return (
        <>
            <SeoHead {...labRunSeo(lab)} />
            <Workbench key={lab.slug} lab={lab} />
        </>
    );
}
