---
title: "viva-genicam"
summary: "GenICam, GigE Vision and USB3 Vision in pure Rust: discovery, control and streaming, with Python bindings."
group: cameras
order: 1
languages: [rust, python]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/viva-genicam"
  docs: "https://vitalyvorobyev.github.io/viva-genicam/"
  crates: "https://crates.io/crates/viva-genicam"
  pypi: "https://pypi.org/project/viva-genicam/"
cover: images/labs/viva-genicam.webp
---

viva-genicam is an independent open-source Rust implementation of GenICam-related standards, covering GigE Vision and USB3 Vision. It is not affiliated with EMVA or A3, and no certification is claimed.

The library discovers GigE Vision cameras by broadcast and USB3 Vision cameras by enumeration. It reads and writes device registers and GenApi features, including the integer, float, enumeration, boolean, command, string, register, SwissKnife and converter types. It receives GigE streams on a thread per stream that tolerates reordering and counts the fate of every frame, and it streams from USB3 Vision cameras with several transfers in flight. It also configures IP addresses, subscribes to camera events, triggers synchronized acquisition with action commands, and maps device timestamps to host time. Built-in fake cameras allow testing without hardware.

The project is pre-1.0. Users have run discovery, control and streaming against GigE Vision cameras from several vendors on Linux, Windows and macOS, and USB3 Vision has run on one camera so far. The book's welcome page lists what has been verified, and the open issue lists the known gaps.

Viva Studio is a desktop app built on the library for finding a camera, changing its features and watching the live image. A command-line tool, viva-camctl, is also provided.

The library is for developers who need camera control and streaming in Rust or Python.
