---
title: "calibration-rs"
summary: "Camera calibration from images to a validated metric model: intrinsics, rigs, hand-eye and laser planes."
group: calibration
order: 1
languages: [rust, python]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/calibration-rs"
  demo: "https://vitalyvorobyev.github.io/calibration-rs/demo/"
  docs: "https://vitalyvorobyev.github.io/calibration-rs/book/"
  crates: "https://crates.io/crates/vision-calibration"
  pypi: "https://pypi.org/project/vision-calibration/"
relatedAtlas: [zhang-planar-calibration, tsai-lenz-handeye, camera-distortion-models, bundle-adjustment]
cover: images/labs/calibration-rs.webp
---

calibration-rs, published as vision-calibration, calibrates cameras from Rust and Python. Point it at a folder of calibration images and it returns intrinsics and distortion, multi-camera rig extrinsics, hand-eye transforms and laser-plane geometry. It keeps per-feature residuals for inspection and writes JSON checkpoints a long run can resume from.

Each calibration is a problem type driven through the same session API: planar intrinsics, including the tilt of a Scheimpflug sensor, rig extrinsics, single-camera and rig hand-eye, and laser-line devices. The largest problem is a joint bundle adjustment of hand-eye and laser geometry for a laser-profiling station. Linear initialisation, for example Zhang's method for intrinsics and Tsai-Lenz for hand-eye, is followed by Levenberg-Marquardt refinement.

Calibration Studio is the desktop app for running a calibration end to end and looking at the result: reprojection errors, parameter uncertainty, residual and distortion maps, and the 3D rig geometry. The demo linked below is a read-only build of Studio that runs in the browser on recorded data, so no install and no back end are needed.

The book covers getting started, the architecture, and how to write a dataset manifest.

The library is for engineers who calibrate cameras, rigs and laser profilers and want to see why a calibration is good or bad.
