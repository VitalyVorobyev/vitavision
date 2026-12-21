---
title: "SigLIP"
date: 2026-12-13
summary: "CLIP-style image-text dual encoder trained with an independent per-pair sigmoid loss instead of batch-wide softmax: no global normalization, a chunked multi-device implementation, better than softmax below 16k batch and equal at large batch, with SigLiT reaching 79.8% ImageNet zero-shot on four TPUv4 chips in one day."
tags: ["deep-learning"]
domain: representation-learning
tasks: [image-classification]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: vit
prerequisites: [vision-language-models, clip, vit, transformer]
failureModes: []
relations:
  - type: alternative_formulation_of
    target: clip
    confidence: high
    caution: "Same dual-encoder recipe; only the loss differs. Sigmoid leads at small batch (<16k; <32k for SigLIP), softmax catches up at large batch (Fig. 2; App. Table 5)."
  - type: generalized_by
    target: siglip-2
    confidence: medium
    caution: "Same ViT+MAP architecture and unchanged sigmoid loss; SigLIP 2 adds decoder, self-distillation, masked-prediction losses and multilingual data. SigLIP remains the loss's source."
  - type: feeds_into
    target: openvla
    confidence: high
sources:
  primary: zhai2023-siglip
  references:
    - radford2021-clip
    - dosovitskiy2020-vit
  notes: |
    Softmax loss (Sec. 3.1), sigmoid loss with z_ij, learnable t = exp(t')
    and bias b, init t' = log 10, b = -10 (Sec. 3.2, Sec. 4.9, Table 4);
    Algorithm 1 (logits = t x.y + b); chunked loss (Sec. 3.3, Figure 1).
    Table 1 compute rows; Figure 2 / Sec. 4.2 batch-size study with
    Appendix Table 5 (9B examples); Table 2 mSigLIP; Table 3 released
    checkpoints; Sec. 4.5 fine-tuning from a pre-trained tower; Sec. 4.7
    beta2 = 0.95; Sec. 4.8 negative ratio.
implementations:
  - role: official
    repo: https://github.com/google-research/big_vision
    commit: 7f662cea36eedf97ec34719202edfe3f1953de5b
    framework: jax
    license: Apache-2.0
---

# Motivation

SigLIP trains an image encoder and a text encoder on web image-text pairs so that matching pairs align in a shared embedding space, then uses the embeddings for zero-shot ImageNet transfer and retrieval. The recipe is that of [clip](/atlas/clip); only the loss changes. The softmax contrastive loss normalizes the pairwise similarities across the whole batch, twice (across images and across texts), which ties the loss to the global batch and requires a $|\mathcal{B}|\times|\mathcal{B}|$ similarity matrix. SigLIP replaces it with a sigmoid loss that treats every image-text pair as an independent binary classification, so no term depends on any other pair's logit and no batch-wide normalization is needed.

# Architecture

**Family & shape.** Dual encoder: a vision transformer for images and a transformer for texts (§3.1), with no cross-modal fusion. Image and text features are $\ell_2$-normalized, $\mathbf{x}_i=f(I_i)/\|f(I_i)\|_2$ and $\mathbf{y}_i=g(T_i)/\|g(T_i)\|_2$, and compared by a dot product scaled by $t=\exp(t')$, where $t'$ is a global freely learnable parameter. Released image towers are ViT-B, ViT-L and So-400m, the shape-optimized ViT of Alabdulmohsin et al. (Table 3, §4.6). Two instantiations are studied: SigLIP, where both towers are trained, and SigLiT, which applies the sigmoid loss to the locked-image-tower protocol of LiT: the image tower is a frozen pre-trained model with precomputed embeddings and only the text tower is trained, from scratch (§4.1). A multilingual variant, mSigLIP, uses the 100 languages of WebLI (§4.3).

**Blocks.** The softmax loss it replaces is

$$
-\frac{1}{2|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\left(\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_i\cdot\mathbf{y}_j}}+\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_j\cdot\mathbf{y}_i}}\right)
$$

:::definition[Sigmoid loss]
Every image-text pair $(I_i,T_j)$ in the mini-batch $\mathcal{B}$ is one binary classification: matching pairs are positive, all $|\mathcal{B}|^2-|\mathcal{B}|$ other pairs are negative. A learnable bias $b$ is added next to the learnable temperature $t$.

$$
\mathcal{L} = -\frac{1}{|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\sum_{j=1}^{|\mathcal{B}|}\log\sigma\big(z_{ij}\,(t\,\mathbf{x}_i\cdot\mathbf{y}_j+b)\big)
$$

with $z_{ij}=1$ if image $i$ and text $j$ are paired and $z_{ij}=-1$ otherwise.
:::

$t'$ and $b$ are initialized to $\log 10$ (so $t=10$) and $-10$. At initialization the many negatives dominate the loss and cause large initial optimization steps; the bias starts training roughly close to the prior (§3.2). The pseudocode of Algorithm 1 (p. 2), with $n$ the mini-batch size:

```python
t = exp(t_prime)
zimg = l2_normalize(img_emb)
ztxt = l2_normalize(txt_emb)
logits = dot(zimg, ztxt.T) * t + b          # [n, n]
labels = 2 * eye(n) - ones(n)                # -1 everywhere, +1 on the diagonal
l = -sum(log_sigmoid(labels * logits)) / n
```

Because each pair is an independent term, the loss admits a chunked multi-device implementation (§3.3, Figure 1). With $D$ devices and per-device batch size $b_d=|\mathcal{B}|/D$, each device computes the loss for its local positives and the $b_d-1$ local negatives, then permutes the text representations to a neighbouring device and accumulates the next chunk. No all-gather is needed, and the memory of the pairwise-similarity matrix falls from $|\mathcal{B}|^2$ to $b_d^2$. With four TPU-v4 chips a Base SigLIP fits batch 4096, against 2048 for the corresponding CLIP model (§4.2).

**Training.** Default optimizer is ScalingViT-Adafactor (§4); Adam and AdaFactor use $\beta_2=0.95$ instead of the default 0.999, which reduces the gradient-norm spikes that grow with batch size, though occasional spikes still occur (§4.7, Figure 5). Table 4 (Base, 8k batch, 900M examples) tests the initialization on ImageNet (INet-0), Pet-0 and C100-0 zero-shot:

| Bias init | $t'$ init | INet-0 | Pet-0 | C100-0 |
|---|---|---|---|---|
| none | $\log 10$ | 62.0 | 81.8 | 59.9 |
| $-10$ | $\log 10$ | 63.0 | 82.4 | 61.0 |
| $-10$ | $\log 1$ | 61.0 | 80.0 | 60.4 |
| $0$ | $\log 10$ | 61.7 | 79.9 | 59.0 |
| $0$ | $\log 1$ | 53.7 | 73.2 | 53.8 |

The effect is largest with a small $t'$ initialization (§4.9). Numerical precision is not specified in the paper.

The headline results of Table 1 each start from different encoders, and the starting point matters for comparing them:

| Row | Text tower | Batch | Hardware | Time | ImageNet 0-shot | Image tower |
|---|---|---|---|---|---|---|
| SigLiT B/8 | 12-layer Large variant | 32k | 4 chips | 1 day | 79.8 | frozen public ViT-AugReg B/8, precomputed embeddings |
| SigLiT g/14 | Large | 20k | 4 chips | 2 days | 84.5 | frozen public ViT-g/14, precomputed embeddings |
| SigLIP B/16 | Base | 16k | 16 chips | 3 days | 71.0 | starts from the public unlocked ViT-AugReg B/16 checkpoint |
| SigLIP B/16 | Base | 32k | 32 TPUv4 chips | 2 days | 72.1 | randomly initialized |
| SigLIP B/16 | Base | 32k | 32 TPUv4 chips | 5 days | 73.4 | randomly initialized |

The SigLiT B/8 row uses LION with decoupled weight decay $1\times10^{-7}$, peak learning rate $1\times10^{-4}$, 6.5k warm-up steps, cosine decay and 65,000 steps (§4.4). When an image tower is initialized from a pre-trained checkpoint, weight decay is disabled on its pre-trained weights and a 0.1 learning-rate multiplier is applied to it (§4.5); with default weight decay, fine-tuning is barely better than the from-scratch baseline on ImageNet 10-shot (Figure 4). The published SigLIP checkpoints of Table 3 are trained for 40 billion examples at batch 32k (§4.6), with the extra 5B examples at the target resolution using a 100x smaller learning rate and no weight decay.

**Complexity.** Pairwise-similarity memory is $b_d^2$ per device under the chunked implementation (§3.3); training cost is reported as chip counts and days in Table 1.

# Implementations

The sigmoid-loss trainer and released SigLIP checkpoints are part of the big_vision repository.

# Assessment

**Novelty.**

- Replaces the softmax InfoNCE loss of [clip](/atlas/clip) with an independent per-pair sigmoid loss, with a learnable bias and a specific initialization ($t'=\log 10$, $b=-10$), keeping the dual-encoder recipe unchanged.
- Removes the batch-wide normalization, which enables the chunked implementation without all-gathers (§3.3) and decouples batch size from the loss, allowing controlled studies of the negative-to-positive ratio (§4.8).
- Applies the sigmoid loss to the locked-image-tower protocol of LiT (SigLiT), giving the Table 1 efficiency results.

**Strengths.**

- Sigmoid performs significantly better than softmax when the batch size is below 16k; as the batch grows the gap closes (§1, Figure 2). SigLIP peaks at batch 32k and softmax at 98k without exceeding the sigmoid peak (§4.2). Figure 2 is read from plots.
- The paper still recommends the sigmoid recipe at large batch sizes, citing simplicity, compute savings and a straightforward memory-efficient implementation (§4.1).
- Efficient training with few accelerators: 79.8% ImageNet zero-shot for SigLiT B/8 on four TPUv4 chips in one day, and 84.5% for g/14 in under two days (Table 1, §4.4). The paper contrasts this with FLIP and CLIP, which require approximately 5 and 10 days on 256 TPUv3 cores (§1).
- The best SigLiT, with a Base-sized text model, reaches 84.7% ImageNet zero-shot, against 85.2% reported for LiT with a text model 10 times larger (§4.1).
- Released SigLIP checkpoints are compared against public CLIP, OpenCLIP and EVA-CLIP checkpoints in Table 3. These are comparisons of released models trained on different data, not controlled loss ablations; the controlled comparison is the softmax "CLIP (WebLI)" baseline of §4.2.

| Method | ViT, #patches | Val | v2 | ReaL | ObjectNet | COCO I→T | COCO T→I |
|---|---|---|---|---|---|---|---|
| CLIP | B, 196 | 68.3 | 61.9 | - | 55.3 | 52.4 | 33.1 |
| OpenCLIP | B, 196 | 70.2 | 62.3 | - | 56.0 | 59.4 | 42.3 |
| EVA-CLIP | B, 196 | 74.7 | 67.0 | - | 62.3 | 58.7 | 42.2 |
| SigLIP | B, 196 | 76.2 | 69.6 | 82.8 | 70.7 | 64.4 | 47.2 |
| SigLIP | B, 1024 | 79.2 | 73.0 | 84.9 | 74.7 | 67.6 | 50.4 |
| SigLIP | L, 256 | 80.5 | 74.2 | 85.9 | 77.9 | 69.5 | 51.1 |
| SigLIP | L, 576 | 82.1 | 75.9 | 87.0 | 81.0 | 70.6 | 52.7 |
| SigLIP | So-400m, 729 | 83.2 | 77.2 | 87.5 | 82.9 | 70.2 | 52.0 |

(Table 3: ImageNet-1k validation, v2, ReaL, ObjectNet zero-shot accuracy; COCO retrieval R@1 image-to-text and text-to-image.)

- Multilingual: mSigLIP with a Base model reaches 34.9% XM3600 text-to-image retrieval, against 28.5% previously reported with a four-billion-parameter ViT-e LiT model (§4.3). A 250k vocabulary gives slightly more than 1% improvement over 32k; a bottlenecked token embedding ($K=96$, $W=768$) costs about half a percent of ImageNet zero-shot (§4.3). A scaled mSigLIP ViT-B reaches 42.6% image-retrieval and 54.1% text-retrieval recall@1 (§4.6).

**Limitations.**

- The advantage over softmax is a small-batch effect. In the appendix SigLIP Base runs with 9B examples seen, softmax leads at the largest batch sizes: 73.2 at 98k against 73.0 for sigmoid, and 72.6 at 307k against 71.6, while sigmoid is 73.4 at 32k (Appendix Table 5).
- The softmax baseline shares the sigmoid run's default hyperparameters (learning rate 0.001, weight decay 0.0001); the reported hyperparameter sweep covers only the sigmoid setup (Appendix C, Table 6). Over five repeats at the recommended 32k batch and 3B examples the two losses are within noise: 69.9 ± 0.1 softmax vs 70.1 ± 0.2 sigmoid (Table 7).
- Batch size saturates around 32k for both losses, even when pushed to one million for SigLiT (Figure 2); "a larger batch size like 307 k hurts" SigLIP (§4.2). For mSigLIP, batch sizes beyond 32k give worse XM3600 results on average (XM average 34.8, 34.9, 34.4, 33.6, 32.7 at 16k, 32k, 64k, 128k, 240k; Table 2) while ImageNet zero-shot stays flat; the drop is language-dependent, e.g. zh falls from 32.5 at 32k to 23.7 at 240k (Table 2).
- Very large batches need long schedules; with short schedules they yield few update steps, and at the shortest duration of Figure 3 the 262k batch falls below the 8k batch. Training instability grows with batch size (§4.7).
- Every non-matching pair in the batch is treated as a negative, although the paper notes this assumption is noisy and imperfect (§3). Removing negatives at random deteriorates performance, and keeping only the easiest examples does not work (§4.8).
- The paper evaluates only zero-shot classification and retrieval, plus robustness to corrupted training data (§4.10); it reports no dense, localization or captioning results (this scope observation is the page's, not a limitation the paper states).

# References

1. Zhai, X., Mustafa, B., Kolesnikov, A., & Beyer, L. *Sigmoid Loss for Language Image Pre-Training.* ICCV, 2023. [arXiv 2303.15343](https://arxiv.org/abs/2303.15343)
2. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
3. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
