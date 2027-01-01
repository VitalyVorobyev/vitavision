---
title: "Subpixel calipers and how to benchmark them"
date: 2027-02-23
summary: "Where a caliper's subpixel bias hides, what the locking index measures, and the protocol a benchmark needs to compare edge locators fairly."
tags: ["metrology", "subpixel", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology", "https://github.com/VitalyVorobyev/CaliperBench"]
relatedAlgorithms: ["trujillo-partial-area-edge", "canny-edge-detector", "image-gradient"]
difficulty: advanced
draft: true
stage: draft
---

## For the author

- [ ] Opening: keep the neutral version, or replace it with a measurement task of your own.
- [ ] Section 5: once the synthetic scenes of CaliperBench are public, its scores can replace the example.
- [ ] If vision-metrology has a newer release than 0.5.0 by then, run both snippets again.
- [ ] Optional: a photograph of a part of known width with a caliper on it. No number in this post comes from a calibrated part.
- [ ] Optional: an Atlas concept page on subpixel edge location. The closest page today is the one on partial-area edges.

# Introduction

In machine vision, a caliper is placed across an edge and returns the position of that edge to a fraction of a pixel. Two edges give a width, and a ring of calipers gives a diameter.

How many of the reported decimals are true depends on the blur, on the noise, and on where the edge happens to fall between two pixels. The last effect can move the result by 0.1 px, and a careless test does not show it.

How do you benchmark a subpixel edge locator without fooling yourself?

The accuracy numbers come from [vision-metrology](https://github.com/VitalyVorobyev/vision-metrology) 0.5.0. The rules come from [CaliperBench](https://github.com/VitalyVorobyev/CaliperBench), my benchmark for such tools.

# 1. What a caliper does

A caliper scans along a line and averages the image across it. The edge is then located in the resulting one-dimensional *profile*.

![Calipers on the bore of a ball bearing, with the edge points they found and the fitted circle](../images/subpixel-calipers/showcase-calipers.png)

Here 48 calipers (cyan) cross the bore of a ball bearing. A circle (green) is fitted to their edge points. The red points lie on a different edge, and the fit rejects them. The photograph is a crop of [a picture by R. Henrik Nilsson](https://commons.wikimedia.org/wiki/File:1990s_FAG_6304_RSR_single_row_deep_groove_ball_bearing_made_in_Germany_view_1.jpg), CC BY 4.0, with the overlay added.

With $n$ independent samples across the strip, the noise of the profile is

$$
\sigma_\text{profile} = \frac{\sigma_\text{pixel}}{\sqrt{n}}.
$$

A wider strip is less noisy, as long as the edge stays parallel to the averaging direction. On a tilted or curved edge, the average mixes both sides. On a drawn circle with a radius of 40 px, 32 straight calipers of 10 px width give a radius of 39.88 px. Calipers that average along the arc give 39.99 px.

Strip width trades noise for bias, and repetition does not reveal the bias.

# 2. Which point is the edge?

There are two common answers. The *gradient peak* is the point where the profile [changes fastest](/atlas/image-gradient). The *half-contrast point* is where the profile crosses the middle between its dark and its bright level.

![A strip on a drawn bevelled edge, the averaged profile, and its derivative, with the gradient peak and the half-contrast point](../images/subpixel-calipers/anatomy.svg)

On a symmetric edge the two agree. The edge in this drawing jumps from 40 to 110 gray levels and then rises to 200 over 5 px, as a bevel might. The gradient peak follows the jump, and the half-contrast point lies about 0.7 px further right.

The two definitions differ by more than every bias in the rest of this post, so a benchmark has to state its definition first.

On a blurred edge the top of the derivative is also flat, and noise decides where the maximum is. For an edge blurred with $\sigma = 2.5$ px, with noise of 5 gray levels on a step of 160, the gradient peak scatters by 0.8 px and the half-contrast point by 0.17 px. Both use a light smoothing of 0.5 px and a strip one line wide.

# 3. The error inside a pixel

Now take an ideal edge, straight and without noise, and shift it in small steps across one pixel.

![Error over the shift of the edge for three locators, and the histograms of the located positions](../images/subpixel-calipers/locking.svg)

The upper row shows the error, for an edge parallel to the pixel columns and without lens blur. The first locator is the textbook recipe, a Gaussian, central differences, and a parabola through the peak and its two neighbors. Its error swings between +0.10 and −0.10 px.

Two shortcuts hide this error:

- **Averaging over all positions.** The mean of the first curve is −0.007 px, because the two halves cancel. The library default, in the middle, does not cancel and has a mean of −0.034 px.
- **Testing only at whole and half pixels.** At a shift of 0 and of 0.5 px, the same curve is at −0.003 and −0.018 px.

So the test has to sweep the position finely, and report the worst bias.

## The locking index

On real images the true position is unknown, but the effect leaves a trace. The located positions gather at certain places within the pixel, as the lower row shows. Without bias, they would fill the bins equally.

:::definition[Locking index]
The ratio of the fullest to the emptiest bin, in a ten-bin histogram of the fractional parts of the located positions.
:::

If $b(\varphi)$ is the bias at position $\varphi$ within the pixel, the density of the located positions is $1/(1 + b'(\varphi))$. The index therefore reacts to the slope of the bias. For a sine-shaped bias of amplitude $A$, in pixels, it is about

$$
\text{index} \approx \frac{1 + 2\pi A}{1 - 2\pi A}.
$$

An amplitude of 0.0145 px gives 1.2, and 0.1 px gives 4.4.

An index near 1 is necessary and not sufficient, because a constant offset leaves the histogram flat. Chance also raises it. A perfect locator scores 1.16 on average with 4,200 random positions, and 1.64 with 420.

# 4. A continuous profile

The locking has two causes. An edge without lens blur is too sharp for the pixel grid, and this misleads any linear locator. On blurred edges the interpolation dominates. A caliper usually reads the image between pixels by bilinear interpolation, so the profile consists of straight pieces, and the kinks in its derivative pull the peak.

The library has an option that skips the interpolation. For each point of the scan, the *continuous profile* weights the pixels around it directly with the derivative of a two-dimensional Gaussian. The result is a smooth function of position, and the peak is refined on that function.

The bias in the table is the worst over 20 positions within the pixel, edges at 0, 15, 30 and 45°, and a lens blur of 0, 0.5 or 1 px, without noise and with noise of 2 gray levels on a step of 160. The index is that of the worst angle, from 200 positions, always with noise. All strips are one line wide. The textbook rows sample them every 0.5 px, the others every 1 px.

| Locator | Worst bias, px | Index, no blur | Index, blur 0.5 px | Index, blur 1 px |
|---|---:|---:|---:|---:|
| Textbook gradient peak, σ 0.5 px | 0.101 | 4.26 | 1.81 | 1.35 |
| Textbook half contrast, σ 0.5 px | 0.055 | 1.81 | 1.21 | 1.12 |
| Library default, σ 1 px | 0.065 | 1.79 | 1.48 | 1.37 |
| The same with σ 2.5 px | 0.039 | 1.45 | 1.13 | 1.22 |
| Continuous, σ 1 px | 0.080 | 2.66 | 1.38 | 1.15 |
| Continuous, σ 2.5 px | 0.012 | 1.19 | 1.07 | 1.07 |

More smoothing alone leaves three times the bias of the continuous profile at the same σ. The continuous profile alone, at σ 1 px, is worse than the default on an edge without blur, where the first cause acts. Both together bring the bias to 0.012 px.

There is a price. A strip of 40 px, one line wide, takes 15.9 µs at σ 2.5 px instead of 0.29 µs with the defaults, on one thread of an Apple M4 Pro. Wider strips cost relatively more, over 100 times at a width of 10 px. A wide kernel also merges neighboring edges.

## On photographs

Photographs have no known edge positions, but they allow a relative test. Reduce a large photograph four times by averaging, from 16 different offsets, and the same scene appears at 16 known shifts, a quarter of a pixel apart along x and y. Each edge is compared with the median of its own 16 positions, and a sine is fitted to the error over the shift.

The test used 199 clean edges in 17 photographs of machines, tools and structures, with an added blur of 0.6 px, noise of 1 gray level, and strips 6 px wide. For the default caliper the amplitude of the sine has a median of 0.005 px, and one edge in ten exceeds 0.028 px. For the continuous profile at σ 2.5 px no amplitude is detectable in the median, and one edge in ten exceeds 0.005 px.

These are typical values, while the table lists worst cases. Steps of a quarter pixel show only the smooth part of the error, and an error that is the same at every shift stays invisible.

# 5. Rules for a fair comparison

CaliperBench fixes the rules in a protocol. An implementation reads a file of requests and writes a file of predictions, so its code can stay private.

- **Requests carry no truth.** They contain the image, the strip, and the edges to look for, such as "rising, then falling".
- **Coordinates are defined.** Integer coordinates are pixel centers, and a position is the distance from the start of the strip. A convention that differs by half a pixel would otherwise look like a bias.
- **No helpful matching.** Predicted edges are compared in order. The scorer never picks the one nearest to the truth.
- **Failures count.** A missing answer, a wrong number of edges, a position outside the strip, or an error above 1 px is a failure. The failure rate is reported beside the error.

The last rule matters most, as a small synthetic experiment shows. Each of 1,500 strips has one wanted edge, blurred by 1 px and with noise of 5 gray levels. A third have a clean step of 160 gray levels, and a third a weak step of 20. In the last third a second edge, 10 px further on, returns to the dark level.

Two methods of vision-metrology measure them with default settings, the gradient peak and the *midpoint crossing*, a half-contrast method that takes its two levels from the ends of the strip. A failure is no answer, or an answer more than 1 px off.

| | Gradient peak | Midpoint crossing |
|---|---:|---:|
| Failures, clean edge | 0 of 500 | 0 of 500 |
| Failures, weak edge | 121 of 500 | 1 of 500 |
| Failures, second edge | 0 of 500 | 500 of 500 |
| Mean absolute error where the method itself succeeds, px | 0.081 | 0.106 |
| Mean absolute error on the 879 strips where both succeed, px | 0.109 | 0.090 |

Scored on its own successes, the gradient peak looks better. On the same strips, the midpoint crossing is better. The first comparison is unfair, because the gradient peak skips 121 hard edges and is credited with 500 easy ones that the other method misses.

The failures have different causes. Weak edges fall below the default threshold of the gradient peak. The midpoint crossing needs a dark and a bright end, and a second edge breaks that condition. The total failure rates, 8% and 33%, depend on the mix of strips, so each cause has its own row.

Never publish an error without the share of samples it was computed on, and compare errors only on the same samples.

# 6. What counts as truth

Synthetic images have exact truth, under a declared model of the camera. In sections 3 and 5 that means straight edges, a Gaussian blur, ideal square pixels and independent noise. Such images measure the algorithm, and say nothing about lens errors, reflections or burrs.

On real images somebody has to mark the edge. The annotation guide of CaliperBench proposes to mark it at full resolution and to test calipers on reduced copies. It calls the result *proxy truth*, because blur, compression and the definition of the edge add uncertainty.

**CaliperBench has no labeled real images yet.** Its first set, 49 photographs of welds, is exploratory only, because the masks supplied with it are not a reference for calipers. This post therefore ranks no real tools.

# 7. Using it

This script measures the locking index. It moves a vertical edge across one pixel and histograms what comes back.

```bash
uv pip install vision-metrology numpy
```

```python
import numpy as np
import vision_metrology as vm

def locking_index(config, rng=np.random.default_rng(0)):
    x = np.arange(64)
    found = []
    for true_x in 32 + np.arange(200) / 200:
        # A vertical edge, averaged exactly over each pixel, 40 to 200 gray levels.
        row = 40 + 160 * np.clip(x + 0.5 - true_x, 0, 1)
        for _ in range(3):
            noisy = row + rng.normal(0, 2, (64, 64))
            img = np.clip(np.round(noisy), 0, 255).astype(np.uint8)
            for y in range(20, 45, 4):
                cal = vm.Caliper.strip((12.3, y), (52.3, y), half_width=0, config=config)
                found.append(12.3 + cal.measure(img)[0].t)
    counts, _ = np.histogram(np.mod(found, 1), bins=10, range=(0, 1))
    return counts.max() / counts.min()

rising = dict(polarity="rising", select="strongest")
print(locking_index(vm.MeasureConfig(**rising)))
print(locking_index(vm.MeasureConfig(**rising, sigma=2.5, derivative="continuous")))
```

It prints about 1.5 and 1.2. To test your own locator, replace the two lines that create and run the caliper. One vertical edge is only a start, because the worst angle differs between locators.

A width measurement with the continuous profile in Rust:

```bash
cargo add vision-metrology
```

```rust
use vision_metrology::measure::{Caliper, Derivative, MeasureConfig, MeasureStrip, ProfileConfig};
use vision_metrology::{Error, Image, Point2f};

fn main() -> Result<(), Error> {
    // A bright bar on columns 20 to 40: 21 px wide.
    let img = Image::from_fn(64, 48, |x, _| if (20..41).contains(&x) { 200u8 } else { 20 });
    let strip = MeasureStrip {
        start: Point2f::new(5.0, 24.0),
        end: Point2f::new(58.0, 24.0),
        half_width: 4.0,
        samples: None,
        across: None,
    };
    let config = MeasureConfig {
        profile: ProfileConfig {
            sigma: 2.5,
            derivative: Derivative::Continuous,
            ..ProfileConfig::default()
        },
        ..MeasureConfig::default()
    };
    match Caliper::strip(strip, config)?.measure_pairs(&img) {
        Ok(pairs) => pairs.iter().for_each(|p| println!("{:.2} px", p.width)),
        Err(reason) => println!("no edge: {reason:?}"),
    }
    Ok(())
}
```

It prints `21.00 px`. To try a caliper in the browser, open the [run page](/labs/vision-metrology/run?algo=caliper&sample=plate). The derivative is under Advanced.

# Conclusion

* The textbook locator is right on average and still wrong by 0.1 px at some positions, because its bias changes sign within the pixel.
* The locking index shows this bias without known positions, but it misses a constant offset.
* A continuous profile with enough smoothing removes most of the bias on synthetic edges, at 55 times the computing time or more.
* A benchmark has to state its definition of the edge, count every failure, compare errors on the same samples, and say where its truth comes from.

A caliper also has to be placed before it can measure, and its place follows the pose of the part. [A later post](/private/blog/shape-matching-by-gradient) is about finding that pose.
