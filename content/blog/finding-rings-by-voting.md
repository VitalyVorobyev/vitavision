---
title: "Finding rings by voting"
date: 2027-05-04
summary: "Fast radial symmetry voting from a gradient field, the cheaper magnitude-only variant, and what actually made the voting fast in radsym 0.5."
tags: ["feature-detection", "voting", "performance"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/radsym", "https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/radsym/demo/"]
relatedAlgorithms: ["loy-fast-radial-symmetry", "ni-generalized-fast-radial-symmetry", "image-gradient", "non-maximum-suppression"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1500 to 1700 words.


The demo URL is inferred from `radsym/.github/workflows/docs.yml`, which says it deploys "the WASM demo at /demo/" under the site root, and from `radsym/docs/development/voting-performance.md`, which names the performance page as `https://VitalyVorobyev.github.io/radsym/performance/`. Verify before use. Barnes et al. (RSD) has no Atlas page.

**Sources read.** `radsym/book/src/algorithms/frst.md`, `radsym/book/src/algorithms/rsd.md`, `radsym/docs/development/voting-performance.md`, `radsym/docs/development/performance.md`, `radsym/CHANGELOG.md`, `radsym/README.md`, `radsym/.github/pages/performance/data.json`, `radsym/docs/ringgrid-proposals.md`.

**Opening move.** Proposed: ringgrid ([post 2](/private/blog/ring-centres-under-blur)) needs a proposal stage that finds ring centres in an image without knowing the marker's size exactly. radsym is that stage, and ringgrid depends on it (`ringgrid/Cargo.toml` pins `radsym = 0.5`). The situation: adaptive detection runs the voting several times over the same gradient with overlapping radius ranges. Author to confirm.

**Framing question.** "How can a ring's centre be found by voting without a three-dimensional Hough accumulator, and how fast can that voting go?"

**Sections.**

1. **The Hough cost.** A circle Hough transform accumulates in $(x,y,r)$, which scales poorly with image size and radius range. FRST uses gradient orientation so that each pixel votes for one location per radius. Takeaway: the gradient direction removes a dimension.
2. **Affected pixels.** For radius $n$, pixel $p$ votes at $p_{+}=p+\mathrm{round}(\hat{\mathbf g}(p)\,n)$ and $p_{-}=p-\mathrm{round}(\hat{\mathbf g}(p)\,n)$. Introduces *affected pixel* and polarity modes (bright, dark, both). Takeaway: the sign of the gradient says whether the centre is brighter or darker.
3. **Two accumulators and a strictness exponent.** The orientation projection $O_n$ counts votes with sign and the magnitude projection $M_n$ sums gradient magnitude. The contribution is $F_n=|\tilde O_n|^{\alpha}\,\tilde M_n$ after normalisation, with $\alpha=2$ by default. Interpretation: orientation-inconsistent votes are suppressed quadratically, so strong random gradients do not pile up into a false centre. Takeaway: $\alpha$ trades selectivity against response on imperfect targets.
4. **RSD: drop the orientation accumulator.** Barnes and colleagues' variant keeps only $M_n$. It cannot tell coherent convergence from strong random gradients, which is the price of speed. Takeaway: use RSD for a coarse proposal stage that a discriminative refinement will filter anyway.
5. **Where the time goes.** Voting is 67 to 76 percent of end-to-end `detect_circles` time. The voting is bandwidth-bound, not compute-bound; the larger win came from a cache-blocked box blur, about 7 times faster alone, with bit-identical output. Takeaway: count passes over large arrays before counting arithmetic.
6. **Parallel and deterministic.** In 0.5.0 the fused pass votes fixed row partitions that depend only on the largest radius, so output is bit-identical for any thread count, with `rayon` on or off. Several radius bands over one gradient are voted in one call, `rsd_response_fused_bands`, with each distinct radius voted once. Takeaway: determinism is a design constraint that costs about 3.5 percent single-threaded here.
7. **When not to use the fast path.** The fused variant drops the orientation term. On clean synthetic disks peaks agree; on real cluttered images they do not. Takeaway: speed that changes the answer needs a validation on your own imagery.

**Figures.**

- Heatmap and detection overlays on the ringgrid sample: the demo sample `radsym/demo/samples/ringgrid.png` and `radsym/demo/samples/dense-field.png` can be the input; the overlay must be generated with the radsym diagnostics module or by screenshotting the deployed demo.
- Voting geometry (a gradient vector, $p_+$ and $p_-$ at radius $n$): must be generated.
- Stage breakdown bars from the performance page: the page has `radsym/.github/pages/performance/img/ringgrid.png` and others; the chart itself is rendered from `data.json`, so it must be re-rendered if the data are refreshed.

**Interactive element.** Link to radsym's deployed demo (URL inferred, see above): the demo switches between FRST, FRST fused, RSD and RSD fused and exposes the configuration. No new illustration is needed.

**Numbers.**

- Version 0.5.0 performance (`radsym/CHANGELOG.md`). Conditions as stated: "`ringgrid_proposal_bench` / `ringgrid_consumer`, a 720×540 ring-grid capture, Scharr gradient, threshold 5 % of the peak magnitude, both polarities, `unsafe-opt`; 12-core Apple Silicon, other load present (median of criterion runs; 0.4.4 and 0.5.0 interleaved)". Columns 0.4.4, 0.5.0 no `rayon`, 0.5.0 `rayon` 1 thread, 0.5.0 `rayon` 12 threads:
  - `rsd_response_fused`, radii 4..=42: 11.6 ms, 12.0 ms, 11.9 ms, 3.3 ms
  - 16 adaptive bands (1052 radii, 141 distinct), one `rsd_response_fused` each: 282 ms, 287 ms, 285 ms, 78 ms
  - the same 16 bands, `rsd_response_fused_bands`: not available, 74 ms, 74 ms, 14 ms
  - "The source-row partitions cost the sequential fused pass ~3.5 % (11.27 → 11.66 ms in a dedicated interleaved run) for the parallel speedup."
- Where the time goes (`voting-performance.md`; "single-thread on an Apple M4 Pro"): voting is "**67–76 %** of end-to-end `detect_circles` (e.g. synthetic-1024: 25.7 ms of 38.4 ms; surface-hole 2048×1536: 137.3 ms of 180.8 ms)"; the 0.4.1 cache-blocked blur rewrite "cut the dominant per-radius Gaussian blur cost by roughly 7×"; fused voting "~2.4–2.6× faster than serial unfused". The document itself marks its rayon table (serial 13.96 ms, rayon 4.26 ms, 3.3× on a ringgrid 720×540 image; 501 ms and 123 ms, 4.1× on a 2048×1536 image) as predating 0.4.1 and "not re-measured"; do not quote that table as current.
- Fused against unfused disagreement on real images (pre-0.4.1 speedups, "unaffected" by the blur change): "3 / 60 (max displacement 97 px)" of fused proposals land within 2 px of unfused on the ringgrid image; "0 / 10 (max 125 px)" on surf1.
- Cross-check against the published performance data (`radsym/.github/pages/performance/data.json`, `meta`: "Apple M4 Pro", rustc 1.95.0, `git_sha` a2646e4, `git_dirty` true, generated 2026-07-05, 50 repeats, single thread): synthetic disk 1024 end-to-end 63.594 ms, against 38.4 ms in `voting-performance.md` for what the document calls synthetic-1024. The two disagree, probably because the data file predates the 0.4.1 blur rewrite. Re-run `radsym/crates/radsym/examples/perf_export.rs` before quoting any end-to-end number.
- The claim "roughly a **2x wall-clock speedup**" for RSD over FRST in `radsym/book/src/algorithms/rsd.md` is not supported by the same data file: unfused FRST 35.194 ms against unfused RSD 30.672 ms at 1024, and fused FRST 13.857 ms against fused RSD 13.97 ms. The speedup comes from the fused variants, not from dropping the orientation term. Treat the 2x claim as unverified until the benchmark is re-run.

**Code.** Verified against `radsym/README.md`, `radsym/book/src/algorithms/frst.md`, `rsd.md` and `radsym/crates/radsym-py/examples/detect_ringgrid_frst.py`.

- Rust: `ImageView::from_slice(&data, size, size)`, `sobel_gradient(&image)`, `FrstConfig::default()` with `config.radii = vec![9, 10, 11]`, `frst_response(&gradient, &config)`, `NmsConfig::default()`, `extract_proposals(&response, &nms, Polarity::Bright)`; one call `detect_circles(&image, &DetectCirclesConfig::for_radii([9, 10, 11]).polarity(Polarity::Bright).radius_hint(10.0).min_score(0.2))`. Bands: `RsdBand::new((4..=27).collect(), 0.5)`, `RsdBandsConfig::new(bands, gradient_threshold, Polarity::Both)`, `rsd_response_fused_bands(&gradient, &config)`.
- Python: `radsym.sobel_gradient(image)`, `radsym.FrstConfig(...)`, `radsym.frst_response(gradient, config)`, `radsym.extract_proposals(...)`, `radsym.rsd_response_fused(gradient, config)` (from the example scripts); `radsym.detect_circles` is implemented in `radsym/crates/radsym-py/src/lib.rs` but its Python signature was not read.

**Only you can supply.**

- A fresh run of `perf_export` on the 0.5.0 tree, plus the settled number for RSD against FRST. Without it the post cannot say how much speed RSD buys.
- The ring-grid image you want as the hero figure (the repo has `ringgrid.png` as a demo sample).
- A decision on scope: this post stays at proposals and voting, and leaves score, refinement and ellipse fitting to a later post.

**Risks.**

- The unverified RSD 2x claim above. The post should not repeat it.
- `voting-performance.md` was written against 0.4.x and is partly stale; trust the CHANGELOG for 0.5.0 numbers.
- Loy and Zelinsky's paper appears as "2002" in the README module table and "2003, IEEE TPAMI 25(8)" in the book's reference; the reference is the 2003 journal paper. Check the year in `content/algorithms/loy-fast-radial-symmetry.md` and use that one.
