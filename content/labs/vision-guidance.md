---
title: "vision-guidance"
summary: "A simulation-first platform for visual robot guidance, with a book whose demos run the Rust code in the browser."
group: guidance-optics
order: 1
languages: [rust, typescript]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/vision-guidance"
  docs: "https://vitalyvorobyev.github.io/vision-guidance/"
builtOn: [etendue, vision-metrology]
relatedAtlas: [visual-servoing, image-based-visual-servoing, hybrid-2-5d-visual-servoing, icp-registration]
cover: images/labs/vision-guidance.webp
---

vision-guidance is a simulation-first research platform for industrial visual robot guidance. A robot-mounted camera finds a part, an edge or a seam and steers the robot along it, correcting continuously from what it sees. The platform compares classical computer vision, learned perception and hybrid methods under controlled, reproducible conditions. It is not a general-purpose robotics stack.

In simulation it runs a deterministic UR5e workcell. Experiments include reaching a pose from a detected part with four guidance laws, look-then-move, PBVS, IBVS and a hybrid 2.5D law, compared by Monte Carlo. Others follow a planar contour with a wrist camera, compensate for delay, recover after occlusion, follow a laser seam, and follow a moving 3D workpiece in six degrees of freedom. Learned models run offline in a Python sidecar and never inside a control loop. The headless Rust runner is the single source of truth, and the Studio and the book only display its results.

The book explains the mathematics and the code from first principles: frames, kinematics, cameras, visual servoing, perception, timing, uncertainty, robustness, learned perception and embedded deployment. It quotes measured results with their tier, seed and sample count. Chapters 3 and 5 contain live demos that run the project's Rust code in your browser.

The project is for robotics and machine-vision engineers who want to see how guidance laws behave and where they fail.
