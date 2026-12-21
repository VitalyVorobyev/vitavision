---
title: "vision-metrology"
summary: "Subpixel calipers, primitive fitting and shape matching for machine-vision measurement, in Rust and Python."
group: metrology-matching
order: 1
languages: [rust, python]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/vision-metrology"
  demo: "https://vitalyvorobyev.github.io/vision-metrology/playbook/"
  docs: "https://vitalyvorobyev.github.io/vision-metrology/book/"
  crates: "https://crates.io/crates/vision-metrology"
  pypi: "https://pypi.org/project/vision-metrology/"
builtOn: [corrmatch-rs]
relatedAtlas: [fitzgibbon-direct-ellipse-fit, lucas-kanade, ransac, image-pyramid]
cover: images/labs/vision-metrology.webp
---

vision-metrology is a Rust library with Python bindings for industrial machine-vision measurement. The workflow it supports has four steps: locate a part, measure it with subpixel calipers, fit primitives with outlier rejection, and report the result in millimetres through a camera calibration.

The guides cover shape-based object detection, including building a model, polarity, contrast tuning, scale invariance and saving models. They cover measuring a located part with rect, arc, radial and strip calipers, and where an edge is placed: at the gradient peak, the midpoint or the half-contrast point. They also cover tracking a bead, where a prior curve is refined by strip calipers. A measurement that is rejected carries a `RejectReason`, and `explain` traces why it failed.

The library is pure Rust. A first measurement is a few lines in either language: a strip caliper across a bright bar returns its width in pixels, and a calibrated plane maps pixels to millimetres.

The playbook is an interactive WebAssembly playground that runs the library in the page. Its recipes cover edges and contour primitives, shape fitting, an interactive 1-D caliper, laser stripe extraction, bead tracking and 360-degree shape matching, each with adjustable parameters. The book collects the guides.

The library is for engineers who build gauging and inspection software and need to know how a number was obtained as well as its value.
