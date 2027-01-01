---
title: "Inverse Compositional Image Alignment"
date: 2027-01-01
summary: "Gauss-Newton template alignment that linearises on the template and composes the warp with the inverted increment, so that the Hessian is computed once."
tags: ["classical", "optical-flow", "optimization"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, homography]
failureModes: []
sources:
  primary: baker2004-lucas-kanade-20
  references: [lucas1981-lucas-kanade]
  notes: |
    Template T, image I, warp W(x;p) from the template frame to the image frame.
    Inverse compositional objective (eq. 31), update W(p) o W(dp)^-1 (eq. 32),
    solution and constant Hessian (eqs. 35, 36). Warp conditions from section 3,
    costs from tables 1-4, noise experiment from section 3.4.5, Hessian
    approximations from section 4.
relations:
  - type: alternative_formulation_of
    target: lucas-kanade
    confidence: high
    caution: "Same steps to first order; the inverse form precomputes the Hessian but needs a warp set that forms a group."
  - type: feeds_into
    target: svo
    confidence: high
    caution: "Used for sparse pose alignment (on SE(3)) and for feature alignment."
---

# Goal

Find the parameters of a warp that aligns a fixed grayscale template $T$ with a grayscale image $I$. Input: the template, the image, a parametric warp family and an initial parameter vector close to the solution. Output: the parameter vector $\mathbf{p}$ that locally minimises the sum of squared intensity differences over the template pixels. Each increment is estimated on the template instead of on the image, and the current warp is composed with its inverse. The Gauss-Newton Hessian then does not depend on $\mathbf{p}$ and is computed once per template.

# Algorithm

Let $T$ and $I$ denote the template and the image.
Let $\mathbf{x} = (x, y)^{T}$ denote a pixel of the template; all sums run over the $N$ template pixels.
Let $\mathbf{p} \in \mathbb{R}^{n}$ denote the warp parameters and $\Delta\mathbf{p}$ their increment.
Let $W(\mathbf{x};\mathbf{p})$ denote the warp, which takes a pixel of the template frame to a position in the image frame, with $W(\mathbf{x};\mathbf{0}) = \mathbf{x}$.
Let $W_{\mathbf{p}} \circ W_{\mathbf{q}}$ denote the composition $W(W(\mathbf{x};\mathbf{q});\mathbf{p})$, in which the right warp acts first.
Let $\nabla T$ denote the template gradient as a row vector, and $\partial W / \partial \mathbf{p}$ the $2 \times n$ Jacobian of the warp.

In the notation of [Lucas-Kanade registration](/atlas/lucas-kanade), $F$ plays the role of $I$ and $G$ that of $T$.

:::definition[Alignment error]
The squared difference between the image warped back onto the template and the template.

$$
E(\mathbf{p}) = \sum_{\mathbf{x}} \bigl[I(W(\mathbf{x};\mathbf{p})) - T(\mathbf{x})\bigr]^{2}.
$$
:::

## Four update rules

Gradient-based alignment differs in where the residual is linearised and in how the increment is applied.

| Algorithm | Minimised over $\Delta\mathbf{p}$ at each iteration | Update | Warps required |
|---|---|---|---|
| Forwards additive (Lucas-Kanade) | $\sum [I(W(\mathbf{x};\mathbf{p}+\Delta\mathbf{p})) - T(\mathbf{x})]^2$ | $\mathbf{p} \leftarrow \mathbf{p}+\Delta\mathbf{p}$ | differentiable in $\mathbf{p}$ |
| Forwards compositional (Shum-Szeliski) | $\sum [I(W(W(\mathbf{x};\Delta\mathbf{p});\mathbf{p})) - T(\mathbf{x})]^2$ | $W_{\mathbf{p}} \leftarrow W_{\mathbf{p}} \circ W_{\Delta\mathbf{p}}$ | contain the identity, closed under composition |
| Inverse compositional (Baker-Matthews) | $\sum [T(W(\mathbf{x};\Delta\mathbf{p})) - I(W(\mathbf{x};\mathbf{p}))]^2$ | $W_{\mathbf{p}} \leftarrow W_{\mathbf{p}} \circ W_{\Delta\mathbf{p}}^{-1}$ | a group |
| Inverse additive (Hager-Belhumeur) | $\sum [T(\mathbf{x}) + \nabla T (\tfrac{\partial W}{\partial \mathbf{x}})^{-1} \tfrac{\partial W}{\partial \mathbf{p}} \Delta\mathbf{p} - I(W(\mathbf{x};\mathbf{p}))]^2$ | $\mathbf{p} \leftarrow \mathbf{p}-\Delta\mathbf{p}$ | $(\tfrac{\partial W}{\partial \mathbf{x}})^{-1} \tfrac{\partial W}{\partial \mathbf{p}} = \Gamma(\mathbf{x})\,\Sigma(\mathbf{p})$ |

- Translations, non-degenerate affine warps, homographies and 3D rotations form groups. Piecewise affine warps do not; the authors extended the inverse compositional algorithm to them in their 2001 conference paper.
- The factorisation of the inverse additive form holds for translations, similarities, affine warps and a few others, but not for homographies.
- The forwards compositional form is provably equivalent to the forwards additive one when the warps form a group.
- The equivalence of the update rules holds to first order in $\Delta\mathbf{p}$. Between the inverse and the forwards rules it also assumes $T(\mathbf{x}) - I(W(\mathbf{x};\mathbf{p})) = O(\Delta\mathbf{p})$, which means a nearly correct estimate and no intensity noise.

## Constant Hessian

The inverse compositional residual is expanded to first order about $\Delta\mathbf{p} = \mathbf{0}$, where the warp is the identity:

$$
\sum_{\mathbf{x}} \Bigl[T(\mathbf{x}) + \nabla T \frac{\partial W}{\partial \mathbf{p}} \Delta\mathbf{p} - I(W(\mathbf{x};\mathbf{p}))\Bigr]^{2}.
$$

:::definition[Steepest descent images]
A row of $n$ values per template pixel, with the Jacobian evaluated at $(\mathbf{x};\mathbf{0})$.

$$
S(\mathbf{x}) = \nabla T(\mathbf{x})\,\frac{\partial W}{\partial \mathbf{p}}\Big|_{(\mathbf{x};\mathbf{0})}.
$$
:::

:::definition[Gauss-Newton Hessian and increment]
The least-squares solution of the linearised problem.

$$
H = \sum_{\mathbf{x}} S^{T} S, \qquad
\Delta\mathbf{p} = H^{-1} \sum_{\mathbf{x}} S^{T} \bigl[I(W(\mathbf{x};\mathbf{p})) - T(\mathbf{x})\bigr].
$$
:::

$\nabla T$ belongs to the fixed template and the Jacobian is taken at $\mathbf{p} = \mathbf{0}$, so neither $S$ nor $H$ depends on the current estimate. The error is image minus template, the opposite sign to the forwards additive form. There, $\nabla I$ is sampled at $W(\mathbf{x};\mathbf{p})$ and the Jacobian is taken at $(\mathbf{x};\mathbf{p})$, so the Hessian changes with $\mathbf{p}$.

The increment describes a warp of the template, $T(W(\mathbf{x};\Delta\mathbf{p})) \approx I(W(\mathbf{x};\mathbf{p}))$. Substituting $W_{\Delta\mathbf{p}}^{-1}(\mathbf{x})$ for $\mathbf{x}$ gives $T(\mathbf{x}) \approx I(W_{\mathbf{p}} \circ W_{\Delta\mathbf{p}}^{-1}(\mathbf{x}))$, which is why the inverted increment is composed on the right.

## Affine and homography warps

Both warps act on homogeneous coordinates through a $3 \times 3$ matrix $M(\mathbf{p})$:

$$
M_{\text{affine}} = \begin{pmatrix} 1+p_1 & p_3 & p_5 \\ p_2 & 1+p_4 & p_6 \\ 0 & 0 & 1 \end{pmatrix}, \qquad
M_{\text{hom}} = \begin{pmatrix} 1+p_1 & p_3 & p_5 \\ p_2 & 1+p_4 & p_6 \\ p_7 & p_8 & 1 \end{pmatrix}.
$$

The Jacobians at $\mathbf{p} = \mathbf{0}$ are

$$
\begin{aligned}
\frac{\partial W_{\text{affine}}}{\partial \mathbf{p}} &= \begin{pmatrix} x & 0 & y & 0 & 1 & 0 \\ 0 & x & 0 & y & 0 & 1 \end{pmatrix}, \\
\frac{\partial W_{\text{hom}}}{\partial \mathbf{p}} &= \begin{pmatrix} x & 0 & y & 0 & 1 & 0 & -x^2 & -xy \\ 0 & x & 0 & y & 0 & 1 & -xy & -y^2 \end{pmatrix}.
\end{aligned}
$$

The update is the matrix product $M(\mathbf{p}) \leftarrow M(\mathbf{p})\,M(\Delta\mathbf{p})^{-1}$, in that order. For a homography the product is divided by its last entry.

## Procedure

:::algorithm[Inverse compositional alignment]
::input[Template $T$; image $I$; warp family $W$ forming a group; initial parameters $\mathbf{p}$; threshold $\epsilon$.]
::output[Parameters $\mathbf{p}$ of the warp from the template to the image.]

1. Once per template, compute the gradient $\nabla T$.
2. Evaluate the Jacobian $\partial W / \partial \mathbf{p}$ at $(\mathbf{x};\mathbf{0})$.
3. Form the steepest descent images $S(\mathbf{x})$.
4. Accumulate $H = \sum S^{T}S$ and factor or invert it.
5. In each iteration, warp the image to obtain $I(W(\mathbf{x};\mathbf{p}))$.
6. Form the error image $I(W(\mathbf{x};\mathbf{p})) - T(\mathbf{x})$.
7. Accumulate $\mathbf{b} = \sum S^{T}\,[I(W(\mathbf{x};\mathbf{p})) - T(\mathbf{x})]$.
8. Compute $\Delta\mathbf{p} = H^{-1}\mathbf{b}$.
9. Replace $W_{\mathbf{p}}$ by $W_{\mathbf{p}} \circ W_{\Delta\mathbf{p}}^{-1}$.
10. Repeat steps 5 to 9 until $\|\Delta\mathbf{p}\| \le \epsilon$.
:::

The following safeguards are implementation conventions that the paper does not give:

- Check the conditioning of $H$ before use. A flat template or a single edge makes it singular.
- Mask or reject pixels that leave the image. With masked pixels the precomputed $H$ no longer matches the sum.
- Cap the iteration count. Test the displacement of the template corners instead of $\|\Delta\mathbf{p}\|$, whose components have different units.
- Reject an increment whose warp is near singular.

## Cost

$n$ is the number of parameters, $N$ the number of template pixels and $k$ the number of columns of $\Gamma$.

| Algorithm | Once | Per iteration |
|---|---|---|
| Forwards additive | none | $O(n^2N + n^3)$ |
| Forwards compositional | $O(nN)$ | $O(n^2N + n^3)$ |
| Inverse compositional | $O(n^2N)$ | $O(nN + n^3)$, or $O(nN + n^2)$ with $H^{-1}$ precomputed |
| Inverse additive | $O(k^2N)$ | $O(nN + kN + k^3)$ |

## Approximations of the Hessian

The choice of Hessian is independent of the update rule. With $\mathbf{b}$ as in step 7, every variant has the form $\Delta\mathbf{p} = +(\cdot)^{-1}\mathbf{b}$. Costs are per inverse compositional iteration.

- **Gauss-Newton.** $H$ as above, constant, $O(nN + n^3)$.
- **Levenberg-Marquardt.** $H + \delta\,\mathrm{diag}(H)$. $\delta$ starts small, for example $0.01$. It is divided by 10 after a step that lowers the error; otherwise the step is undone and $\delta$ is multiplied by 10. $O(nN + n^3)$.
- **Newton.** Adds second-derivative terms weighted by the error, so the matrix depends on $\mathbf{p}$ and is recomputed, $O(n^2N + n^3)$.
- **Diagonal.** Keeps only the diagonal of the Gauss-Newton matrix (constant) or of the Newton matrix (recomputed), $O(nN + n^2)$.
- **Steepest descent.** $\Delta\mathbf{p} = c\,\mathbf{b}$ with $c = \mathbf{b}^{T}\mathbf{b} / (\mathbf{b}^{T}H\,\mathbf{b})$ and the Gauss-Newton $H$, $O(nN + n^2)$.

## Behaviour in the paper's experiments

The main template is a $100 \times 100$ crop of a face image, and no image pyramid is used. Points of the template are displaced by Gaussian noise, the warp fitted to them generates $I$, and alignment starts from the identity. The error is the RMS distance of these points from their true positions. For the frequency of convergence, a trial counts as converged if that error is below 1.0 pixel after 15 iterations.

- **Rate.** On random affine warps and homographies the update rules needed 5 to 15 iterations, depending on the initial error. Trials on which an algorithm diverged, that is, ended with a larger error than it started with, are left out of this average.
- **Frequency.** On affine warps the four rules almost always converged when the points were displaced by less than about 4 pixels; beyond that the frequency falls rapidly. The result depends strongly on the image.
- **Hessian.** On affine warps, Gauss-Newton and Levenberg-Marquardt converged most often and fastest, and Levenberg-Marquardt was no better than Gauss-Newton. At the largest perturbation without noise they converged in about 40% and 38% of trials and Newton in about 16%, as read from the plots. The authors suggest that noise in the second derivatives of the template is the cause.
- **Step size and parameters.** Steepest descent and the diagonal forms converged very slowly. Adding a step-size estimate to the diagonal forms, or describing the affine warp by the destinations of three points, improved them greatly.

The noise experiment adds Gaussian noise with a standard deviation of 8 grey levels, for affine warps. The percentages are trials converged at the largest perturbation, read from the paper's plots.

| Noise added to | Converges more often | Forwards | Inverse |
|---|---|---|---|
| template $T$ | forwards | about 38% | about 27% |
| image $I$ | inverse | about 31% | about 40% |
| both | forwards, marginally | about 30% | about 27% |

Forwards algorithms differentiate $I$ and inverse algorithms differentiate $T$, and noise breaks the first-order equivalence. A template averaged from many images is less noisy than the input, which favours the inverse form. Where efficiency matters, the authors prefer the inverse compositional algorithm even with a noisy template.

# Implementation

The precomputation and one iteration for an affine warp in Rust, with $H^{-1}$ multiplied into the steepest descent images in advance. The caller supplies the template gradients and the image sampler. The two thresholds and the rejection of a warp that leaves the image are implementation conventions:

```rust
type V6 = [f64; 6];
/// Top two rows of M(p): [[1+p1, p3, p5], [p2, 1+p4, p6]].
type Affine = [[f64; 3]; 2];
/// Template pixel: x, y, T, dT/dx, dT/dy.
type Pixel = [f64; 5];

/// Once per template: the columns of H^-1 S^T, one per pixel.
/// None if H is singular or near singular (flat template, single edge).
fn precompute(pixels: &[Pixel]) -> Option<Vec<V6>> {
    let s = pixels.iter().map(|&[x, y, _, gx, gy]| [gx * x, gy * x, gx * y, gy * y, gx, gy]);
    let mut h = [[0.0; 6]; 6];
    for r in s.clone() {
        for i in 0..6 { for j in 0..6 { h[i][j] += r[i] * r[j]; } }
    }
    let diagonal: V6 = std::array::from_fn(|i| h[i][i]);
    for k in 0..6 { // in-place Gauss-Jordan inverse
        let pivot = std::mem::replace(&mut h[k][k], 1.0);
        if !(pivot > 1e-10 * diagonal[k]) { return None; }
        for j in 0..6 { h[k][j] /= pivot; }
        for i in (0..6).filter(|&i| i != k) {
            let f = std::mem::replace(&mut h[i][k], 0.0);
            for j in 0..6 { h[i][j] -= f * h[k][j]; }
        }
    }
    Some(s.map(|r| h.map(|row| (0..6).map(|j| row[j] * r[j]).sum())).collect())
}

/// One iteration: the new M(p) and dp. `sample` reads I, None outside the image.
fn iterate(
    pixels: &[Pixel], g: &[V6], m: &Affine, sample: impl Fn(f64, f64) -> Option<f64>,
) -> Option<(Affine, V6)> {
    let mut d = [0.0; 6];
    for (&[x, y, t, ..], column) in pixels.iter().zip(g) {
        let [u, v] = m.map(|r| r[0] * x + r[1] * y + r[2]);
        let error = sample(u, v)? - t; // image minus template
        for n in 0..6 { d[n] += column[n] * error; }
    }
    let (a, b, c, e) = (1.0 + d[0], d[2], d[1], 1.0 + d[3]);
    let det = a * e - b * c;
    if !(det > 1e-6) { return None; } // M(dp) near singular or reversing orientation
    let new = m.map(|[p, q, t]| { // rows of M(p) M(dp)^-1
        let (r, s) = ((p * e - q * c) / det, (q * a - p * b) / det);
        [r, s, t - r * d[4] - s * d[5]]
    });
    Some((new, d))
}
```

# Remarks

- The inverse compositional and forwards additive forms take the same steps to first order. The inverse form moves the Hessian out of the loop and requires warps that form a group.
- The expansion needs a close initial estimate. The authors note that a Gaussian pyramid gives faster convergence, but none of their experiments uses one.
- The objective compares raw intensities with a squared norm. Gain and offset changes, appearance variation and robust norms are outside this part of the authors' series.
- $H$ is singular when the template gradients do not constrain all parameters, as on a flat patch or a single straight edge.
- [SVO](/atlas/svo) applies the formulation to sparse image alignment for the camera pose on $SE(3)$ and to the alignment of single feature patches.

# References

1. S. Baker, I. Matthews. *Lucas-Kanade 20 Years On: A Unifying Framework.* International Journal of Computer Vision, 2004. The authors first proposed the algorithm at CVPR 2001 and credit a restricted version for homographies to Dellaert and Collins (1999). [pdf](https://www.ri.cmu.edu/pub_files/pub3/baker_simon_2004_1/baker_simon_2004_1.pdf), [doi:10.1023/b:visi.0000011205.11775.fd](https://doi.org/10.1023/b:visi.0000011205.11775.fd)
2. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981. [PDF](https://www.ri.cmu.edu/pub_files/pub3/lucas_bruce_d_1981_2/lucas_bruce_d_1981_2.pdf)
