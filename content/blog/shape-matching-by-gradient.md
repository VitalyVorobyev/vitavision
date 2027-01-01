---
title: "Locating a part by gradient orientation"
date: 2027-03-23
summary: "When the score of a shape match tells how much of a part is visible, why the best score is not the best position, and how a high score can sit in the wrong place."
tags: ["metrology", "object-detection", "multi-scale"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology"]
relatedAlgorithms: ["shape-based-matching", "image-gradient", "image-pyramid", "fast-normalized-cross-correlation"]
difficulty: intermediate
draft: true
stage: draft
---

## For the author

- [ ] Opening: keep the neutral version, or replace it with an inspection task of your own.
- [ ] The post now asks what the score says about the pose, because release 0.5 changed that story. Confirm the new focus.
- [ ] Section 6 has the only numbers from private images, the tab on can ends. They are public on `main`. Keep or cut them.
- [ ] Release 0.6: both snippets run unchanged on `main` of 2027-01-01. If it is out first, rerun the scripts in `docs/blog/evidence.local/` (on your Mac only) and update three places: the board in section 2 (43 pads become 41 or 42), the self-scores in section 4, which rise to about 1.00, and the closing sentence of that paragraph.
- [ ] Before publishing, update the package of the run page. It uses version 0.4.2, which misplaces covered parts. Then cut the sentence in section 7 that says so.
- [ ] Optional: a photograph of a part you inspect, with the taught region and the match. The synthetic bracket carries most of the numbers.

# Introduction

A caliper measures an edge only if it lies across that edge. On a part that arrives shifted and turned, [the caliper](/private/blog/subpixel-calipers) has to follow the pose of the part, its position and rotation in the image. A *shape matcher* finds this pose from one taught image.

It returns the pose together with a score between 0 and 1. What does the score say about the pose, and what does it leave open?

The numbers come from [vision-metrology](https://github.com/VitalyVorobyev/vision-metrology) 0.5.0. Many of them are new experiments for this post on one synthetic part, an L-shaped bracket with arms 80 px long and 20 px wide. It has 200 gray levels on a ground of 40, with a lens blur of $\sigma = 1$ px and noise of 3 gray levels. They do not predict errors on other parts.

# 1. Directions instead of gray values

The model is a set of points on the edges of the taught part. Each point stores one thing besides its place, the direction in which the brightness rises, as a unit vector $\mathbf d_i$. This is the direction of the [image gradient](/atlas/image-gradient).

To score a pose, the matcher moves and turns the $n$ model points into the scene. At each landing place $\mathbf p'_i$ it reads the unit gradient direction $\mathbf g$ of the scene, and averages the cosines:

$$
s = \frac{1}{n}\sum_{i=1}^{n} \langle R\,\mathbf d_i,\ \mathbf g(\mathbf p'_i)\rangle.
$$

Here $R$ is the rotation of the pose. Where the scene gradient is weaker than a threshold, $\mathbf g$ is set to zero. The measure is due to Steger (2001), and the Atlas has [a page on it](/atlas/shape-based-matching).

![Left, the taught bracket with its model points and directions. Right, the bracket in a scene, with a plate over the end of one arm](../images/shape-matching-by-gradient/score-terms.svg)

On the right, the bracket is turned by 35° and a plate covers the end of one arm. Blue points agree with the scene, with a cosine above 0.9. Orange points lie mostly on the plate and find a wrong direction or none. The average, 0.80, is the score.

Brightness does not appear in the formula, because every vector has length 1. A quarter of the contrast, a gamma curve, or light that falls off to a fifth across the image all leave the score of the whole bracket at 1.00. [Normalized cross-correlation](/atlas/fast-normalized-cross-correlation#when-to-choose-ncc-over-shape-based-matching) compares gray values, and tolerates only linear changes.

Edges below the threshold are lost, and a shadow adds edges of its own.

# 2. The score is close to the visible share

The sum is divided by $n$, the number of all model points, whether they found an edge or not. A hidden point finds an unrelated direction, and such cosines cancel on average. What remains is about the visible share of the outline.

This holds only if the model scores 1.00 on the very image it was taught from, which the bracket does and section 4 shows is not always so. It also assumes that the contrast runs the same way as in the taught image.

A straight cover from a random side hid up to 60% of the points of the bracket, in 400 scenes at random poses. The cover was plain background or random gray blocks. Another 100 scenes show the whole bracket.

![Score of the best match against the visible share of the outline, for matches on the bracket and matches in another place](../images/shape-matching-by-gradient/score-visible.svg)

With something hidden, but at most 30%, the matcher finds the bracket in 177 of 178 scenes. In 98% of these the score is within 0.1 of the visible share. With other covers and a second part it was 91 to 98%. Most scores lie above the line, since hidden points can also agree by chance.

So the minimum score has a meaning. Set it about 0.1 below the smallest visible share you accept.

Clutter limits how low it can go. At the default of 0.5, the matcher reports a bracket in 40 of 50 images of random rectangles without one, and at 0.7 in one. The crosses in the figure are matches in a wrong place. With 30 to 45% hidden, they are 18 of 108, with scores of 0.51 to 0.77. The visible rest then also fits the model in other poses, for example half a turn off.

![One taught pad of a Raspberry Pi Pico 2 board and all 43 pads found](../images/shape-matching-by-gradient/showcase-shape-matching.png)

On this photograph, one taught pad (cyan) finds all 43 labeled pads (green) at a minimum score of 0.65, without a false match. The settings were chosen on this very board, and at 0.70 some pads are missed. Choose yours on your own images, including some without the part. The [photograph](https://commons.wikimedia.org/wiki/File:Top_view_of_a_Raspberry_Pi_Pico_2_microcontroller_board.jpg) is by Profpcde, CC0, with the overlay added.

# 3. Which way the contrast goes

The cosine is negative where the contrast is reversed. Two variants allow this. One takes the absolute value of the sum, so the whole part may be inverted. The other takes the absolute value of each term, so each edge may be inverted on its own.

| Scene with the whole bracket | `match` | `ignore_global` | `ignore_local` |
|---|---:|---:|---:|
| As taught, or light changed as in section 1 | 1.00 | 1.00 | 1.00 |
| Dark bracket on a bright ground | −1.00 | 1.00 | 1.00 |
| Gray bracket, ground half dark, half bright | 0.10 | 0.10 | 0.99 |
| Clutter without a bracket, reported at 0.7 | 1 of 50 | 3 of 50 | 50 of 50 |

The first three rows give the score at the true pose. The price of `ignore_local` is a false match in every image of clutter. Its score is also no visible share, because hidden points add to it. With 20 to 30% hidden it lies 0.16 above that share in the median, against 0.02 for the other two.

Use `match` under constant light, and `ignore_global` when the whole part may invert. A model built from a drawing knows no contrast and needs one of the two tolerant variants.

# 4. Check the model first

Search the model in its own taught image. If the score is clearly below 1, it no longer measures visibility.

With version 0.5.0 this happens on detailed parts. A model keeps at most 512 points by default, and where one point stands for several edges, it stores their mean direction. Seven detailed regions in four public photographs, of two circuit boards, a ball bearing and copper traces, scored only 0.56 to 0.85 on their own image. With `max_points=None`, which keeps all points, each scored 1.00. The next release is to store the direction of the strongest edge instead.

Edges that do not repeat from part to part, such as faint shading, also lower the score. The setting `min_contrast` keeps weak edges out of the model. It can be too strict. A drawn disc with one weaker mark is found at the right angle in 50 of 50 scenes. With a limit above the contrast of the mark, the angle is wrong in 48 of them, and the score is 1.00 in all.

# 5. The best score is not the best position

A blurred edge is a slope several pixels wide, and the gradient has the same direction everywhere on it. The score hardly changes while the model slides across.

![Left, the score against a shift of the model for the whole and the covered bracket. Right, the position error of the best score and of the fit to the edges](../images/shape-matching-by-gradient/score-plateau.svg)

On the left, the model is shifted along the diagonal of the bracket. For the whole bracket, the score stays within 0.05 of its maximum over 8 px. With the covered arm of section 1, the maximum is 2.2 px away from the true position, and its score of 0.85 is higher than the 0.80 at the truth. A few points that agree by chance decide where on the flat top it lies.

The matcher therefore takes only a starting pose from the score, and then fits it to the edges. Each model point climbs along its normal to the nearest crest of the gradient magnitude, and a least-squares fit moves the model onto these crests. Since version 0.5 this is the default. A slower option, `least_squares`, then repeats the fit with all model points.

The right panel compares the two on the scenes of section 2, with medians and 5th to 95th percentiles. With 20 to 30% hidden, the pose with the best score on the search grid is 3.0 px off in the median, and the fitted one 0.06 px.

About 0.03 px of the remaining error is the same in every scene. It comes from the taught image, whose edges carry the [bias inside a pixel](/private/blog/subpixel-calipers) known from calipers. When the taught bracket is drawn with its edges on whole pixels, the offset falls to about 0.005 px.

# 6. High scores in the wrong place

A wrong pose can have a high score for three reasons.

**The model is loose.** An edge shows a motion across it and none along it. A model whose edges all run in one direction can slide without losing score. The library reports this as `constraint`. It takes the direction in which the model slides most easily, and counts how many points on edges square to it would hold the model as firmly. Edges that run along this direction count little, so the number can be below 1. In a test on photographs, a patch was taught in a reduced copy of a picture and searched in three other reduced copies:

| Equivalent number of points | Searches | In a wrong place |
|---|---:|---:|
| Under 1 | 681 | 49% |
| 1 to 4 | 444 | 6% |
| 4 and more | 2,295 | 0.7% |

The score gives no warning here. Compared pair by pair, a wrong match has the higher score in 77% of the cases. Check `constraint` when you teach.

**The model holds two bodies.** On the lid of a beverage can, the tab can turn against the panel. In a test of the development version on private dark-field images, models that held both gave a pose more than 1° off the panel in 173 of 856 searches, with at least one of the two fits. In only 22 of these was the score more than 0.05 below the usual. With the tab masked out of the model, no pose was more than 1° off.

**Something looks alike.** So it is with the crosses in section 2. `constraint` does not help there. It tells how firmly a pose is held, and not whether it is the right one. A higher minimum score helps, and so does a narrower search range.

An independent check catches large errors. Move the gray values of the taught part to the found pose, and correlate them with the scene. In a test on a synthetic bracket, an angle wrong by 90° or a shift of 25 px lowered the correlation by more than 0.3.

# 7. Searching and using the pose

To save time, the matcher searches a small version of the image first and follows the good candidates down an [image pyramid](/atlas/image-pyramid). It also stops scoring a pose that looks hopeless. Both steps can lose a part. With `greediness` at 0 the early stop is safe, and only the pyramid can miss one.

A search over all rotations takes 1.7 ms on a clean image of 1280 × 1024 px and 2.9 ms in clutter, with a model of 800 points. Both are for one thread of an Apple M4 Pro.

The ranges for angle and scale limit the search grid, and the fit may leave them. In a small synthetic test, rejecting every pose outside the range lost 8 of 16 valid ones, whose estimates fell just beyond the limit. Search a wider range, and check the pose afterwards.

This Python script teaches a bracket, finds it under a plate, and places a caliper on it.

```bash
uv pip install vision-metrology numpy pillow
```

```python
import numpy as np
import vision_metrology as vm
from PIL import Image, ImageDraw

OUTLINE = np.array([(-40, -40), (40, -40), (40, -20), (-20, -20), (-20, 40), (-40, 40)])

def draw(x, y, degrees):
    """A bright bracket with 20 px wide arms on a dark ground, drawn at 8 times the size."""
    a = np.radians(degrees)
    turn = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    corners = (OUTLINE @ turn.T + (x, y)) * 8
    big = Image.new("L", (320 * 8, 240 * 8), 40)
    ImageDraw.Draw(big).polygon([tuple(c) for c in corners], fill=200)
    return np.array(big.resize((320, 240), Image.Resampling.BOX))

# Teach one bracket, and ask how well its edges fix a pose.
model = vm.ShapeModel(draw(160, 120, 0), (110, 70, 100, 100))
print(model.constraint)

# The same bracket turned by 35 degrees, with a plate over the end of one arm.
scene = draw(170, 125, 35)
scene[90:170, 205:] = 120

matches = vm.ShapeMatcher(vm.ShapeSearchConfig(min_score=0.7)).find(scene, model)
if not matches:
    raise SystemExit("not found")
m = matches[0]
print(f"score {m.score:.2f}, angle {np.degrees(m.angle):.2f} degrees")

# A caliper across the free arm, drawn in the taught image, follows the part.
to_scene = np.array(m.matrix(model.origin))
start, end = (tuple(to_scene @ (x, y, 1)) for x, y in [(105, 130), (155, 130)])
pairs = vm.Caliper.strip(start, end, half_width=5).measure_pairs(scene)
print(f"arm width {pairs[0].width:.2f} px")
```

It reports that 122 points hold the position, then a score of 0.84, an angle of 35.01° and a width of 20.14 px. The drawing routine makes the arm 20.125 px wide.

The same search in Rust:

```bash
cargo add vision-metrology
```

```rust
use vision_metrology::matching::{
    ShapeMatcher, ShapeModelBuilder, ShapeModelConfig, ShapeSearchConfig,
};
use vision_metrology::{Error, Image, Rect2f};

/// A bright bracket on a dark ground, 80 px along each arm.
fn bracket(u: usize, v: usize) -> u8 {
    let long = (40..120).contains(&u) && (40..60).contains(&v);
    let short = (40..60).contains(&u) && (40..120).contains(&v);
    if long || short { 200 } else { 40 }
}

fn main() -> Result<(), Error> {
    let taught = Image::from_fn(160, 160, |x, y| bracket(x, y));
    // The scene is the taught image turned by 90 degrees.
    let scene = Image::from_fn(160, 160, |x, y| bracket(y, 159 - x));

    let roi = Rect2f { x: 30.0, y: 30.0, width: 100.0, height: 100.0 };
    let model = ShapeModelBuilder::new().build(&taught, roi, &ShapeModelConfig::default())?;
    println!("points that hold the position: {:.0}", model.constraint().position);

    let config = ShapeSearchConfig { min_score: Some(0.7), ..Default::default() };
    for m in ShapeMatcher::new().find(&scene, &model, &config)? {
        println!("score {:.2}, angle {:.2} degrees", m.score, m.angle().to_degrees());
    }
    Ok(())
}
```

To try it in the browser, open the [run page](/labs/vision-metrology/run?algo=shape-match&sample=parts), draw a box around a part, and change the minimum score and the polarity. The page still runs version 0.4.2, which can place a partly covered part several pixels off.

# Conclusion

* If a model scores 1.00 on its own image, its score on a part under the same contrast is close to the visible share of the outline. The minimum score then states how much may be hidden.
* It changes little over several pixels, so the position has to come from a fit to the edges.
* A high score does not prove the pose. Check how well the model is held, teach one rigid body, and compare with an independent method.
* An error in the taught image is part of every pose found with it.

The pose is now good enough to place calipers. It can also guide a robot, and a [later post](/private/blog/visual-servoing-laws) compares four ways to do that when the calibration is wrong.
