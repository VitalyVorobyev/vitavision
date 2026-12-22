---
title: "calib-targets"
summary: "Detects chessboard, ChArUco, PuzzleBoard and marker-board calibration targets from grayscale images."
group: detection-targets
order: 2
languages: [rust, python, wasm, c]
mode: native
links:
  repo: "https://github.com/VitalyVorobyev/calib-targets-rs"
  docs: "https://vitalyvorobyev.github.io/calib-targets-rs/"
  crates: "https://crates.io/crates/calib-targets"
  pypi: "https://pypi.org/project/calib-targets/"
  npm: "https://www.npmjs.com/package/@vitavision/calib-targets"
algorithms: [chessboard, charuco, markerboard, puzzleboard, puzzlepole]
builtOn: [chess-corners]
relatedAtlas: [puzzleboard, topological-grid-recovery, shu-topological-grid, aruco-fiducial-markers, apriltag, homography]
relatedPosts: [02-topological-grid-reconstruction]
cover: images/labs/calib-targets.webp
---

calib-targets-rs detects calibration targets in grayscale images: plain chessboards, ChArUco boards, PuzzleBoards, PuzzlePole cylinders and checkerboards with circle markers. It ships as Rust crates, Python bindings, WebAssembly bindings and a stable C ABI. One grid-first core serves every target, and each family returns typed results that share a corner vocabulary.

The targets differ in how much they identify. A chessboard returns labelled corners with the origin at the visual top-left, but the corners carry no identity. A ChArUco board has ArUco markers in its white squares, so each labelled corner gets a globally unique ID and partial views still decode. A PuzzleBoard encodes a 501 by 501 master pattern in dots at the edge midpoints, so any visible fragment yields the same absolute corner IDs as a full view. A marker board uses three large circle markers to fix a unique origin.

The workbench buttons open this site's editor with one of the five detectors and a matching sample image selected. Run a detector to see the labelled grid, then switch targets to compare what each one returns for the same kind of scene.

The library is for people choosing a calibration target and for people wiring target detection into a calibration pipeline. In the editor, the detectors can also try the library's preset configurations and keep the best result, draw each corner's position uncertainty, and save the raw result as JSON.
