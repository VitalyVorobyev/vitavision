---
title: "ringgrid"
summary: "Detects coded ring-grid targets and reports subpixel centres, cell labels and the board homography."
group: detection-targets
order: 3
languages: [rust, python, wasm, cpp]
mode: native
links:
  repo: "https://github.com/VitalyVorobyev/ringgrid"
  demo: "https://vitalyvorobyev.github.io/ringgrid/demo/"
  docs: "https://vitalyvorobyev.github.io/ringgrid/"
  crates: "https://crates.io/crates/ringgrid"
  pypi: "https://pypi.org/project/ringgrid/"
  npm: "https://www.npmjs.com/package/@vitavision/ringgrid"
algorithms: [ringgrid]
builtOn: [radsym]
relatedAtlas: [fitzgibbon-direct-ellipse-fit, fischler-bolles-ransac, homography]
cover: images/labs/ringgrid.webp
---

ringgrid detects dense ring calibration targets: hex or rectangular lattices of rings. The rings can be coded, with a 16-sector ID on every cell, sparsely coded, with IDs on every k-th cell, or plain and anchored by origin dots. For each marker it reports a subpixel centre, the lattice cell and the board position, and it estimates the board-to-image homography. An optional photometric fit of the blurred printed pattern refines each centre further.

Detection runs in two halves. The per-marker half finds candidate centres with a radial-symmetry vote, fits ellipses to the ring edges and decodes the code band. The board-level half labels each ring with a lattice cell, anchors the labelling on the board, fills in missed cells and verifies the result against the lattice.

The library is pure Rust with no OpenCV. Besides the Rust crate it provides a command-line tool that generates targets and runs detection, and bindings for Python, WebAssembly and C/C++.

The workbench button opens this site's editor with the ring-grid detector and a sample board image selected. Run it to see each ring centre and its label drawn over the image. A second sample shows a plain board, where the rings carry no code and each is labelled with its lattice cell, counted from the origin dots. The library's own browser demo is linked below.

The library is for calibration setups where the marker centre matters and the target has to be identified under perspective.
