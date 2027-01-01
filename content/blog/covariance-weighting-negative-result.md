---
title: "Weighting a calibration by our corner covariance did not help"
date: 2027-03-09
summary: "Two studies on real images found no gain from weighting corners by the covariance our detector reports. A third measurement shows how far a calibration can understate its own uncertainty."
tags: ["calibration", "benchmarks", "uncertainty"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs", "https://github.com/VitalyVorobyev/chess-corners-rs"]
relatedAlgorithms: ["zhang-planar-calibration", "bundle-adjustment", "camera-distortion-models", "pinhole-camera-model", "chess-corners"]
difficulty: intermediate
draft: true
stage: draft
---

## For the author

- [ ] Opening: keep the neutral version, or say why you expected the weighting to help.
- [ ] Section 3: the private cameras decide the first study, and the post gives their results in words only. Confirm.
- [ ] Sections 5 and 7 quote two results on private images that the chess-corners documentation publishes. Keep them, or state them in words too.
- [ ] Section 4: its table is new, measured for this post on the public images. Confirm that you want it here.
- [ ] Section 4: the note gives no cause for the worse result on the private cameras. Add one if you know it.
- [ ] Section 7: the plan to drop the option from calibration-rs is in the chess-corners 3.0 design document, and not announced elsewhere. If 3.0 is out by the publication date, update the tense.

# Introduction

The [post on corner refiners](/private/blog/chess-corner-refiners) ended with a detector that can report a covariance for every corner. Weighting each measurement by its covariance is textbook least squares, so the calibration should improve.

On the real images we tested it did not. Six public cameras showed no measurable difference, and some private ones came out slightly worse. Two studies looked at the question from two sides:

| | Study 1 | Study 2 |
|---|---|---|
| Question | Does weighting by the covariance improve a calibration? | Does the covariance tell accurate corners from inaccurate ones? |
| Library | [calibration-rs](https://github.com/VitalyVorobyev/calibration-rs) | [chess-corners](https://github.com/VitalyVorobyev/chess-corners-rs) |
| Date of the result | October 31, 2026 | December 30, 2026 |
| Corner position | center of mass | saddle point with a 7×7 window, the detector's default |
| Public images | 6 cameras, chessboards | 8 cameras in 4 sets, chessboards |
| Private images | ChArUco boards | one stereo ChArUco set |
| Outcome | advise against weighting | deprecate the covariance |

The [note of the first study](https://github.com/VitalyVorobyev/calibration-rs/blob/main/docs/notes/feature-covariance-study.md) has the protocol and the result. Its six public cameras are among the eight of the second study.

# 1. The textbook argument

A [calibration](/atlas/zhang-planar-calibration) minimizes reprojection errors. Let $r_i$ be the error of corner $i$, the detected position minus the projected one, and $\Sigma_i$ its $2 \times 2$ covariance. With the Cholesky factor $L_i$, where $\Sigma_i = L_i L_i^\top$, the weighted calibration minimizes

$$
\sum_i \lVert L_i^{-1} r_i \rVert^2 = \sum_i r_i^\top \Sigma_i^{-1} r_i.
$$

A corner with a small covariance pulls harder.

This works when the covariances are true. In a simulation in calibration-rs, every corner gets its own covariance, with $\sigma$ from 0.1 to 1 px along the long axis, and its noise is drawn from that covariance. Weighting then makes the parameter errors 2.5 to 3 times smaller than equal weights do.

In that simulation the covariances were right, and they differed a lot from corner to corner. If all covariances are equal and round, weighting changes nothing.

# 2. Study 1: the rule comes first

The first study compares calibrations that use the same images and the same corners. Only the weights differ:

- **Equal weights**, the default.
- **Weighted, one noise level.** The detector's covariance, with the same image noise assumed everywhere.
- **Weighted, noise per image.** The same, with the noise estimated from each image.
- **Equal weights with noise added**, 0.05 px per axis on every corner. This is a power check. A camera on which the test cannot see this noise takes no part in the decision.

Two measures decide whether weighting makes a calibration worse. For *accuracy*, the camera is calibrated on four fifths of the views, the board pose is fitted in each remaining view, and the RMS reprojection error is taken there, in plain pixels. No variant is graded by its own covariance. For *repeatability*, the views are split into two halves 21 times, and the two calibrated cameras are compared by where they project the same rays.

A difference counts as better or worse only if its 95% interval excludes zero and its size reaches a margin. For accuracy the margin is 0.005 px or 1% of the error, whichever is larger.

The rule is asymmetric:

- Weighting becomes the default only if it is worse on no deciding camera and brings a clear overall gain.
- If every effect is neutral, it stays an option.
- If it is worse on a single deciding camera, the library advises against it.

The public history of the repository shows that the rule came before the result. The rule was merged on October 30, an amendment the next morning, and the result an hour after that. The amendment repaired faults that trial runs on the same images and a synthetic test had shown. For example, there were no margins, and differences of 0.0001 px counted as effects.

# 3. Neutral on public images, worse on some private ones

![Change of the held-out error on six public cameras for two weighted calibrations and for added noise](../images/covariance-weighting-negative-result/heldout_effects.svg)

Each row is one public camera. The gray band is the margin, and the bars are 95% intervals, which are too short to see for the weighted calibrations. For this post, the public part was run again with the code of the study, and it reproduced the published table.

The weighted calibrations sit on zero. They change the held-out error by at most 0.0002 px, on errors of 0.15 to 0.28 px. The added noise raises it by 0.009 to 0.015 px, so the test can see effects of that size.

Repeatability is neutral on all six cameras as well. This says little, because the added noise did not show there either.

Some private ChArUco cameras gave a different answer. Both weighted variants were worse in accuracy on one deciding camera, and the variant with one noise level was worse in repeatability on another. The library's documentation calls the loss slight. These images are not published, and neither are their numbers.

On the public images alone, weighting would have stayed an option. The private cameras trigger the last clause of the rule.

# 4. Why the public cameras do not move

The study measured the effect and not its cause. One likely cause is the spread of the weights $1/\sigma^2$. The table was made for this post with calibration-rs 1.9.0 on the same six cameras, with an assumed noise of 1 gray level.

| | Center of mass | Saddle point, 5×5 window |
|---|---:|---:|
| Median $\sigma$ of a camera, px | 0.10 to 0.12 | 0.053 to 0.054 |
| Weight at the 95th percentile over weight at the 5th | 1.13 to 1.32 | 1.01 to 1.03 |

The detector gives nearly the same weight to every corner. Its covariance has a part computed for each corner and a constant floor, added because real corners have errors beyond pixel noise. The floor is 0.074 px for the center of mass and 0.053 px for the saddle point. For the saddle point almost nothing else is left, except at a few corners of the stereo pair.

Even if the center-of-mass covariances had been exactly right, weights this similar would reduce the variance of the estimate by about 1% at most.

The neutral result is therefore a statement about this covariance, not about weighting in general. The worse result on the private cameras stays unexplained.

# 5. Study 2: does the covariance know anything?

The second study asks about the corners themselves. Do corners with a larger reported $\sigma$ have larger errors?

The error is again a held-out residual, because the true corner is unknown. OpenCV calibrates each camera on four fifths of the views, and the remaining views are predicted after fitting their pose. The Spearman rank correlation between $\sigma$ and the residual is 1 if $\sigma$ sorts the corners perfectly, and 0 if it says nothing about them.

The study has five sets, four public and one private. The covariance would stay if it met one of two conditions:

- **It ranks.** The correlation is positive, with its whole 95% interval, on at least four sets, and on average beats a simple blur measure by 0.05.
- **It has the right scale.** The typical residual is within a factor of 1.5 of the reported $\sigma$ on at least four sets.

A repaired version, with a floor that grows with the blur, got the same chance. The [record](https://github.com/VitalyVorobyev/chess-corners-rs/blob/v2.4.0/docs/reference/uncertainty-model.md#held-out-test-on-five-real-sets) has the full table. In the repository this rule first appears 15 minutes after the results, so the history does not show that the rule came first.

![Rank correlation between the reported sigma and the held-out residual on five calibration sets](../images/covariance-weighting-negative-result/rank_correlation.svg)

The blue points decide. On the four public sets the correlation is at most 0.04, and only one interval lies above zero. The private set reaches 0.15, but the floor had been fitted on that set. The repaired version improved the private set and failed on the public ones.

The scale test fails too, with residuals of 1.8 to 5.4 times the reported $\sigma$. A single constant of 0.053 px for all corners gives nearly the same factors. The refiners post gave a variance factor of 0.5 to 1.0 for the private set, because it used only the error local to each corner. The residuals here also contain lens, target and per-view errors.

The rank test can see a useful signal. With 0.1 px of noise added to a random quarter of the corners, and to their $\sigma$, the correlation was positive on all five sets.

The red points show the center of mass, the corner position of the first study. Its correlation is negative on four of five sets, so corners with a larger $\sigma$ tend to fit better. The error model expects the center of mass to follow the true corner fully, and assigns a larger $\sigma$ to a larger distance from the pixel center. Real centers of mass are pulled toward the pixel center, so a small distance often hides a larger error.

Judged by these residuals, such weights favor the wrong corners. On the public cameras of the first study the weights are nearly equal, which may be why no damage was seen.

# 6. Corner noise is the smaller part

The first study had a third measure, which asks whether the calibration states its own uncertainty honestly. Each half of the views gives a camera and a predicted covariance for every projected point. Let $d$ be the difference between the two projections of a ray, and $\Sigma_A$ and $\Sigma_B$ the two predicted covariances. Averaged over points and splits, the ratio

$$
q = \tfrac{1}{2}\,\overline{d^\top (\Sigma_A + \Sigma_B)^{-1} d}
$$

is 1 when the stated uncertainty is right. On synthetic scenes it was 0.91. On the six public cameras it was between 4.9 and 26, and because it compares squares, the real differences were 2 to 5 times larger than stated. Weighting did not change that.

![Ratio q on six public cameras for equal weights, weighted calibration, and equal weights scaled by the view scatter](../images/covariance-weighting-negative-result/honesty.svg)

The prediction treated every corner as an independent measurement. Real errors can be shared. An imperfect [lens model](/atlas/camera-distortion-models), a board that is not quite flat or a defocused view moves many corners together. More corners do not average out such an error, and no covariance of a single corner can describe it.

The repair works on views. The library leaves out one view at a time, measures how much the parameters move, and compares this with what corner noise alone would cause. If the excess is significant, it scales the whole covariance by that factor, the *view scatter*. The ratio, shown as green squares, then lies between 0.64 and 1.51, with a geometric mean of 1.03. Six repeats with other random splits gave means from 0.77 to 1.14.

On these cameras the stated uncertainty now has about the right size. The method was chosen on them, so this is not an independent test. An error that is the same in every view, such as a bent board, can still escape it. The calibration does not become more accurate.

# 7. What changed, and what remains open

In calibration-rs, equal weights stay the default, and the documentation advises against weighting by the corner covariance. The view scatter is checked in every calibration with at least six views.

In chess-corners, the covariance is deprecated since 2.3 and will be removed in 3.0. One constant replaces it, an error of about 0.05 px per axis for the saddle point. The constant fails the scale test as well, but it is meant only as the error of the corner itself, and the scale of reprojection residuals should come from your own fit. By the plan for 3.0, calibration-rs drops the option first.

The evidence has limits:

- Study 1 used the center of mass and was not repeated with the saddle point, which is now the default of calibration-rs for chessboards. A separate chess-corners test with the saddle point, on its private stereo set, found the held-out error [unchanged within 0.1%](https://github.com/VitalyVorobyev/chess-corners-rs/blob/v2.4.0/book/src/part-08-uncertainty.md#85-where-it-does-not-hold).
- The images of study 2 have little noise, up to 1.9 gray levels. A real rig with noise above about 7 gray levels would reopen the question.
- Neither study tested ring markers.
- If you know the noise of your points from another source, calibration-rs still accepts a covariance for every point.

You can make a similar comparison on your own chessboard images, with the saddle point that calibration-rs uses today:

```bash
pip install "vision-calibration==1.9.0" opencv-python-headless
```

```python
import sys
from pathlib import Path

import cv2
import numpy as np
import vision_calibration as vc

target = {"kind": "chessboard", "rows": 17, "cols": 28, "square_size_m": 0.02}  # inner corners
detector = {"chess_corners": {"covariance": {"image_noise": {"stated": 1.0}}}}


def equal_weights(view):
    return vc.Observation(points_3d=view.points_3d, points_2d=view.points_2d)


def held_out_rms(views):
    squares = []
    for fold in range(5):
        train = [vc.PlanarView(v) for i, v in enumerate(views) if i % 5 != fold]
        camera = vc.planar_intrinsics.run_calibration(vc.PlanarIntrinsicsInput(train)).camera
        for view in views[fold::5]:
            board = np.array(view.points_3d)[:, :2]
            pixels = vc.CameraModel(camera).undistort(np.array(view.points_2d))
            h, _ = cv2.findHomography(board, pixels)
            fitted = cv2.perspectiveTransform(board[None], h)[0]
            squares.append(np.sum((fitted - pixels) ** 2, axis=1))
    return np.sqrt(np.mean(np.concatenate(squares)))


views = []
for path in sorted(Path(sys.argv[1]).glob("*.png")):
    found = vc.detect_target(cv2.imread(str(path), cv2.IMREAD_GRAYSCALE), target, detector)
    if len(found.image_xy):
        views.append(found.to_observation())

print(f"{len(views)} views")
print(f"equal weights     {held_out_rms([equal_weights(v) for v in views]):.4f} px")
print(f"detector weights  {held_out_rms(views):.4f} px")
```

The script undistorts each held-out view, fits a [homography](/atlas/homography), and reports the remaining RMS error. On the 30 images of `kuka_1` it prints 0.1488 px for both.

# Conclusion

* These studies showed no gain from weighting by this covariance. It hardly differs between corners, and its differences do not follow the errors.
* On six public cameras the weighting changed nothing measurable. On some private ones it was slightly worse, and a rule written in advance turned that into a recommendation.
* Independent corner noise explains only the smaller part of the scatter between calibrations. The rest has to be measured between views.

The [next post](/private/blog/calibration-library-output) is about what a calibration should report besides its parameters.
