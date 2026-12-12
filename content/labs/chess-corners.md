---
title: "chess-corners"
summary: "Subpixel detection of chessboard X-junctions with a local two-axis descriptor."
group: detection-targets
order: 1
languages: [rust, python, wasm]
mode: native
links:
  repo: "https://github.com/VitalyVorobyev/chess-corners-rs"
  demo: "https://vitalyvorobyev.github.io/chess-corners-rs/demo/"
  docs: "https://vitalyvorobyev.github.io/chess-corners-rs/"
  crates: "https://crates.io/crates/chess-corners"
  pypi: "https://pypi.org/project/chess-corners/"
  npm: "https://www.npmjs.com/package/@vitavision/chess-corners"
algorithms: [chess-corners]
relatedAtlas: [chess-corners, duda-radon-corners, chessboard-x-corner-detection]
relatedPosts: [01-chesscorners]
cover: images/labs/chess-corners.webp
---

chess-corners-rs is a Rust workspace that detects chessboard X-junctions, the points where four alternating dark and bright cells meet. For each corner it returns a subpixel position and a local two-axis descriptor that calibration, pose-estimation and overlay code can use directly.

The detector offers two responses, the ChESS ring response and a Radon ray-sum response. Each has its own subpixel localizer, and an optional saddle-point refiner can follow either one. A coarse-to-fine pyramid handles scale, and each corner can carry a position covariance that combines noise with the localizer's systematic error. The Rust API, the Python package, the WebAssembly package and the command-line tool all read the same `DetectorConfig` schema.

The workbench button opens this site's editor with the ChESS detector and a chessboard sample image already selected. Press Run to see the detected corners drawn over the image, then change the configuration and run again. The editor runs the WebAssembly package, so the configuration it shows is the library's own.

The library is for anyone who needs chessboard corners as the first step of camera calibration, and for readers who want to see how the ChESS and Radon responses behave on a real image. The library's own browser demo is linked below.
