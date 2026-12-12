# Verification ledger

Committed record of which Atlas pages (and research notes) have been checked against
their cited sources, by what, and with what findings. Written by the `atlas-verify`
skill and `paper-ingest` Step 7; read with `bun run atlas:verify-status`. It is never
deployed, never indexed, and never imported from `src/**`. There is no frontmatter
field and no reader-visible badge.
## Layout

- `<slug>.json` - one file per published page.
- `notes/<source-id>.json` - one file per research note (verified at ingestion).
## Reading a file

- `status`: `verified` (no findings), `verified-with-findings`, or `blocked`
  (`blockedReason`: unreadable primary source, or no source at all).
- `verifier`, `verifiedAt`: the model that ran and when. A Sonnet entry with any
  `mismatch` should have been re-run with Opus (`runNote` says so).
- `counts`: totals per verdict (`match`, `mismatch`, `not-in-source`, `unverifiable`).
- `matches[]`: compact `claim` + verbatim `sourceQuote` + `sourceLocator`.
- `findings[]`: every non-match claim in full, with the page's quoted `claim`,
  `location`, the source's quote and locator, `note`, `proposedFix`, and `resolution`
  (`null` = open, else `fixed | accepted | wontfix` + `ref` + `date`).
  `quoteVerified: false` means the quote was not found in the cache: read the source.
- `omissions[]`: assumptions or failure conditions the source insists on and the page
  leaves out. Open until resolved, like findings.
## Staleness

`pageHash` is the sha256 of the page file; each `sources[]` row records a cache file
and its sha256. `bun run atlas:verify-status` recomputes them:

- `stale` - the page, or a source cache file that is present, differs from the ledger.
  A fix edits the page, so every fix is followed by a re-verification.
- `unknown-source` - a recorded cache file is absent on this machine. Caches are
  gitignored (`bun run papers:fetch` restores them), so absence is not staleness.
- `open-findings` - unresolved findings or omissions remain.
- `blocked`, `unverified`, `verified` as named.
Validate with `bun run atlas:verify check`. Never hand-edit hashes, counts or status.
