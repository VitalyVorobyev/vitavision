---
title: "Vision-Language Models"
date: 2026-12-21
summary: "Models that pair images with text: dual encoders trained with a contrastive loss, bridges from a frozen image encoder to a language model, and detectors queried by text, with what each of nine methods trains and what it keeps frozen."
tags: ["deep-learning", "survey"]
domain: representation-learning
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites:
  - transformer
  - attention-mechanism
  - self-supervised-learning
  - knowledge-distillation
failureModes: []
sources:
  primary: radford2021-clip
  references:
    - zhai2023-siglip
    - tschannen2025-siglip2
    - li2022-blip
    - li2023-blip2
    - alayrac2022-flamingo
    - liu2023-llava
    - minderer2022-owlvit
    - liu2024-grounding-dino
  notes: |
    Survey of nine vision-language methods, drafted from the verified research notes of the
    eight papers after CLIP and, for CLIP, from the published clip page. Each statement about
    a method is that method's own paper's; cross-method statements are attributed to the
    paper that makes them.
---

# Definition

A vision-language model couples an image encoder to text. The nine surveyed methods realise the coupling in three ways. Dual-encoder models ([CLIP](/atlas/clip), [SigLIP](/atlas/siglip), [SigLIP 2](/atlas/siglip-2)) train an image tower and a text tower into one embedding space in which paired image and text are compared. Text-generating models ([BLIP](/atlas/blip), [BLIP-2](/atlas/blip-2), [Flamingo](/atlas/flamingo), [LLaVA](/atlas/llava)) produce text conditioned on an image and differ in which parts of the image encoder and the language model are trained. Open-vocabulary detectors ([OWL-ViT](/atlas/owl-vit), [Grounding DINO](/atlas/grounding-dino)) replace the fixed classification layer of a detector by embeddings of free-text queries.

Training data are image-text pairs, interleaved web pages or, for the two detectors, detection data in addition (Grounding DINO also grounding and caption data). CLIP trains on 400 million (image, text) pairs with no per-image class label at any point. Each paper uses its own notation; no unified convention is imposed, and each equation below is labelled with the paper whose convention it follows.

# Decision table

| Method | Components | Frozen / trained | Training objective | Training data | Output |
|---|---|---|---|---|---|
| [CLIP](/atlas/clip) | image encoder (modified ResNet or ViT) and Transformer text encoder; no cross-modal fusion | both towers trained | symmetric contrastive cross-entropy over in-batch pairings | 400 million (image, text) pairs scraped from the internet | image and text embeddings; zero-shot classifier built from class-name strings |
| [SigLIP](/atlas/siglip) | ViT image tower, Transformer text tower | both trained (SigLIP) or locked image tower with precomputed embeddings (SigLiT) | independent pairwise sigmoid loss with learnable temperature and bias | WebLI; multilingual variant on 100 languages | image and text embeddings for zero-shot transfer and retrieval |
| [SigLIP 2](/atlas/siglip-2) | SigLIP architecture; MAP pooling head; decoder used during pretraining only | both towers trained; decoder not released | SigLIP loss plus decoder loss, self-distillation and masked prediction | WebLI, 10 billion images and 12 billion alt-texts in 109 languages | released checkpoints at four sizes; NaFlex variable-resolution variant |
| [BLIP](/atlas/blip) | ViT image encoder and BERT-style text transformer used as unimodal encoder, image-grounded encoder or image-grounded decoder | all trained | image-text contrastive, image-text matching and language-modeling losses | web pairs plus COCO and Visual Genome, bootstrapped by a captioner and a filter (CapFilt) | retrieval scores, captions, VQA answers |
| [BLIP-2](/atlas/blip-2) | frozen image encoder, Q-Former, frozen LLM | Q-Former only (image encoder also finetuned for retrieval) | stage 1: contrastive, image-grounded generation and matching; stage 2: language modeling on the LLM | 129M images with CapFilt captions | generated text; image-text similarity from stage 1 |
| [Flamingo](/atlas/flamingo) | frozen NFNet-F6, Perceiver Resampler, gated cross-attention blocks inside a frozen Chinchilla LM | Resampler and gated blocks | autoregressive text likelihood given interleaved images | interleaved web pages (M3W), ALIGN and LTIP image-text pairs, video-text pairs (VTP) | free-form text from few-shot prompts |
| [LLaVA](/atlas/llava) | frozen CLIP ViT-L/14, linear projection, Vicuna LLM | stage 1: projection; stage 2: projection and LLM | autoregressive likelihood on assistant tokens | filtered CC3M captions; GPT-generated instruction data | free-form text answers about one image |
| [OWL-ViT](/atlas/owl-vit) | ViT with pooling removed, per-token box and class-embedding heads, text encoder; no decoder, no fusion | both encoders fine-tuned end-to-end | bipartite matching with focal sigmoid cross-entropy | contrastive pretraining on image-text pairs, then detection datasets | one box and per-query probability for every image token |
| [Grounding DINO](/atlas/grounding-dino) | Swin image backbone, BERT text backbone, feature enhancer, cross-modality decoder | trained | L1 and GIoU box losses; contrastive loss between objects and language tokens | detection, grounding and caption data | boxes with phrases from the input text |

# Mathematical Description

## Dual encoders and the softmax loss

An image encoder $f_I$ and a text encoder $f_T$ map into a shared space compared by cosine similarity. CLIP projects each representation by one linear map and $\ell_2$-normalises it; no non-linear projection head is used. For a minibatch of $N$ pairs the model predicts which $N$ of the $N \times N$ pairings co-occurred. In CLIP's convention:

$$
\text{logits} = I_e T_e^{\top} \exp(t), \qquad L = \tfrac{1}{2}\left(L_{i} + L_{t}\right)
$$

$L_i$ and $L_t$ are cross-entropy along the two axes of the logit matrix. The temperature $t$ is learned, initialised to the equivalent of $\tau_0 = 0.07$, and clipped so that logits are never scaled by more than 100.

At inference the text encoder acts as a hypernetwork. A list of class-name strings yields the weights of a classifier with L2-normalised inputs and weights, no bias and temperature scaling. The template `A photo of a {label}.` instead of a bare class name improves ImageNet accuracy by 1.3%.

## Sigmoid loss

SigLIP, in its own notation, writes the softmax loss with $\mathbf{x}_i=f(I_i)/\|f(I_i)\|_2$, $\mathbf{y}_i=g(T_i)/\|g(T_i)\|_2$ and $t=\exp(t')$:

$$
-\frac{1}{2|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\left(\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_i\cdot\mathbf{y}_j}}+\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_j\cdot\mathbf{y}_i}}\right)
$$

The sigmoid loss treats every pair in the batch as an independent binary classification, with $z_{ij}=1$ for matching pairs and $-1$ otherwise:

$$
-\frac{1}{|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\sum_{j=1}^{|\mathcal{B}|}\log\frac{1}{1+e^{z_{ij}\,(-t\,\mathbf{x}_i\cdot\mathbf{y}_j+b)}}
$$

A learnable bias $b$ accompanies the temperature; $t'$ and $b$ are initialised to $\log 10$ and $-10$. The equation above is the paper's printed form; Algorithm 1 uses the opposite sign of $b$, `logits = dot(zimg, ztxt.T) * t + b`. No global normalisation is needed, so the loss can be computed in chunks across devices, reducing the pairwise-similarity memory from $|\mathcal{B}|^2$ to $b^2$ for per-device batch size $b$.

The SigLIP paper states that the sigmoid loss performs significantly better than softmax when the batch size is smaller than 16 k and that the gap closes as the batch grows. The 16 k threshold comes from the SigLiT setting (locked precomputed image embeddings); in the from-scratch comparison against a softmax CLIP baseline on WebLI, SigLIP is ahead below 32 k.

SigLIP 2 keeps the SigLIP architecture and sigmoid loss and adds three ingredients in a staged recipe. A transformer decoder with cross-attention on the un-pooled vision features is trained on captioning, referring-expression prediction and grounded captioning, with its loss added to the SigLIP loss at equal weight. Self-distillation and masked prediction are added for the last 20% of training; masked prediction replaces 50% of embedded patches with mask tokens. For the smallest models a final stage selects 32k batches from a super-batch by active data curation, and trains with the sigmoid loss only.

## Generative objectives

BLIP pre-trains one model with three objectives, one per functionality: image-text contrastive loss with a momentum encoder, image-text matching with hard-negative mining, and an autoregressive language-modeling loss with label smoothing 0.1. The paper describes no equations. CapFilt finetunes a captioner and a filter from the same pre-trained model; the captioner generates one synthetic caption per web image by nucleus sampling with threshold $p=0.9$, and the filter discards texts that the matching head predicts as unmatched.

Flamingo factorises the text likelihood given interleaved visual inputs as, in its own notation,

$$
p(y | x) = \prod_{l=1}^{L} p(y_l | y_{<l}, x_{\le l})
$$

where $x_{\le l}$ is the set of images and videos preceding token $y_l$. LLaVA trains the standard autoregressive likelihood over the answer tokens only. SigLIP 2 and BLIP-2 add generative losses to contrastive stages: BLIP-2 stage 1 uses image-grounded text generation beside contrastive and matching losses, and stage 2 uses a language-modeling loss for decoder LLMs and a prefix language-modeling loss for encoder-decoder LLMs.

## Bridging a frozen image encoder to a language model

LLaVA projects grid features $\mathbf{Z}_\texttt{v} = g(\mathbf{X}_\texttt{v})$ of the frozen CLIP ViT-L/14 into the word-embedding space of the LLM by one trainable matrix, in LLaVA's convention:

$$
\mathbf{H}_\texttt{v} = \mathbf{W}\cdot\mathbf{Z}_\texttt{v}
$$

Stage 1 trains $\mathbf{W}$ alone on 595K filtered caption pairs; stage 2 trains $\mathbf{W}$ and the LLM on 158K generated instruction samples. The LLaVA paper names the gated cross-attention of Flamingo and the Q-Former of BLIP-2 as richer connectors left to future work.

BLIP-2 inserts a Q-Former of 188M parameters between a frozen image encoder and a frozen LLM. It holds 32 learnable queries of dimension 768 that self-attend and cross-attend to the frozen image features. A fully-connected layer projects the query outputs to the LLM embedding dimension, and the projected queries are prepended to the LLM input as soft visual prompts. The BLIP-2 paper observes that without stage 1 the Q-Former is similar to the Perceiver Resampler in Flamingo.

Flamingo maps a variable number of visual features to 64 visual tokens with a Perceiver Resampler, then inserts gated cross-attention and feed-forward blocks between frozen language-model blocks. Each gate is $\tanh(\alpha)$ with $\alpha$ a learned scalar per layer initialised to 0, so the model equals the original language model at initialisation:

`y = y + tanh(alpha_xattn) * attention(q=y, kv=x)`

Image-causal masking restricts each text token to the visual tokens of the single image that most recently preceded it.

## Open-vocabulary detection

OWL-ViT removes the final token pooling and projection of a ViT, projects every output token to a class embedding, predicts a box for every token with a small MLP, and replaces the fixed classification weights by text-query embeddings. Queries are encoded independently of the image, so a query embedding can also be image-derived. The paper states that its setup is simplified relative to DETR in that it uses no decoder. Training uses DETR's bipartite matching loss with focal sigmoid cross-entropy and per-image positive, negative and pseudo-negative queries.

Grounding DINO fuses language in the neck, query initialisation and head of a DETR-family detector. Language-guided query selection picks the $N_q$ image tokens most similar to any text token, in the paper's notation:

$$
I_{N_q} = \text{Top}_{N_q}\left( \text{Max}^{(-1)}\left( X_I X_T^{\top} \right) \right)
$$

with image features $X_I$, text features $X_T$ and the maximum taken over the last dimension. Each decoder layer adds a text cross-attention layer to the DINO decoder layer. Attention masks block attention between unrelated category names in a concatenated prompt. Classification is a contrastive loss between predicted objects and language tokens.

# Numerical Concerns

- **Temperature and bias initialisation.** CLIP clips the learned temperature so logits are scaled by at most 100, which was found necessary to prevent training instability. SigLIP initialises $t'=\log 10$ and $b=-10$; with $b=0$ and $t'=\log 1$ the ImageNet zero-shot score drops to 53.7 against 63.0 in the paper's ablation.
- **Optimiser stability.** SigLIP lowers the Adam and AdaFactor $\beta_2$ to 0.95 for large-batch stability. That paper reports that, in the SigLiT setting, performance saturates around 32 k for both losses; for SigLIP the sigmoid loss peaks at 32 k and the softmax loss at 98 k.
- **Gate initialisation.** Flamingo reports that training without the zero-initialised tanh gating was unstable.
- **Precision.** BLIP-2 converts the frozen image encoder and LLM to FP16 (BFloat16 for FlanT5) with no performance degradation compared with 32-bit models. SigLIP and SigLIP 2 state no precision settings.
- **Learning-rate ratio.** OWL-ViT fine-tunes the text encoder with a learning rate 100x lower than the image encoder, and reports that freezing it yields poor results.
- **Resolution.** SigLIP 2 interpolates its NaFlex variant between training resolutions but reports that it does not extrapolate well.
- **Query count.** Grounding DINO uses $N_q = 900$ queries and a maximum of 256 text tokens; 1200 and 1500 queries give marginal changes.
- **Shared parameters in CapFilt.** When BLIP's captioner and filter share parameters, the noise ratio is 8% against 25% for decoupled finetuning; the paper attributes the drop to confirmation bias.

# Where it appears

- [clip](/atlas/clip): the dual-encoder softmax contrastive formulation and the zero-shot classifier built from text.
- [siglip](/atlas/siglip): the same dual-encoder recipe with the pairwise sigmoid loss, learnable bias and chunked computation.
- [siglip-2](/atlas/siglip-2): the sigmoid dual encoder extended by decoder, self-distillation and masked-prediction losses.
- [blip](/atlas/blip): a mixture of encoder-decoder functionalities with contrastive, matching and language-modeling losses, and CapFilt data bootstrapping.
- [blip-2](/atlas/blip-2): the Q-Former bridge between a frozen image encoder and a frozen LLM.
- [flamingo](/atlas/flamingo): the Perceiver Resampler and gated cross-attention bridge into a frozen language model, with an interleaved-input likelihood.
- [llava](/atlas/llava): the single linear projection bridge and instruction tuning on GPT-generated data.
- [owl-vit](/atlas/owl-vit): detection by matching per-token embeddings with text-query embeddings; image tower from [vit](/atlas/vit), matching loss from [detr](/atlas/detr).
- [grounding-dino](/atlas/grounding-dino): detection with language fused into a DETR-family detector.

Prerequisite concepts: [transformer](/atlas/transformer), [attention-mechanism](/atlas/attention-mechanism), [self-supervised-learning](/atlas/self-supervised-learning) and [knowledge-distillation](/atlas/knowledge-distillation). The BLIP paper interprets CapFilt as a way to perform knowledge distillation in vision-language pre-training, and SigLIP 2 describes its small-model stage as implicit distillation via active data curation.

# References

1. Radford, A., Kim, J. W., Hallacy, C., et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/pdf/2103.00020)
2. Zhai, X., Mustafa, B., Kolesnikov, A., & Beyer, L. *Sigmoid Loss for Language Image Pre-Training.* ICCV, 2023. [arXiv 2303.15343](https://arxiv.org/pdf/2303.15343)
3. Tschannen, M., Gritsenko, A. A., Wang, X., et al. *SigLIP 2: Multilingual Vision-Language Encoders with Improved Semantic Understanding, Localization, and Dense Features.* arXiv preprint, 2025. [arXiv 2502.14786](https://arxiv.org/pdf/2502.14786)
4. Li, J., Li, D., Xiong, C., & Hoi, S. C. H. *BLIP: Bootstrapping Language-Image Pre-training for Unified Vision-Language Understanding and Generation.* ICML, 2022. [arXiv 2201.12086](https://proceedings.mlr.press/v162/li22n/li22n.pdf)
5. Li, J., Li, D., Savarese, S., & Hoi, S. C. H. *BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models.* ICML, 2023. [arXiv 2301.12597](https://proceedings.mlr.press/v202/li23q/li23q.pdf)
6. Alayrac, J., Donahue, J., Luc, P., et al. *Flamingo: A Visual Language Model for Few-Shot Learning.* NeurIPS, 2022. [arXiv 2204.14198](https://arxiv.org/pdf/2204.14198)
7. Liu, H., Li, C., Wu, Q., & Lee, Y. J. *Visual Instruction Tuning.* NeurIPS, 2023. [arXiv 2304.08485](https://arxiv.org/pdf/2304.08485)
8. Minderer, M., Gritsenko, A. A., Stone, A., et al. *Simple Open-Vocabulary Object Detection with Vision Transformers.* ECCV, 2022. [arXiv 2205.06230](https://arxiv.org/pdf/2205.06230)
9. Liu, S., Zeng, Z., Ren, T., et al. *Grounding DINO: Marrying DINO with Grounded Pre-training for Open-Set Object Detection.* ECCV, 2024. [arXiv 2303.05499](https://arxiv.org/pdf/2303.05499)
