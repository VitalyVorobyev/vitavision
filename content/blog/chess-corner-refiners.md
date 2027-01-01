---
title: "Where a ChESS corner really lands"
date: 2027-01-12
summary: "Why a detector's own subpixel step is biased, how an image refiner removes the bias, and what a per-corner covariance can and cannot tell you."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/chess-corners-rs"]
relatedAlgorithms: ["chess-corners", "yang-sub-pixel-corner-fit", "hessian-saddle-response", "chessboard-x-corner-detection"]
relatedDemos: ["chess-response"]
difficulty: intermediate
draft: true
stage: draft
---

## For the author

- [ ] Opening: keep the neutral version, or replace it with a calibration case of your own.
- [ ] Post 01: correct the CNN promise there too, or only here. Its Rust and Python snippets also use an API that 2.x no longer has.
- [ ] Section 5: confirm that this post announces the removal of the covariance in 3.0, ahead of the post on weighting.
- [ ] Optional: a real photograph with a high-zoom crop where the center of mass and the refined corner visibly differ. The repository has only synthetic ones.
- [ ] Section 4, stereo set: these errors were computed on corners that the Radon detector also finds, about 70% of the board corners. The post says only that the most blurred corners are left out.

# Introduction

The [first post on ChESS](/blog/01-chesscorners) said that a simple center-of-mass refinement "works well", and promised a separate discussion of the other refiners, including one based on a CNN. This post revises both statements. The center of mass has a systematic error of 0.05 to 0.1 px on the evenly lit synthetic boards used below, and the CNN refiner has been removed from the library.

How close to the true junction does a refined corner land, and can the detector say how far off it is?

OpenCV users know this step as `cornerSubPix`, which iterates on the image gradients around an approximate corner. It serves as the reference here. A refiner for [chessboard corners](/atlas/chessboard-x-corner-detection) can use their known structure.

All numbers come from the repository of [chess-corners](https://github.com/VitalyVorobyev/chess-corners-rs) at version 2.4.0. SaddlePoint, the refiner discussed here, fits a $5 \times 5$ window in all tests unless a $7 \times 7$ one is mentioned.

# 1. The response peak is not the corner

[ChESS](/atlas/chess-corners) finds corners as local maxima of a response map, on whole pixels. The center of mass then takes the response-weighted centroid of a $5 \times 5$ window around each maximum. It does not look at the image again.

The response map is a smoothed picture of how corner-like each pixel is. Its shape depends on the blur, on the rotation of the board, and on where the corner sits between pixels. The centroid inherits all three. Its error has two parts.

:::definition[Scatter]
The spread of the estimated position over repeated images of the same corner with fresh noise, given as a standard deviation per axis.
:::

:::definition[Bias]
The distance from the true corner to the average estimated position.
:::

The figure shows both for one synthetic corner under 600 draws of white noise with $\sigma = 2$ gray levels. The squares are 8 px, rotated by 20°, with a lens blur of $\sigma = 1.5$ px. The cross `+` marks the true corner, and `×` marks the center of each cloud.

![Refined positions of one corner over 600 noise draws for the center of mass and for SaddlePoint, with predicted ellipses](../images/chess-corner-refiners/uncertainty_bias_precision.svg)

The center of mass, on the left, scatters by only 0.017 px per axis, but its cloud sits 0.10 px away from the corner. The right panel shows the refiner of the next section.

Averaging many frames reduces scatter and leaves bias untouched.

# 2. Fit the image, not the response

The image still holds the exact geometry, two edges that cross. The library therefore has an image refiner called `SaddlePoint`, which replaces the center of mass. It starts from the same whole-pixel maximum and fits a quadratic surface to the image pixels around it:

$$
f(x,y) = ax^2 + bxy + cy^2 + dx + ey + g.
$$

The six coefficients come from a linear least-squares fit to a window of $(2r+1)^2$ pixels. Around an X-junction, two opposite quadrants are bright and two are dark, so the surface is a saddle, and the estimated corner is the point where its gradient vanishes. For a saddle, the [determinant of the Hessian](/atlas/hessian-saddle-response), $4ac - b^2$, must be negative.

## Re-centering

When the window is not centered on the corner, the fitted saddle is pulled back toward the window center. On a sharp corner it reports only about 70% of the true offset.

![One quadratic fit on a window centered on the seed pixel, and the same fit after re-centering](../images/chess-corner-refiners/recentering.svg)

On the left, the corner lies at (0.40, 0.30) px from the center of the seed pixel, and the fitted saddle at (0.28, 0.22) px. On sharp, grid-aligned 8 px squares, a single fit has an RMS error of 0.119 px over 25 subpixel positions, more than the center of mass (0.085 px).

The refiner therefore moves the window by Newton steps, resamples the pixels bilinearly, and fits again. It stops when the saddle lies within 0.001 px of the window center, typically after four to six fits. At that point the pattern in the window is point-symmetric about the corner, and the pull vanishes, as on the right.

The right panel of the first figure shows the result. The bias is 0.007 px, and the scatter of 0.020 px per axis is close to that of the center of mass.

# 3. Measuring the bias

Without noise, every error is bias. The table gives the RMS error in pixels on 8 px squares aligned with the pixel grid, over 25 subpixel positions. The blur is applied before the pattern is integrated exactly over each pixel, as in a camera.

| Lens blur $\sigma$, px | 0 | 0.8 | 1.5 | 2.5 |
|---|---:|---:|---:|---:|
| Center of mass | 0.085 | 0.057 | 0.061 | 0.063 |
| SaddlePoint | 0.000 | 0.002 | 0.006 | 0.007 |

These corners are ideal, with straight edges, symmetric blur and uniform light. The table does not predict errors on real images.

## A benchmark with a floor

A second benchmark includes OpenCV. It renders a $45 \times 45$ px checkerboard with $8 \times 8$ samples per pixel and places the corner on a $6 \times 6$ grid of subpixel offsets. `cornerSubPix` runs with `winSize=(5, 5)`, which is an $11 \times 11$ window.

![Mean error against Gaussian blur for the center of mass, SaddlePoint and cornerSubPix on 8 px squares without noise](../images/chess-corner-refiners/accuracy_vs_blur.png)

Lines show the mean error, and the colored bands reach up to the 95th percentile. The gray "shipping band" is the accuracy range the library aims for. On sharp squares the mean is 0.080 px for the center of mass, 0.067 px for `cornerSubPix` and 0.045 px for SaddlePoint. The SaddlePoint line then stays flat at every blur, while the table above has errors near zero. Mean against RMS does not explain that gap.

The cause is the rendering: the offsets are multiples of 1/6 px, but an edge can only be drawn at multiples of 1/8 px. Most corners are therefore drawn 0.04 to 0.06 px away from their nominal position. On average this alone gives 0.045 px, the whole score of SaddlePoint. From a blur of about 0.7 px on, the mean of `cornerSubPix` reaches the same floor. Only its 95th percentile stays higher, up to a blur of 2 px.

A separate generator takes $16 \times 16$ samples per pixel. On 10 px squares with blur $\sigma = 1$ px and noise $\sigma = 2$ gray levels, the RMS error is 0.022 px for SaddlePoint, 0.035 px for `cornerSubPix` and 0.099 px for the center of mass. Over 19 conditions, including defocus, coma, perspective and JPEG compression, SaddlePoint always has the lowest error of the three. Its weak point is strong uneven lighting, ±15% over five squares, which breaks the symmetry that re-centering relies on. The error then grows to 0.103 px. A $7 \times 7$ window is more sensitive to it.

# 4. Real images

On a real image the true corner is unknown, and a calibration residual mixes several errors. On a private stereo set with an accurate ChArUco target, the residual was split into a lens part (smooth over the image), a target part (fixed for each target corner), a part common to one view, and the rest. The rest, the *corner-local error*, ranks the methods.

![Parts of a real calibration residual for SaddlePoint, and the corner-local error of SaddlePoint, cornerSubPix and the center of mass](../images/chess-corner-refiners/uncertainty_real_data.svg)

The numbers are RMS per axis, smaller by $\sqrt{2}$ than the RMS distances of section 3 for the same error. They cover about 9,500 observations in well-exposed views, about 70% of the corners there, without the most blurred ones. The lens model and the target contribute 0.23 px. The corner-local error is 0.040 px for SaddlePoint, 0.045 px for `cornerSubPix` and 0.103 px for the center of mass. With one target and one type of camera, the ordering is more reliable than the sizes. Most of the residual comes from the lens model and the target, and no corner refiner can remove that.

A later benchmark on private photographs takes its reference from the printed pattern, fitted to all pixels around the corner. Compared with the center of mass, SaddlePoint reduces the error by 78% on sharp ChArUco images reduced to 43 px squares, and by 71% on another sharp ChArUco board with squares of 25 to 40 px. On a partly defocused ChArUco board there is no measurable gain (+5%, 95% interval −5% to +13%), and on a partly defocused PuzzleBoard the error falls by 46%. The reference is weaker there, so both numbers are only hints. The report does not state the window size for this comparison.

# 5. Can the detector report its own error?

The refiner is a known function of the pixels, so image noise can be propagated through it to a $2 \times 2$ covariance $\Sigma_i$ for each corner. The ellipses in the first figure are drawn from it.

Real images add errors beyond noise, so the reported covariance also includes a constant floor, 0.053 px per axis for SaddlePoint. This is why its ellipse in the first figure is about three times wider than the cloud. The floor is larger than the 0.040 px of section 4 because it was fitted with the most blurred corners included. To check the covariances, compare them with the actual errors $e_i$ of $N$ corners:

$$
\hat\sigma_0^2 = \frac{1}{2N}\sum_{i=1}^{N} e_i^\top \Sigma_i^{-1} e_i.
$$

This *variance factor* is 1 when the covariances are right and above 1 when they are overconfident. On the stereo set it lies between 0.5 and 1.0. This agreement is by construction, because the floors were fitted on that set, from one stereo rig.

An independent test added four public calibration sets, with a pass rule and a $7 \times 7$ window. The covariance had to rank the corners by their residuals in held-out views, or predict the size of those residuals. It did neither. The rank correlation is at most 0.04 on the public sets, against 0.15 on the private set. Almost all of the reported variance, 97 to 99%, is the constant floor, so $\sigma$ hardly varies. A repaired model, with a floor that grows with the edge width, failed the same test.

The covariance is deprecated since 2.3 and will be removed in 3.0. One number replaces it, the floor rounded to about 0.05 px per axis, and the library recommends equal weights for all corners in a calibration. Weighting by the covariance has [its own post](/private/blog/covariance-weighting-negative-result).

# 6. What happened to the CNN refiner

The CNN refiner was removed in version 2.0. SaddlePoint is cheaper, and more accurate in almost every test:

- On the second benchmark of section 3, SaddlePoint had the lower mean error in 15 of 16 conditions. The exception was the strongest noise, $\sigma = 12$ gray levels, with 0.100 px against 0.093 px.
- On boards rotated by 0.3 rad (about 17°), the network was off by 0.64 to 0.90 px RMS, while SaddlePoint stayed within 0.057 px.
- The network took about 151 µs per corner, SaddlePoint about 0.18 µs.

These results are for one trained network only.

# 7. Using it

SaddlePoint is on by default. In Rust:

```bash
cargo add chess-corners image
```

```rust
use chess_corners::{Detector, DetectorConfig};
use image::ImageReader;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let img = ImageReader::open("board.png")?.decode()?.to_luma8();

    let refined = Detector::new(DetectorConfig::balanced())?.detect(&img)?;
    let center_of_mass = Detector::new(DetectorConfig::balanced().without_refiner())?.detect(&img)?;

    for c in &refined {
        println!("({:.3}, {:.3})", c.x, c.y);
    }
    println!("{} refined, {} center of mass", refined.len(), center_of_mass.len());
    Ok(())
}
```

The same in Python:

```bash
uv pip install chess-corners pillow
```

```python
import numpy as np
from PIL import Image
import chess_corners as cc

img = np.asarray(Image.open("board.png").convert("L"), dtype=np.uint8)

refined = cc.Detector(cc.DetectorConfig.balanced()).detect(img)
center_of_mass = cc.Detector(cc.DetectorConfig.balanced().without_refiner()).detect(img)

print(refined.xy[:5])
print(len(refined.xy), "refined,", len(center_of_mass.xy), "center of mass")
```

The two lists can differ in length. With `balanced()` the refiner drops candidates that are not saddles or whose saddle lies more than 1.5 px away. `thorough()` keeps them at their center of mass.

`balanced()` fits a $7 \times 7$ window, and `thorough()` a $5 \times 5$ one. The smaller window is better on sharp ChArUco boards with small squares, where the larger one reaches the markers. On blurred ChArUco images it has 45% more error, and on faint synthetic boards it finds fewer corners.

To try the refiner in the browser, open the [run page](/labs/chess-corners/run?algo=chess-corners) and switch the image refiner on and off under Advanced.

# Conclusion

* The center of mass is precise but biased, because it reads only the response map.
* SaddlePoint removes that bias on symmetric corners, because its window moves until it is centered on the corner.
* On the five real sets tested, all with low noise, one constant of about 0.05 px per axis says as much as a covariance per corner.

The [next post](/private/blog/ring-centres-under-blur) asks the same question for ring markers under blur.
