---
title: "Ring centers under blur"
date: 2027-01-26
summary: "How defocus biases the center of a ring marker, how fitting both rims together removes most of the error, and when a fit of the whole blurred print is worth its cost."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/ringgrid"]
relatedAlgorithms: ["fitzgibbon-direct-ellipse-fit", "chessboard-x-corner-detection", "pyramidal-blur-aware-xcorner", "zhang-planar-calibration", "camera-distortion-models"]
difficulty: advanced
draft: true
stage: draft
---

## For the author

- Confirm the opening: defocus on tilted-sensor captures as the motivation.
- The bias and scatter numbers in sections 2 and 5 come from a test written for this draft (source in `docs/blog/evidence.local/`, on your Mac only): add it to ringgrid, or cut them.
- The outline's 0.449 to 0.736 px for release 0.20.0 does not reproduce on its tag; section 5 quotes a rerun. Confirm.
- Supply a real photograph pair, one sharp and one defocused, or publish with synthetic figures only.
- Approve citing two private captures as aggregates: the plain-ring plate (section 5) and the tilted-sensor capture (section 7).
- The post describes ringgrid 0.21.0 and the site's lab runs 0.20.4: update the lab before publishing.

# Introduction

In the [post on ChESS corners](/blog/01-chesscorners) I listed tilted optics among the setups I calibrate. With a tilted sensor the plane of focus cuts across the calibration target, so one band of the target is sharp and the rest is defocused. The defocused features still enter the calibration, and any error that grows with blur enters with them.

Two terms from the post on ChESS corner refiners return here. The *scatter* of a localizer is how much its result varies when the same view is exposed again with new noise. Its *bias* is the distance between the average result and the truth. Averaging more frames reduces scatter and leaves bias unchanged.

This post asks the same question for ring markers: where does the estimated center land when the image is blurred? The examples use [ringgrid](https://github.com/VitalyVorobyev/ringgrid), my detector for ring targets, version 0.21.0.

# 1. A ring marker

OpenCV's circle grids take the centroid of each dark blob as the feature. That is simple, but the blobs are anonymous, and once the board is tilted the centroid of an imaged disc is not the image of the disc's center. A coded ring marker addresses both points. Two prints, to scale:

![A coded ring marker printed twice, with default strokes of 1.152 mm and a narrow code band, and with thin strokes of 0.839 mm and a wide code band. In both the band touches the strokes on either side](./images/ring-centres-under-blur/ring-structure.svg)

Between the outer and the inner ink stroke, touching both, lies the *code band*, 16 sectors of paper or ink that identify the marker. The default geometry, on the left, has strokes of 1.152 mm and a code band 0.448 mm wide. The thinner strokes on the right leave a wider band, which stays readable under more blur.

The two circles also solve the perspective problem. Each one images as an ellipse, and neither ellipse center is the projected center of the marker. Because the circles are concentric on the board, the projected center can be [computed from the two ellipses](https://vitalyvorobyev.github.io/ringgrid/book/math.html) without camera intrinsics. I will call the result the *projective center*.

The construction is exact for exact ellipses. Real ones are [fitted to edge points](/atlas/fitzgibbon-direct-ellipse-fit), so the center can only be as good as those points.

# 2. What blur does to the edges

The detector casts rays from the candidate center and takes the peak of the radial intensity derivative as the edge point. In a sharp image the peak sits on the printed edge. In a blurred one it also depends on what is printed nearby.

One such effect follows directly from the print. Consider the outer edge, at radius $R$. Just inside it lies the stroke of width $w$, and behind the stroke a code sector. If the sector is ink, the ray crosses one edge. If it is paper, the ray crosses a second edge of opposite sign at $R - w$. For a Gaussian blur $G_\sigma$ with standard deviation $\sigma$, the derivative near the outer edge is proportional to

$$
G_\sigma(r - R) - s\,G_\sigma(r - R + w),
$$

where $s$ is 1 for a paper sector and 0 for an ink sector. The second term lowers the inner side of the peak, so the maximum moves outward. I call this shift the *code-dependent edge offset*.

![Blurred brightness and its radial derivative along two rays, one through an ink sector and one through a paper sector. The derivative peak of the paper-sector ray lies 0.74 px outside the true edge](./images/ring-centres-under-blur/code-edge-offset.svg)

The figure shows a one-dimensional model at $\sigma = 2$ px with a stroke of 2.9 px, including the edges of the inner stroke. Next to an ink sector the edge point stays in place, and next to a paper sector it moves by 0.74 px. At $\sigma = 0.8$ px the shift is below 0.01 px. The code is not symmetric, so the offsets do not cancel around the ring.

To see how much of this reaches the center, one rendered frontal view was exposed 24 times with different noise, at a blur of 2.5 px. With the thin strokes, the center of the fitted outer ellipse has a scatter of 0.20 px per axis and a bias of 0.34 px. With every code sector painted black, the bias falls to 0.23 px. With the default strokes, 4.0 px wide in this view, the code hardly matters: the bias is 0.24 px with it and 0.22 px without.

The code therefore biases the center when strokes are thin compared with the blur. The cause of the remaining bias has not been isolated. In practice the ellipse center is biased under blur with either print, and averaging more frames will not correct it.

# 3. First repair: balance the two rims

The first remedy avoids locating the edge. Around the right center, two opposite points at the same offset from a rim have the same brightness under any symmetric blur, as long as their surroundings match. If one is darker, the estimate has to move. The default estimator in ringgrid uses this once the board is identified:

- It samples 48 opposite pairs on the paper side of each rim, outside the outer stroke and inside the hole, where the blurred code contributes least.
- It solves for one center for both rims. The board [homography](/atlas/homography) supplies the small perspective offset between that center and each ellipse center.
- It fits a common brightness gradient, so that uneven illumination is not mistaken for a shift.

I call this the *joint rim fit*. It starts from an ellipse-based center that is already partly balanced in the same way. On a set of synthetic views with lens distortion and no lens model, it reduced the RMS error of that start from 0.141 px to 0.027 px. This *lens test* uses default strokes, rings 32 px across at the middle of the outer stroke, blur from 1 to 3 px and tilts up to 45°. On a frame with 102 markers the fit added about half a millisecond on one thread.

# 4. Second repair: fit the whole print

The joint rim fit avoids the code band. The alternative is to model it, because everything printed around an identified marker is known, including its code word. The *photometric fit* predicts each pixel $x$ of a patch around the marker as

$$
I(x) = B(x) - A(x)\,P\bigl(u(x);\sigma\bigr).
$$

Here $P$ is the printed ink pattern, blurred by a Gaussian of width $\sigma$ that may be wider in one direction than in the other. $B$ is the paper brightness and $A$ the contrast, both allowed to vary linearly across the patch. The map $u(x)$ gives the board point that pixel $x$ sees: the board homography, corrected for each marker by a small linear map and a free translation $p$.

The reported center is $p$. No ellipse is involved, so a tilted view causes no perspective bias, and the code sectors are now part of the prediction. Saturated pixels and their neighbors are left out, so a glare spot removes data instead of distorting the fit. The printed radii are estimated from the image, because real prints differ from the drawing and a code band modeled at the wrong radius biases the center.

# 5. How much each repair gains

The table uses the library's [blur benchmark](https://github.com/VitalyVorobyev/ringgrid/blob/main/crates/ringgrid/tests/blur_center_accuracy.rs): synthetic $720 \times 540$ views of a coded hex board printed with the thin strokes, rings 33 px across at the middle of the outer stroke, tilts of 0°, 20° and 30°, an illumination gradient, a saturated glare spot, a contrast of 80 gray levels and noise of 2 gray levels. Values are center RMS errors in pixels over the identified markers, all measured with version 0.21.0.

| Blur $\sigma$, px | Outer ellipse center | Joint rim fit (default) | Photometric fit |
|---:|---:|---:|---:|
| 0.8 | 0.133 | 0.020 | 0.008 |
| 1.5 | 0.254 | 0.037 | 0.013 |
| 2.5 | 0.536 | 0.099 | 0.027 |
| 3.0 | 0.592 | 0.168 | 0.039 |

The marker sets differ slightly: at a blur of 3 px the default identified 959 of 1001 visible markers and the photometric fit 991.

Correcting perspective alone is not enough. Release 0.20.0 stopped at the projective center. On the same scenes at a blur of 2.5 px, its projective center and its outer ellipse center both had an error of 0.53 px.

This benchmark is hard on the default in two ways, glare and thin strokes. In the frontal view of section 2, which has neither glare nor uneven light, the bias of the joint rim fit at a blur of 3 px is 0.11 px with the thin strokes and 0.01 px with the default ones. The photometric fit stays at 0.02 px in both cases.

With default strokes and no glare the two methods have about the same RMS error. In the lens test, rendered without distortion, it was 0.028 px for the default and 0.029 px for the photometric fit. The photometric fit has the lower median, 0.007 px against 0.013 px, and a few rejected fits account for most of its RMS. The figure below shows extreme cases: the coded and the plain marker of another synthetic view, tilted by 30° with a blur of 1.3 px, on which the two estimates disagree most. On both the default is closer to the truth:

![An enlarged coded marker and an enlarged plain marker with fitted ellipses, the centers from the joint rim fit and the photometric fit, and the true center. The joint rim fit is 0.030 px and 0.004 px from the truth, the photometric fit 0.098 px and 0.032 px](./images/ring-centres-under-blur/marker-zoom.png)

The synthetic images match the photometric model, so real precision is worse. For real images there is only a consistency check. In 56 views of a precision plate with plain rings 80 to 120 px across and a fitted blur of 0.8 to 6 px, the photometric centers deviate from a smooth board-to-image polynomial by 0.016 px RMS. This is not an error against ground truth.

# 6. What the fit says about its own error

Each accepted photometric center comes with a covariance $\Sigma$, which describes the scatter. It cannot describe a bias of the whole marker, and defocus produces one. The model uses a single blur width per marker, so when the blur changes across the marker, the fitted center moves toward the sharper side.

The library estimates the blur gradient $\nabla\sigma$ from the neighboring markers and predicts a *blur-gradient bias*

$$
b = \kappa\,\sigma\,\nabla\sigma,
\qquad
\Sigma_{\mathrm{total}} = \Sigma + b\,b^\top.
$$

The coefficient $\kappa$ lies between $-3.0$ and $-1.4$, depending on the ratio of blur to marker radius. It is a conservative envelope over several blur shapes and marker kinds, so $b$ is added to the uncertainty and never subtracted from the center.

The squared error divided by the reported variance should be about 1. On synthetic scenes with a blur gradient it reached 9.5 with $\Sigma$ alone and stayed below 1.8 with $\Sigma_{\mathrm{total}}$. These figures predate a small change to the code-sector model.

$\Sigma$ also contains an empirical floor of 0.0015 of the outer radius, because sharp markers on targets shown on a display scattered more than the fit predicted, for a reason still unknown. To weight a calibration by detector uncertainty, use the total covariance.

# 7. Cost, choice and limits

On a $720 \times 540$ image with 104 to 113 detected markers, detection takes 13 ms with the default and 181 ms with photometric centers (Apple M4 Pro, 12 threads), or 33 ms and 1.34 s on one thread. The photometric fit is therefore opt-in.

- **Keep the default** for most work, and whenever the lens distorts and you have no lens model. In the lens test the photometric error was 0.071 px against 0.027 px, because its model does not bend with the lens. A camera model or self-undistortion removes the difference.
- **Use the photometric fit** when the image has glare or low contrast, when the blur is close to the stroke width, or when you need a covariance for each center.
- **Check `center_source`** on each marker. A marker whose photometric fit is rejected keeps the ellipse-based start and does not receive the joint rim fit.

The photometric fit is rejected when $\sigma$ exceeds a quarter of the marker's outer radius, because beyond that the blur itself is measured wrongly. Between 0.2 and 0.25 of the radius it is accepted, but on a real capture the blur-gradient bias of plain markers was 1.3 to 5 times the predicted size.

On one private tilted-sensor capture the calibration residual of the photometric centers still followed the blur. Adding a skewed blur shape to the model raised the held-out error on coded markers from 0.165 px to 0.198 px and hardly changed it on plain ones, so it was [not adopted](https://github.com/VitalyVorobyev/ringgrid/blob/main/docs/studies/negative-results.md).

# 8. Using it

The estimator is one setting. In Rust:

```bash
cargo add ringgrid image
```

```rust
use ringgrid::{CircleRefinementMethod, DetectConfig, Detector, TargetLayout};
use std::path::Path;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let target = TargetLayout::from_json_file(Path::new("board/target_spec.json"))?;
    let mut config = DetectConfig::from_target(target);
    config.circle_refinement = CircleRefinementMethod::Photometric;

    let image = image::open("photo.png")?.to_luma8();
    let result = Detector::with_config(config).detect(&image)?;
    for m in &result.detected_markers {
        // None when the photometric fit was rejected.
        let Some(fit) = m.photometric() else { continue };
        println!("{:?} {:?} blur {:.2} px", m.id, m.center, fit.blur.sigma_px);
        println!("  error covariance {:?}", m.center_error_cov());
    }
    Ok(())
}
```

In Python:

```bash
uv pip install ringgrid
```

```python
import ringgrid

target = ringgrid.TargetLayout.from_json("board/target_spec.json")
config = ringgrid.DetectConfig(target)
config.circle_refinement = ringgrid.CircleRefinementMethod.PHOTOMETRIC

result = ringgrid.Detector(config).detect("photo.png")
for m in result.detected_markers:
    if m.photometric is not None:
        print(m.id, m.center, m.photometric.blur.sigma_px)
        print("  error covariance", m.center_error_cov())
```

Both read the target description that `ringgrid gen` writes next to the printable files. Without the `circle_refinement` line you get the joint rim fit. The [ringgrid lab](/labs/ringgrid/run?algo=ringgrid) runs the detector in the browser, and its Advanced settings include the same choice.

# Conclusion

- Blur biases the center of an ellipse fitted to a ring's edges, and the code adds to this bias when the strokes are thin compared with the blur.
- Correcting perspective does not correct blur.
- Comparing opposite points on both rims removes most of the error at almost no cost, so it is the default.
- Modeling the whole blurred print is the most accurate option under glare or when blur approaches the stroke width, and it costs milliseconds per marker.

Before choosing a method, compare the blur in your images with the stroke width of your target.
