# Generative approaches: photo -> naive/kid-style marker drawing made of strokes

Research date: 2026-12-05. GitHub API access was blocked in this session, so repo licenses are taken from README pages fetched over the web or from search results. Anything I did not verify is listed under Gaps.

## Q1. Image-to-image restyling (photo -> "kid marker drawing" raster)

### Takeaway
Two kinds of option exist. Hosted instruction-edit models (OpenAI gpt-image-2.x, Google Gemini "Nano Banana", BFL FLUX.1 Kontext pro/max) cost about $0.02–0.15 per image and need no setup. Open-weight pipelines give more control: SDXL plus a ControlNet (lineart/scribble/HED) plus a crayon or kids-drawing LoRA. For commercial use, SDXL plus Apache-licensed ControlNets is the clean path. Most FLUX.1-dev LoRAs, and Kontext [dev], are non-commercial unless you buy a BFL license. No model reliably limits output to N marker colours, so the palette has to be enforced in post-processing (quantisation) or at stroke-extraction time.

### Cited Findings
**Commercial APIs**
- OpenAI's pricing page (Dec 2026) lists image models gpt-image-2.6-sunburst, gpt-image-2.6-flare, gpt-image-2.5-sunburst/flare and gpt-image-2. All are billed per token: image input $8.00/1M, image output $30.00/1M, cached input $2.00/1M, Batch at half price (input $4 / output $15). The page gives no flat per-image price and sends readers to a calculator in the image-generation guide — [OpenAI pricing](https://developers.openai.com/api/docs/pricing)
- gpt-image-1.5 (snapshot gpt-image-1.5-2025-12-16) was shut down on Dec 1, 2026, and its docs point to GPT-Image-2.6 Sunburst/Flare. It supported `v1/images/edits` (with inpainting) and Batch. Default rate limits ran from 20 images/min (Build tier) to 250 images/min (Grow tier) — [OpenAI model page](https://developers.openai.com/api/docs/models/gpt-image-1.5)
- Historical per-image estimates (third-party, calculated from token prices): gpt-image-1.5 at 1024² cost about $0.009 (low), $0.034 (medium) and $0.133 (high). gpt-image-1 cost $0.011, $0.042 and $0.167. Input images on edits are billed extra (about $0.035–0.067 per input image reported) — [pricepertoken](https://pricepertoken.com/gpt-image-pricing), [OpenAI community thread](https://community.openai.com/t/gpt-image-1-collected-pricing-information-and-why-responses-is-undocumented/1275254)
- Gemini 2.5 Flash Image ("Nano Banana") costs $30 per 1M output tokens at 1,290 tokens per image, which is $0.039 per image (about 1024²) — [Google Developers Blog](https://developers.googleblog.com/en/introducing-gemini-2-5-flash-image/). Batch is about $0.0195 per image (third-party). Nano Banana 2 / 2.1 are reportedly about $0.034–0.151 depending on resolution (secondhand blog). One source lists 2.5 Flash Image as retiring 2027-03-15 — [myarchitectai](https://www.myarchitectai.com/blog/nano-banana-api-pricing), [fourweekmba](https://fourweekmba.com/ai-google-halves-nano-banana-image-price-triples-input-price/)
- BFL FLUX.1 Kontext [pro] costs $0.04 per image and Kontext [max] $0.08 per image on BFL's own API (1 credit = $0.01). Some third-party gateways list pro at $0.08 — [BFL pricing](https://bfl.ai/pricing), [BFL help](https://help.bfl.ai/articles/7986977817-what-are-the-costs-associated-with-using-your-models), [Vercel AI Gateway](https://vercel.com/ai-gateway/models/bfl/flux-kontext-pro)
- FLUX.1 Kontext [dev] is open weights under the FLUX.1 Non-Commercial License. Commercial use requires BFL's self-serve license, and the license requires content filters or manual review — [BFL announcement](https://bfl.ai/announcements/flux-1-kontext-dev), [BFL licensing](https://homepage.bfl.ai/pricing/licensing)

**Open-weight style LoRAs**
- `ostris/crayon_style_lora_sdxl` (SDXL) produces a crayon style, needs no trigger word and works at strength about 1.0 — [HF](https://huggingface.co/ostris/crayon_style_lora_sdxl)
- `Shakker-Labs/FLUX.1-dev-LoRA-Children-Simple-Sketch` uses the trigger "sketched style" at scale 0.8–1.5 (example uses 1.5). Its output is pastel, sketchy children's illustration. License: flux-1-dev-non-commercial — [HF](https://huggingface.co/Shakker-Labs/FLUX.1-dev-LoRA-Children-Simple-Sketch)
- Civitai "Children's Drawing" FLUX.1-dev LoRA (model 1175139) was trained on 19 children's crayon drawings and uses the trigger "drawing" — [Civitai](https://civitai.com/models/1175139)
- Other candidates: `lora-library/B-LoRA-crayon_drawing` (SDXL B-LoRA, card mostly empty), `Kvikontent/crayon-drawing-v1`, `renderartist/doodletoonflux` (trigger "d00dlet00n"; prompts mention crayon and alcohol-marker textures), `renderartist/coloringbookflux` (outline style, useful for clean contours), `mindlywork/KidsDrawing`, `ampp/rough-kids-illustrations` — [HF search results](https://huggingface.co/renderartist/doodletoonflux), [HF](https://huggingface.co/lora-library/B-LoRA-crayon_drawing), [HF](https://huggingface.co/renderartist/coloringbookflux)

**Structural control**
- `xinsir/controlnet-union-sdxl-1.0` is Apache-2.0. It supports 12 control types, including Canny, Lineart, AnimeLineart, Scribble, HED, Softedge and TEED, and works alongside other SDXL checkpoints and LoRAs. `xinsir/controlnet-scribble-sdxl-1.0` is also Apache-2.0 and is trained on HED-extracted edges from real or anime images with random thresholds, which makes it tolerant of rough, wobbly lines — [HF union](https://huggingface.co/xinsir/controlnet-union-sdxl-1.0), [HF scribble](https://huggingface.co/xinsir/controlnet-scribble-sdxl-1.0)
- "Informative Drawings" (Chan, Durand and Isola, CVPR 2022, `carolineec/informative-drawings`) is an unpaired photo-to-line-drawing model with geometry and semantic losses. It is useful as a clean line-extraction preprocessor. The code builds on pix2pixHD and CycleGAN — [arXiv 2203.12691](https://arxiv.org/abs/2203.12691), [GitHub](https://github.com/carolineec/informative-drawings)
- SketcherX (2024) fine-tunes Stable Diffusion to produce simplified, vector-friendly portrait images, then vectorises them into robot-executable strokes. This diffusion-restyle-then-vectorise design is the same as the pipeline proposed here — [arXiv 2409.15292](https://arxiv.org/html/2409.15292v1)

### Inferences
- For likeness, condition on structure (ControlNet lineart/HED/scribble on the photo at moderate strength, about 0.5–0.8) and apply style through a LoRA or prompt. Plain img2img at high denoise loses identity, and at low denoise it keeps photo texture. Instruction-edit APIs (Kontext, Nano Banana, gpt-image) keep identity well from one prompt ("redraw as a child's drawing with thick felt-tip markers, white paper, only N colours, flat, no shading"), but you cannot control stroke width or palette exactly.
- Palette: no model obeys "exactly 6 colours". Enforce it after generation with k-means or nearest-colour mapping to a fixed marker palette, or assign colours during stroke extraction.
- Commercial licensing: SDXL base (CreativeML Open RAIL++-M) with Apache-2.0 xinsir ControlNets is fine. FLUX.1-dev LoRAs need a BFL commercial license. Check each LoRA's own card.
- Cost and latency: hosted APIs cost about $0.02–0.15 per image and take a few seconds to tens of seconds. Self-hosted SDXL with ControlNet is GPU-bound, with no per-image fee.

### Gaps
- I could not get OpenAI per-image prices for gpt-image-2.x (the page sends you to a calculator), so per-image cost for current models is an estimate based on token rates.
- Licenses for IP-Adapter (tencent-ailab), InstructPix2Pix and ostris/crayon LoRA were not verified in this session. GitHub access was blocked.
- No source gave benchmark numbers on likeness (identity similarity) for kid-style restyling.

## Q2. Getting explicit strokes / stroke-native generators

### Takeaway
No off-the-shelf model takes "a specific photo" and outputs "long continuous fixed-width kid-marker strokes" both faithfully and fast. The options fall into three groups:
- Optimisation methods (CLIPasso, CLIPascene, DiffSketcher, VectorPD, PortraVec) are faithful to the photo but slow, and mostly non-commercial.
- Learned image-to-vector-sketch models (SwiftSketch, under a second) are fast, but trained on synthetic data.
- Unconditional or class-conditional QuickDraw models (sketch-rnn, SketchKnitter, ChiroDiff, StrokeFusion) produce plausible doodles but are not faithful to a specific photo.

LLM/VLM SVG generators (StarVector, OmniSVG) target icons and filled illustrations, not marker strokes.

### Cited Findings
**Image-conditioned stroke generation**
- CLIPasso (EPFL/TAU/Reichman) optimises Bézier strokes through the diffvg differentiable rasteriser against a CLIP-based semantic loss. The default is 16 strokes. It is slow on CPU, and diffvg is hard to compile (Docker recommended). License: CC BY-NC-SA 4.0 — [GitHub](https://github.com/yael-vinker/CLIPasso)
- CLIPascene extends this to whole scenes with controllable abstraction — [ar5iv 2202.05822](https://ar5iv.arxiv.org/html/2202.05822)
- SwiftSketch (arXiv 2502.08642, 2025) is a transformer-decoder diffusion model that denoises stroke control points conditioned on an image and produces a sketch in under a second. It is trained on a synthetic image-sketch dataset made with "ControlSketch", which is SDS optimisation plus a depth-aware ControlNet. Project page: swiftsketch.github.io. A code release was not confirmed — [arXiv](https://arxiv.org/abs/2502.08642)
- VectorPD (2024) turns face photos into SVG sketches with two optimisation rounds and a "crop-based shadow loss", and keeps identity even with few strokes. PortraVec (arXiv 2410.04182) draws portraits with Bézier strokes at semantic, structural and shading levels, with text-guided editing — [search summary / arXiv 2410.04182](https://arxiv.org/html/2410.04182)
- PatternPortrait (arXiv 2401.13001) makes abstract portrait drawings from photos, using a GNN that learns vector stroke representations — [arXiv](https://arxiv.org/html/2401.13001)
- DiffSketcher (NeurIPS 2023) generates vector sketches from text through latent-diffusion SDS and needs no sketch training data. Code is in ximinng's PyTorch-SVGRender family — [arXiv 2306.14685](https://arxiv.org/html/2306.14685v1)
- SketchAgent (arXiv 2411.17673, Vinker et al.) has an off-the-shelf LLM draw stroke by stroke through string actions. The repo requires an Anthropic API key (Claude backbone). The license is ambiguous: the page shows MIT, the badge says Apache 2.0. The README does not mention conditioning on a photo — [GitHub](https://github.com/yael-vinker/SketchAgent), [HF papers](https://huggingface.co/papers/2411.17673)
- Related 2024–2025 work: MROSS (region-based scene sketching, arXiv 2410.04072), CoProSketch (arXiv 2504.08259), Stroke2Sketch (training-free sketches guided by stroke attributes, arXiv 2510.16319) — [arXiv](https://arxiv.org/html/2410.04072v1), [arXiv](https://arxiv.org/html/2504.08259v1), [arXiv](https://arxiv.org/html/2510.16319v1)

**Sequence/stroke models trained on human doodles**
- sketch-rnn (Ha & Eck, arXiv 1704.03477) is an autoregressive VAE over pen-offset and pen-state sequences, trained on QuickDraw — [arXiv](https://arxiv.org/pdf/1704.03477)
- SketchKnitter (ICLR 2023 Spotlight, github.com/wangqiang9/SketchKnitter) applies diffusion to stroke-point positions and pen states, with an auxiliary RNN for recognisability. It beats SketchRNN and SketchODE in the authors' own QuickDraw table. A later paper (SDGraph) says its outputs have many scattered, disconnected strokes — [GitHub](https://www.github.com/wangqiang9/SketchKnitter), [SDGraph arXiv 2510.12192](https://arxiv.org/pdf/2510.12192)
- ChiroDiff (ICLR 2023) is non-autoregressive diffusion over continuous-time chirographic data (VMNIST, KanjiVG, QuickDraw) and outperforms SketchODE (Neural-ODE based) — [ar5iv 2304.03785](https://ar5iv.labs.arxiv.org/html/2304.03785)
- StrokeFusion (arXiv 2503.23752, 2025) encodes each stroke jointly with a UDF and runs latent diffusion over an unordered set of strokes — [arXiv](https://arxiv.org/pdf/2503.23752)

**LLM/VLM SVG generators**
- StarVector (CVPR 2025): `starvector/starvector-1b-im2svg` is Apache-2.0 on HF. It generates SVG code from images or text and is trained on SVG-Stack — [HF](https://huggingface.co/starvector/starvector-1b-im2svg), [CVPR paper](https://openaccess.thecvf.com/content/CVPR2025/papers/Rodriguez_StarVector_Generating_Scalable_Vector_Graphics_Code_from_Images_and_Text_CVPR_2025_paper.pdf)
- OmniSVG (arXiv 2504.06263) is built on Qwen2.5-VL with an SVG tokenizer and supports image-to-SVG with OmniSVG-3B. Code is Apache 2.0. The MMSVG dataset is CC BY-NC-SA 4.0 — [HF](https://huggingface.co/OmniSVG/OmniSVG), [arXiv](https://arxiv.org/html/2504.06263v2)

### Inferences
- The most practical stroke source is deterministic vectorisation (skeletonise, trace centrelines, fit polylines, take colour per stroke) applied to a generated image that is already clean and flat. Restyling first simplifies the image, so tracing becomes easier and more kid-like. SketcherX and SwiftSketch's training-data pipeline both validate this "diffusion then vectorise" pattern.
- CLIPasso-style optimisation can refine a stroke set against the restyled image. It is too slow for interactive use (minutes per image on GPU), and CLIPasso's NC license blocks commercial use.
- QuickDraw-trained models (sketch-rnn, SketchKnitter, ChiroDiff, StrokeFusion) are better suited to giving strokes a human, wobbly feel, for example by adding noise to the trajectory, than to staying faithful to a photo.
- StarVector and OmniSVG produce filled paths of icon or clip-art style, not fixed-width centreline strokes. Getting marker strokes from them would need post-processing.

### Gaps
- LLM4SVG (ximinng) and Chat2SVG: I fetched no primary sources this session, so their licenses and capabilities are unverified. Both are text-to-SVG oriented as far as I know.
- I found no "Photo-to-Sketch with shortcut cycle consistency" (Song et al., CVPR 2018) code license, and no SketchDreamer details.
- I found no source showing any model that outputs fixed-width, long continuous strokes faithful to an arbitrary photo with a palette constraint.
- SwiftSketch code and weights availability is unconfirmed.

## Q3. Human stroke datasets relevant to kids' drawings / marker scribbles

### Takeaway
No large, openly licensed dataset of children's drawings stored as pen strokes was confirmed. QuickDraw (adult doodles, 50M drawings, CC BY 4.0) is the standard stroke dataset. Meta's Amateur Drawings (178K raster images, MIT) is the main open children's/amateur figure-drawing source, but it has no stroke data.

### Cited Findings
- Quick, Draw!: 50M drawings in 345 categories (340 in some versions). Each drawing is a time-stamped sequence of pen strokes. The license is CC BY 4.0. The "simplified" ndjson files drop timing, are scaled to 256×256 and are RDP-simplified (epsilon 2.0) — [quickdraw-dataset README mirror](https://github.com/TigerDeng/quickdraw-dataset), [HF google/quickdraw](https://huggingface.co/datasets/google/quickdraw), [sketch-rnn paper](https://arxiv.org/pdf/1911.13211)
- Long, Fan, Huey, Chai & Frank (Nature Communications, Feb 2024): over 37K drawings, 48 categories, ages 2–10, collected at a kiosk in the San Jose Children's Discovery Museum. Drawings are stored as sequences of strokes parameterised by cubic Béziers. About 2K have part labels per stroke. The authors stated an intent to release the data; I did not confirm a public release — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10853520), [Stanford Accelerate Learning](https://acceleratelearning.stanford.edu/story/childrens-drawing-and-drawing-recognition-abilities-change-throughout-childhood), [Huey et al. preprint](https://par.nsf.gov//servlets/purl/10332531)
- Meta AnimatedDrawings "Amateur Drawings Dataset": over 178K amateur (largely child-like) figure drawings with bounding boxes, masks and joints. Annotations JSON is about 275 MB and images about 50 GB. Code, weights and dataset are MIT. The separate ChildlikeSHAPES dataset (arXiv 2504.08022) is CC BY 4.0 and covers semantic region parsing. Both are raster, not strokes — [GitHub](https://github.com/facebookresearch/AnimatedDrawings), [ChildlikeSHAPES arXiv](https://arxiv.org/pdf/2504.08022)
- KIHT-children: handwriting (not drawing) from 41 children recorded on a tablet. Research-only CLIC license, access by contact form — [IRISA](https://www-shadoc.irisa.fr/kiht-children-dataset/)

### Inferences
- To get a "kid stroke" feel, you can learn or tune stroke statistics (length, curvature, jitter, pen-lift frequency) from QuickDraw raw (with timing), then apply them to traced strokes. If the Long et al. kiosk data becomes available, it would be the ideal reference for child-specific motor statistics.

### Gaps
- No public stroke-level marker or scribble dataset was found.
- The release status and license of the Long et al. kiosk data are unconfirmed.

## Q4. Best practical combo: "user uploads photo -> faithful kid marker drawing as strokes"

### Takeaway
Recommended pipeline:
1. **Restyle.** Pick one of these:
   - Quality and zero setup: Gemini 2.5 Flash Image at about $0.039, or FLUX Kontext pro at $0.04.
   - Commercial open-source: SDXL + `xinsir/controlnet-union-sdxl-1.0` (lineart/HED) + a crayon/kids LoRA.
   - Prompt for flat marker fills, thick outlines and a white background.
2. **Quantise** to a fixed palette of 4–8 marker colours.
3. **Extract strokes deterministically:** outlines via skeleton or centreline tracing, and fills via hatching or scribble paths at a fixed width.
4. **Optionally** add QuickDraw-style jitter or ordering, and refine with diffvg/CLIPasso-style optimisation offline.

Stroke-native generators are not yet reliable enough for photo-faithful output.

### Cited Findings
- Restyle-then-vectorise is used in SketcherX (SD fine-tune producing simplified images, then strokes for a robot) — [arXiv 2409.15292](https://arxiv.org/html/2409.15292v1). It is also how SwiftSketch builds its training data (ControlNet-guided generation, then vector sketches) — [arXiv 2502.08642](https://arxiv.org/abs/2502.08642)
- Hosted options with known prices: Gemini 2.5 Flash Image $0.039 per image — [Google](https://developers.googleblog.com/en/introducing-gemini-2-5-flash-image/). Kontext pro $0.04 and max $0.08 — [BFL](https://bfl.ai/pricing). OpenAI gpt-image-2.x is token-billed at $30/1M output image tokens — [OpenAI](https://developers.openai.com/api/docs/pricing)
- Open stack licenses: xinsir ControlNets are Apache-2.0 — [HF](https://huggingface.co/xinsir/controlnet-union-sdxl-1.0). FLUX-dev-based LoRAs are non-commercial — [HF Shakker](https://huggingface.co/Shakker-Labs/FLUX.1-dev-LoRA-Children-Simple-Sketch). CLIPasso is CC BY-NC-SA — [GitHub](https://github.com/yael-vinker/CLIPasso)

### Inferences
- For likeness, condition the restyle on structure from the photo: a ControlNet edge or lineart map, or the photo itself with instruction-edit models. Limit how far the image is abstracted, and keep the facial-feature contours as separate strokes.
- For fixed-width marker strokes, use centreline tracing on a binarised outline layer, plus scanline or zig-zag scribble fills per colour region. Fill strokes come from geometry, not from the generator.
- To reduce API dependence, a self-hosted SDXL + ControlNet + LoRA stack keeps per-image cost to GPU time and is commercially licensable.

### Gaps
- No head-to-head benchmark of these APIs for "kid drawing" style or for identity preservation was found.
- No latency figures were confirmed for Kontext, Nano Banana or gpt-image-2.x.
