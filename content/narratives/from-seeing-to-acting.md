---
title: From Seeing to Acting
summary: 'Some robot policies start from the stack that image-text pretraining built and others do not; vision-language-action models differ in action representation, backbone, action horizon and training data.'
tagline: 'Image-text encoders, bridges to language models, and the robot policies that do or do not build on them.'
tags:
  - vision-language
  - robot-learning
  - foundation-models
date: '2026-12-21'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: encoders
    label: Image encoders
  - id: bridges
    label: Bridges to language models
  - id: policies
    label: Policies without a VLM
  - id: vla
    label: Language-model policies
nodes:
  - id: vit
    page: vit
    area: encoders
    role: milestone
    takeaway: A pure transformer encoder over fixed-size image patches; later image encoders in this story take the same patch tokens as input.
    remark: Learned 1D positional encodings were enough in the paper's ablation, with no measurable benefit from 2D-aware or relative variants at patch level.
  - id: clip
    page: clip
    area: encoders
    role: milestone
    takeaway: 'Contrastive pretraining on 400M web (image, text) pairs with two towers in one embedding space; a text encoder generates classifier weights from class descriptions, so transfer becomes a text-authoring task.'
    remark: 'Prompt wording is a tunable component of the model, not a presentation detail.'
  - id: dinov2
    page: dinov2
    area: encoders
    role: milestone
    takeaway: 'A self-supervised ViT trained on 142M curated images that yields features usable frozen via kNN or linear probes, with no text supervision.'
    remark: 'Against CLIP: the two converge on image-level benchmarks, DINOv2 leads on dense and retrieval tasks, and only CLIP offers text-conditioned inference.'
  - id: siglip
    page: siglip
    area: encoders
    role: milestone
    takeaway: Keeps CLIP's dual-encoder recipe and replaces the batch-wide softmax with an independent per-pair sigmoid loss.
    remark: Sigmoid is better below 16k batch size and softmax catches up at large batch (read from plots). OpenVLA later uses SigLIP as one of its two image encoders.
  - id: blip
    page: blip
    area: bridges
    role: milestone
    takeaway: 'One mixture-of-encoder-decoder transformer trained with contrastive, matching and language-modeling losses, plus CapFilt, which bootstraps noisy web alt-text with a captioner and a filter.'
    remark: Its image encoder is a ViT initialised from ImageNet weights.
  - id: flamingo
    page: flamingo
    area: bridges
    role: milestone
    takeaway: 'Bridges a frozen vision encoder and a frozen Chinchilla language model with a Perceiver Resampler and tanh-gated cross-attention, so the language model''s text capability is preserved at initialisation.'
    remark: 'In its ablation, removing the interleaved web-page data drops the overall score from 70.7 to 53.4 (Table 3); the data mixture is part of the method.'
  - id: blip-2
    page: blip-2
    area: bridges
    role: milestone
    takeaway: 'Keeps both the image encoder and the LLM frozen in pre-training and trains only a 188M-parameter Q-Former between them, in a representation stage and then a generative stage; task fine-tuning also updates the image encoder.'
    remark: 'Stronger frozen encoders and larger LLMs improve results, so the encoder slot is swappable.'
  - id: llava
    page: llava
    area: bridges
    role: milestone
    takeaway: 'A frozen CLIP ViT-L/14, one trainable linear projection and a Vicuna LLM, tuned on instruction data written by text-only GPT-4 from captions and boxes.'
    remark: The paper's own comparison with BLIP-2 covers only a 24-image benchmark and two qualitative examples.
  - id: rt-1
    page: rt-1
    area: policies
    role: milestone
    takeaway: 'A language-conditioned manipulation policy trained from demonstrations: FiLM-conditioned EfficientNet-B3 and TokenLearner feed an 8-layer decoder-only Transformer that emits 256-bin action tokens.'
    remark: 'It is not initialised from a vision-language model; RT-2 later inherits its action tokenisation, robot data and evaluation protocol, not its network.'
  - id: palm-e
    page: palm-e
    area: vla
    role: milestone
    takeaway: 'Encodes images, scene representations and robot state into the embedding space of a pretrained PaLM and interleaves them with text; its output is text, an answer or a plan executed by a separate low-level policy.'
    remark: Its mobile-manipulation experiments use RT-1 as the low-level policy; PaLM-E-12B later serves as a backbone for RT-2.
  - id: rt-2
    page: rt-2
    area: vla
    role: milestone
    takeaway: 'Writes robot actions as text tokens (eight integers, 256 bins per dimension) so a web-pretrained vision-language model is co-fine-tuned on robot and web data with no new parameters.'
    remark: 'The RT-2 paper introduces the term vision-language-action model; success rates on seen tasks are similar to RT-1''s, and the gain is on unseen generalisation.'
  - id: diffusion-policy
    page: diffusion-policy
    area: policies
    role: milestone
    takeaway: 'Represents a visuomotor policy as conditional denoising diffusion over a sequence of future actions, executed in receding-horizon fashion, with a ResNet-18 encoder trained end to end.'
    remark: The visual representation is extracted once regardless of the number of denoising iterations.
  - id: octo
    page: octo
    area: policies
    role: milestone
    takeaway: 'A transformer over language, goal-image and observation tokens with a small conditional-diffusion head, pretrained on 800k Open X-Embodiment trajectories and fine-tuned to new observation and action spaces.'
    remark: 'It is not initialised from a vision-language model; its diffusion head reuses conditional denoising of action chunks, not Chi''s CNN or transformer denoiser.'
  - id: openvla
    page: openvla
    area: vla
    role: milestone
    takeaway: 'An open 7B model: Prismatic-7B with fused SigLIP and DinoV2 encoders, an MLP projector and Llama 2, fine-tuned to emit 7-dimensional actions as 256-bin tokens with quantile bin edges.'
    remark: 'DinoV2 helps in the Bridge-only ablation; the paper notes it helps generalisation ''in only some cases''.'
  - id: pi0
    page: pi0
    area: vla
    role: milestone
    takeaway: 'A PaliGemma 3B backbone plus a roughly 300M-parameter action expert that generates 50-step action chunks by conditional flow matching, integrated with 10 Euler steps.'
    remark: The paper gives per-task scores only in figures, and its comparisons are on its own tasks.
  - id: q1
    question: 'If the vision-language backbone is shared, how much of a policy''s behaviour is set by its action representation rather than by what is pretrained?'
    area: vla
    role: question
edges:
  - from: vit
    to: clip
    type: evolution
    label: image encoder
  - from: vit
    to: blip
    type: evolution
    label: ViT image encoder
  - from: vit
    to: palm-e
    type: bridge
    label: ViT-4B/22B encoder
  - from: clip
    to: siglip
    type: contrast
    label: only the loss differs
  - from: clip
    to: dinov2
    type: contrast
    label: text vs image-only
  - from: clip
    to: flamingo
    type: bridge
    label: contrastive loss
  - from: clip
    to: blip-2
    type: bridge
    label: frozen encoder slot
  - from: clip
    to: llava
    type: bridge
    label: frozen CLIP ViT-L/14
  - from: blip
    to: blip-2
    type: evolution
    label: data and objectives
  - from: flamingo
    to: blip-2
    type: contrast
    label: resampler vs Q-Former
  - from: blip-2
    to: llava
    type: contrast
    label: Q-Former vs linear
  - from: palm-e
    to: rt-2
    type: evolution
    label: PaLM-E-12B backbone
  - from: rt-1
    to: rt-2
    type: evolution
    label: 'action tokens, data'
  - from: rt-2
    to: openvla
    type: evolution
    label: 'tokens, open backbone'
  - from: siglip
    to: openvla
    type: bridge
    label: SigLIP encoder
  - from: dinov2
    to: openvla
    type: bridge
    label: DINOv2 encoder
  - from: diffusion-policy
    to: octo
    type: evolution
    label: denoising head
  - from: rt-1
    to: octo
    type: contrast
    label: vs RT-1-X
  - from: diffusion-policy
    to: openvla
    type: contrast
    label: narrow vs diverse
  - from: octo
    to: openvla
    type: contrast
    label: 93M vs 7B
  - from: octo
    to: pi0
    type: contrast
    label: on pi0's own tasks
  - from: openvla
    to: pi0
    type: contrast
    label: tokens vs flow
  - from: pi0
    to: q1
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      vit:
        - 0
        - 0
      clip:
        - 1.15
        - 0
      dinov2:
        - 2.3
        - 0
      siglip:
        - 3.46
        - 0
      blip:
        - 2.16
        - 1
      flamingo:
        - 3.17
        - 1
      blip-2:
        - 4.18
        - 1
      llava:
        - 5.18
        - 1
      rt-1:
        - 3.6
        - 2
      diffusion-policy:
        - 4.75
        - 2
      octo:
        - 6.91
        - 2
      palm-e:
        - 4.32
        - 3
      rt-2:
        - 5.47
        - 3
      openvla:
        - 6.62
        - 3
      pi0:
        - 7.78
        - 3
      q1:
        - 8.93
        - 3
  - id: action-representation
    title: Action representation
    coords:
      rt-1:
        - 3.6
        - 0
      rt-2:
        - 5.47
        - 0
      openvla:
        - 6.62
        - 0
      diffusion-policy:
        - 4.75
        - 1
      octo:
        - 6.91
        - 1
      pi0:
        - 7.78
        - 2
      palm-e:
        - 4.32
        - 3
      q1:
        - 8.93
        - 2
  - id: what-is-reused
    title: What is reused
    coords:
      vit:
        - 0
        - 0
      clip:
        - 1.15
        - 0
      dinov2:
        - 2.3
        - 0
      siglip:
        - 3.46
        - 0
      flamingo:
        - 3.17
        - 1
      blip-2:
        - 4.18
        - 1
      llava:
        - 5.18
        - 1
      palm-e:
        - 4.32
        - 3
      rt-2:
        - 5.47
        - 3
      openvla:
        - 6.62
        - 3
      pi0:
        - 7.78
        - 3
steps:
  - title: Patches and captions
    anchor: patches-and-captions
    claim: 'ViT fixed the image-as-patches input; CLIP trained such encoders, alongside modified ResNets, with text as the only label, and DINOv2 reached comparable image-level results without text, so the encoder became a reusable part.'
    focus:
      - vit
      - clip
      - dinov2
  - title: 'One encoder, a different loss'
    anchor: one-encoder-a-different-loss
    claim: SigLIP keeps CLIP's dual-encoder recipe and replaces the softmax contrastive loss with a pairwise sigmoid loss; OpenVLA later takes its visual features from SigLIP and DINOv2.
    focus:
      - clip
      - siglip
  - title: Bridging to language models
    anchor: bridging-to-language-models
    claim: 'Flamingo, BLIP-2 and LLaVA each keep a pretrained image encoder frozen in pre-training and connect it to a language model through a trained bridge: a Perceiver Resampler with gated cross-attention, a Q-Former, or a linear projection.'
    focus:
      - blip
      - flamingo
      - blip-2
      - llava
  - title: Actions as tokens
    anchor: actions-as-tokens
    claim: 'RT-1 trained a transformer from demonstrations, PaLM-E fed robot state into an LLM and answered with plans, and RT-2 writes actions as text tokens, so a web-pretrained vision-language model emits them with no new parameters.'
    focus:
      - rt-1
      - palm-e
      - rt-2
  - title: Denoising and open stacks
    anchor: denoising-and-open-stacks
    claim: 'Diffusion Policy represents a policy as denoising over action sequences; Octo reused that idea as a head on a transformer trained on robot data only, while OpenVLA rebuilt RT-2''s actions-as-tokens recipe, without web co-fine-tuning, on SigLIP and DINOv2.'
    focus:
      - diffusion-policy
      - octo
      - openvla
      - siglip
      - dinov2
  - title: Flow matching and what remains open
    anchor: flow-matching-and-what-remains-open
    claim: 'pi0 is initialised from a pretrained VLM and adds an action expert that generates chunks by flow matching; its baselines also differ in backbone, size and training steps, so its comparisons do not isolate the action representation.'
    focus:
      - pi0
      - openvla
      - octo
      - q1
---

## Patches and captions

[ViT](/atlas/vit) fixes the input that the rest of this story reuses. It reshapes an image into non-overlapping $P \times P$ patches, projects each into a token, and runs a standard transformer encoder over the sequence, with no convolutional layers in the body. CLIP's ViT image encoders use the same patch tokenisation (its other encoders are modified ResNets), so the token pipeline is shared before any language enters.

[CLIP](/atlas/clip) supplies the training signal. It trains an image encoder and a text encoder on 400 million (image, text) pairs scraped from the internet, with no per-image class label at any point. The two encoders interact only through a dot product in a shared embedding space. At test time the text encoder works as a hypernetwork: a list of class-name strings yields the weights of a zero-shot linear classifier. Transfer to a new dataset becomes a text-authoring task, and the wording is part of the model, since the template "A photo of a {label}." in place of a bare class name improves ImageNet accuracy by 1.3%.

[DINOv2](/atlas/dinov2) takes the opposite position on supervision: no text, only self-distillation on LVD-142M, a curated image set assembled without human annotation. In the DINOv2 paper's Table 4, the frozen ViT-g/14 reaches 86.5% ImageNet linear accuracy and 83.5% kNN, against 86.4% and 83.5% for EVA-CLIP ViT-g/14. An image encoder is a reusable part with or without text. Both kinds still emit embeddings and nothing else: DINOv2 does not support text-driven zero-shot inference, and CLIP's classifier can only choose among a supplied list of text candidates. Generating text needs a language model.

## One encoder, a different loss

[SigLIP](/atlas/siglip) keeps the recipe of CLIP and changes only the loss. The softmax contrastive loss normalises similarities across the whole batch; SigLIP instead treats every image-text pair in the batch as one binary classification, with matching pairs positive and all other pairs negative, and adds a learnable bias next to the learnable temperature. Removing the batch-wide normalisation permits a chunked multi-device implementation without all-gathers.

The effect depends on batch size. The SigLIP paper reports that sigmoid performs significantly better than softmax below a batch size of 16k, and that the gap closes as the batch grows. In an appendix run with SigLIP Base and 9B examples seen, softmax leads at the largest batches: 73.2 at 98k against 73.0 for sigmoid.

The encoder itself carries over. The released SigLIP image towers are ViTs, and [OpenVLA](/atlas/openvla), a robot policy covered below, passes each image through a pretrained SigLIP encoder alongside DINOv2 and concatenates the patch features channel-wise. SigLIP still ends at embeddings, so the bridge to a language model remains the open problem.

## Bridging to language models

The [vision-language models](/atlas/vision-language-models) survey sorts the text-generating methods by what they freeze. [BLIP](/atlas/blip) freezes nothing: a ViT initialised from ImageNet weights and a BERT-style text transformer that works as a unimodal encoder, an image-grounded encoder or an image-grounded decoder. Its data method, CapFilt, has a captioner produce one synthetic caption per web image, and a filter discards every text that its matching head predicts as unmatched.

[Flamingo](/atlas/flamingo) freezes both sides in pre-training; its task fine-tuning unfreezes the vision backbone and keeps the language model frozen. A frozen NFNet-F6 vision encoder, pretrained with CLIP's contrastive loss, and a frozen Chinchilla language model are joined by a Perceiver Resampler, which maps a variable number of visual features to 64 visual tokens, and by gated cross-attention layers. Each gate is $\tanh(\alpha)$ with $\alpha$ initialised to 0, so the model equals the original language model at initialisation. In its ablation, removing the interleaved web-page data lowers the overall score from 70.7 to 53.4.

[BLIP-2](/atlas/blip-2) also freezes the image encoder and the LLM in pre-training (task fine-tuning updates the image encoder, not the LLM), and trains a Q-Former of 188M parameters: 32 learnable queries of dimension 768 that cross-attend to the image features. One fully-connected layer projects the queries, which are prepended to the LLM input as soft visual prompts. The paper reports that stronger frozen encoders and larger LLMs improve results.

[LLaVA](/atlas/llava) reduces the bridge to one linear projection between a frozen CLIP ViT-L/14 and a Vicuna LLM. Stage 1 trains only the projection; stage 2 trains the projection and the LLM. Its 158K instruction samples are written by GPT-4 or ChatGPT from COCO captions and bounding boxes, and the text-only GPT model that writes them never sees the image. All four models answer in text, and none outputs an action.

## Actions as tokens

[RT-1](/atlas/rt-1) is the starting point for actions. It is a transformer policy trained from about 130k demonstrations, and it does not start from a vision-language model. An ImageNet-pretrained EfficientNet-B3 conditioned on the instruction through FiLM layers yields 81 tokens per image, TokenLearner reduces them to 8, and an 8-layer decoder-only Transformer outputs actions, each of 11 dimensions discretised into 256 bins. In the RT-1 paper's ablation, a continuous Gaussian head loses 29 points on seen instructions; the authors explain that per-dimension discretisation can represent multi-modal distributions where a Gaussian captures only a single mode.

[PaLM-E](/atlas/palm-e) keeps actions out of the model. Observations are encoded by a ViT, a state MLP or an object-centric encoder into vectors in the embedding space of a pretrained PaLM and interleaved with text tokens. The output is text, a plan of skills executed by a separate low-level policy, which is RT-1 in its mobile-manipulation experiments.

[RT-2](/atlas/rt-2) writes the action as text. Following RT-1, each continuous dimension is discretised into 256 bins, so an action is eight integers. PaLI-X has a token for each integer; PaLM-E does not, so the 256 least frequently used tokens are overwritten. A pretrained model, PaLI-X or PaLM-E 12B, is co-fine-tuned on robot and web data with no new parameters. The [vision-language-action](/atlas/vision-language-action-models) term is introduced by the RT-2 paper for such a model. The paper reports 91 and 93 on seen tasks for its two instantiations against 92 for RT-1, which it calls similar, and an unseen-generalisation average of 62 against 32 for RT-1 (Table 4). The 55B model runs at 1-3 Hz from a cloud service, and its action is a token string, not a chunk.

## Denoising and open stacks

[Diffusion Policy](/atlas/diffusion-policy) represents the policy as denoising; its paper sets it against explicit policies, which it calls prone to mode collapse, and implicit policies that need negative samples. A conditional network is applied $K$ times to Gaussian noise to produce a sequence of $T_p$ future actions, of which $T_a$ are executed before the policy re-plans. Observations condition the network and are not part of the denoised variable, so the visual representation is extracted once regardless of the number of denoising iterations. The encoder is a ResNet-18 without pretraining, trained end to end; in its real-world Push-T table a pretrained ImageNet encoder reaches 0.15 success against 0.95 for the end-to-end encoder.

[Octo](/atlas/octo) reuses denoising as a head on a transformer backbone. It is pretrained on 800k trajectories from 25 Open X-Embodiment datasets, is not initialised from a vision-language model, and encodes language with a pretrained t5-base. One backbone forward pass serves each action chunk, and 20 denoising steps run inside a 3-layer MLP head.

OpenVLA rebuilds RT-2's actions-as-tokens recipe on open parts, without web co-fine-tuning. Prismatic-7B combines SigLIP and DinoV2 encoders, a 2-layer MLP projector and Llama 2 7B, and is fine-tuned on 970k trajectories curated from Open X-Embodiment. Its 256 bins span the 1st to 99th quantile of each dimension, so outliers do not reduce resolution.

The comparisons among these policies come from OpenVLA's paper and rest on its own protocols. On BridgeData V2 zero-shot over 17 tasks, Octo scores 20.0 ± 2.6% against 70.6 ± 3.2% for OpenVLA, while in its Franka fine-tuning study, where Diffusion Policy is trained from scratch on 10-150 demonstrations, Diffusion Policy scores 90.0% against 70.0% in distribution on the narrow task "Put Carrot in Bowl", although the Franka-Tabletop averages favour OpenVLA, 67.2 ± 4.0% against 48.5 ± 4.9%. The π0 paper states that OpenVLA does not support action chunking or high-frequency control, which the next design addresses.

## Flow matching and what remains open

[π0](/atlas/pi0) is initialised from a pretrained vision-language model, the 3B PaliGemma, and adds an action expert of about 300M parameters initialised from scratch. Images and language go to the VLM weights, state and noisy actions go to the expert, and the two weight sets interact only through self-attention. The expert generates a chunk of $H = 50$ actions by conditional flow matching: inference integrates from noise to data with 10 forward Euler steps.

The comparison evidence is the π0 paper's, on its own robots and tasks. It reports that π0 attains "by far the best results" against OpenVLA and Octo, which were retrained on the same pre-training mixture for 160k and 320k steps, while the main π0 trained for 700k steps. The paper therefore adds a compute-parity π0 trained for 160k steps.

Across the policies above, the methods differ along four axes: action representation, backbone, action horizon and training data. Across papers, each change of action representation arrives together with a change in the others; the controlled tests are within single papers without a pretrained vision-language backbone: RT-1's continuous-head ablation and Octo's, where a discretised head scored 18% against 83% for the diffusion head (Octo-Small, WidowX). The one test of initialisation in the π0 paper, π0-small at 470M parameters without a VLM initialisation, is confounded by size. If the vision-language backbone is shared, how much of a policy's behaviour is set by its action representation rather than by what is pretrained?
