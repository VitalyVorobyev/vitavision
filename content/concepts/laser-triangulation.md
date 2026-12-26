---
title: "Laser Triangulation"
date: 2026-12-26
summary: "Range sensing with a camera and a calibrated plane of laser light: each sub-pixel stripe point back-projects to a ray whose intersection with the plane is a 3-D surface point."
tags: ["camera-model", "subpixel", "classical"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites:
  - pinhole-camera-model
  - homography
  - camera-distortion-models
failureModes: []
sources:
  primary: chen1987-structured-light
  references:
    - curless1995-spacetime
    - fisher1996-subpixel-peak
    - trucco1998-laser-striper
    - steger1996-curvilinear-report
    - steger2017-tilt-lens
  notes: |
    Camera and light-plane map, line-based calibration and scanning follow Chen-Kak;
    error sources and spacetime analysis follow Curless-Levoy; peak detectors follow
    Fisher-Naidu; direct calibration and consistency tests follow Trucco et al., read
    from the 1994 University of Edinburgh report version; the ridge detector follows
    Steger's 1996 technical report, not the 1998 journal paper. The explicit ray-plane,
    homography and matrix forms are derived from the pinhole model and the plane
    equation. The tilted-sensor camera model follows Steger 2017.
---

# Definition

Laser triangulation measures surface points with a camera and a projector that casts a plane of light. The plane meets the object in a stripe, and the camera images that stripe. Each image point of the stripe defines a viewing ray through the camera centre. The surface point is the intersection of that ray with the light plane.

The input is the sub-pixel image position of the stripe and a calibrated map from the image to the light plane. The output is one 3-D profile per image. A range image needs relative motion between the sensor and the object.

:::definition[Light-plane triangulation]
In the camera frame, let the light plane be $\mathbf{n}^\top\mathbf{X} = d$ with $\|\mathbf{n}\| = 1$. Let $\tilde{\mathbf{m}} = (u, v, 1)^\top$ be an undistorted pixel on the stripe and $K$ the intrinsic matrix. With the ray direction $\mathbf{r} = K^{-1}\tilde{\mathbf{m}}$, the surface point is

$$
\mathbf{X} = \frac{d}{\mathbf{n}^\top\mathbf{r}}\,\mathbf{r}.
$$
:::

# Mathematical Description

## From pixel to light plane

The formula follows from the [pinhole camera model](/atlas/pinhole-camera-model): substituting a ray point $\mathbf{X} = \lambda\mathbf{r}$ into the plane equation gives $\lambda = d/(\mathbf{n}^\top\mathbf{r})$. It requires $\mathbf{n}^\top\mathbf{r} \neq 0$, and the plane must not pass through the camera centre ($d \neq 0$). Lens distortion is removed from the stripe position first, using one of the [camera distortion models](/atlas/camera-distortion-models).

A profile can also be expressed in coordinates $(a, b)$ of the light plane. With orthonormal vectors $\mathbf{e}_1, \mathbf{e}_2$ in the plane, $\mathbf{e}_1 \times \mathbf{e}_2 = \mathbf{n}$, and an origin $\mathbf{o}$ on it, $\mathbf{X} = B\,\mathbf{q}$ holds for $B = [\,\mathbf{e}_1 \; \mathbf{e}_2 \; \mathbf{o}\,]$ and $\mathbf{q} = (a, b, 1)^\top$. Projection gives $\tilde{\mathbf{m}} \sim KB\,\mathbf{q}$, so pixels map to the plane by the [homography](/atlas/homography)

$$
\mathbf{q} \sim H\,\tilde{\mathbf{m}}, \qquad H = (KB)^{-1}.
$$

The inverse exists because $\det B = d \neq 0$. Chen and Kak combine the homography with the position of the plane in space into one $4 \times 3$ matrix $T$ from pixel to 3-D point. In the camera frame, the ray-plane formula gives it explicitly:

$$
\begin{bmatrix}\mathbf{X}\\ 1\end{bmatrix} \sim T\,\tilde{\mathbf{m}}, \qquad
T \sim \begin{bmatrix} d\,K^{-1} \\ \mathbf{n}^\top K^{-1} \end{bmatrix}.
$$

$T$ is defined up to scale and has eleven free parameters: eight for the homography and three for the plane. It can also map directly into a robot frame.

## Calibration

**From known points.** Let $T_1, \ldots, T_4$ be the rows of $T$. A stripe pixel with known position $(x, y, z)$ gives three linear equations of the form $T_1\tilde{\mathbf{m}} - x\,T_4\tilde{\mathbf{m}} = 0$. Four points of the light plane, no three collinear, determine the eleven unknowns.

**From known lines.** The stripe crosses an object edge at an unknown point, but the edge is known as the intersection of two planes $a_i x + b_i y + c_i z = h_i$, $i = 1, 2$. Each crossing gives

$$
a_i\,T_1\tilde{\mathbf{m}} + b_i\,T_2\tilde{\mathbf{m}} + c_i\,T_3\tilde{\mathbf{m}} = h_i\,T_4\tilde{\mathbf{m}}, \qquad i = 1, 2.
$$

At least six calibration lines give an over-determined linear least-squares system. Chen and Kak use two non-parallel edges of one block and translate the scanner with a robot, both horizontally and in height. With two edges, translation along a single direction does not suffice: each edge then sweeps only one plane, and the equations leave $T$ undetermined.

**Direct calibration.** A target of known geometry is moved through the light plane, and a look-up table from pixel to 3-D point is interpolated for each camera. No camera, lens or plane model is needed, but the table covers only the calibrated workspace. Trucco et al. use a block with 145 steps of 1 mm height. On planes of four surface types in a workspace of about 15 cm, mean absolute errors were 0.10 to 0.17 mm.

## Sub-pixel stripe extraction

The stripe image must span more than one pixel across its width. Per-line estimators subtract the background and scan each row or column across the stripe. With $x$ the brightest pixel, $f_{-}, f_0, f_{+}$ the values at $x-1, x, x+1$ and $\hat\delta$ the estimated offset from $x$:

$$
\hat\delta_{\text{Gauss}} = \frac{1}{2}\,\frac{\ln f_{-} - \ln f_{+}}{\ln f_{-} - 2\ln f_0 + \ln f_{+}}, \qquad
\hat\delta_{\text{par}} = \frac{1}{2}\,\frac{f_{-} - f_{+}}{f_{+} - 2f_0 + f_{-}},
$$

$$
\hat\delta_{\text{CoM3}} = \frac{f_{+} - f_{-}}{f_{-} + f_0 + f_{+}}, \qquad
\hat\delta_{\text{lin}} = \frac{f_{+} - f_{-}}{2\,\bigl(f_0 - \min(f_{-}, f_{+})\bigr)}.
$$

CoM5 and CoM7 extend the centre of mass to five and seven samples; the Blais–Rioux filters BR2 and BR4 interpolate the zero crossing of a numerical derivative. Fisher and Naidu evaluate the estimators on a point-sampled Gaussian of standard deviation $\sigma = 1$ pixel and true offset $\delta$, without noise:

| Estimator | Small-offset response | Maximum error (px) |
|---|---|---|
| Gaussian | $1.00\,\delta$ | 0 |
| CoM3 | $0.55\,\delta$ | 0.223 |
| CoM5 | $0.92\,\delta$ | 0.042 |
| CoM7 | $0.99\,\delta$ | 0.003 |
| Linear | $1.54\,\delta$ | 0.043 |
| Parabolic | $0.77\,\delta$ | 0.047 |
| BR2 | $1.40\,\delta$ | 0.034 |
| BR4 | $1.20\,\delta$ | 0.018 |

The Gaussian estimator is exact here because the test signal matches its model. With simulated noise, CoM3 and CoM5 are the weakest, and BR2 and BR4 perform well across stripe widths. Fisher and Naidu retain the Gaussian, CoM7 and BR4 estimators as candidates. Specular reflections can disturb CoM7 and BR4, because outlying pixels carry much weight. On the real striper of Trucco et al., CoM3 and CoM5 were again significantly worse. A periodic error from the sensor sampling hid the differences between the others.

## Ridge detection across the stripe

Steger's detector for curvilinear structures locates the centre along the local normal of the line instead of along a row or column. It is a general line detector, not one designed for laser stripes. The image is convolved with derivatives of a Gaussian of scale $\sigma$, giving $r_x, r_y, r_{xx}, r_{xy}, r_{yy}$. The unit normal $(n_x, n_y)$ is the Hessian eigenvector of largest absolute eigenvalue. The line point is offset from the pixel centre by $(t n_x, t n_y)$, where

$$
t = -\frac{r_x n_x + r_y n_y}{r_{xx} n_x^2 + 2 r_{xy} n_x n_y + r_{yy} n_y^2}.
$$

The point is accepted when both offset components lie in $[-\tfrac12, \tfrac12]$ and the second derivative is large in magnitude. For a bar profile of half-width $w$, the scale must satisfy $\sigma \ge w/\sqrt{3}$.

A symmetric profile is located without bias, but unequal backgrounds shift the result. For a bar of unit height with background 0 on one side and $a$ on the other, the detected centre lies at

$$
l = -\frac{\sigma^2}{2w}\,\ln(1 - a),
$$

which is toward the side with the weaker edge. The bias is removed by measuring the distance and the gradient ratio of the two edges and inverting the model. This model describes different backgrounds, not a reflectance change within the stripe.

## Scanning motion

An object on a linear stage passes through a static light plane and yields one profile per stage position. A robot-mounted scanner sweeps the plane instead. Let $T_{cb}$ be the matrix $T$ calibrated in the robot base frame at tool pose $F_{tc}$. In the tool frame it becomes $T_{ct} = F_{tc}^{-1} T_{cb}$, and at tool pose $F_{tj}$ a pixel maps to the homogeneous base-frame point

$$
\tilde{\mathbf{X}}_b \sim F_{tj}\,T_{ct}\,\tilde{\mathbf{m}}.
$$

A calibration expressed in the camera frame instead needs the camera-to-flange transform of [hand-eye calibration](/atlas/hand-eye-calibration).

The spacetime analysis of Curless and Levoy uses the motion to correct the measurement itself. A surface point crossing a Gaussian beam traces the beam profile over time, which appears as a Gaussian along a tilted line in the stack of successive scanlines. The method rotates this stack and fits a parabola to the logarithm of each profile. In theory, the result does not depend on reflectance or surface orientation. The rotation angle $\theta_r$ follows from the triangulation angle $\theta$ between light and viewing direction and the sample spacings $\tau_x$ (lateral) and $\tau_z$ (depth):

$$
\tan\theta_r = \frac{\tau_z}{\tau_x}\,\tan\theta.
$$

The method assumes a constant light direction, translational motion and an orthographic sensor. A perspective camera suffices in practice if the viewing direction changes little across the beam.

# Numerical Concerns

## Triangulation angle and occlusion

For an orthographic sensor, depth is $z = s/\sin\theta$, with $s$ the sensor coordinate. A small angle reduces data lost to occlusion but amplifies the depth error caused by a given shift of the stripe centre. A second camera on the other side reduces occluded areas without removing them.

## Surface reflectance and shape

A centre estimate from a single image is correct only for a planar surface of uniform reflectance under incoherent light. Otherwise the estimate is biased, even with perfect calibration and unlimited sensor resolution:

- a reflectance step moves points off the surface;
- a corner moves the reconstructed point behind the corner, by an amount that hardly depends on $\theta$;
- a depth discontinuity can return a range value where the beam centre strikes nothing;
- partial occlusion of the view has a similar effect.

For a mean-based estimate and a Gaussian beam of $e^{-2}$ radius $w_b$, the computed error at a 10:1 reflectance step is about $2.6\,w_b$ at $\theta = 10^\circ$ and $0.7\,w_b$ at $40^\circ$ (read from a plot by Curless and Levoy). In their measurements at $30^\circ$, spacetime analysis reduced reflectance errors by up to 85 % and the length of edge curl at depth discontinuities from 1.1 mm to about 0.35 mm.

## Speckle

Coherent light on a rough surface produces a random interference pattern in the imaged stripe, which causes range errors even on a plane. Peak detection, which rests on a few samples, is especially susceptible; a scanline mean averages speckle better. Speckle moves with the surface, so spacetime analysis reduces it as well: the average deviation from planarity fell by 30 to 60 %.

## Specular reflections and holes

A secondary reflection can be brighter than the true stripe, or replace a hidden one. The result is a false point, since every detected point is assumed to lie in the light plane. Two cameras expose such points, because the false range depends on the camera position. A point is rejected when the two depths differ by more than a threshold or the surface normals disagree. Some valid points are lost with the false ones.

## Saturation

Saturated samples can make the Gaussian, linear and parabolic estimators divide by zero. Fisher and Naidu substitute the midpoint of the saturated run.

## Camera model

Chen and Kak note that lens distortion becomes important for points far from the lens, usually beyond two feet. Keeping the whole light plane in focus without a very small aperture requires a tilted lens or sensor. The [tilt-lens camera model](/atlas/steger-tilt-lens-camera-model) describes such a camera: it applies distortion in an untilted virtual plane and then maps that plane to the tilted image plane.

# Where it appears

- **Object on a linear stage.** Trucco et al. observe the stripe with two opposing cameras.
- **Robot-mounted scanner.** Chen and Kak scan by translating the unit or rotating it about the wrist axis.

# References

1. C. H. Chen, A. C. Kak. *Modeling and Calibration of a Structured Light Scanner for 3-D Robot Vision.* IEEE International Conference on Robotics and Automation, 1987. [doi:10.1109/ROBOT.1987.1087958](https://doi.org/10.1109/ROBOT.1987.1087958)
2. B. Curless, M. Levoy. *Better Optical Triangulation through Spacetime Analysis.* IEEE International Conference on Computer Vision, 1995. [doi:10.1109/ICCV.1995.466772](https://doi.org/10.1109/ICCV.1995.466772)
3. R. B. Fisher, D. K. Naidu. *A Comparison of Algorithms for Subpixel Peak Detection.* In Image Technology, Springer, 1996. [doi:10.1007/978-3-642-58288-2_15](https://doi.org/10.1007/978-3-642-58288-2_15)
4. E. Trucco, R. B. Fisher, A. W. Fitzgibbon, D. K. Naidu. *Calibration, Data Consistency and Model Acquisition with Laser Stripers.* International Journal of Computer Integrated Manufacturing, 1998. [report version](https://homepages.inf.ed.ac.uk/rbf/MY_DAI_OLD_FTP/rp719.pdf)
5. C. Steger. *An Unbiased Detector of Curvilinear Structures.* Technical Report FGBV-96-03, Technische Universität München, 1996. [report](https://iuks.in.tum.de/_media/members/steger/publications/1996/fgbv-96-03-steger.pdf)
6. C. Steger. *A Comprehensive and Versatile Camera Model for Cameras with Tilt Lenses.* International Journal of Computer Vision, 2017. [doi:10.1007/s11263-016-0964-8](https://doi.org/10.1007/s11263-016-0964-8)
