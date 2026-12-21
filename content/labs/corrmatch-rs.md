---
title: "corrmatch"
summary: "CPU-first template matching for grayscale images, with a coarse-to-fine pyramid and optional rotation."
group: metrology-matching
order: 2
languages: [rust, python]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/corrmatch-rs"
  docs: "https://vitalyvorobyev.github.io/corrmatch-rs/"
  crates: "https://crates.io/crates/corrmatch"
  pypi: "https://pypi.org/project/corrmatch/"
relatedAtlas: [fast-normalized-cross-correlation, integral-image, image-pyramid]
cover: images/labs/corrmatch-rs.webp
---

corrmatch is a template matching library for grayscale images. It searches a coarse-to-fine image pyramid, optionally over rotation, and scores candidates with one of two metrics: zero-mean normalized cross-correlation (ZNCC) or sum of squared differences (SSD). It runs on the CPU, has few dependencies, and is built for deterministic, reproducible matching.

A template is compiled once into a pyramid, with optional banks of rotated copies. A matcher then takes an image and returns either the single best match or the top k matches sorted best first. Each match carries the top-left position in the original image, with subpixel refinement, the angle in degrees clockwise when rotation is enabled, and a score. ZNCC scores fall roughly in the range from minus one to one, and higher is better; SSD is reported as a negative error, so higher is better there too.

The documentation is the generated API reference for the Rust crate. A Python package, corrmatch, is published on PyPI.

The library is for developers who need to locate a known pattern in an image without a learned model, and who care that the same input gives the same answer on every run.
