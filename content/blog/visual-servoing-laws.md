---
title: "Choosing a visual servoing law when the calibration is wrong"
date: 2027-04-20
summary: "Look-then-move, PBVS, IBVS and a hybrid 2.5D law on one simulated pose-reach task, under pixel noise, a wrong hand-eye transform, large start rotations and delay."
tags: ["robotics", "visual-servoing", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-guidance"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-guidance/ch05-visual-servoing.html"]
relatedAlgorithms: ["visual-servoing", "image-based-visual-servoing", "hybrid-2-5d-visual-servoing", "hand-eye-calibration", "homography", "pose-estimation"]
difficulty: advanced
draft: true
stage: draft
---

## For the author

- [ ] Publish before any measurement on a real robot exists? Every number here is simulated.
- [ ] Opening: keep the neutral version, or say why you built the platform.
- [ ] Section 5 disagrees with the book of the project, which says that no law rejects a tilt. An independent audit confirmed it. Correct the book (chapter 5 and `docs/dev/results/pose-reach.md`).
- [ ] The table and the fit test of section 5 come from two programs that are not in the repository (`tilt-table/` and `similarity_fit_tilt.py` in `docs/blog/evidence.local/`, on your Mac only). Add them to the repository and link them, or cut the table.
- [ ] The pose filter trades one robustness for another. Add your own position on it, or leave the plain statement.
- [ ] Code: shell commands only, because the repository has no Python package. Confirm this exception to the house style.

# Introduction

A camera on the wrist of a robot arm has just [found a part](/private/blog/shape-matching-by-gradient). The robot now has to bring the camera to a fixed pose above it. Its [hand-eye transform](/atlas/hand-eye-calibration), which says how the camera is mounted on the arm, is wrong by 3 mm along the optical axis. Which guidance law still arrives?

This post compares four laws of [visual servoing](/atlas/visual-servoing), the control of a robot by feedback from images, on this task. It adds pixel noise, large start rotations and delay.

Everything is simulated. The numbers come from [vision-guidance](https://github.com/VitalyVorobyev/vision-guidance) at version 0.2.0 and were rerun for this post. Section 5 adds two small programs, which are not part of the repository.

# 1. Four laws

Every law defines an error $\mathbf e$ that is zero at the goal, and commands a camera velocity that should make it decay exponentially:

$$
\dot{\mathbf e} = -\lambda\,\mathbf e, \qquad \lambda > 0.
$$

The laws differ in what the error is made of.

| Law | Error | Images used | Hand-eye transform enters the error |
|---|---|---|---|
| Look-then-move | camera pose in space | the first | yes |
| Position-based (PBVS) | camera pose in space | every | yes |
| [Image-based (IBVS)](/atlas/image-based-visual-servoing) | image positions of points | every | only through the features |
| [Hybrid 2.5D](/atlas/hybrid-2-5d-visual-servoing) | one image point, its depth ratio, and the rotation | every | only through the features |

Look-then-move and PBVS reconstruct. They project the measured points onto the assumed table plane, fit the part there, and drive the camera to a pose relative to the result.

IBVS compares the corners of the part in the image with the places where they would appear from the goal. The *interaction matrix*, which says how each image point moves when the camera moves, turns the difference into a velocity.

The hybrid law takes the rotation from the [homography](/atlas/homography) between the goal view and the current view. It controls the translation through one reference point and the ratio of its current depth to its goal depth.

The last two laws are as independent of the hand-eye transform as the features that they receive. With corners measured directly in the image, the transform only passes the camera velocity on to the robot, and its error bends the path without moving the goal. With corners computed through the transform, the error can move the goal. All four laws need the camera intrinsics and a model of the part.

# 2. The experiment

The part is a flat L-shaped bracket of 80 × 60 mm on a table. The goal is a camera pose 300 mm above it, looking straight down. The arm is a UR5e, and its wrist camera delivers 25 images of 320 × 240 px per second.

In each trial the part lies somewhere within ±30 mm and ±30° on the table. The camera starts up to 35 mm to the side in each direction, up to 60 mm too high, turned by up to 25° about the optical axis and tilted by up to 6°. A trial lasts 5 s. It succeeds if the true camera then is within 1.0 mm and 0.5° of the goal. All laws get the same random situations.

The measurements come from one of two sources:

* **Exact corners.** The six corners of the bracket are projected exactly, and each coordinate gets independent Gaussian noise of 0.15 px. 200 trials per law.
* **Rendered images.** The outline of the part is measured in a synthetic image and projected onto the table, from the camera pose that the robot believes. A fit there gives the position, rotation and size of the part, and the corners are projected back into the image. 50 trials per law.

The first source is pessimistic about noise. The second is optimistic, because it shows one clean part on an empty table.

The library also has an optional *pose filter*. It smooths the measured pose of the part on the table, and gives the law the corners of a part of nominal size at that pose.

# 3. Noise

With exact corners, 0.15 px of noise and a perfect calibration, the final position errors are:

| Law | Success | Median, mm | 95th percentile, mm |
|---|---:|---:|---:|
| Look-then-move | 200/200 | 0.045 | 0.094 |
| PBVS | 200/200 | 0.009 | 0.018 |
| IBVS | 112/200 | 0.900 | 1.842 |
| IBVS + filter | 200/200 | 0.009 | 0.018 |
| Hybrid 2.5D | 66/200 | 1.258 | 2.541 |
| Hybrid 2.5D + filter | 200/200 | 0.009 | 0.018 |

Unfiltered IBVS hovers near the goal, because the image of a small flat part hardly distinguishes two motions. At a distance of 300 mm, a tilt of 0.17° and a compensating shift of 0.9 mm leave almost the same image. Pixel noise therefore turns into tilt and shift.

PBVS avoids this, because its model says that the part lies flat on a known table. Only two shifts and one rotation remain to be estimated. The [usual noise sensitivity](/atlas/visual-servoing) of position-based laws comes from estimating all six degrees of freedom from a few points. The filter imposes the same constraint on the image-based laws, and they become as accurate as PBVS.

On rendered images every law succeeds in 50 of 50 trials. One fit supplies all six corners there, so their errors are shared and no tilt-like noise arises. The median error is 0.33 mm for unfiltered IBVS and hybrid, a constant bias of unknown source, and below 0.03 mm for the others.

# 4. A wrong hand-eye transform

Now the true camera is displaced from the assumed one by (2.0, −1.5, 3.0) mm and rotated by 1.0° about the optical axis. On rendered images:

| Law | Success | Median, mm | 95th percentile, mm |
|---|---:|---:|---:|
| Look-then-move | 0/50 | 3.095 | 3.277 |
| PBVS | 0/50 | 3.000 | 3.001 |
| IBVS | 50/50 | 0.338 | 0.344 |
| IBVS + filter | 0/50 | 3.000 | 3.001 |
| Hybrid 2.5D | 50/50 | 0.338 | 0.344 |
| Hybrid 2.5D + filter | 0/50 | 3.000 | 3.001 |

PBVS ends 3.000 mm from the goal, exactly the error along the optical axis. The figure, with enlarged offsets, shows why.

![End position of PBVS for a camera that is shifted sideways, shifted along the optical axis, or tilted](../images/visual-servoing-laws/handeye-geometry.svg)

On the left, a sideways shift moves the believed camera and the believed part together, and the error cancels, as does a rotation about the optical axis. In the middle, the true camera is 3 mm closer to the table than the robot believes. The part looks 1% larger, but the fit assumes the known size and the known table, and cannot use this. The robot brings the believed camera to 300 mm and the true one to 297 mm. Look-then-move also keeps part of the sideways error, because it looks only once.

IBVS and the hybrid law end at 0.34 mm, as with a perfect calibration. They compare the size of the part in the image, which is right only at the true distance.

With the filter, both fail like PBVS. The outline fit and the filter both use the wrong transform, but the fit leaves the size of the part free and so keeps the 1%, while the filter replaces it with the nominal size. The filter gives up robustness to calibration for robustness to noise.

# 5. How far this result reaches

## A tilted camera

The error above contains no tilt. Suppose that the camera is tilted by 1° instead, as on the right of the figure. PBVS then sees the part where it should be, but from a direction that is 1° off. At 300 mm this is 5.2 mm to the side, and PBVS ends about 5.3 mm and 1.0° from the goal.

On rendered images, IBVS and the hybrid law end in the same place in all 10 trials. The reason is the fit. It has no parameter for the perspective distortion that a tilt causes, and takes the perspective from the believed camera. Its corners match the goal when the believed camera looks straight down, and the true camera then is tilted by 1°.

With exact corners, measured directly in the image, the tilt has no influence on these two laws. The table gives the success and the median error for a tilt of 1° about the x axis of the camera:

| Noise, px | PBVS | IBVS | Hybrid 2.5D |
|---:|---:|---:|---:|
| 0.01 | 0/200, 5.272 mm | 200/200, 0.060 mm | 200/200, 0.075 mm |
| 0.05 | 0/200, 5.272 mm | 200/200, 0.295 mm | 196/200, 0.386 mm |
| 0.10 | 0/200, 5.272 mm | 168/200, 0.598 mm | 132/200, 0.781 mm |
| 0.15 | 0/200, 5.272 mm | 112/200, 0.900 mm | 65/200, 1.258 mm |

With the filter, both fail like PBVS. The second program, a minimal IBVS without noise, confirms the reason. The fit alone moves its final error from zero to the same 5.272 mm.

Direct corners bring back the noise of section 3, and reliable success needs about 0.05 px or less. The first row only shows the principle. On real photographs of chessboards from two robot arms, the edge tracker of the project has an [error of 0.16 and 0.27 px](https://github.com/VitalyVorobyev/vision-guidance/blob/v0.2.0/docs/dev/results/real-robot.md) in the median image, 16 to 27 times as much.

## A goal in the coordinates of the part

If a program places a tool at coordinates of the part, it does so through the hand-eye transform, and no law removes the error. In single runs with the error of section 4, the tool would miss by 3.7 mm with IBVS and by 2.6 mm with PBVS.

If the goal image is recorded with the tool in place, the mounting error is the same in both images and cancels. The experiments include neither this case nor wrong intrinsics, which would affect every law.

# 6. Large rotations

The start now varies by ±60 mm sideways, −40 to +120 mm in height, ±12° of tilt and ±170° about the optical axis. The corners are exact with 0.15 px of noise, the calibration is perfect, and each of the 200 trials lasts 8 s.

![Success rate by start rotation for PBVS, IBVS with and without the filter, and the filtered hybrid law](../images/visual-servoing-laws/basin.svg)

In these trials, filtered IBVS reaches every goal up to a rotation of 120° and misses 30 of the 47 beyond. In 29 of the 30 the cause is the *camera retreat*. IBVS moves the points along nearly straight lines in the image. For a half turn, these lines all pass through the image center, so the pattern has to shrink on its way, and the camera backs away. The next figure shows a trial that starts 90° off.

![Distance beyond the goal against time for filtered IBVS, hybrid and PBVS in one trial with a start rotation of 90 degrees](../images/visual-servoing-laws/retreat.svg)

IBVS backs away from 19 mm to 135 mm beyond the goal distance before it returns. Its path is 259 mm long, against 31 mm for PBVS and 44 mm for the hybrid law. This follows from an interaction matrix at the current image positions. With a constant one from the goal, a half turn makes the camera [move toward the part](/atlas/image-based-visual-servoing).

PBVS moves the camera in a straight line and has no control over the image. In 16 of 200 trials the part leaves the view, and the robot stops. With the filter it is 8.

The filtered hybrid law succeeds in all 200 trials, because it turns the camera about its axis and steers the reference point in the image. Without the filter, noise limits it to 65. Look-then-move also reaches 200, since one image is enough when the calibration is perfect.

# 7. Delay

With about 118 ± 20 ms between exposure and the arrival of the measurement, every law succeeds in 50 of 50 trials on rendered images.

Longer, fixed delays were tried from a single start. At 160 ms IBVS still reaches the goal. At 240 ms all three closed-loop laws stop, more than 60 mm away.

The cause is the safety monitor. It rejects measurements older than 250 ms and then waits for one of at most 230 ms, which a delay of 240 ms never provides. After 0.5 s it stops the robot. Check such limits first.

# 8. Trying it

The [chapter on visual servoing](https://vitalyvorobyev.github.io/vision-guidance/ch05-visual-servoing.html) in the book of the project has a live demo with exact corners. Its preset "Stand-off error 3 mm" and the switch for the pose filter show the trade of section 4.

The command line needs Rust, a few minutes to build, and `jq` for the last example:

```bash
git clone --branch v0.2.0 https://github.com/VitalyVorobyev/vision-guidance
cd vision-guidance
cargo build --release -p vg-cli
export PATH="$PWD/target/release:$PATH"

# Section 3: all laws, with and without the filter
vg-cli pose-reach-mc g1_pose_reach_reference --trials 200

# Section 4: one run each, 3.000 mm against 0.336 mm
vg-cli run g1_pose_reach_calib_mismatch --law pbvs
vg-cli run g1_pose_reach_calib_mismatch --law ibvs
```

The tilt of section 5 is a change of two settings, here for one run:

```bash
vg-cli export-config g1_pose_reach_reference \
  | jq '.calibration_mismatch.eih_dtilt_deg = [1, 0] | .timing.pixel_noise_std_px = 0.01' \
  > tilt.json
vg-cli run --config tilt.json --law pbvs   # 5.272 mm, 1.000 degrees
vg-cli run --config tilt.json --law ibvs   # 0.081 mm, 0.015 degrees
```

# Conclusion

No law wins every test, and the largest error in the cell decides:

* **Uncertain hand-eye transform, goal given as a view of the part.** Use an image-based or hybrid law, and check how its features are computed. Features that leave the size free correct an error along the optical axis. A tilt also needs features that measure the perspective, such as separately located corners with low noise. The pose filter provides neither.
* **Noisy corners, good calibration.** Use PBVS or the pose filter. Both rely on the part lying flat on a known table.
* **Large rotations about the optical axis.** Avoid plain IBVS. Among the laws that use every image, only the filtered hybrid law reached all goals, and it needs a good calibration.

These results cover one flat part at rest, an arm without dynamics, and images without clutter. They do not predict the error of a real arm.

This post took the detection of the part for granted. The [next post](/private/blog/finding-rings-by-voting) looks for ring-shaped candidates by voting, without a model of the whole part.
