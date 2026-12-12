/**
 * Footer disclosure shown below the relations sidebar on Atlas pages.
 * Discloses that the page is distilled from the source paper by an AI model and
 * checked against its cited sources by a second one (ledger: docs/atlas/verification/).
 */
export default function AIDisclosure() {
    return (
        <div className="mt-3 px-3.5 py-2.5 border border-dashed border-line rounded-panel font-mono text-[11px] leading-[1.5] text-fg-muted">
            <span aria-hidden="true" className="text-ink-violet mr-1">
                ✦
            </span>
            This page was distilled from the source paper by Claude and checked claim by claim against its cited sources
            by a second AI model.
        </div>
    );
}
