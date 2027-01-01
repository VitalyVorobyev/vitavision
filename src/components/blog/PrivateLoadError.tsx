import { Button } from "@vitavision/ui";

/** A private page whose data did not load. The retry is a full page load, so that Access can show its login. */
export default function PrivateLoadError() {
    return (
        <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
            <p className="text-lg">The drafts could not be loaded.</p>
            <Button variant="primary" className="pointer-coarse:h-11" onClick={() => window.location.reload()}>
                Retry
            </Button>
        </div>
    );
}
