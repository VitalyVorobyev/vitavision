import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Button, ButtonLink, Callout } from "@vitavision/ui";
import LoadingIndicator from "../shared/LoadingIndicator";
import { isReloading } from "../../lib/staleChunk";

const reload = () => window.location.reload();

interface BoundaryProps {
    /** Changes with every navigation; a change clears the error. */
    locationKey: string;
    children: ReactNode;
}

interface BoundaryState {
    failed: boolean;
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
    state: BoundaryState = { failed: false };

    static getDerivedStateFromError(): BoundaryState {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("Page failed:", error, info.componentStack);
    }

    componentDidUpdate(prevProps: BoundaryProps, prevState: BoundaryState) {
        // `prevState.failed`: the navigation that failed brings its new key together with the error.
        if (this.state.failed && prevState.failed && prevProps.locationKey !== this.props.locationKey) {
            // oxlint-disable-next-line react/no-did-update-set-state -- guarded: runs once per navigation
            this.setState({ failed: false });
        }
    }

    render() {
        if (!this.state.failed) return this.props.children;
        // A stale chunk is already being answered with a reload.
        if (isReloading()) return <LoadingIndicator className="flex-1 py-32" />;

        return (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
                <p className="text-lg">This page could not be loaded.</p>
                <div className="flex gap-3">
                    <Button variant="primary" onClick={reload}>
                        Reload
                    </Button>
                    <ButtonLink asChild>
                        <Link to="/">Home</Link>
                    </ButtonLink>
                </div>
            </div>
        );
    }
}

/**
 * A chunk that failed inside a page that still stands: a detector in the editor, say. The page keeps
 * its work and says that a part is missing. Gone after the next navigation, and never shown next to
 * the boundary's own error, which replaces it.
 */
function MissingPartNotice({ locationKey }: { locationKey: string }) {
    const [failedKey, setFailedKey] = useState<string | null>(null);

    useEffect(() => {
        const onError = () => {
            if (!isReloading()) setFailedKey(locationKey);
        };
        window.addEventListener("vite:preloadError", onError);
        return () => window.removeEventListener("vite:preloadError", onError);
    }, [locationKey]);

    if (failedKey !== locationKey) return null;
    return (
        <Callout
            tone="error"
            className="fixed bottom-4 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 bg-surface shadow-lg"
            actions={<Button onClick={reload}>Reload</Button>}
        >
            Part of this page could not be loaded.
        </Callout>
    );
}

/** The error page of every route: one sentence, a reload and the way home. */
export default function RouteErrorBoundary({ children }: { children: ReactNode }) {
    const { key } = useLocation();
    return (
        <Boundary locationKey={key}>
            {children}
            <MissingPartNotice locationKey={key} />
        </Boundary>
    );
}
