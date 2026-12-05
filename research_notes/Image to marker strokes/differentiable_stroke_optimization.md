# Differentiable rendering and learned stroke optimization: image to explicit fixed-width marker strokes

Context: a web drawing app's felt-tip engine replays polylines (x, y, pressure, time). Each marker has one fixed nib width, ink is translucent and darkens where strokes overlap, and the palette has about 4-8 markers. The goal is to fit a small set of long, fixed-width strokes to a photo or an existing marker drawing.

Labels used in these notes:
- **[verified]**: confirmed in a page fetched during this session.
- **[prior knowledge, not re-verified]**: from the researcher's background knowledge of the paper or code. The report writer should treat these as lower confidence.

Fetch failures this session: the GitHub API was blocked, so repo stars and push dates were not collected. The CLIPasso PDF was too large to fetch.

---

## Q1. Per-method facts: stroke parameterization, fixed width, stroke count, losses, runtime/hardware, quality, repo, license

### Takeaway
Only two families fit "few long fixed-width strokes, colors from a small palette, matched to an image."
- **Direct optimization through a differentiable vector rasterizer.** This covers DiffVG/pydiffvg, CLIPasso-style stroke optimization, Bézier Splatting (2025), and the 2026 dual-parameterization stroke planner. Width can simply be frozen, and the loss is pixel L2 or LPIPS.
- **Feed-forward or RL stroke predictors.** This covers Learning to Paint, Paint Transformer, CNP and AttentionPainter. They are trained against a neural or analytic renderer of *their own* stroke model, which has variable width and short strokes. They produce hundreds to thousands of short strokes, and you would have to retrain them for a marker-specific renderer.

Text-to-SVG generative methods (CLIPDraw, VectorFusion, SVGDreamer, StrokeNUWA) are not image-fidelity methods. They are relevant only for their code infrastructure.

### Cited Findings

**DiffVG (Li, Lukáč, Gharbi, Ragan-Kelley, SIGGRAPH Asia 2020)**
- Repo `BachiLi/diffvg`, license **Apache-2.0**. It has 44 commits, 62 open issues and no releases, which suggests it is effectively unmaintained [verified]. — [GitHub BachiLi/diffvg](https://github.com/BachiLi/diffvg)
- The example apps include `painterly_rendering.py`, with flags `--num_paths`, `--max_width` and `--use_lpips_loss`, and `refine_svg.py` [verified]. — [GitHub BachiLi/diffvg](https://github.com/BachiLi/diffvg)
- It handles arbitrary curves and strokes, including Bézier curves and ellipses, with analytic prefiltering or multisampling antialiasing. The implementation is CUDA with a PyTorch interface, not WebGPU [verified via search summary]. — [DiffVG paper](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf)
- Speed at 2,040x1,344 with 2,048 open curves: 141.3 ms forward and 701.3 ms backward per step on an RTX 4090 [verified]. — [Bézier Splatting paper, Table 1](https://arxiv.org/html/2503.16424v4)
- [prior knowledge, not re-verified] Paths are piecewise cubic Béziers. `stroke_width` is a per-path tensor, so leaving it out of the optimizer freezes it. Stroke color is RGBA and compositing is plain "over" alpha blending.

**Bézier Splatting (Liu, Zhou, Zhao, Huang; Clemson + Adobe; NeurIPS 2025, arXiv 2503.16424)**
- **Open stroke representation:** 3 connected cubic Bézier segments with 10 control points. 2D Gaussians are placed along the curve. Each Gaussian's x-scale comes from neighbor point spacing, and a learnable y-scale acts as stroke width, which could be frozen [verified]. — [arXiv 2503.16424v4](https://arxiv.org/html/2503.16424v4)
- **Loss:** L2 image loss plus a Xing loss on closed curves [verified]. — [same](https://arxiv.org/html/2503.16424v4)
- **Pruning and densification:**
  - Curves are pruned for low opacity, small area, or IoU > 0.9 with similarly colored curves. Open curves with a faint middle segment are also pruned.
  - New curves go into the largest connected high-error regions.
  - This runs every 400 steps, and the curve count is held constant.
  - Open curves train for 15k iterations [verified]. — [same](https://arxiv.org/html/2503.16424v4)
- **Speed at 2,040x1,344, 2,048 open curves:** 4.5 ms forward (31x faster than DiffVG) and 4.7 ms backward (149x) [verified]. — [same](https://arxiv.org/html/2503.16424v4)
- **DIV2K results, open curves (PSNR / LPIPS / time):**

  | Curves | Bézier Splatting | DiffVG |
  |---|---|---|
  | 256 | 22.17 / 0.540 / 3.4 min | 19.83 / 0.563 / 18.9 min |
  | 512 | 23.79 / 0.498 / 3.3 min | 21.47 / 0.537 / 22.0 min |
  | 1024 | 25.45 / 0.448 / 3.2 min | 22.62 / 0.517 / 30.6 min |

  [verified] — [same](https://arxiv.org/html/2503.16424v4)
- **Kodak results, open curves:** 26.18 / 0.457 at 256 curves (DiffVG 23.43 / 0.535) and 29.24 / 0.310 at 1,024 (DiffVG 26.04 / 0.439) [verified]. — [same](https://arxiv.org/html/2503.16424v4)
- **Code:** the paper links only the project page `xiliu8006.github.io/Bezier_splatting_project`. The code license was not found. — [same](https://arxiv.org/html/2503.16424v4)

**Differentiable Stroke Planning with Dual Parameterization (arXiv 2604.02752, April 2026)**
- **Stroke model:**
  - Each stroke is a discrete polyline (anchor vertices) plus continuous control points. These are converted to piecewise cubic Béziers sampled at 10 points.
  - Each stroke has one color c_i, opacity o_i and width w_i, with one width per stroke.
  - The soft anisotropic kernel has softness τ. τ=0.7 gives smooth strokes and τ=0.1 gives sharp ones.
  - Compositing is front-to-back alpha [verified]. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- **Initialization:**
  - Seeds come from the top 12% of residual pixels, with 7x7 NMS.
  - Polylines are traced with a 1.2 px step and smoothing λ=0.8, up to 20 vertices.
  - A stroke is kept only if it reduces loss by at least 0.01. Tracing stops after 20 consecutive rejections [verified]. — [same](https://arxiv.org/html/2604.02752v1)
- **Loss:** L2 + λ_ℓ·L_len (length) + λ_w·L_width, plus an optional height loss. Optimizer is Adam, LR 0.01, with color LR scaled 0.1x and width LR scaled 0.01x. Up to 4,000 iterations per stage, 3 search-optimize rounds [verified]. — [same](https://arxiv.org/html/2604.02752v1)
- **Scale and hardware:** 16K strokes for DIV2K and 8K for Im2Oil, on a single RTX 4090 [verified]. — [same](https://arxiv.org/html/2604.02752v1)
- **DIV2K results (PSNR / SSIM / LPIPS / seconds):**

  | Method | PSNR | SSIM | LPIPS | Time (s) |
  |---|---|---|---|---|
  | This paper | 32.16 | 0.93 | 0.076 | 87.6 |
  | Im2Oil | 27.59 | 0.72 | 0.211 | 727.8 |
  | CNP | 27.91 | 0.64 | 0.296 | 125.5 |
  | Paint Transformer | 23.83 | 0.63 | 0.378 | 414.1 |
  | Learning to Paint | 27.19 | 0.70 | 0.330 | 167.9 |
  | SNP | 20.63 | 0.42 | 0.405 | 5837.2 |

  [verified] — [same](https://arxiv.org/html/2604.02752v1)
- The abstract claims 30-50% fewer strokes and 30-40% less time than prior differentiable vectorization methods. Per-method stroke counts are not tabulated. Code URL and license were not found. — [same](https://arxiv.org/html/2604.02752v1)

**Birth of a Painting: Differentiable Brushstroke Reconstruction (arXiv 2511.13191, Nov 2025)**
- Three stages: (1) optimizing single- and dual-color Bézier paint strokes through a parallel differentiable paint renderer, (2) stylized texture generation, (3) differentiable smudge strokes. Authors are from UCLA, USC, Lightspeed and Utah. Project page: `yingjiang96.github.io/DiffPaintWebsite` [verified via search]. — [arXiv 2511.13191](https://arxiv.org/abs/2511.13191)
- A secondary summary reports "up to 17.7% LPIPS reduction" over traditional stroke-based methods. Not checked against the paper. — [emergentmind summary](https://www.emergentmind.com/papers/2511.13191)

**Windfoil (Matt DesLauriers, arXiv 2610.02468, 1 Oct 2026)**
- Closed-form box-filtered winding number for quadratic Bézier contours, used for both real-time rasterization and differentiable VG.
- Implemented in **WebGPU** and runs "in a web browser on a consumer laptop."
- Claims equal or better reconstruction quality than DiffVG and Bézier Splatting "at a fraction of the per-step cost."
- Stroke (open-path) support was not stated in the abstract. Code license not given; the paper itself is CC BY 4.0 [verified]. — [arXiv 2610.02468](https://arxiv.org/abs/2610.02468)

**Stylized Neural Painting (Zou, Shi, Qiu, Yuan, Shi; CVPR 2021, arXiv 2011.08114)**
- **Repo:** `jiupinjia/stylized-neural-painting`. The README says **CC BY-NC-SA 4.0**, but the GitHub sidebar shows CC0-1.0. This is a conflict, so treat it as non-commercial [verified]. — [GitHub](https://github.com/jiupinjia/stylized-neural-painting)
- **Renderers:** four pretrained neural renderers (oil-paint brush, watercolor ink, **marker pen**, color tapes), each with a "light" variant about 3x faster that fits 4 GB GPUs. CPU mode is supported [verified]. — [GitHub](https://github.com/jiupinjia/stylized-neural-painting)
- **Settings:** demos use `--max_m_strokes 500`, `--m_grid 5`, and progressive `--max_divide 5`. The loss includes a Sinkhorn optimal-transport term [verified]. — [GitHub](https://github.com/jiupinjia/stylized-neural-painting)
- The neural renderer imitates a vector renderer. It uses rasterization + shading networks to disentangle shape and color, and optimal transport to fix the zero-gradient problem [verified]. — [arXiv 2011.08114](https://arxiv.org/abs/2011.08114)
- **Runtime:** about 500 s per image at 4,000 strokes on an RTX 4090. — [AttentionPainter, arXiv 2410.16418](https://arxiv.org/html/2410.16418v2)
- **Fidelity on DIV2K:** 5,837 s, 20.63 PSNR. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- [prior knowledge, not re-verified] The marker-pen stroke is a quadratic Bézier with start, middle and end points, start and end radii, and RGB, about 12 parameters. Its width is a parameter that could be clamped.

**Learning to Paint (Huang, Heng, Zhou; ICCV 2019, model-based DDPG RL)**
- **Repo:** `hzwer/ICCV2019-LearningToPaint` (formerly under megvii-research), **MIT** license. Each RL step emits 5 strokes. Testing uses `--max_step=100`, so up to about 500 strokes (our inference). Results use "hundreds of strokes." Pretrained renderers include e.g. `bezierwotrans.pkl`. Dependencies are PyTorch 1.1, with Colab and Replicate demos and no JS port [verified]. — [GitHub](https://github.com/megvii-research/ICCV2019-LearningToPaint)
- **Speed:** 0.26-0.28 s per image at 4,000 strokes on an RTX 4090. — [AttentionPainter](https://arxiv.org/html/2410.16418v2)
- **Fidelity on DIV2K:** 27.19 PSNR / 0.330 LPIPS. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- [prior knowledge, not re-verified] The stroke is a quadratic Bézier with (x0,y0,x1,y1,x2,y2), start and end radius, start and end transparency, and RGB, for 13 parameters. The neural renderer is trained on this stroke model, and images are 128x128 with patch division for larger images.

**Paint Transformer (Liu et al., ICCV 2021, feed-forward set prediction)**
- **Repos:** `Huage001/PaintTransformer` (unofficial PyTorch, **Apache-2.0**) and the official Paddle version `wzmsltw/PaintTransformer`. Hugging Face Gradio and Colab demos exist. Serial vs parallel rendering trades memory for speed [verified]. — [GitHub](https://github.com/Huage001/PaintTransformer)
- **Speed:** 0.27 s per image at 4,000 strokes on an RTX 4090. — [AttentionPainter](https://arxiv.org/html/2410.16418v2)
- **Fidelity on DIV2K:** 23.83 PSNR / 0.378 LPIPS. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- [prior knowledge, not re-verified] Strokes are oriented rectangles (x, y, w, h, θ, RGB) textured with a brush image, which are not long curves. It is trained self-supervised on synthetic strokes, with coarse-to-fine patch levels.

**Compositional Neural Painter (CNP; ACM MM 2023)**
- **Repo:** `sjtuplayer/Compositional_Neural_Painter`, **no license file**, so all rights are reserved by default.
- A compositor network trained with phasic RL picks the next painting region. A painter network trained with a WGAN discriminator predicts strokes. A differentiable distance-transform loss is used for stylization [verified]. — [GitHub](https://github.com/sjtuplayer/Compositional_Neural_Painter)
- **Speed:** 5.21 s per image at 4,000 strokes. — [AttentionPainter](https://arxiv.org/html/2410.16418v2)
- **Fidelity on DIV2K:** 27.91 PSNR / 0.296 LPIPS / 125.5 s. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)

**AttentionPainter (Tang et al.; arXiv 2410.16418, IEEE TVCG vol. 31 no. 12, 2025)**
- Single-step transformer predictor that outputs about 256 strokes per forward pass. Adds Fast Stroke Stacking (13x faster training), a Stroke-density loss, and a Stroke Diffusion Model for inpainting and editing.
- **Stroke types:**
  - Oil stroke: x, y, h, w, θ, RGB.
  - Bézier stroke: 3 control points, r0, t0, r1, t1 (endpoint thickness and transparency), RGB [verified]. — [arXiv 2410.16418](https://arxiv.org/html/2410.16418v2)
- **Speed:** 0.08 s per image at 4,000 strokes on an RTX 4090 [verified]. — [same](https://arxiv.org/html/2410.16418v2)
- **ImageNet results, 4,000 oil strokes (L2 / SSIM / LPIPS):**

  | Method | L2 | SSIM | LPIPS |
  |---|---|---|---|
  | AttentionPainter | 0.0033 | 0.6729 | 0.0878 |
  | Learning to Paint | 0.0052 | 0.6025 | 0.1276 |
  | SNP | 0.0072 | 0.5692 | 0.1339 |
  | Paint Transformer | 0.0103 | 0.5539 | 0.1386 |
  | CNP | 0.0058 | 0.6178 | 0.1186 |

  [verified] — [same](https://arxiv.org/html/2410.16418v2)
- Code is "supplementary material". No public repo URL was found. A related paper also exists: "Stroke-based Neural Painting and Stylization with Dynamically Predicted Painting Region" ([arXiv 2309.03504](https://arxiv.org/pdf/2309.03504)). — [search results](https://arxiv.org/abs/2410.16418v2)

**CLIPasso (Vinker et al., SIGGRAPH 2022, arXiv 2202.05822)**
- **Repo:** `yael-vinker/CLIPasso`, **CC BY-NC-SA 4.0**. Default `--num_strokes 16`, black strokes on white. It runs 3 parallel seeds by default and is "very slow" on CPU [verified]. — [GitHub](https://github.com/yael-vinker/CLIPasso); [project page](https://clipasso.github.io/clipasso/)
- **Method:** a CLIP-based loss on final layers (semantic) plus intermediate layers (geometric). Without the geometric term the sketch does not resemble the input. Initialization comes from the salient regions of the input [verified]. — [project page](https://clipasso.github.io/clipasso/)
- [prior knowledge, not re-verified] Each stroke is one cubic Bézier (4 control points) with fixed width and black color, optimized through DiffVG for about 2,000 iterations, taking minutes per sketch on a GPU. CLIPasso is the closest to "few fixed-width strokes," but it targets abstraction, not pixel fidelity.

**PyTorch-SVGRender (ximinng / QianYu-Lab)**
- **License MPL-2.0.**
- **Image vectorization methods:** DiffVG, LIVE, CLIPasso, CLIPascene.
- **Text-to-SVG methods:** CLIPDraw, StyleCLIPDraw, CLIPFont, VectorFusion, DiffSketcher, Word-As-Image, SVGDreamer.
- Requires Python 3.10, CUDA, and U2Net for CLIPasso [verified]. — [GitHub](https://github.com/ximinng/PyTorch-SVGRender)

**LIVE (Ma et al., CVPR 2022)**
- **Repo:** `Picsart-AI-Research/LIVE-Layerwise-Image-Vectorization`, **Apache-2.0**. It works with closed Bézier paths added layer by layer, and the examples use 5 paths. It needs GCC 5-6 and nvcc ≥ 10 [verified]. — [GitHub](https://github.com/Picsart-AI-Research/LIVE-Layerwise-Image-Vectorization)
- **Speed vs Bézier Splatting:** 2.6 h at 256 paths and 5.1 h at 1,024 paths on DIV2K (20.09 / 23.11 PSNR) [verified]. — [Bézier Splatting](https://arxiv.org/html/2503.16424v4)
- LIVE uses filled regions, not strokes, so it is not directly suitable.

**StrokeNUWA (Tang et al., ICCV/ICML 2024 — ICML 2024 per PMLR)**
- An LLM over VQ-tokenized strokes, built for text-to-SVG. Microsoft reports a 94x speedup over optimization methods such as VectorFusion. — [Microsoft Research](https://www.microsoft.com/en-us/research/publication/strokenuwa-tokenizing-strokes-for-vector-graphic-synthesis/); [PMLR](https://proceedings.mlr.press/v235/tang24h.html)
- A third-party review gives about 19.1 s per sample. — [liner review](https://liner.com/review/strokenuwa-tokenizing-strokes-for-vector-graphic-synthesis)
- It is not an image-fitting method.

**SVGDreamer / SVGDreamer++**
- Text-guided SDS methods. SVGDreamer++ notes that path count is hard to set: too few paths lose geometry and too many slow optimization. — [arXiv 2411.17832](https://arxiv.org/html/2411.17832)
- Not image fitting.

### Inferences
- **Best match for the app:** a DiffVG-style or Bézier-Splatting-style direct optimizer. It should use our own renderer model with fixed per-marker width, colors locked to the palette, and the length and width regularizers of 2604.02752, plus error-map seeding and pruning.
  - Bézier Splatting's open-curve y-scale is exactly a width parameter, and it is easy to freeze.
  - The 2026 dual-parameterization planner already traces long polylines from residual seeds. Its polyline output maps naturally onto our x,y stroke format.
- **Learned predictors are a poor fit as-is.** Learning to Paint, Paint Transformer, CNP and AttentionPainter all vary width per stroke and produce thousands of short strokes. Getting fixed-width long marker strokes would mean retraining with our renderer, which is costly and gives no benefit for a few hundred strokes.
- **Fidelity expectation:** 256 open fixed-ish-width curves on natural photos give only about 22 PSNR / 0.54 LPIPS (Bézier Splatting, DIV2K) up to about 26 PSNR (Kodak). Photos will look like stylized marker drawings, not reproductions. Re-vectorizing an *existing marker drawing*, which is sparse line art, should do far better, because the target lies inside the model's representable space.
- **Licensing:**
  - Commercially safe: MIT (Learning to Paint), Apache-2.0 (DiffVG, LIVE, PaintTransformer PyTorch port) and MPL-2.0 (PyTorch-SVGRender, file-level copyleft).
  - Not commercially usable: CLIPasso and SNP (CC BY-NC-SA).
  - No license: CNP.

### Gaps
- Exact licenses for the Bézier Splatting code, the Windfoil code, AttentionPainter, and Birth of a Painting were not found. Neither was the 2604.02752 code.
- Intelli-Paint (Singh et al., ECCV 2022), CLIPDraw, VectorFusion, and "Neural Brushstroke" (Nakano 2019 "Neural Painters" [arXiv 1904.08410](https://arxiv.org/pdf/1904.08410), and Kotovenko et al. CVPR 2021 "Rethinking Style Transfer: From Pixels to Parameterized Brushstrokes" [arXiv 2103.17185](https://arxiv.org/pdf/2103.17185)) were not fetched in detail. Kotovenko's runtime is about 210 s per AttentionPainter's table ([arXiv 2410.16418](https://arxiv.org/html/2410.16418v2)). Their repos and licenses are unverified.
- CLIPasso's precise runtime and iteration count could not be verified because the PDF was too large to fetch.
- The GitHub API was blocked, so star counts and last-push dates are missing.

---

## Q2. Building a differentiable approximation of a custom marker renderer and optimizing it in PyTorch

### Takeaway
Fixed-width round-cap strokes are well suited to a soft-SDF rasterizer.

1. Sample each stroke as a polyline or Bézier.
2. Compute per-pixel distance to the nearest segment.
3. Turn it into coverage: α = o·sigmoid((w/2 − d)/τ).
4. Composite multiplicatively in transmittance space, so overlaps darken: canvas = Π_i (1 − α_i·(1 − c_i)) per channel, or equivalently Beer-Lambert exp(−Σ α_i·k_i).

Multiplicative compositing is order-independent and avoids the ordering problem of "over" blending. Published tricks to combine:
- seeding from the residual or error map
- error-region densification with pruning by low opacity or overlap
- length and width regularizers
- coarse-to-fine iteration
- per-group learning rates

### Cited Findings
- **Soft anisotropic segment kernel (2604.02752):** α = o_i·max(0,k), with a softness parameter τ (0.7 smooth, 0.1 sharp). Strokes are sampled at 10 points per Bézier, with one width w_i per stroke. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- **Residual-driven initialization and long-stroke prior (2604.02752):**
  - Seeds from the top 12% residual pixels with 7x7 NMS.
  - Greedy polyline tracing with a 1.2 px step and smoothing 0.8, up to 20 vertices.
  - Accept a stroke only if loss drops by at least 0.01, and stop after 20 rejections.
  - L_len and L_width regularizers.
  - Learning rates: base 0.01, color 0.1x, width 0.01x. — [same](https://arxiv.org/html/2604.02752v1)
- **Error-map densification and pruning (Bézier Splatting):**
  - Prune by low opacity (with a decaying threshold), small area, or IoU > 0.9 with a similarly colored curve.
  - Re-insert into the largest connected high-error regions every 400 steps, keeping the count fixed.
  - Stop the schedule 1,000 steps before the end. — [arXiv 2503.16424](https://arxiv.org/html/2503.16424v4)
- **Gaussians-along-curve rendering:** gives boundary gradients without DiffVG's costly boundary sampling, with a 30x/150x forward/backward speedup. — [same](https://arxiv.org/html/2503.16424v4)
- **Zero-gradient problem:** when a stroke does not overlap the target, pixel losses give zero gradient. SNP uses an optimal-transport (Sinkhorn) loss to address it. — [arXiv 2011.08114](https://arxiv.org/abs/2011.08114); [GitHub](https://github.com/jiupinjia/stylized-neural-painting)
- **Progressive / grid painting:** SNP uses `--m_grid`, `--max_divide`. — [GitHub](https://github.com/jiupinjia/stylized-neural-painting)
- **Saliency-based initialization plus CLIP geometric loss** for very low stroke counts (CLIPasso). — [project page](https://clipasso.github.io/clipasso/)
- **LPIPS** is an option in DiffVG painterly rendering (`--use_lpips_loss`). — [GitHub diffvg](https://github.com/BachiLi/diffvg)
- **Xing loss** (from LIVE) is used for self-intersection in closed curves only. — [Bézier Splatting](https://arxiv.org/html/2503.16424v4)

### Inferences
These are a recommended recipe, not a sourced fact.

**Renderer**
- Parameterize each stroke as K points (say 8-32), via a Catmull-Rom or cubic Bézier chain. Upsample it to about 1-2 px spacing.
- Compute distance to segments in a vectorized way, tiled or using per-stroke bounding boxes to keep memory at O(strokes x bbox pixels).
- Coverage: α = o·sigmoid((w/2 − d)/τ). Anneal τ from about 2 px down to 0.5 px.
- Marker color c_m ∈ palette is fixed. Optimize the assignment logits with softmax and a temperature, or with Gumbel-softmax, then snap at the end.
- Composite with T = Π(1 − α·(1−c)). This matches "darkens where crossing" and is differentiable. Compute it in log space as Σ log(1 − α(1−c)) for stability.
- Self-overlap within a single stroke should not double-darken if the real engine does not do so. In that case take max-coverage per stroke before multiplying, which matches stamp-free path rendering.
- If the real engine *does* accumulate stamps, mimic that instead. Calibrate by rendering test strokes in the real app and fitting τ and o.

**Losses**
- Downsampled multi-scale L2 + LPIPS (or an SSIM/edge loss) against the target.
- Length and curvature smoothness: second differences of points.
- Stroke-count penalty: L1 on opacity, then prune strokes with o < threshold.
- Minimum-length and no-tiny-stroke constraints.

**Schedule**
- Coarse to fine: optimize at 256 px, then 512, then 1,000 px.
- Add strokes greedily from residual maxima, using the 2604.02752 tracing.
- Re-run pruning and densification as in Bézier Splatting.

**Converting to app format**
- Resample the polyline to the app's point spacing.
- Synthesize pressure as a constant, since the nib width is fixed.
- Synthesize time from arc length at a plausible pen speed.

### Gaps
- No paper found models a *multiplicative / Beer-Lambert* felt-tip ink with fixed width specifically. The closest are alpha-composited soft kernels (2604.02752) and SNP's neural marker-pen renderer. The darkening model above is derived, not cited.
- I found no published ablation that isolates a "few long strokes" prior against fidelity.

---

## Q3. Browser feasibility (WebGPU / ONNX / TF.js) and realistic timings for about 100-300 strokes at about 1000 px

### Takeaway
All mainstream methods ship as CUDA/PyTorch code, and no official browser port was found. The one 2026 exception is Windfoil, a WebGPU differentiable VG rasterizer that its author says runs in a browser on a consumer laptop.

On a server GPU, a few hundred open curves at about 1-2 MP converge in about 3 minutes with Bézier Splatting (RTX 4090) versus about 19-30 minutes with DiffVG. The per-step cost is about 10 ms against about 840 ms. A custom compute-shader soft-SDF renderer with about 300 strokes at 1 MP is plausible in WebGPU, but its in-browser timing is unmeasured.

### Cited Findings
- **Windfoil:** WebGPU implementation running "in a web browser on a consumer laptop." It claims a lower per-step cost than DiffVG and Bézier Splatting. Stroke support and numeric timings are not in the abstract. — [arXiv 2610.02468](https://arxiv.org/abs/2610.02468)
- **DiffVG** is a CUDA/PyTorch implementation, not WebGPU. — [DiffVG paper](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf)
- **Learning to Paint:** no JS or browser port, only Colab and Replicate. — [GitHub](https://github.com/megvii-research/ICCV2019-LearningToPaint)
- **Paint Transformer:** Hugging Face Gradio demo (server-side), Paddle official version, and no ONNX port mentioned. — [GitHub](https://github.com/Huage001/PaintTransformer)
- **SNP** supports a PyTorch CPU mode, but takes about 500 s per image on a 4090 at 4k strokes. — [GitHub](https://github.com/jiupinjia/stylized-neural-painting); [AttentionPainter](https://arxiv.org/html/2410.16418v2)
- **Per-step timings at 2,040x1,344 with 2,048 open curves:**
  - DiffVG: 141 ms forward + 701 ms backward.
  - Bézier Splatting: 4.5 + 4.7 ms on a 4090.
  - End to end at 256-1,024 curves: 3.2-3.4 min (Bézier Splatting) vs 18.9-30.6 min (DiffVG). — [arXiv 2503.16424](https://arxiv.org/html/2503.16424v4)
- **Feed-forward predictors at 4,000 strokes on a 4090:**

  | Method | Time per image |
  |---|---|
  | AttentionPainter | 0.08 s |
  | Paint Transformer | 0.27 s |
  | Learning to Paint | 0.26-0.28 s |
  | CNP | 5.21 s |
  | Im2Oil | about 100 s |
  | Kotovenko et al. | about 210 s |

  — [arXiv 2410.16418](https://arxiv.org/html/2410.16418v2)
- **GPU-friendly Stroke Expansion** (Levien and Uguray) implements stroke expansion in GPU compute shaders, which is relevant for a WebGPU forward renderer. — [arXiv 2405.00127](https://arxiv.org/html/2405.00127v2)

### Inferences
- **Feed-forward models could be exported** (via ONNX to onnxruntime-web WebGPU), since they are small CNN or transformer networks. Their stroke models do not match a fixed-width marker, though. This is an inference, and no port was found.
- **Optimization in the browser** is most practical with a hand-written WebGPU (WGSL) soft-SDF forward and analytic backward, or with Windfoil's approach. A rough estimate (unmeasured): 300 strokes x about 64 samples, rendered over per-stroke bounding boxes at 1 MP, would be about 1-10 ms per step on an integrated GPU. Then 1-2k steps would take about 10-60 s.
- **A pragmatic hybrid:** run coarse optimization at 256-512 px in the browser, or on a server GPU (a few seconds to minutes). Refine at full resolution only if needed.

### Gaps
- I found no measured in-browser timings for any stroke-fitting optimizer.
- Windfoil's open-stroke support and code license are unknown.
- No ONNX or TF.js exports of Learning to Paint, Paint Transformer, or AttentionPainter were found.

---

## Q4. Fidelity numbers (PSNR / LPIPS) against stroke count

### Takeaway
The strongest quantitative evidence is from Bézier Splatting's open-curve tables, which have a fixed-ish width per curve and are the closest analog to marker strokes:
- **DIV2K:** 22.2 PSNR / 0.540 LPIPS at 256 curves, 23.8 / 0.498 at 512, and 25.5 / 0.448 at 1,024.
- **Kodak:** 26.2 / 0.457 at 256 curves and 29.2 / 0.310 at 1,024.

Optimizers with many thousands of strokes reach 32 PSNR (2604.02752, at 16K strokes). In other words, photo fidelity with only 100-300 strokes is limited, at roughly 20-24 dB PSNR.

### Cited Findings
- **Bézier Splatting, open curves (PSNR / LPIPS):**

  | Curves | DIV2K, Bézier Splatting | DIV2K, DiffVG | Kodak, Bézier Splatting | Kodak, DiffVG |
  |---|---|---|---|---|
  | 256 | 22.17 / 0.540 | 19.83 / 0.563 | 26.18 / 0.457 | 23.43 / 0.535 |
  | 512 | 23.79 / 0.498 | 21.47 / 0.537 | — | — |
  | 1024 | 25.45 / 0.448 | 22.62 / 0.517 | 29.24 / 0.310 | 26.04 / 0.439 |

  — [arXiv 2503.16424](https://arxiv.org/html/2503.16424v4)
- **Closed curves on DIV2K, for comparison:** LIVE gives 20.09 at 256 and 23.11 at 1,024, but takes 2.6-5.1 h. — [same](https://arxiv.org/html/2503.16424v4)
- **2604.02752 at about 16K strokes on DIV2K:** 32.16 PSNR / 0.076 LPIPS. Baselines with their own default stroke counts: CNP 27.91 / 0.296, Learning to Paint 27.19 / 0.330, Paint Transformer 23.83 / 0.378, SNP 20.63 / 0.405. — [arXiv 2604.02752](https://arxiv.org/html/2604.02752v1)
- **AttentionPainter at 4,000 strokes (ImageNet LPIPS):** AttentionPainter 0.0878, CNP 0.1186, Learning to Paint 0.1276, SNP 0.1339, Paint Transformer 0.1386. It also evaluates at 250 and 1,000 strokes, but those numbers were not extracted. — [arXiv 2410.16418](https://arxiv.org/html/2410.16418v2)

### Inferences
- **Photos at 100-300 strokes:** expect roughly 20-23 dB PSNR and LPIPS around 0.5-0.55, extrapolated from the 256-curve rows. This assumes free colors and opacity per curve. Constraining to 4-8 palette colors and a fixed width will lower these numbers further.
- **Choice of metric:** LPIPS or a perceptual loss matters more than PSNR at these counts.
- **Marker drawings as input:** for re-vectorizing an existing marker drawing, fidelity should be much higher, because the target was produced by the same stroke model. No published numbers were found for this case.

### Gaps
- No published fidelity numbers were found for palette-constrained, fixed-width, multiplicative-ink strokes, nor for the line-art re-vectorization case.
- AttentionPainter's 250- and 1,000-stroke table values were not extracted.
