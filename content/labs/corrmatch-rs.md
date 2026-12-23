---
title: "corrmatch"
summary: "CPU-first template matching for grayscale images, with a coarse-to-fine pyramid and optional rotation and scale."
group: metrology-matching
order: 2
languages: [rust, python, wasm]
mode: native
links:
  repo: "https://github.com/VitalyVorobyev/corrmatch-rs"
  docs: "https://vitalyvorobyev.github.io/corrmatch-rs/"
  crates: "https://crates.io/crates/corrmatch"
  pypi: "https://pypi.org/project/corrmatch/"
  npm: "https://www.npmjs.com/package/@vitavision/corrmatch"
algorithms: [template-match]
relatedAtlas: [fast-normalized-cross-correlation, integral-image, image-pyramid]
cover: images/labs/corrmatch-rs.webp
---

corrmatch is a template matching library for grayscale images. It searches a coarse-to-fine image pyramid, optionally over rotation and scale, and scores candidates with one of two metrics: zero-mean normalized cross-correlation (ZNCC) or mean squared difference (SSD). It runs on the CPU, has few dependencies, and is built for deterministic, reproducible matching.

A template is compiled once into a pyramid, together with the angles and scales to search. A matcher then takes an image and returns either the single best match or the top k matches sorted best first. Each match carries the subpixel position of the template's center in the original image, the angle in degrees clockwise, the scale, and a score. ZNCC scores fall roughly in the range from minus one to one, and higher is better; SSD is reported as a negative error, so higher is better there too.

The documentation is the generated API reference for the Rust crate. The library also ships as a Python package and a WebAssembly package.

The workbench button opens this site's editor with template matching selected on a rendered image of six identical brackets, turned to different angles and lying between other parts. A box around the upright bracket is the template. Run it to see every copy outlined with its score, then move the box onto another part or change a setting, such as the scale search, and run again. On your own image, draw a box around the pattern to find.

The library is for developers who need to locate a known pattern in an image without a learned model, and who care that the same input gives the same answer on every run.
