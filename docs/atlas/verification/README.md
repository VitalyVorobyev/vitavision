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
- `verifier`, `verifiedAt`: the model that ran and when. Opus verifies every page; an
  entry by another model should be re-run with Opus.
- `counts`: totals per verdict (`match`, `derived`, `mismatch`, `not-in-source`,
  `unverifiable`), always recomputed by the helper. `match` and `derived` are verified
  entries; the other three are findings. Ledgers written before `derived` existed lack the
  field; it defaults to 0.
- `matches[]`: compact `claim` + verbatim `sourceQuote` + `sourceLocator`.
- `derived[]`: statements the page computes itself from quoted source inputs; `note` holds the
  verifier's check of the derivation (an incorrect derivation is a `mismatch` finding).
- `findings[]`: every non-match claim in full, with the page's quoted `claim`,
  `location`, the source's quote and locator, `note`, `proposedFix`, and `resolution`
  (`null` = open, else `fixed | accepted | wontfix` + `ref` + `date`).
  Optional `category` (e.g. `implementation-detail`: a choice presented as the paper's, not in
  any source) and `sourceId` (the source that was consulted). `quoteVerified: false` means the quote was not found in the cache: read the source.
- `omissions[]`: assumptions or failure conditions the source insists on and the page
  leaves out. Open until resolved, like findings.
`sources[]` lists the page's own sources plus any related source (the primary source of a page
this page points to) that an item cited, each with its cache hash; a source row's `reason`
carries a reported `source_version_mismatch` or `text-empty`.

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
