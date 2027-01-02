---
paper_id: perez2003-poisson-image-editing
title: "Poisson Image Editing"
authors: ["P. Pérez", "M. Gangnet", "A. Blake"]
year: 2003
url: https://www.cs.jhu.edu/~misha/Fall07/Papers/Perez03.pdf
created: 2027-01-02
relevant_atlas_pages: [image-gradient]
---

Cache edition note: the cached PDF (6 pages) is the published SIGGRAPH 2003 version (© 2003 ACM, pages 313-318). Page, section and equation numbers below are the paper's. The paper has no appendix.

# Setting

Local, seamless editing of a manually selected image region (§1). Each colour component is treated separately, so the formulation is for scalar images (§2, Fig. 1):

- $S \subset \mathbb{R}^2$: image definition domain (closed);
- $\Omega \subset S$: closed region to edit, with boundary $\partial\Omega$;
- $f^*$: known destination function, defined over $S$ minus the interior of $\Omega$;
- $f$: unknown function over the interior of $\Omega$;
- $\mathbf v = (u, v)$: vector field over $\Omega$, the guidance field;
- $g$: source image, when there is one.

Output: $f$ inside $\Omega$; the destination is unchanged outside.

# Core idea

Find the function on $\Omega$ whose gradient is closest in the $L_2$ norm to a prescribed guidance field while matching the destination on the boundary. This is a Poisson equation with Dirichlet boundary conditions, with a unique solution (§1, §2). The choice of $\mathbf v$ gives the tools: cloning a source, mixing source and destination gradients, and in-place changes of texture, illumination, colour, or tileability (§3, §4). The authors motivate it by two points: slow intensity gradients, which the Laplacian suppresses, can be added to an image with barely noticeable effect, while second-order variations are the most significant perceptually; and a scalar function on a bounded domain is determined by its boundary values and its Laplacian (§1).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "a variety of novel tools are introduced for seamless editing of image regions", from "generic interpolation machinery based on solving Poisson equations" (Abstract).
- C2: seamless importation of "both opaque and transparent source image regions into a destination region" (Abstract; §3).
- C3: modification of texture, illumination and colour inside a selection, and making a rectangular selection tileable (Abstract; §4).
- C4: no precise object delineation is needed, "in contrast with the classic tools that address similar tasks" (§5).

# Continuous problem (§2)

Plain membrane interpolation:

$$
\min_f \iint_\Omega |\nabla f|^2 \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega} \tag{1}
$$

$$
\Delta f = 0 \text{ over } \Omega \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega} \tag{2}
$$

The paper calls its result "an unsatisfactory, blurred interpolant" for image editing. Guided interpolation:

$$
\min_f \iint_\Omega |\nabla f - \mathbf v|^2 \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega} \tag{3}
$$

$$
\Delta f = \mathrm{div}\,\mathbf v \text{ over } \Omega, \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega} \tag{4}
$$

with $\mathrm{div}\,\mathbf v = \partial u/\partial x + \partial v/\partial y$. Three such equations are solved independently in the three colour channels. All results in the paper are in RGB; "similar results were obtained in CIE-Lab for instance" (§2).

**Correction form.** If $\mathbf v = \nabla g$, write $f = g + \tilde f$:

$$
\Delta \tilde f = 0 \text{ over } \Omega, \quad \tilde f|_{\partial\Omega} = (f^* - g)|_{\partial\Omega}. \tag{5}
$$

The additive correction is a membrane interpolant of the mismatch between destination and source along $\partial\Omega$.

# Discrete problem (§2, "Discrete Poisson solver")

$S$ and $\Omega$ become finite point sets on the pixel grid; $S$ may be all pixels or a subset. $N_p$ is the set of 4-connected neighbours of $p$ that are in $S$; $\langle p,q\rangle$ is a pixel pair with $q \in N_p$;

$$
\partial\Omega = \{p \in S \setminus \Omega : N_p \cap \Omega \neq \emptyset\}.
$$

So the boundary pixels lie just outside $\Omega$. The paper discretizes the variational problem (3), not Eq. 4, because the boundary has arbitrary shape:

$$
\min_{f|_\Omega} \sum_{\langle p,q\rangle \cap \Omega \neq \emptyset} (f_p - f_q - v_{pq})^2, \quad\text{with } f_p = f^*_p \text{ for all } p \in \partial\Omega, \tag{6}
$$

where $v_{pq}$ is "the projection of $\mathbf v(\frac{p+q}{2})$ on the oriented edge $[p,q]$", printed as $v_{pq} = \mathbf v(\frac{p+q}{2}) \cdot \vec{pq}$. The printed sign of this product does not agree with Eqs. 6, 7 and 11 (see "Suspected misprints", item 1). For all $p \in \Omega$:

$$
|N_p|\, f_p - \sum_{q\in N_p\cap\Omega} f_q = \sum_{q\in N_p\cap\partial\Omega} f^*_q + \sum_{q\in N_p} v_{pq}. \tag{7}
$$

For $p$ interior to $\Omega$ ($N_p \subset \Omega$) there are no boundary terms:

$$
|N_p|\, f_p - \sum_{q\in N_p} f_q = \sum_{q\in N_p} v_{pq}. \tag{8}
$$

**Image border.** When $\Omega$ contains pixels on the border of $S$, their neighbourhood is truncated, $|N_p| < 4$.

**Counting of pairs (derived).** The paper does not say whether $\langle p,q\rangle$ and $\langle q,p\rangle$ both enter the sum. Every pair touching $\Omega$ is treated alike and $v_{qp} = -v_{pq}$ for the fields below, so counting once or twice scales the whole sum and gives the same minimiser, Eq. 7.

**System and solvers.** Eq. 7 is "a classical, sparse (banded), symmetric, positive-definite system". Because of the arbitrary shape of $\partial\Omega$, iterative solvers are used: Gauss-Seidel with successive overrelaxation, or V-cycle multigrid. Timing: "0.4 s. per system on a Pentium 4 for a disk-shaped region of 60,000 pixels", described as fast enough for interactive editing of medium-size colour regions. The authors expect a GPU multigrid [Bolz et al. 2003] to handle much larger regions. Derived: a colour image needs three such systems.

# Guidance fields

## Importing gradients: seamless cloning (§3)

$$
\mathbf v = \nabla g \tag{9}
$$

$$
\Delta f = \Delta g \text{ over } \Omega, \quad\text{with}\quad f|_{\partial\Omega} = f^*|_{\partial\Omega} \tag{10}
$$

$$
v_{pq} = g_p - g_q \quad\text{for all } \langle p,q\rangle, \tag{11}
$$

plugged into Eq. 7.

- Uses: concealing features (background imported over them) and inserting new elements (Figs. 2-4). Most tasks need only "very loose lasso selections".
- When source features must align with destination features (fence, Fig. 2 bottom; face, Fig. 4 top), positioning of source and destination regions must be more precise. For mostly textural content (Fig. 2 top, Fig. 4 bottom), repeated broad brush strokes are more effective.
- "Up to global changes induced by the interpolation process, the full content of the source image is retained."
- To transfer the intensity pattern without the colour, turn the source monochrome beforehand (Fig. 5).

## Mixing gradients (§3)

Seamless cloning keeps no trace of $f^*$ inside $\Omega$. For objects with holes or partly transparent objects over textured backgrounds, a linear combination of source and destination gradients "has the effect of washing out the textures" (Fig. 6c). Instead, the stronger variation is retained at each point:

$$
\mathbf v(\mathbf x) = \begin{cases} \nabla f^*(\mathbf x) & \text{if } |\nabla f^*(\mathbf x)| > |\nabla g(\mathbf x)|, \\ \nabla g(\mathbf x) & \text{otherwise,} \end{cases} \quad \mathbf x \in \Omega, \tag{12}
$$

with the discrete counterpart, for all $\langle p,q\rangle$:

$$
v_{pq} = \begin{cases} f^*_p - f^*_q & \text{if } |f^*_p - f^*_q| > |g_p - g_q|, \\ g_p - g_q & \text{otherwise.} \end{cases} \tag{13}
$$

The field is in general not conservative. Shown for a text layer over a textured wall (Fig. 6d), a rainbow over a sky (Fig. 7), and an object inserted close to a destination object, where plain cloning lets the destination object "bleed" into $\Omega$ (Fig. 8).

## Texture flattening (§4)

$$
\mathbf v(\mathbf x) = M(\mathbf x)\,\nabla f^*(\mathbf x) \quad\text{for all } \mathbf x \in \Omega, \tag{14}
$$

$M$ a binary mask "turned on at a few locations of interest". With an edge detector as $M$:

$$
v_{pq} = \begin{cases} f_p - f_q & \text{if an edge lies between } p \text{ and } q, \\ 0 & \text{otherwise.} \end{cases} \tag{15}
$$

Small grain is washed out and the main structure kept; the more selective the detector, the stronger the effect (Fig. 9). The authors relate this to Elder and Goldberg's contour-domain editing, which needs exact colour values on both sides of each edgel.

## Local illumination changes (§4)

A simplified version of the gradient transformation of Fattal et al. [2002], in the log domain:

$$
\mathbf v = \alpha^{\beta}\,|\nabla f^*|^{-\beta}\,\nabla f^*, \tag{16}
$$

with $\alpha$ equal to 0.2 times the average gradient norm of $f^*$ over $\Omega$ and $\beta = 0.2$, solved on $\Omega$ with Dirichlet conditions. Uses: brighten an under-exposed foreground object, reduce specular reflections (Fig. 10).

Derived: $|\mathbf v| = \alpha^{\beta} |\nabla f^*|^{1-\beta}$, so gradients with norm above $\alpha$ are reduced and those below $\alpha$ enlarged.

Background as the paper gives it: Fattal et al. rescale the gradient field of an HDR image non-linearly and solve a Poisson equation over the whole image with Neumann conditions (§1); their method also applies to ordinary images, by transforming the gradient of the logarithm of the image to reduce large gradients and increase small ones (§4).

## Local colour changes (§4)

Two differently coloured versions of one image: one supplies $f^*$ outside $\Omega$, the other supplies $g$, modified inside $\Omega$ by Eq. 10.

- Decolorization around an object: $g$ is the original colour image, $f^*$ its luminance; the user selects a region somewhat bigger than the object; Eq. 10 is solved in each colour channel (Fig. 11, centre). The authors note this is not a precise segmentation: "there is some residual contamination of the destination image outside the object".
- Recolouring a loosely selected object: $f^*$ is the original, $g$ a version with modified colours; Fig. 11 right multiplies R, G, B by 1.5, 0.5, 0.5.

## Seamless tiling (§4)

For rectangular $\Omega$, periodic boundary conditions: $g$ is the original image and the boundary values are derived from those of $g$ so that opposite sides get identical Dirichlet values:

$$
f^*_{\text{north}} = f^*_{\text{south}} = 0.5\,(g_{\text{north}} + g_{\text{south}}),
$$

and similarly east and west (Fig. 12).

## Combinations

"Although not illustrated in this paper", cloning (§3) and the editing operations (§4) can be combined, for example inserting an object while flattening its texture (§5). The authors also suggest that sharpness changes could probably be added.

# Geometry, overlap and multiple images

- No motion or warp model. Source content is placed over the destination by the user; the paper gives no registration or transformation step.
- Coordinates are those of the pixel grid; no origin convention or normalisation of coordinates or intensities is given.
- Data needed (derived): Eqs. 7 and 11 read $g$ on $\Omega$ and on the ring $\partial\Omega$, and $f^*$ only on $\partial\Omega$; the guidance fields of Eqs. 13, 15 and 16 also read $f^*$ inside $\Omega$. Pixels farther outside do not enter.
- The destination is the fixed reference; outside $\Omega$ nothing changes.
- More than one source or region: Fig. 3 shows objects from two source images placed in one destination. The paper does not say whether the regions are solved jointly or one after another. Figs. 2 and 4 used multiple strokes (captions).

# Relation to multiresolution blending (§1, Related work)

The authors name multiresolution blending as one of "two existing techniques" that "achieve seamless cloning as the basic instance of our system does"; the other is the Healing Brush of Photoshop 7. Their account of Burt and Adelson 1983: source and surrounding are mixed independently in each band of a Laplacian pyramid, finest details very locally, low frequencies over much larger distances. They state that this "fast technique achieves an approximate insertion of the source Laplacian in the destination region (on the first level of the Laplacian pyramid) whereas we perform this Laplacian insertion exactly via the solution of a Poisson equation", and that multiresolution blending brings distant source and destination pixels into the composite through the upper levels, a long-range mixing "which might be undesirable" and "does not occur in our technique". They add that their system offers functionality beyond opaque cloning. No experiment compares the two.

Derived check (own run, $65 \times 65$ random images, disc of radius 10): changing destination columns at least 15 pixels from the disc leaves the Poisson result inside the disc unchanged. It changes the multiresolution result there when the pyramid has 4 or 6 REDUCE steps, not with 2. The Poisson result still depends on the whole ring $\partial\Omega$, whose mismatch is spread over $\Omega$ by Eq. 5.

# Results and evaluation

All results are pictures (Figs. 2-12). No error measure, user study or comparison run is reported. The only number about performance is the 0.4 s per system above. Image sizes are not given.

# Constants and settings

| Item | Value | Locator |
|---|---|---|
| Neighbourhood | 4-connected | §2 |
| Boundary condition | Dirichlet, on pixels just outside $\Omega$ | §2, Eq. 6 |
| Colour space | RGB, channels independent | §2 |
| Solvers | Gauss-Seidel with SOR, or V-cycle multigrid | §2 |
| Timing | 0.4 s per system, Pentium 4, disk of 60,000 pixels | §2 |
| Illumination change | $\alpha$ = 0.2 × mean gradient norm over $\Omega$, $\beta$ = 0.2, log domain | §4, Eq. 16 |
| Recolouring example | R, G, B × 1.5, 0.5, 0.5 | Fig. 11 |
| Tiling boundary | mean of the two opposite sides | §4 |

# Assumptions

1. The region $\Omega$ has a boundary in $S$ where the destination gives the values (Eq. 6). Hard: without boundary pixels the solution is determined only up to a constant (derived).
2. The mismatch between source and destination along $\partial\Omega$ can be absorbed by a smooth correction (Eq. 5). Soft.
3. In cloning, the source is placed correctly; precision matters when features must continue across the boundary (§3).
4. Objects already in the destination should not touch $\Omega$ under plain cloning (Fig. 8); mixed gradients inhibit the resulting bleeding.

# Failure regime

Stated by the paper:

- Membrane interpolation without guidance: blurred result (§2).
- Plain cloning: no destination texture remains inside $\Omega$; holes and transparency are not reproduced (§3, Fig. 6b).
- Linear mixing of gradients washes out texture (§3, Fig. 6c).
- A destination object touching $\Omega$ bleeds into it with plain cloning (Fig. 8).
- Source colour may remain where only the pattern is wanted (Fig. 5).
- Loose selection for local colour change is not a segmentation; some residual contamination remains (§4).

Derived:

- With $\mathbf v = \nabla g$ the correction $f - g$ obeys a discrete maximum principle: it lies between the smallest and largest boundary mismatch. A large mismatch therefore shifts the colours of the pasted content throughout $\Omega$, and $f$ can leave the valid intensity range.

# Numerical sensitivity

- The system of Eq. 7 is positive-definite when every connected component of $\Omega$ has at least one neighbour in $\partial\Omega$ (derived). The paper states positive-definiteness without this condition.
- A truncated neighbourhood at the image border leaves the missing pair out of Eq. 6, which acts as a free (Neumann-type) condition there (derived).
- Eq. 16 has $|\nabla f^*|^{-\beta}$, undefined at zero gradient, although $\mathbf v \to 0$ there; the log domain needs a rule for zero intensity (derived).
- Check of this note (derived; own run on random $14 \times 16$ arrays with a region touching the left border): with $f^* = g$ and $v_{pq} = g_p - g_q$, Eq. 7 returns $g$ to rounding; with the opposite sign it does not. The solution of Eq. 7 equals $g$ plus the discrete membrane interpolant of Eq. 5, also with truncated neighbourhoods.

# Applicability

- Use when: a region is to be cloned or edited so that no seam shows at its boundary, and the change of absolute colour this implies is acceptable.
- Don't use when: the source's absolute colours must be preserved (derived from Eq. 5).
- Compared against: classic cut-and-paste cloning with feathering or alpha masking (Figs. 3, 4, 6a); multiresolution blending [burt1983-multiresolution-spline] (text only).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| burt1983-multiresolution-spline | multiresolution blending "achieves an approximate insertion of the source Laplacian ... whereas we perform this Laplacian insertion exactly via the solution of a Poisson equation" (§1) | compared_with | high | Same task of seamless cloning, which both techniques "achieve" (§1); [szeliski2006-stitching-tutorial] §6.3 also calls gradient domain blending an alternative to multi-band blending. Argued from construction, no experiment. Older paper hosts the comparison. |

Other positioning statements, for works without a registered id (§1 unless marked):

- Fattal et al. 2002: Poisson reconstruction of rescaled HDR gradients with Neumann conditions on the whole image; here Dirichlet conditions on arbitrary outlines, and further nonlinear operations on gradients. Eq. 16 is a simplified version of their transformation (§4).
- Elder and Goldberg 2001: editing via edgels and a Laplace equation; image details are lost in the contour representation. "Strong connections" with texture flattening (§4).
- Lewis 2001: spot removal by harmonic interpolation of brightness.
- Adobe Photoshop 7 Healing Brush: technique unpublished; "we don't know whether or not it uses a Poisson solver".
- Inpainting [Bertalmio et al. 2000; Ballester et al. 2001]: more complex PDEs that "work only for bridging fairly narrow gaps in relatively texture-free regions".
- Example-based filling and texture transfer [Barret and Cheney 2002; Bornard et al. 2002; Efros and Leung 1999; Efros and Freeman 2001; Hertzmann et al. 2001]: handle large holes and textured boundaries more convincingly than inpainting and can import textures.

# Connections

- Builds on: Fattal et al. 2002 and Land and McCann 1971 (motivation), neither registered.
- Enables: not stated.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Sign of $v_{pq}$ (§2). With $v_{pq} = \mathbf v(\frac{p+q}{2})\cdot\vec{pq}$ and $\vec{pq}$ pointing from $p$ to $q$, $\mathbf v = \nabla g$ gives $v_{pq} \approx g_q - g_p$. Eqs. 11, 13 and 15 use $g_p - g_q$ (or $f_p - f_q$), which is what the residual $f_p - f_q - v_{pq}$ of Eq. 6 and the right side of Eq. 7 require. The projection should be on $\vec{qp}$.
2. Eq. 15 writes $f_p - f_q$, the unknown; Eq. 14 uses $\nabla f^*$, so $f^*_p - f^*_q$ is meant. Read literally, the edge terms would be identically satisfied.
3. $f^*$ is defined over $S$ minus the interior of $\Omega$ (§2), but Eqs. 12-14 and 16 evaluate it inside $\Omega$; there it means the original destination image.
4. Eq. 12 chooses a whole gradient vector by comparing norms at a point; Eq. 13 chooses per edge, which is per component. The two can differ (derived check on random images: about one edge in ten). Eq. 13 is the form written in the $v_{pq}$ that Eq. 7 takes.

# Not stated

- Overrelaxation factor, stopping criterion, iteration counts, multigrid levels and transfer operators on an irregular domain.
- Which of the two solvers gave the 0.4 s, the processor clock, and the arithmetic precision.
- Clipping or rescaling of results outside the intensity range.
- The edge detector for texture flattening.
- The discrete form of Eq. 16, whether it uses RGB channels or a luminance, how the logarithm treats zero, and how zero gradients are handled.
- Whether the choice in Eq. 13 is made per colour channel or jointly; channels are solved independently.
- Values at the corners of the tiling rectangle. The north-south and east-west means differ there in general; with the frame as $\partial\Omega$ the corner pixels have no neighbour in $\Omega$ and do not enter Eq. 7 (derived).
- Whether several regions are solved jointly.
- Image sizes and any quantitative quality measure.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: poisson-image-editing
Type: algorithm
Category: image stitching (blending / compositing)
Primary source: this paper
- Goal: fill a region so that its gradients follow a guidance field and its boundary matches the destination.
- Algorithm: Eqs. 3-4, discrete Eqs. 6-7 with $\partial\Omega$ outside $\Omega$; use $v_{pq} = g_p - g_q$ and do not copy the printed dot-product sign. Correction form, Eq. 5.
- Guidance table: import (11), mixed (13), flattening (15, with $f^*$), illumination (16), local colour, tiling.
- Implementation: SOR on Eq. 7, per channel; state that the relaxation factor, stopping rule and clipping are implementer's choices.
- Remarks: 0.4 s per system (2003, Pentium 4, 60,000 pixels); colour shift of the pasted content (derived); bleeding and mixed gradients; no registration; no quantitative evaluation.
- Relation for confirmation: `compared_with` multiband-blending, authored once, on the older page.
- Prerequisite candidate: image-gradient.
- References: this paper; `burt1983-multiresolution-spline`.

## NEW: image-stitching
Type: concept
Primary source: szeliski2006-stitching-tutorial (not this paper)
- Blending row: gradient-domain compositing against multi-band blending, with the §1 distinction (exact Laplacian insertion, no long-range mixing), attributed to Pérez et al.

# Provenance

- Motivation, related work: §1, pp. 313-314.
- Notation (Fig. 1), Eqs. 1-5: §2, pp. 314-315. Discretization, Eqs. 6-8, solvers, timing: p. 315.
- Eqs. 9-11, cloning, monochrome transfer: §3, p. 315; Figs. 2-5 (pp. 315-316).
- Mixing gradients, Eqs. 12-13: pp. 315-316; Figs. 6-8.
- Selection editing, Eqs. 14-16: §4, p. 317; Figs. 9-10.
- Local colour and seamless tiling: pp. 317-318; Figs. 11-12.
- Conclusion: §5, p. 318.
