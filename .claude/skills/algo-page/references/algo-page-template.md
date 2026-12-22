---
# Required
title: "<Display name of the algorithm>"
date: YYYY-MM-DD
summary: "<One sentence, index-card length. Declarative. No narrative opening.>"
tags: ["<primary>", "<secondary>"]   # each from `tagValues` in src/lib/content/schema.ts
author: "Vitaly Vorobyev"

# Optional
domain: <one of `domainValues` in src/lib/content/schema.ts, e.g. features|geometry|calibration|targets>
tasks: [<zero or more of `taskValues` in src/lib/content/schema.ts, e.g. corner-detection, camera-calibration>]
difficulty: <beginner|intermediate|advanced>
draft: false
relatedPosts: ["<blog-slug>"]
relatedDemos: ["<demo-slug>"]
editorAlgorithmId: <chess-corners|chessboard|charuco|markerboard|ringgrid|radsym|puzzleboard|puzzlepole|template-match|shape-match|caliper|laser-stripe>
coverImage: "./images/<slug>/cover.png"
repoLinks: ["https://github.com/..."]
demoLinks: ["https://..."]

# Atlas relationship fields (optional)
prerequisites: []   # concept slugs this algorithm depends on
failureModes: []    # failure-mode page slugs (always empty in MVP)

# Quality + typed relations (optional) — see CLAUDE.md → "Relations field"
quality: <stub|canonical|historical>
relations:
  - type: <generalized_by|alternative_formulation_of|parallel_foundation_with|extended_by|compared_with|feeds_into|learned_alternative_of>
    target: <slug>
    confidence: <high|medium|low>
    caution: "<one-line note, optional>"
---

# Goal

<One paragraph. Input → output → defining property. Declarative.
No narrative opening, no rhetorical question, no named alternative tools,
no attribution — attribution lives in References.>

# Goal — example (delete)

> Detect <specific feature class> in <input domain>. Input:
> <input with domain and type>. Output: <output with type>.
> The algorithm is specific to <property that distinguishes it
> from generic alternatives>.

# Algorithm

<Define every symbol. One line per symbol. Use $...$ for inline math.>

Let $I: \Omega \to [0, 255]$ denote the grayscale image on pixel domain $\Omega$.
Let $<symbol>$ denote <meaning>.

<Define every named quantity with a display formula.>

$$
\text{<quantity name>}(x, y) = <expression>.
$$

<One sentence of glue at most between formulas. No intuition paragraphs.>

## Procedure

<Numbered procedure. Each step is one imperative sentence. No prose filler.>

1. <Step>.
2. <Step>.
3. <Step>.

<If the algorithm has multiple distinct terms or stages, use `## <Subsection>`
sections, each ending with a display formula and a one-line interpretation
of what the quantity measures. Keep it tight.>

# Implementation

<Core computation. Show the algorithm, not a library call. ≤ 40 lines.
One sentence lead-in of the form "The per-pixel response in Rust:".>

```rust
<Self-contained snippet. Imports only if essential. The code corresponds
line-by-line to the math in `# Algorithm`. No `main()`, no I/O,
no library entry-point calls. Show the computation itself.>
```

<Optional Python mirror. Use when the algorithm is naturally expressed
with NumPy-style vectorization.>

```python
<Core computation in Python. ≤ 30 lines.>
```

# Remarks

- <Declarative bullet. Complexity: $O(...)$ per frame / per iteration.>
- <Scale or parameter sensitivity.>
- <Known failure mode, one line.>
- <Scope: what the algorithm does not do.>
- <Measured performance, if numbers exist. Name workload, hardware,
  features, scope. Use verbatim data from the repo; do not invent.>
- <Common extension, named. Pointer to a follow-up post or repo if relevant.>

# References

1. <Primary source.> Authors. *Title.* Venue, Year. [link-text](url)
2. <Closest antecedent or extension, if relevant.>
3. <At most 5 entries total.>

<!-- Figures (illustration pass, SKILL §7.5). One per primitive below. Delete unused rows. -->

<!-- Pipeline figure — choose ONE of the two patterns below by stage count.

     ≤ 4 stages: inline Mermaid is fine (no asset file). flowchart LR or TB
     both acceptable; preview at 360 px width.

     ≥ 5 stages: GENERATED SVG only. flowchart LR is FORBIDDEN at this size
     because it overflows narrow viewports. Model the script on the canonical
     pattern at py/generate_gp_checkerboard_pipeline.py — matplotlib
     FancyBboxPatch boxes, snake layout (cols=3 wraps to 3+3+1...),
     ui `raised` figure patch (#f4f6f7), white axes, 12-pt labels, deterministic
     svg.hashsalt, accessibility post-pass injecting <title>/<desc>.
     A pipeline figure earns its place when it visualizes flow (snake
     wrap, parallel paths, fan-out, feedback) the numbered :::algorithm[...]
     cannot show at a glance — even if every box parallels a numbered step. -->

<!-- Pattern A — Mermaid for short pipelines (≤ 4 stages). -->

```mermaid
flowchart TB
    A["Stage 1"] --> B["Stage 2"]
    B --> C["Stage 3"]
```

<!-- Pattern B — Generated SVG for ≥ 5 stages. Script lives at
     py/generate_<slug>_pipeline.py; output committed at
     content/images/<slug>/pipeline.svg. Re-run with .venv/bin/python. -->

![<slug> pipeline: <one-sentence flow description>.](./images/<slug>/pipeline.svg)

<!-- Hand-authored SVG — store at content/images/<slug>/<name>.svg.
     Use for small fixed geometric schemes (< ~15 primitives). Place near the defining formula. -->

![Geometric arrangement described by the figure](./images/<slug>/<name>.svg)

<!-- Generated SVG — sibling script at py/generate_<slug>_<name>.py writes content/images/<slug>/<name>.svg.
     Use for data-driven figures: response surfaces, parametric regions, contour / density plots, etc.
     Model the script on py/generate_harris_eigenvalue_regions.py (deterministic, accessible; colours copied from the ui/editorial tokens, see _shared/illustrations.md, never the Tailwind palette).
     Run with: .venv/bin/python py/generate_<slug>_<name>.py -->

![Caption describing what the generated plot shows](./images/<slug>/<name>.svg)

<!-- Placeholder — use ONLY for figures that genuinely depend on algorithm output on real-image data.
     For mathematical plots, write the generator script instead. -->

<!-- TODO figure: <one-line description of the missing figure> -->

<!-- Template for content/algorithms/*.md only. For blog posts, use tech-writer.
     Delete the "Goal — example" block and any placeholder text before publishing. -->
