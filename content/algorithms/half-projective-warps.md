---
title: "Shape-Preserving Half-Projective Warps"
date: 2027-01-02
summary: "A stitching warp that equals the homography on one side of a line and a similarity far on the other, with a continuously differentiable transition, to limit projective stretching outside the overlap."
tags: ["two-view-geometry", "classical"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [homography, image-stitching, spatially-varying-image-stitching]
failureModes: []
relations:
  - type: compared_with
    target: aanap-image-stitching
    confidence: medium
    caution: "Compared by pictures only, by the authors of AANAP, on two image pairs."
sources:
  primary: chang2014-half-projective-warps
  references:
    - zaragoza2013-apap
    - lin2015-aanap
    - brown2007-panoramic-stitching
  notes: |
    Chang, Sato, Chuang, CVPR 2014. Rotated coordinates (Eqs. 3-10), area
    factor (Eq. 12), three-region warp (Eqs. 17-19), C1 conditions
    (Eqs. 23-26), similarity energy (Eq. 27), post warp after APAP
    (Eq. 28), timing (Sec. 5). The closed-form coefficients solve
    Eqs. 23-26; the paper states only the conditions.
---

# Goal

Warp two overlapping images $I_1$ and $I_2$ into one frame, given a homography $H_{12}$ that maps $I_2$ to $I_1$, without stretching the parts outside the overlap as the homography does. Output: a warp $w$ for $I_2$ and $w \circ H_{12}^{-1}$ for $I_1$. On one half-plane $w$ is the homography, far in the other it is a similarity, and in a band between them it is continuously differentiable. Two parameters, $u_1$ and $u_2$, place the band. The warp does not improve alignment: points that $H_{12}$ brings together still coincide, and points that it misses stay apart.

# Algorithm

Let $\hat H$ denote $H_{12}$, scaled so that its last entry is 1, with entries $\hat h_1, \ldots, \hat h_8$ row by row.
Let $(x, y)$ denote image coordinates in $I_2$ and $(u, v)$ the rotated coordinates, $(x, y)^T = R(\theta)\,(u, v)^T$.
Let $R(\theta)$ denote the counterclockwise rotation matrix by $\theta$.
Let $H(u, v)$ denote $\hat H$ applied to the point with rotated coordinates $(u, v)$.
Let $h_1, \ldots, h_6$ denote the entries of the homography in rotated coordinates.
Let $u_1 < u_2$ denote the two positions on the $u$ axis that bound the transition band.

:::definition[Rotated coordinates]
The rotation that makes the denominator of the homography depend on $u$ only.

$$
\theta = \operatorname{atan2}(-\hat h_8, -\hat h_7), \qquad c = \sqrt{\hat h_7^2 + \hat h_8^2}
$$

$$
\begin{bmatrix} h_1 & h_2 \\ h_4 & h_5 \end{bmatrix} = \begin{bmatrix} \hat h_1 & \hat h_2 \\ \hat h_4 & \hat h_5 \end{bmatrix} R(\theta), \qquad h_3 = \hat h_3, \quad h_6 = \hat h_6
$$
:::

:::definition[Homography in rotated coordinates]
Both output coordinates share the denominator $1 - cu$.

$$
H(u, v) = \left( \frac{h_1 u + h_2 v + h_3}{1 - cu},\; \frac{h_4 u + h_5 v + h_6}{1 - cu} \right)
$$
:::

:::definition[Local area factor]
The Jacobian determinant of $H$ does not depend on $v$; its size grows with $u$ for $u < 1/c$.

$$
\det J(u, v) = \frac{s_A}{(1 - cu)^3}, \qquad s_A = (h_1 + c h_3)\, h_5 - h_2\, (h_4 + c h_6)
$$
:::

On each line of constant $u$, $H$ is linear in $v$, so ratios of distances along that line are preserved. This does not hold along lines in other directions.

:::definition[Half-projective warp]
Homography, transition and similarity on three strips of the $u$ axis.

$$
w(u, v) = \begin{cases} H(u, v) & u \le u_1 \\ T(u, v) & u_1 < u < u_2 \\ S(u, v) & u \ge u_2 \end{cases}
$$
:::

:::definition[Similarity and transition]
$S$ has four parameters. $T$ is linear in $v$, with functions of $u$ that are quadratic.

$$
S(u, v) = \begin{bmatrix} \alpha & -\beta \\ \beta & \alpha \end{bmatrix} \begin{bmatrix} u \\ v \end{bmatrix} + \begin{bmatrix} t_x \\ t_y \end{bmatrix}, \qquad T(u, v) = \begin{bmatrix} f_x(u) \\ f_y(u) \end{bmatrix} v + \begin{bmatrix} g_x(u) \\ g_y(u) \end{bmatrix}
$$
:::

:::definition[Smoothness conditions]
Values and first derivatives match at $u_1$ and $u_2$. For the factor of $v$ in the first output coordinate:

$$
\begin{aligned}
f_x(u_1) &= \frac{h_2}{1 - c u_1}, & f_x'(u_1) &= \frac{c\, h_2}{(1 - c u_1)^2}, \\
f_x(u_2) &= -\beta, & f_x'(u_2) &= 0
\end{aligned}
$$

The corresponding conditions on $f_y$, $g_x$ and $g_y$ determine $\alpha$, $t_x$ and $t_y$.
:::

## Coefficients

Let $a = 1/(1 - c u_1)$, $d = u_2 - u_1$ and $\kappa = a + \tfrac12 c\, d\, a^2$.
The smoothness conditions then have the following solution.

$$
\alpha = \kappa h_5, \qquad \beta = -\kappa h_2
$$

$$
f_x(u) = h_2\, \varphi(u), \quad f_y(u) = h_5\, \varphi(u), \quad \varphi(u) = \kappa - \frac{c a^2}{2d} (u_2 - u)^2
$$

With $p_x = (h_1 + c h_3)\, a^2$ and $p_y = (h_4 + c h_6)\, a^2$:

$$
\begin{aligned}
g_x(u) &= (h_1 u_1 + h_3)\, a + p_x (u - u_1) + \frac{\alpha - p_x}{2d} (u - u_1)^2 \\
g_y(u) &= (h_4 u_1 + h_6)\, a + p_y (u - u_1) + \frac{\beta - p_y}{2d} (u - u_1)^2
\end{aligned}
$$

$$
\begin{aligned}
t_x &= (h_1 u_1 + h_3)\, a + \tfrac{d}{2} (p_x + \alpha) - \alpha u_2 \\
t_y &= (h_4 u_1 + h_6)\, a + \tfrac{d}{2} (p_y + \beta) - \beta u_2
\end{aligned}
$$

## Choice of the band

:::definition[Similarity energy]
The deviation of the Jacobian $J_i$ of the warp $w_i$ of image $I_i$, with $w_1 = w \circ H_{12}^{-1}$ and $w_2 = w$, from one best similarity, integrated over the image domain $\Omega_i$.

$$
E_i(u_1, u_2) = \min_{a_i, b_i} \iint_{\Omega_i} \left\| J_i(x, y; u_1, u_2) - \begin{bmatrix} a_i & -b_i \\ b_i & a_i \end{bmatrix} \right\|_F^2 dx\, dy
$$
:::

For two images, $u_1$ and $u_2$ minimise $E_1 + E_2$ over a regular sample of the pair.
The paper states no sampling range or step.
The range has to be bounded, because the energy tends to zero as the output shrinks when both parameters go to $-\infty$; the extent of $I_2$ along $u$ is one choice.

## Procedure

:::algorithm[Half-projective stitching of two images]
::input[Images $I_1$, $I_2$; homography $H_{12}$ from $I_2$ to $I_1$; a sample of pairs $(u_1, u_2)$.]
::output[Both images warped into one frame and composited.]

1. Compute $\theta$, $c$ and $h_1, \ldots, h_6$ from $H_{12}$.
2. For each sampled pair $(u_1, u_2)$, compute the coefficients and the energy $E_1 + E_2$.
3. Keep the pair with the lowest energy.
4. Warp $I_2$ by $w$ and $I_1$ by $w \circ H_{12}^{-1}$.
5. Blend the two warped images; the paper uses linear blending.
:::

## Combination with APAP

The warp also reads as the homography followed by a post warp $w \circ H^{-1}$, which changes only the side $u > u_1$.
[APAP](/atlas/apap-image-stitching) follows a homography globally, so the same post warp applies to its output.
With $w_{\text{APAP}}$ mapping $I_2$ to $I_1$, image $I_2$ is warped as follows and $I_1$ by $w \circ H_{12}^{-1}$.

$$
w \circ H_{12}^{-1} \circ w_{\text{APAP}}
$$

# Implementation

The coefficients and the three-region map of $I_2$ in Rust:

```rust
/// Warp of I2. `m` is H12 row by row without its last entry, which is 1.
fn half_projective(m: [f64; 8], u1: f64, u2: f64) -> Option<impl Fn(f64, f64) -> (f64, f64)> {
    let c = m[6].hypot(m[7]);
    let (cos, sin) = (-m[6] / c, -m[7] / c); // theta
    let (h1, h2, h3) = (m[0] * cos + m[1] * sin, m[1] * cos - m[0] * sin, m[2]);
    let (h4, h5, h6) = (m[3] * cos + m[4] * sin, m[4] * cos - m[3] * sin, m[5]);
    let s_a = (h1 + c * h3) * h5 - h2 * (h4 + c * h6);
    // A nearly affine H leaves theta undefined (threshold chosen here): use H itself then.
    if !(c > 1e-7 && u1 < u2 && c * u1 < 1.0 && s_a > 0.0) {
        return None;
    }
    let (a, d) = (1.0 / (1.0 - c * u1), u2 - u1);
    let k = a + 0.5 * c * d * a * a; // kappa
    let (alpha, beta) = (k * h5, -k * h2);
    let (px, py) = ((h1 + c * h3) * a * a, (h4 + c * h6) * a * a);
    let (gx1, gy1) = ((h1 * u1 + h3) * a, (h4 * u1 + h6) * a);
    let tx = gx1 + 0.5 * d * (px + alpha) - alpha * u2;
    let ty = gy1 + 0.5 * d * (py + beta) - beta * u2;
    Some(move |x: f64, y: f64| {
        let (u, v) = (cos * x + sin * y, cos * y - sin * x);
        if u <= u1 {
            let w = 1.0 - c * u; // H
            ((h1 * u + h2 * v + h3) / w, (h4 * u + h5 * v + h6) / w)
        } else if u < u2 {
            let phi = k - c * a * a * (u2 - u) * (u2 - u) / (2.0 * d);
            let (s, q) = (u - u1, (u - u1) * (u - u1) / (2.0 * d));
            let gx = gx1 + px * s + (alpha - px) * q;
            let gy = gy1 + py * s + (beta - py) * q;
            (h2 * phi * v + gx, h5 * phi * v + gy) // T
        } else {
            (alpha * u - beta * v + tx, beta * u + alpha * v + ty) // S
        }
    })
}
```

The guards are conventions of this code, not of the paper. With $u_1 < 1/c$ and $s_A > 0$ the warp does not fold; $u_2$ may exceed $1/c$. The warp of $I_1$ is this map applied after $H_{12}^{-1}$, whose denominator has to stay positive over $I_1$. Backward warping needs no grid: $h_5 x' - h_2 y'$ depends only on $u$ and increases with it, so an output point $(x', y')$ gives $u$ from a linear or quadratic equation and then $v$ from a linear one.

The paper states no coordinate origin. Moving the origin inside $I_2$ shifts $u_1$ and $u_2$ and leaves the warp unchanged, if the line $1 - cu = 0$ does not cross $I_2$.

# Remarks

- **Parameters.** The warp adds only $u_1$ and $u_2$ to the homography. The rotation of $S$ is fixed by the homography, at the angle $\operatorname{atan2}(-h_2, h_5) - \theta$ in image coordinates; $u_1$ and $u_2$ change only its scale and translation. As $u_2 \to u_1$ the transition disappears and lines bend at $u_1$. With $u_1$ beyond the image the warp is the homography.
- **Lines and limits.** Straight lines bend only where they cross the transition band. The choice of $u_1$ and $u_2$ ignores image content, so it can fail to reduce line distortion in scenes full of line structures. For a nearly affine homography $\theta$ is ill-determined, and the similarity depends on it unless the homography is itself a similarity.
- **Alignment.** Parallax errors of the homography remain. A local method such as APAP has to supply the alignment; see [When to choose APAP over half-projective warps](/atlas/apap-image-stitching#when-to-choose-apap-over-half-projective-warps).
- **Evaluation.** The paper reports no accuracy or distortion figure. Comparisons with a single homography, with [AutoStitch](/atlas/brown-lowe-panorama-stitching) and with APAP are by pictures.
- **Run time.** The MATLAB implementation took around 5 s to find $u_1$ and $u_2$ and less than 2 s to build the warp and warp the images, for two $800 \times 600$ images on a 3.4 GHz CPU with 4 GB of RAM.
- **Sequences.** For images $I_1, \ldots, I_n$ the warp $w$ is derived from the homography $H_{1n}$ between the first and last image. $I_n$ is warped by $w$ and every other $I_i$ by $w \circ H_{in}^{-1}$, where $H_{in}$ maps $I_n$ to $I_i$.

## When to choose half-projective warps over AANAP

Both warps change the shape outside the overlap and move towards a similarity. [AANAP](/atlas/aanap-image-stitching) is the later method. The only direct comparison comes from its authors, Lin et al.: pictures of two image pairs in their paper, without numbers.

| | Half-projective warp | AANAP |
|---|---|---|
| Alignment model | one homography, or APAP when combined with it | local homographies by moving DLT |
| Rotation of the similarity | fixed by the homography | from the group of matches with the smallest rotation |
| Towards the far side | quadratic transition from $u_1$ to $u_2$, then the similarity | local homographies, linearised outside the overlap, blended with the similarity |
| Shape in the overlap | unchanged for $u \le u_1$, where the warp is the homography | the whole target is blended |
| Alignment after the change of shape | kept, because both images pass through the same map | kept, because the reference follows the target |

Lin et al. run this warp with a single homography and combined with APAP. On one pair they report that in both variants the buildings on one side are not parallel to the temples, and attribute it to taking the similarity from the global homography. On a second pair they report that both variants do not look natural without a manual correction of the rotation angle.

Choose the half-projective warp when (both points follow from its construction):

- a homography, possibly refined by APAP, is already available and only the stretched outer part needs correction;
- the warp has to equal that homography on one side of a line, with a closed form everywhere.

Choose AANAP when:

- the overlap holds several planes, so that the similarity of the global homography may not approximate the camera motion, as Lin et al. argue;
- one plane carries enough matches to fit the similarity to them instead. The rule that picks the plane is a heuristic, and it fails when no group of matches is large enough.

# References

1. C.-H. Chang, Y. Sato, Y.-Y. Chuang. *Shape-Preserving Half-Projective Warps for Image Stitching.* IEEE CVPR, 2014. DOI: [10.1109/CVPR.2014.422](https://doi.org/10.1109/CVPR.2014.422)
2. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013. DOI: [10.1109/CVPR.2013.303](https://doi.org/10.1109/CVPR.2013.303)
3. C.-C. Lin, S. U. Pankanti, K. Natesan Ramamurthy, A. Y. Aravkin. *Adaptive As-Natural-As-Possible Image Stitching.* IEEE CVPR, 2015. DOI: [10.1109/CVPR.2015.7298719](https://doi.org/10.1109/CVPR.2015.7298719)
4. M. Brown, D. G. Lowe. *Automatic Panoramic Image Stitching using Invariant Features.* IJCV, 2007. DOI: [10.1007/s11263-006-0002-3](https://doi.org/10.1007/s11263-006-0002-3)
