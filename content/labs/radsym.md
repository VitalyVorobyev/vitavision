---
title: "radsym"
summary: "Radial-symmetry center voting, subpixel refinement and support scoring for finding circles and ellipses."
group: detection-targets
order: 4
languages: [rust, python, wasm]
mode: native
links:
  repo: "https://github.com/VitalyVorobyev/radsym"
  demo: "https://vitalyvorobyev.github.io/radsym/demo/"
  docs: "https://vitalyvorobyev.github.io/radsym/"
  crates: "https://crates.io/crates/radsym"
  pypi: "https://pypi.org/project/radsym/"
  npm: "https://www.npmjs.com/package/@vitavision/radsym"
algorithms: [radsym]
relatedAtlas: [loy-fast-radial-symmetry, ni-generalized-fast-radial-symmetry, fitzgibbon-direct-ellipse-fit]
cover: images/labs/radsym.webp
---

radsym is a Rust library for radial-symmetry detection. It finds circles and ellipses in three composable stages: gradient-based center voting, subpixel refinement, and support scoring.

Proposals come from FRST or RSD voting over the image gradient. Refinement ends with a fit to the whole edge of the circle or ellipse and reports the uncertainty of the center and the radius. The support score is roughly the fraction of the shape that is visible, so one threshold separates targets from background. Any stage can be used alone, and the one-call pipelines `detect_circles` and `detect_ellipses` chain all three. The only dependencies are `nalgebra` and `thiserror`, and the same input always produces the same output.

The library also ships as a Python package and a WebAssembly package. The ringgrid detector uses radsym for its radial-symmetry proposals.

The workbench button opens this site's editor with the radial-symmetry algorithm selected on the ring-grid sample image, which contains many circular features. Run it to see the detected circles drawn over the outer edges of the rings, with the FRST heatmap one switch away, then change the configuration and run again. The library's own browser demo is linked below.

The library is for readers who want to see how center voting behaves and for developers who need circle or ellipse centers without a full detector around them.
