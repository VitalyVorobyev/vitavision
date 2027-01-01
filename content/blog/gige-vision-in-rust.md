---
title: "From UDP packets to frames"
date: 2027-06-15
summary: "What happens between a GigE Vision camera's packets and a frame in an application, and what a four-frame queue loses at startup."
tags: ["machine-vision", "rust", "genicam"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/viva-genicam"]
relatedAlgorithms: []
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1400 to 1600 words. Material is thin for 1500 words; see Risks.


No Atlas page exists for GigE Vision or GenICam, and none is needed for this post.

**Sources read.** `viva-genicam/book/src/primer.md`, `viva-genicam/book/src/architecture.md`, `viva-genicam/book/src/networking.md` (headings), `viva-genicam/docs/performance-2026-10-26.md`, `viva-genicam/docs/hardware-six-sensor-2026-10-26.md`, `viva-genicam/README.md`, `viva-genicam/CLAUDE.md`.

**Opening move.** Proposed: the author's multi-camera rigs get frames from cameras the library has to open, configure and stream, and the six-sensor laser head needed a library that did not drop the first frames. The hardware record names a "private six-sensor GigE Vision 1.2 device" whose maker is "intentionally omitted from this public record", so the post must stay anonymous about it. Author to confirm which system motivated the library.

**Framing question.** "What has to happen between a camera's UDP packets and a frame the application can use?"

**Sections.**

1. **Two paths, one camera.** Control goes over GVCP (UDP registers and memory), data over GVSP (UDP, camera to host). Events and action commands run alongside. Takeaway: control and data are separate protocols with separate failure modes.
2. **The camera describes itself.** The device exposes an XML of its features; the host builds a NodeMap and evaluates nodes on demand, including SwissKnife expressions and selectors. Takeaway: a feature name such as `ExposureTime` becomes register reads and writes only through the camera's own XML.
3. **Opening a camera, step by step.** Discovery by broadcast, control channel and heartbeat, XML fetch, NodeMap build, feature access, streaming. A declaration the library cannot build is listed in `NodeMap::skipped()` instead of failing the camera. Takeaway: tolerate what you cannot parse.
4. **Reassembly.** GVSP packets are reassembled into frames, tolerant of reordering and extended IDs, counting every frame's fate; packet size follows the path MTU and a packet delay avoids NIC overflow. Takeaway: every frame ends as complete, incomplete, missed or evicted, and the counters say which.
5. **A queue that was too short.** On a six-sensor device the four-frame completed-frame queue had already evicted eight frames when `acquisition_start()` returned; a queue of 16 lost none. Interpretation: four frames span about 1.48 ms at 2700 FPS, so scheduling jitter alone overflows it. Takeaway: size a queue in milliseconds of consumer stall, not in frames.
6. **What a socket optimisation did and did not buy.** Using Unix receive timeouts instead of a readiness wait per datagram cut receiver CPU time by 3.4 to 16.3 percent in cases that passed on both sides. Takeaway: the measured gain is small and varies between runs, and the report says no loss-free ceiling was established.
7. **Why pure Rust.** One paragraph: no C toolchain for the wheel, the same code on Linux, macOS and Windows, and a fake camera that runs in-process for tests. Credit aravis: the repo's own rule is to cite it as "aravis does X", not as the correct behaviour. Takeaway: a second implementation is a corroboration and not an authority.

**Figures.**

- Control and data path diagram: an ASCII diagram exists in `viva-genicam/book/src/primer.md` and a layer diagram in `viva-genicam/book/src/architecture.md`; both must be redrawn as SVG.
- Frame fate timeline with the 4-frame and 16-frame queues at startup: must be generated from the table in `hardware-six-sensor-2026-10-26.md`.
- Viva Studio screenshot: `viva-genicam/studio` exists; no committed screenshot was located; must be generated. Logo assets: `viva-genicam/assets/viva-genicam-logo-and-text.svg`.

**Interactive element.** None existing. Proposed: no new illustration. If the author wants a demonstration, the built-in fake camera (`viva-fake-gige`, `cargo run -p viva-genicam --example demo_fake_camera`) runs without hardware; the post can end with that command.

**Numbers.** Conditions from the documents themselves.

- `viva-genicam/docs/performance-2026-10-26.md`: "Apple M4 Pro, macOS 27.0.1, Rust release builds"; "sender and receiver in separate processes"; "These are short measurements on one host, not a statistical confidence interval"; loopback "does not reproduce NIC, wire or switch behaviour". Receiver CPU fell "8.8% at 720 × 540/60 FPS, 3.4% at 720 × 540/300 FPS, 10.5% with paced 720 × 540/280 FPS, 14.1% at 64 × 64/10 kFPS, and 16.3% at 1 × 1/10 kFPS" for cases that passed on both sides, "The burst difference is small and varies between runs." Also "At 300 FPS, 720 × 540 Mono8 is 933.12 Mb/s of image payload alone."
- Manta G-125B over 1 Gb/s Ethernet (same file): "Camera 192.168.2.25 ..., MTU 1500. Each case runs 30 s, Mono8"; 720 × 540 at 48.936 FPS limit: 1,468 complete frames baseline and candidate; "All six unbinned runs reported zero incomplete, missed and backpressure frames". The IP and MAC in the document are in the public file; leave them out of the post.
- Six-sensor queue test (`hardware-six-sensor-2026-10-26.md`, High-rate delivery): aggregate ROI 24 × 16 (six 4 × 16 sensors), "requested 5000 FPS; actual delivery was about **2675 FPS**", each trial about 5.01 s. Capacity 4, no pause: "13,392 / 13,393 / 13,392" complete frames and host drops "8 / 8 / 9"; capacity 16: "13,401 / 13,401 / 13,400" and "0 / 0 / 0". "In both unpaused capacity-4 trials, **eight frames were already evicted at that point**, the first delivered block was 9 ... The whole start call took 31.17–31.40 ms." The source says it "does not establish the maximum steady throughput".
- Production default: commit `d50bce7` raises the queue from 4 to 16; at the full aggregate ROI that is 37,324,800 bytes of pending payloads; "4320 × 540 (six 720 × 540)": 253 frames at 50.57 FPS, 943.72 Mb/s image payload, same counters zero.
- Python cold start: "first conversion took 46.63 / 24.60 / 25.93 ms" and cold runs "lost 40 / 17 / 19 host frames"; importing NumPy before opening the stream gave "3812 / 3812 / 3811 complete frames, zero host drops". Conditions: "fresh Python processes ... the original 1944 × 56 stream at about 762 FPS".

**Code.** Verified against `viva-genicam/README.md`.

- Rust: `gige::discover(Duration::from_secs(1)).await?`, `viva_genicam::connect_gige(&devices[0]).await?`, `camera.get("ExposureTime")?`, `camera.set("ExposureTime", "5000")?`; streaming through a `FrameStream` whose `next_frame` is an `async fn` (from `architecture.md`); the stream construction call was not read.
- Python: `vg.discover(timeout_ms=500)`, `vg.connect_gige(cams[0])`, `cam.set_exposure_time(10_000.0)`, `with cam.stream() as frames:`, `frame.to_numpy()`.
- CLI: `viva-camctl list`, `viva-camctl report --ip 192.168.0.10 --out viva-report.txt`.

**Only you can supply.**

- The motivation: which camera system made you write a GigE Vision stack. The repo gives none.
- Permission to describe the six-sensor laser head at all; the repo keeps the maker anonymous.
- A decision on scope and whether the post should exist: the material is a primer plus a measurement log. If the author prefers, merge sections 5 and 6 into a short engineering note and drop the post.
- A Wireshark capture or diagram of your own, if you want the packet-level figure; the repo has `viva-genicam/tc40.pcap`, but its provenance and licence are not recorded here.

**Risks.**

- Thin material. The primer is generic standards orientation (538 words) and the architecture page is a reference; the narrative is a queue-sizing finding and a small CPU result. It can reach 1500 words only with the author's own account of building and testing against real cameras.
- Pre-1.0: the README says "the API still changes between releases"; the crate is 0.13.1.
- The trademark disclaimer in the README applies: "GigE Vision and USB3 Vision are trademarks of A3" and "No A3 registration or certification is claimed". Carry the disclaimer in a sentence.
- Windows and Linux performance is "unmeasured" in the report.
