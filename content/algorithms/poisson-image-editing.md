---
title: "Poisson Image Editing"
date: 2027-01-02
summary: "Fill an image region so that its gradients follow a guidance field and its values match the destination on the boundary, by solving a sparse linear system per channel."
tags: ["classical", "variational", "linear-algebra"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, image-stitching]
failureModes: []
sources:
  primary: perez2003-poisson-image-editing
  references:
    - burt1983-multiresolution-spline
  notes: |
    Pérez, Gangnet, Blake, SIGGRAPH 2003, pp. 313-318. Variational problem
    and Poisson equation (Eqs. 3-4), correction form (Eq. 5), discrete
    energy and system (Eqs. 6-8), seamless cloning (Eqs. 9-11), mixed
    gradients (Eqs. 12-13), flattening (Eqs. 14-15), illumination (Eq. 16),
    colour edits and tiling (Sec. 4). v_pq follows Eqs. 11, 13 and 15, as
    g_p - g_q. The solvability condition follows from the system.
---

# Goal

Compute new values inside a region of a destination image so that the region meets the destination on its boundary and follows a prescribed gradient field inside. Input: a destination image $f^*$, a region $\Omega$ and a guidance field $\mathbf v$ taken from a source image, from the destination or from both. Output: values $f$ on $\Omega$; the destination is unchanged outside. The method prescribes gradients instead of intensities, and each colour channel is solved separately.

# Algorithm

Let $S$ denote the image domain and $\Omega \subset S$ the region to edit, with boundary $\partial\Omega$.
Let $f^*$ denote the destination image and $f$ the unknown values on $\Omega$.
Let $\mathbf v$ denote the guidance field and $g$ a source image.
Inside $\Omega$, $f^*$ in the formulas below means the original destination.

## Continuous problem

:::definition[Guided interpolation]
The function on $\Omega$ whose gradient is closest to the guidance field, with the destination values on the boundary.

$$
\min_f \iint_\Omega |\nabla f - \mathbf v|^2 \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega}
$$
:::

:::definition[Poisson equation]
Its solution satisfies a Poisson equation with Dirichlet boundary conditions.

$$
\Delta f = \mathrm{div}\,\mathbf v \ \text{ over } \Omega, \qquad f|_{\partial\Omega} = f^*|_{\partial\Omega}
$$
:::

With $\mathbf v = 0$ the solution is the membrane interpolant, which the paper rejects for editing as blurred.

:::definition[Correction form]
For $\mathbf v = \nabla g$, write $f = g + \tilde f$. The correction $\tilde f$ interpolates the boundary mismatch harmonically.

$$
\Delta \tilde f = 0 \ \text{ over } \Omega, \qquad \tilde f|_{\partial\Omega} = (f^* - g)|_{\partial\Omega}
$$
:::

## Discrete system

Let $p, q$ denote pixels and $N_p$ the 4-connected neighbours of $p$ that lie in $S$.
The discrete boundary is the ring of pixels just outside $\Omega$.

$$
\partial\Omega = \{p \in S \setminus \Omega : N_p \cap \Omega \neq \emptyset\}
$$

:::definition[Discrete energy]
A sum over the neighbouring pairs $\langle p,q\rangle$ that touch $\Omega$, with $f_p = f^*_p$ on $\partial\Omega$.

$$
\min_{f|_\Omega} \sum_{\langle p,q\rangle \cap \Omega \neq \emptyset} (f_p - f_q - v_{pq})^2
$$
:::

The guidance value of a pair is the field at the midpoint, projected on the step from $q$ to $p$.

$$
v_{pq} = \mathbf v\!\left(\tfrac{p+q}{2}\right) \cdot (p - q)
$$

:::definition[Linear system]
One equation for every $p \in \Omega$.

$$
|N_p|\, f_p - \sum_{q \in N_p \cap \Omega} f_q = \sum_{q \in N_p \cap \partial\Omega} f^*_q + \sum_{q \in N_p} v_{pq}
$$
:::

The correction form holds exactly for this system too, truncated neighbourhoods included. For $v_{pq} = g_p - g_q$, the values $f - g$ therefore lie between the smallest and largest boundary mismatch.

## Solvability

The system is symmetric, and it is positive-definite exactly when every connected component of $\Omega$ has a neighbour in $\partial\Omega$. The paper states positive-definiteness without this condition. On a full pixel grid the condition fails only for $\Omega = S$, where $f$ is defined up to a constant. A pixel on the image border has $|N_p| < 4$, which leaves a free (natural) condition there.

## Guidance fields

:::definition[Imported gradients]
Seamless cloning: the gradients of the source.

$$
\mathbf v = \nabla g, \qquad v_{pq} = g_p - g_q
$$
:::

:::definition[Mixed gradients]
Each pixel pair keeps the stronger of the two differences, which preserves destination texture in holes and transparent parts of the source.

$$
v_{pq} = \begin{cases} f^*_p - f^*_q & \text{if } |f^*_p - f^*_q| > |g_p - g_q| \\ g_p - g_q & \text{otherwise} \end{cases}
$$
:::

The paper also writes a point-wise form that picks a whole gradient vector by its norm. The two forms are not identical; the per-pair form is the one that enters the system.

:::definition[Texture flattening]
Destination gradients survive only where a chosen edge detector fires, so fine grain is removed.

$$
v_{pq} = \begin{cases} f^*_p - f^*_q & \text{if an edge lies between } p \text{ and } q \\ 0 & \text{otherwise} \end{cases}
$$
:::

:::definition[Illumination change]
Applied to the logarithm of the image, with $\alpha$ equal to 0.2 times the mean gradient norm of $f^*$ over $\Omega$ and $\beta = 0.2$.

$$
\mathbf v = \alpha^{\beta}\, |\nabla f^*|^{-\beta}\, \nabla f^*
$$
:::

Gradients with norm above $\alpha$ are reduced and those below it enlarged.

:::definition[Local colour changes]
$f^*$ and $g$ are two colour versions of one image, cloned as above. With $f^*$ the luminance and $g$ the original, a loosely selected object keeps its colour on a monochrome background, with some residual colour around the object. With $f^*$ the original, multiplying R, G, B of $g$ by 1.5, 0.5, 0.5 recolours the object.
:::

:::definition[Seamless tiling]
$\Omega$ is a rectangle, $\mathbf v = \nabla g$, and opposite sides of the boundary get the same values. East and west are treated like north and south.

$$
f^*_{\text{north}} = f^*_{\text{south}} = \tfrac12 \bigl(g_{\text{north}} + g_{\text{south}}\bigr)
$$
:::

With the outer frame as $\partial\Omega$, the corner pixels do not enter the system.

## Procedure

:::algorithm[Poisson image editing]
::input[Destination $f^*$; region $\Omega \neq S$; source $g$ or another definition of $v_{pq}$.]
::output[Edited image, equal to $f^*$ outside $\Omega$.]

1. Compute $v_{pq}$ for every pair $\langle p,q\rangle$ with $p \in \Omega$.
2. Assemble one equation of the linear system for each $p \in \Omega$.
3. Solve the system iteratively, starting from any values on $\Omega$.
4. Repeat for each colour channel.
:::

# Implementation

Assembly of the system and successive over-relaxation for one channel of a masked region, pixels on the image border included:

```rust
/// Solve |N_p| f_p - sum f_q = sum f*_q + sum v_pq for one channel by SOR.
/// `f` holds f* on entry and is overwritten where `inside` is true (Omega).
/// `v(p, q)` is v_pq, for example `|p, q| g[p] - g[q]` to clone a source `g`.
/// Returns false if the residual is still above `tol` after `max_sweeps`.
fn poisson_edit(
    f: &mut [f64], inside: &[bool], w: usize, v: impl Fn(usize, usize) -> f64,
    sor: f64, tol: f64, max_sweeps: usize,
) -> bool {
    assert!(f.len() == inside.len() && f.len() % w == 0 && sor > 0.0 && sor < 2.0);
    assert!(inside.contains(&false), "Omega = S: f is defined up to a constant");
    let h = f.len() / w;
    // Assembly: each p in Omega, its neighbours in the image, the known right side.
    let mut system = Vec::new();
    for p in (0..f.len()).filter(|&p| inside[p]) {
        let (x, y) = (p % w, p / w);
        let n_p: Vec<usize> = [
            (x > 0).then(|| p - 1),
            (x + 1 < w).then(|| p + 1),
            (y > 0).then(|| p - w),
            (y + 1 < h).then(|| p + w),
        ].into_iter().flatten().collect();
        let known = |q: usize| if inside[q] { 0.0 } else { f[q] };
        let rhs: f64 = n_p.iter().map(|&q| known(q) + v(p, q)).sum();
        system.push((p, n_p, rhs));
    }
    for _ in 0..max_sweeps {
        let mut worst = 0.0f64;
        for (p, n_p, rhs) in &system {
            let sum: f64 = n_p.iter().filter(|&&q| inside[q]).map(|&q| f[q]).sum();
            let residual = rhs + sum - n_p.len() as f64 * f[*p];
            f[*p] += sor * residual / n_p.len() as f64;
            worst = worst.max(residual.abs());
        }
        if worst < tol {
            return true;
        }
    }
    false
}
```

The paper names Gauss-Seidel with successive over-relaxation and V-cycle multigrid. The relaxation factor, stopping rule, initial value and clipping are choices of the implementation. So are a per-channel choice of mixed gradients, $\mathbf v = 0$ where $|\nabla f^*| = 0$, and an offset before the logarithm.

# Remarks

- **Cost.** There is one unknown per pixel of $\Omega$ and at most five non-zero coefficients per equation. The paper reports 0.4 s per system on a Pentium 4 for a disk-shaped region of 60,000 pixels (2003). A system is one channel, and the solver behind that number is not named.
- **Colour shift.** The boundary mismatch is spread over all of $\Omega$, so a large mismatch shifts the colours of the insert. Values can leave the intensity range of the inputs.
- **Placement and bleeding.** The method does no registration; features that continue across the boundary need precise positioning. Under plain cloning, a destination object that touches $\Omega$ bleeds into it. Mixed gradients inhibit this. A linear mix of source and destination gradients washes out texture.
- **Evidence.** All results in the paper are pictures, with no error measure or user study. "Seamless" is the authors' word; by construction the boundary values match.
- **Comparison.** See [When to choose multiband blending over Poisson image editing](/atlas/multiband-blending#when-to-choose-multiband-blending-over-poisson-image-editing).

# References

1. P. Pérez, M. Gangnet, A. Blake. *Poisson Image Editing.* ACM Transactions on Graphics (SIGGRAPH), pp. 313–318, 2003. DOI: [10.1145/882262.882269](https://doi.org/10.1145/882262.882269)
2. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 2(4):217–236, 1983. DOI: [10.1145/245.247](https://doi.org/10.1145/245.247)
