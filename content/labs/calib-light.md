---
title: "calib-light"
summary: "A workbench for illumination, optics and calibration targets, checked against real Rust detectors."
group: calibration
order: 2
languages: [rust, typescript]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/calib-light"
  docs: "https://vitalyvorobyev.github.io/calib-light/"
builtOn: [etendue]
relatedAtlas: [pinhole-camera-model, camera-distortion-models]
cover: images/labs/calib-light.webp
---

CalibLight is a local-first workbench for radiometric illumination, optical imaging and calibration targets, built in Rust and React. Camera and optical engineers use it to design LED geometry, wavelengths, polarization, lenses, apertures, focus planes and reflective targets across full 6-DoF pose envelopes.

Instead of judging a setup from irradiance maps alone, it synthesizes the camera capture and runs real detectors on it: the ringgrid photometric refinement and the calib-targets PuzzleBoard detector. A result is then a measured localization accuracy for the simulated rig, not an estimate of one.

The Surface Lab is a virtual optical goniometer. It moves a test source and observer around a target and models layered dielectric and conductor surfaces, so you can see how a cover glass, ceramic, paper or bare metal responds to polarized light and grazing incidence. A system optimizer then trades lighting and exposure settings against pass rate across a fleet of camera and target rigs.

The handbook is the part to read first. It publishes the physics derivations, the explicit boundaries of each model, the verification matrix and a step-by-step cobot and camera measurement protocol.

The workbench is for people who design the lighting and target of a machine-vision calibration station.
