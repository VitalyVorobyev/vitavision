---
title: "ArUco Fiducial Markers"
date: 2026-12-13
summary: "Generate a dictionary of square binary fiducial markers by stochastic word selection that maximises inter-marker Hamming distance over rotations, detect them with dictionary-based error correction of up to $\\lfloor(\\hat\\tau-1)/2\\rfloor$ bits, and mask occluders on marker boards with a hue colour map."
tags: ["fiducial-markers", "classical", "real-time"]
domain: targets
author: "Vitaly Vorobyev"
difficulty: intermediate
quality: canonical
prerequisites: [homography, pose-estimation, pinhole-camera-model]
failureModes: []
sources:
  primary: garrido-jurado2014-aruco
  notes: |
    Page follows Garrido-Jurado et al., Pattern Recognition 47 (2014): §3
    dictionary generation (Algorithm 1, Eqs. 1-13), §4 detection and error
    correction, §5 colour-map occlusion mask (Eqs. 14-16), §6 experiments.
    Baselines in the paper are ARTag and ARToolKitPlus only. Figure readings
    are approximate.
---

# Goal

Produce and recognise square binary fiducial markers for camera pose estimation. Dictionary generation takes the marker size $n$ (an $n \times n$ coding grid inside a black border) and the number of markers, and returns a dictionary $D$ whose markers are far apart in Hamming distance under the four 90-degree rotations and have many bit transitions. Detection takes a gray-scale image and $D$ and returns the identified markers with refined corner locations, correcting up to $\lfloor(\hat\tau-1)/2\rfloor$ erroneous bits, where $\hat\tau$ is the dictionary's inter-marker distance. A third part, for marker boards with a known unoccluded view, returns a binary mask of the visible board pixels. Pose recovery from the four corners assumes a calibrated camera.

# Algorithm

A marker is a tuple of $n$ words $m = (w_0, \ldots, w_{n-1})$, each word an $n$-bit string; $W$ is the set of all words, $|W| = 2^n$. The paper's grid is $(n+2) \times (n+2)$ with the external cells black, leaving the $n \times n$ coding grid.

## Dictionary generation

Start from an empty $D$ and repeatedly draw a candidate marker by selecting $n$ words from $W$ with replacement, where the probability of word $w_i$ is

$$
P\{w = w_i\} = \frac{T(w_i)\, O(w_i, D)}{\sum_{w_j \in W} T(w_j)\, O(w_j, D)}.
$$

:::definition[Transition term $T$]
Large for words with many bit transitions; $\delta$ is 1 if its two arguments are equal and 0 otherwise, and $T \in [0,1]$.

$$
T(w_i) = 1 - \frac{\sum_{j=0}^{n-2} \delta\bigl(w_i^{j+1}, w_i^{j}\bigr)}{n-1}.
$$

For the words 010110 and 000011 the paper gives $T = 4/5$ and $T = 1/5$.
:::

:::definition[Occurrence term $O$]
Equal to 1 for a word absent from $D$ and tending to 0 as it appears more often; for $|D| = 0$ it is 1 for every word, so the first marker is drawn from $T$ alone.

$$
O(w_i, D) = 1 - \frac{\sum_{m_i \in D} \sum_{w_j \in m_i} \delta(w_j, w_i)}{n\,|D|} \quad (|D| \neq 0).
$$
:::

Distances use $H(m_i, m_j)$, the sum of the Hamming distances between corresponding words, and $R_k$, the rotation of the grid by $k \times 90°$ clockwise.

:::definition[Marker distance]
$$
D(m_i, m_j) = \min_{k \in \{0,1,2,3\}} H\bigl(m_i, R_k(m_j)\bigr), \qquad D(m_i, D) = \min_{m_j \in D} D(m_i, m_j).
$$
:::

:::definition[Self-distance]
The distance of a marker to its own non-trivial rotations.

$$
S(m_i) = \min_{k \in \{1,2,3\}} H\bigl(m_i, R_k(m_i)\bigr).
$$
:::

:::definition[Dictionary distance $\hat\tau$]
The last target $\tau$ employed for a generated dictionary; it can be computed for any dictionary.

$$
\hat\tau(D) = \min\Bigl\{\, \min_{m_i \in D} S(m_i),\; \min_{m_i \neq m_j \in D} D(m_i, m_j) \Bigr\}.
$$
:::

:::algorithm[Dictionary generation]
::input[Marker size $n$; number of markers; initial target distance $\tau^0$ (below); limit $\psi$ of unproductive iterations.]
::output[Dictionary $D$ and its distance $\hat\tau$, the final $\tau$.]

1. Set $D = \emptyset$, $\tau = \tau^0$ and the unproductive-iteration counter to 0.
2. Draw a candidate $m$ of $n$ words from $P\{w = w_i\}$, evaluated with the current $D$.
3. If $S(m) \geq \tau$ and $D(m, D) \geq \tau$, add $m$ to $D$ and reset the counter.
4. Otherwise increment the counter; when it reaches $\psi$, lower $\tau$ by one and reset the counter.
5. Repeat from step 2 until $D$ has the requested size.
:::

The paper uses $\psi = 5000$ in its experiments.

### Initial target distance

On the first iteration only the self-distance applies, so the maximum self-distance $S^*_n$ of an $n \times n$ marker bounds the distance of any dictionary of such markers. Under a 90-degree rotation bit $(x,y)$ cycles through a quartet $\{(x,y), (n-y-1,x), (n-x-1,n-y-1), (y,n-x-1)\}$. With the number of quartets $C = \lfloor n^2/4 \rfloor$ (for odd $n$ the central bit is a quartet by itself and adds no distance), there are six quartet groups $Q_1, \ldots, Q_6$, of which $Q_3$ and $Q_4$ dominate the Pareto front. Assigning $\{Q_3, Q_3, Q_4\}$ repeatedly until $C$ quartets are filled gives

$$
S^*_n = 2 \left\lfloor \tfrac{4C}{3} \right\rfloor, \qquad \tau^0 = S^*_n.
$$

The paper reaches this from Pareto dominance of $Q_3/Q_4$ and "a brief analysis", illustrated with worked examples for $n = 2, 3, 4$; no formal proof is given. Stated instances: $S^* = 2, 4, 10$ for $n = 2, 3, 4$; the 6x6 experiments use $\tau^0 = 24$.

## Detection

:::algorithm[ArUco marker detection]
::input[Gray-scale image; dictionary $D$ with distance $\hat\tau$.]
::output[Identified markers with refined corners; camera pose per marker.]

1. Segment the image by local adaptive thresholding (Canny was the initial approach and was too slow for real time).
2. Extract contours (Suzuki-Abe), approximate them by polygons (Douglas-Peucker), discard contours that are not 4-vertex polygons, and keep only external contours.
3. For each candidate, remove perspective with a homography, threshold the warped image with Otsu's method, divide it into a regular grid and give each cell the majority value of its pixels. Reject the candidate if any border bit is not zero.
4. Form the four identifiers (one per rotation) and look them up in $D$, stored as a balanced binary tree keyed by the integer formed by concatenating the marker bits: $O(4\log_2|D|)$. An exact match makes the candidate valid. The rotation that matches also gives the marker's orientation, and with it the order of the four corners.
5. Otherwise compute $D(m, D)$ against all markers in $D$. If it is at most $\lfloor(\hat\tau-1)/2\rfloor$, take the nearest marker as correct: $O(4|D|)$.
6. Refine corners by linear regression of the marker side pixels and intersection of the fitted lines; estimate pose by iteratively minimising the reprojection error of the corners (Levenberg-Marquardt is given as an example).
:::

The paper states that the image-analysis steps are not a novel contribution; only the code identification and error correction are new, and the side-line regression for corners was also used in ARTag, ARToolKit and ARToolKitPlus. For a 30-marker 6x6 dictionary with $\hat\tau = 12$ the bound is $\lfloor 11/2 \rfloor = 5$ bits. The bound exceeds ARTag's two corrected bits only when $\hat\tau \geq 7$.

## Occlusion mask

For a marker board (several markers with corners in a common frame) a colour map of the board is built from one unoccluded view, using the hue channel only. For segmentation the paper replaces black-and-white markers with blue-and-green ones, which have more chromatic contrast; the method itself works with any two colours. The map $M$ is an $n_c \times m_c$ grid of cells over the board; with a grid that is coarse relative to the board's image size, each cell holds pixels of both board colours, so each cell $c$ models hue $u$ by a two-component Gaussian mixture fitted by Expectation-Maximisation:

$$
P(u, c) = \sum_{k=1,2} \pi_k^c\, \mathcal{N}_k^c\bigl(u \mid \mu_k^c, \Sigma_k^c\bigr), \qquad \sum_k \pi_k^c = 1.
$$

For a pixel $p$ with colour $p_u$, mapped by the board homography to position $p_m$ in the map and to cell $p_c$, the probability is a weighted average over the neighbouring cells $H(p_c)$:

$$
\bar P(p) = \frac{\sum_{c \in H(p_c)} w(p_m, c)\, P(p_u, c)}{\sum_{c \in H(p_c)} w(p_m, c)}, \qquad w(p_m, c) = \bigl(2 - \lVert p_m - c \rVert_1\bigr)^2,
$$

where 2 is the maximum possible L1 distance between neighbours. A pixel is flagged occluded when its probability is below $\theta_c$. The map is updated from visible pixels only, for cells with more than $\gamma_c$ visible pixels, every frame or less often. The paper uses $\theta_c = 10^{-4}$, $\gamma_c = 50$ and a $5 \times 5$ colour map ($n_c = m_c = 5$), and a downsampling factor of 4 for the mask in its Fig. 6.

# Implementation

The marker distance, the self-distance and the error-correcting lookup in Rust, for an $n \times n$ coding grid:

```rust
type Marker<const N: usize> = [[u8; N]; N];

/// Rotate the coding grid by 90 degrees clockwise.
fn rotate_cw<const N: usize>(m: &Marker<N>) -> Marker<N> {
    let mut r = [[0u8; N]; N];
    for i in 0..N {
        for j in 0..N {
            r[i][j] = m[N - 1 - j][i];
        }
    }
    r
}

/// H: number of differing bits (sum of word Hamming distances).
fn hamming<const N: usize>(a: &Marker<N>, b: &Marker<N>) -> usize {
    (0..N * N).filter(|&p| a[p / N][p % N] != b[p / N][p % N]).count()
}

/// D(a, b) = min over k in {0,1,2,3} of H(a, R_k(b)).
fn marker_distance<const N: usize>(a: &Marker<N>, b: &Marker<N>) -> usize {
    let mut r = *b;
    let mut best = hamming(a, &r);
    for _ in 1..4 {
        r = rotate_cw(&r);
        best = best.min(hamming(a, &r));
    }
    best
}

/// S(m) = min over k in {1,2,3} of H(m, R_k(m)).
fn self_distance<const N: usize>(m: &Marker<N>) -> usize {
    let mut r = *m;
    let mut best = usize::MAX;
    for _ in 1..4 {
        r = rotate_cw(&r);
        best = best.min(hamming(m, &r));
    }
    best
}

/// Nearest dictionary marker within the correction bound floor((tau - 1) / 2).
/// Returns (marker index, k) with R_k(candidate) closest to the marker. With the
/// candidate's corners listed clockwise from the top left, corner (4 - k) % 4 is
/// the marker's own top-left corner.
fn identify<const N: usize>(c: &Marker<N>, dict: &[Marker<N>], tau: usize) -> Option<(usize, usize)> {
    let mut best = (usize::MAX, 0, 0);
    let mut r = *c;
    for k in 0..4 {
        for (id, m) in dict.iter().enumerate() {
            best = best.min((hamming(&r, m), id, k));
        }
        r = rotate_cw(&r);
    }
    (best.0 <= (tau - 1) / 2).then_some((best.1, best.2))
}
```

# Remarks

- Larger dictionaries are less distinct, so request only as many markers as needed. For $6 \times 6$ markers with $\tau^0 = 24$ and $\psi = 5000$, the mean $\hat\tau$ falls from about 23 to about 12 within the first 50 markers and ends near 9 at 1000 markers (approximate readings of Fig. 7), which lowers the correction bound from 5 bits to 4.
- Dictionary generation is stochastic and sub-optimal; over 30 runs the standard deviation of $\hat\tau$ is mostly at most 0.5, rising to 1.4 (with reflection) and 0.7 (without) for the first markers, and at most 1.7 for bit transitions. Generation of 6x6 dictionaries with $\psi = 5000$ takes approximately 8, 20 and 90 minutes for 10, 100 and 1000 markers.
- Error correction is a linear search, $O(4|D|)$, and highly parallelisable. With more than $\lfloor(\hat\tau-1)/2\rfloor$ erroneous bits the candidate is no longer corrected to the right marker. From $\hat\tau - \lfloor(\hat\tau-1)/2\rfloor$ erroneous bits on (7 for $\hat\tau = 12$) it may be corrected to a wrong one, and $\hat\tau$ or more erroneous bits can turn it into another valid marker, so the error goes undetected.
- Detection assumes planar square markers with a black border and, for pose, a calibrated camera. The Otsu step assumes a bimodal intensity distribution of the rectified marker. The local-thresholding, polygon-approximation and grid-sampling parameters are not stated in the paper.
- The occlusion mask needs an unoccluded view of the board and a good board pose. It is sensitive to lighting: saturated or very dark regions make the hue unreliable (Fig. 16 of the paper). Pose error under simulated marker removal is insignificant until the occlusion degree exceeds 85%, and grows with camera-to-board distance.
- Green-and-blue markers show higher corner jitter than black-and-white ones because the hue channel has less contrast.

# References

1. S. Garrido-Jurado, R. Muñoz-Salinas, F. J. Madrid-Cuevas, M. J. Marín-Jiménez. *Automatic generation and detection of highly reliable fiducial markers under occlusion.* Pattern Recognition 47, 2014, pp. 2280-2292. [PDF](https://cs-courses.mines.edu/csci507/schedule/24/ArUco.pdf)
