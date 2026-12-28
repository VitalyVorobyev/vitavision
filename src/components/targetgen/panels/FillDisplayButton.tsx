import { Button } from "@vitavision/ui";

/**
 * Sets the largest grid that keeps the square size. The work is injected: it renders through the
 * WASM worker, which a design-synced panel must not import.
 */
export default function FillDisplayButton({ fillDisplay }: { fillDisplay: () => void }) {
    return (
        <Button
            className="col-span-2 w-full"
            onClick={fillDisplay}
            title="Set rows and columns to the most that fit this display at this square size"
        >
            Fill display
        </Button>
    );
}
