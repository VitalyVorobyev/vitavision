---
title: "etendue"
summary: "A design tool for camera and laser sensors, robot cells and synthetic calibration data with exact ground truth."
group: guidance-optics
order: 2
languages: [rust]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/etendue"
  docs: "https://vitalyvorobyev.github.io/etendue/"
builtOn: [calibration-rs]
relatedAtlas: [laser-triangulation, hand-eye-calibration]
cover: images/labs/etendue.webp
---

etendue designs camera and laser sensors, lays them out on robots, and generates synthetic calibration datasets with exact ground truth. It then calibrates those datasets and reports how close each estimate came to the truth.

On the optics side it designs a laser-triangulation head against the window it must measure, with blur, depth resolution and stripe width mapped across that window, including Scheimpflug tilt. Rigs repeat a camera or head as a stereo pair or a ring. Cells are built around a Universal Robots UR5e, an ABB IRB 1200 or an igus ReBeL, with jerk-limited motion and a report on joint limits and singularities. Every capture records the true camera models, the hand-eye transform, the laser planes and the pixel of every target corner. Blender renders the images, mapped exactly onto the camera model.

Calibration runs from exact, noisy or detected observations and compares each estimate with the truth. Pose planning ranks robot poses by the predicted error of a measured point in the robot base, in millimetres. Datasets use the calibration-rs format.

The book includes interactive widgets that run in the page, for example sliders that tilt a sensor and solve the Scheimpflug condition. The desktop app and command line are available from the releases.

The tool is for engineers who plan a calibration before building the cell.
