# Inverse Drawing: Recovering Explicit Pen Strokes (Paths, Order, Width) from Raster Drawings

Scope: methods and tools that take a raster drawing, such as a scanned kid's marker drawing, and recover individual strokes as vector polylines with paths through crossings, ideally with order and width. Research date: 2026-12-05. About 18 search and fetch calls. Licenses that were not confirmed from a primary LICENSE file are flagged as such.

## Q1. Line-drawing vectorization: which methods handle overlapping strokes and crossings?

### Takeaway
Classic tracers either outline shapes (Potrace) or produce skeleton centerlines (Autotrace), and neither resolves crossings into continuous strokes. The research vectorizers that model junctions explicitly (PolyVector fields/flow, Keypoint-driven, Deep Sketch Vectorization via implicit surfaces) target clean or rough *line art*, not dense fills. The most practical deployable option that outputs ordered strokes with width is Mo et al.'s "General Virtual Sketching" (Apache-2.0, TensorFlow 1.x).

### Cited Findings
**Classic tools**
- Potrace does only outline tracing. Its FAQ says centerline tracing is not a design goal, and it points users to Autotrace for that. — [Potrace FAQ](https://potrace.sourceforge.net/faq.html)
- Autotrace has a centerline option that returns the centerline instead of the outline, plus a setting that controls whether line width is preserved (it thins lines by default). Inkscape bug discussions mention Autotrace artifacts and accuracy problems. — [Inkscape bug 170537](https://bugs.launchpad.net/inkscape/+bug/170537/comments/5); [Autotrace (Wikipedia)](https://www.wikipedia.org/wiki/Autotrace)
- VTracer (visioncortex) is a modern raster-to-SVG tracer with a black-and-white preset, but it is an outline/region tracer. The search did not confirm any centerline mode. — [vtracer GitHub](https://github.com/visioncortex/vtracer)

**Junction-aware research vectorizers**
- Bessmeltsev & Solomon, "Vectorization of Line Drawings via PolyVector Fields" (ACM TOG 2019, arXiv 1801.01922). The paper says modern algorithms often fail to vectorize junctions faithfully and produce wrong connectivity. It uses frame-field (PolyVector) machinery, which stores two directions per pixel so that X-crossings keep both directions, and it aims to reconstruct individual pen strokes in sketches with overlapping strokes. The authors note it may not suit every case. — [arXiv 1801.01922](https://arxiv.org/pdf/1801.01922)
- Puhachov, Neveu, Chien & Bessmeltsev, "Keypoint-Driven Line Drawing Vectorization via PolyVector Flow" (SIGGRAPH Asia 2021, DOI 10.1145/3478513.3480529). It splits the task into (1) keypoint detection (endpoints, junctions, sharp corners), (2) topology extraction, and (3) curve fitting with a geometric "PolyVector Flow" that resolves directions at Y-, X- and T-junctions. The paper says common vectorizers create spurious branches at junctions, which matters for rough sketches with overlapping strokes. — [BIU record](https://cris.biu.ac.il/en/publications/keypoint-driven-line-drawing-vectorization-via-polyvector-flow/); [MIT DSpace](https://dspace.mit.edu/entities/publication/46ba45cc-9c64-4c87-b51d-3e1f8c06160a)
- I found no verified code repository for either PolyVector paper. The arXiv page links only to generic code aggregators. — [arXiv 1801.01922v2](https://arxiv.org/abs/1801.01922v2)
- Yan, Li, Aneja, Fisher, Simo-Serra & Gingold, "Deep Sketch Vectorization via Implicit Surface Extraction" (SIGGRAPH 2024). It uses keypoint maps and targets line drawings with complex topology. The project is hosted at GMU cragl. — [paper PDF](https://cragl.cs.gmu.edu/sketchvector/Deep%20Sketch%20Vectorization%20via%20Implicit%20Surface%20Extraction%20(Chuan%20Yan,%20Yong%20Li,%20Deepali%20Aneja,%20Matthew%20Fisher,%20Edgar%20Simo-Serra,%20Yotam%20Gingold%202024%20SIGGRAPH).pdf)
- Egiazarian et al., "Deep Vectorization of Technical Drawings" (ECCV 2020, arXiv 2003.05471). It predicts line and Bézier primitives with a network, then refines them. The official PyTorch repo is Vahe1994/Deep-Vectorization-of-Technical-Drawings. Its license is listed as MPL-2.0 by an aggregator, which I did not confirm from the LICENSE file. It targets technical/CAD drawings, not hand scribbles. — [arXiv](https://arxiv.org/abs/2003.05471v2); [ecosyste.ms repo record](https://repos.ecosyste.ms/hosts/GitHub/repositories/Vahe1994%2FDeep-Vectorization-of-Technical-Drawings); [project page](https://adasegroup.github.io/3ddl/projects/vectorization/)
- A related repo, nopperl/marked-lineart-vectorization, has a Hugging Face model (nopperl/marked-lineart-vectorizer). It is an iterative line-art vectorizer. — [GitHub](https://github.com/nopperl/marked-lineart-vectorization)
- "End-to-End Line Drawing Vectorization" (AAAI 2022) generates stroke primitives in one step. It avoids the over-grouped and broken strokes that two-step pipelines (skeletonize, then fit) produce. — [AAAI](https://ojs.aaai.org/index.php/AAAI/article/view/20379)
- Survey: "Image Vectorization: a Review" (arXiv 2306.06441). — [arXiv](https://arxiv.org/pdf/2306.06441)

**Ordered stroke-by-stroke vectorizer (most practical)**
- Mo, Simo-Serra, Gao, Zou & Wang, "General Virtual Sketching Framework for Vector Line Art" (SIGGRAPH 2021, ACM TOG 40(4)). An RNN "virtual pen" draws lines one by one, using a dynamic window around the pen. A stroke regularization loss favors fewer, longer strokes. It handles clean line vectorization, rough sketch simplification and photo-to-line. — [project page](https://markmohr.github.io/virtual_sketching); [GitHub](https://www.Github.com/MarkMoHR/virtual_sketching)
- Repo details: Apache-2.0 license; TensorFlow 1.12–1.15, OpenCV 3.4.2, gizeh. There are three pretrained inference models of about 105 MB each (clean, rough, faces). The native output is an npz with stroke order. Width varies linearly within each stroke, but SVG export uses one shared stroke width. Drawing starts from a random position, so results vary between runs and the authors advise sampling several times and picking the best. Setup depends on old library versions; a Windows guide and GUI exist. The README gives no runtime or resolution limits. — [GitHub README](https://www.Github.com/MarkMoHR/virtual_sketching)

**Sketch cleanup (raster to clean raster, a useful preprocessing step)**
- Simo-Serra et al., "Learning to Simplify" (SIGGRAPH 2016) and "Mastering Sketching" (TOG 2018). Pretrained models are at github.com/bobbens/sketch_simplification under a custom license that allows non-commercial use only. — [GitHub](https://www.github.com/bobbens/sketch_simplification); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fbobbens%2Fsketch_simplification)
- Yan, Vanderhaeghe & Gingold, "A Benchmark for Rough Sketch Cleanup" (SIGGRAPH Asia 2020) is an evaluation benchmark for cleanup and vectorization methods. — [PDF](https://cragl.cs.gmu.edu/sketchbench/A%20Benchmark%20for%20Rough%20Sketch%20Cleanup%20(Chuan%20Yan,%20David%20Vanderhaeghe,%20Yotam%20Gingold%202020%20SIGGRAPH%20Asia).pdf)
- Favreau et al., "A complete hand-drawn sketch vectorization framework" (arXiv 1802.05902). — [arXiv](https://ar5iv.labs.arxiv.org/html/1802.05902)

**Vector-domain consolidation (needs vector input)**
- StrokeAggregator (Liu, Rosales, Sheffer, TOG 2018) groups overdrawn strokes in a *raw vector* sketch and replaces each group with one curve. Follow-ups are StrokeStrip (2021, with Bessmeltsev) and StripMaker (2023, learned consolidation). These need vector input, so they are useful only after raster-to-stroke extraction. I found no confirmation of public code. — [StrokeAggregator PDF](https://www.cs.ubc.ca/labs/imager/tr/2018/StrokeAggregator/StrokeAggregator_authorversion.pdf); [StrokeStrip](https://history.siggraph.org/?p=121165); [StripMaker](https://www.cs.ubc.ca/labs/imager/tr/2023/stripmaker/stripmaker_authorversion.pdf)

### Inferences
- For a marker drawing, a plausible pipeline is: optional cleanup (Simo-Serra, non-commercial only), then a junction-aware or stroke-by-stroke vectorizer (virtual_sketching is the only one confirmed as runnable, permissively licensed and order-producing), then optional consolidation of overdrawn duplicates.
- Skeleton-based tools (Autotrace centerline, or skimage skeletonize plus graph tracing) break strokes at every crossing. Getting continuous strokes through X-junctions needs a heuristic that pairs branches by direction continuity (the "good continuation" idea that PolyVector fields formalize).

### Gaps
- No public code was verified for PolyVector Fields, Keypoint PolyVector Flow, Deep Sketch Vectorization (2024) or StrokeAggregator. Check the authors' GitHub pages directly.
- No runtime numbers were found for any of the research vectorizers.

## Q2. Stroke order / trajectory recovery from static drawings and handwriting

### Takeaway
The handwriting offline-to-online field has the most mature *available* models. Google's InkSight (Apache-2.0 code, weights and data) produces ordered digital ink from photos, but it is tuned for text. For drawings, recent work (LineDrawer, Sketch & Paint, Single-Line Drawing Vectorization) infers stroke order from line art, but these are research-only, with no verified code.

### Cited Findings
**Handwriting (offline to online)**
- InkSight (Google Research; TMLR) converts photos of handwriting into digital ink with a ViT + mT5 encoder-decoder. Code is Apache 2.0 at github.com/google-research/inksight ("not an officially supported Google product"). Small-p weights and the InkSight-Derenderings dataset were released on Hugging Face in October 2024 under apache-2.0, and Small-p was trained only on public data. — [arXiv 2402.05804](https://arxiv.org/html/2402.05804v4); [Google Research blog](https://research.google/blog/a-return-to-hand-written-notes-by-learning-to-read-write/); [HF model card](https://huggingface.co/Derendering/InkSight-Small-p/blob/main/README.md?code=true); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fgoogle-research%2Finksight)
- PEN-Net (github.com/ChenZhounan/PEN-Net) does trajectory recovery for complex glyphs (Chinese, Japanese, Indic) and proposes a new trajectory evaluation metric. — [arXiv 2210.15879](https://arxiv.org/pdf/2210.15879.pdf)
- TRACE (BYU, arXiv 2105.11559) is a differentiable, line-level stroke recovery method for arbitrarily long lines of handwritten text. — [arXiv](https://arxiv.org/pdf/2105.11559)
- Nguyen et al. built end-to-end encoder-decoder trajectory recovery (arXiv 1801.07211) and an attention model for Japanese kanji (arXiv 2009.04284). — [1801.07211](https://arxiv.org/pdf/1801.07211); [2009.04284](https://arxiv.org/abs/2009.04284)
- "Handwriting Trajectory Recovery via Autoregressive Ordered Stroke Instance Prediction" (arXiv 2609.02251, 2026) first predicts ordered stroke instances, then the trajectory inside each stroke. It argues that extraction accuracy alone does not guarantee correct order, and it is tested on Chinese with extensions to English and Tamil. No code link was found. — [arXiv 2609.02251](https://arxiv.org/pdf/2609.02251)

**Drawings and line art**
- LineDrawer (HKUST-GZ) reconstructs the stroke-by-stroke drawing process from raster images of complex line art. It is hierarchical: a global semantic stroke order, then human drawing mechanics, then low-level refinement. It explicitly names stroke ambiguity, thickness variation and stroke overlap as the hard parts, and it reports natural animations for *high-quality* line art. — [project page](https://cislab.hkust-gz.edu.cn/publications/linedrawer-stroke-level-process-reconstruction-of-complex-line-art-based-on-human-perception/); [PDF](https://cislab.hkust-gz.edu.cn/media/documents/LineDrawer.pdf)
- "Sketch & Paint" (TCS Research, arXiv 2502.20119, ECCV 2024 AI4VA workshop) vectorizes images with parametric curves, then orders the strokes by proximity-based clustering. The evaluation is qualitative only, the license is CC BY-NC-ND, and there is no code link. A related summary says it works only on line art with clearly defined lines, not on shading or texture. — [arXiv abstract](https://arxiv.org/abs/2502.20119v1); [HTML](https://arxiv.org/html/2502.20119v1)
- "Single-Line Drawing Vectorization" (Computer Graphics Forum 2025) fits a Bézier spline per stroke and preserves drawing order. Details are paywalled (fetch returned 403). — [EG diglib](https://diglib.eg.org/handle/10.1111/cgf70228)
- Fu et al., "Animated Construction of Line Drawings" (SIGGRAPH Asia 2011) infers drawing order from already-vectorized lines with a coarse-to-fine hierarchy. This is a classic baseline for ordering once strokes exist. — [PDF](https://hongbofu.people.ust.hk/projects/animatedConstructionOfLineDrawings_SiggA11/animatedConstructionOfLineDrawings_SiggA11.pdf)
- virtual_sketching (Q1) also outputs an explicit drawing order. — [GitHub](https://www.Github.com/MarkMoHR/virtual_sketching)

**Chinese character and calligraphy stroke extraction (handling crossings)**
- Li et al. (AAAI 2023, arXiv 2307.04341) register reference strokes to a target character with a deformable registration network, then segment single strokes. They released calligraphy and handwriting datasets. — [arXiv](https://arxiv.org/html/2307.04341v1)
- Liu et al. (2022, arXiv 2210.13826) treat stroke extraction as *instance segmentation* (the CCSE benchmark), so pixels at crossings can belong to several strokes. — [arXiv](https://arxiv.org/abs/2210.13826v1)
- Stroke-Seg (IET Image Processing 2024) uses multi-label outputs to classify pixels in intersection areas, plus a character-prior vector, and reports a 98.2% true stroke rate with TransUNet. — [DOAJ](https://doaj.org/article/89257d1957134b9f8323096ba7b85d51)
- These methods depend on strong priors, because the character's stroke set is known. That prior does not exist for free drawings.

**Brushstroke inverse rendering and painting**
- Kotovenko et al., "Rethinking Style Transfer: From Pixels to Parameterized Brushstrokes" (CVPR 2021) optimizes parameterized brushstrokes with a differentiable renderer. Code is at CompVis/brushstroke-parameterized-style-transfer (TF1, recommended, plus TF2), with an MIT license per its listing. — [project](https://compvis.github.io/brushstroke-parameterized-style-transfer); [arXiv 2103.17185](https://arxiv.org/abs/2103.17185); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fcompvis%2Fbrushstroke-parameterized-style-transfer)
- Paint Transformer (ICCV 2021, arXiv 2108.03798) predicts sets of stroke parameters feed-forward. The official code is PaddlePaddle (wzmsltw/PaintTransformer), with a PyTorch port Huage001/PaintTransformer. The license was not confirmed. — [arXiv](https://arxiv.org/abs/2108.03798); [Replicate](https://replicate.com/lucabeetz/painttransformer/readme)
- DiffVG (Li et al. 2020) is a differentiable vector rasterizer (CUDA + PyTorch). Stroke positions, colors and widths can be optimized, but discrete topology changes cannot. — [DiffVG PDF](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf)
- Im2Vec (CVPR 2021) learns vector output from raster supervision only, using DiffVG plus DiffComp. It produces filled shapes, not sketch strokes. — [project](https://geometry.cs.ucl.ac.uk/projects/2021/im2vec); [arXiv 2102.02798](https://arxiv.org/abs/2102.02798)
- DiffVG-based optimization is very sensitive to initialization. LIVE (layer-wise vectorization) was the reconstruction state of the art cited in AAAI 2024 work, and "Optimize & Reduce" reports more than a 10x speedup over LIVE. — [AAAI 2024](https://ojs.aaai.org/index.php/AAAI/article/view/27987/27991); [arXiv 2312.11334](https://arxiv.org/pdf/2312.11334v1.pdf)
- Neural Strokes (arXiv 2110.03900) renders vector paths through DiffVG as grayscale polylines with predicted thickness. It is for stylized line drawing of *3D shapes*, not inverse rendering of scans. — [arXiv](https://arxiv.org/pdf/2110.03900)

### Inferences
- An analysis-by-synthesis approach fits the marker use case: initialize polylines from a skeleton or virtual_sketching, then refine them with DiffVG under an image loss, using a compositing model that matches marker translucency (multiply blending). Kotovenko and Paint Transformer show the stroke-parameter-fitting pattern, but their stroke models are paint brushes, not markers.
- InkSight could be tried on simple drawings, but it was trained on handwriting, so out-of-domain behavior on scribbles is unknown.

### Gaps
- I did not verify a GitHub release for LineDrawer, Single-Line Drawing Vectorization or the 2026 autoregressive trajectory paper.
- I found no source under the names "Sketch2Stroke", "Inverse rendering of hand drawings", "Recovering strokes from scribbles", "StrokeStyles" (beyond an eprint title hit; see Q3), or "De-rendering stylized images". These may not exist under those titles, or the searches missed them.

## Q3. Dense scribble or hatching fills vs sparse line art; using translucent overlap darkness as a cue

### Takeaway
Very little work decomposes dense scribble or zig-zag fills into individual strokes. Existing methods either vectorize the scribble's *intended outline* (treating it as a region) or target binary pen-and-ink hatching. No source found uses the extra darkness where translucent strokes overlap as an explicit cue; that is an open idea.

### Cited Findings
- Gerl & Isenberg (2009) decompose scanned pen-and-ink hatching into regions and then individual strokes, building a vector representation that measures stroke width and direction. It works only on binary black-and-white scans and one botanical illustration style. — [PDF](https://tobias.isenberg.cc/personal/papers/Gerl_2009_IAH.pdf)
- "Scribble Vectorization Using Concentric Sampling Circles" (University of Malta) tracks the *intended outline* of scribbled stroke groups in the image domain, modeling strokes as piecewise-linear segments. It notes that most scribble interpretation work assumes online (already vector) input. — [PDF](https://um.edu.mt/library/oar//bitstream/123456789/19666/1/OA%20Conference%20paper%20-%20%20Scribble%20Vectorization%20Using%20Concentric%20Sampling%20Circles%20%281%29.pdf)
- Autodesk's "Stroke Pattern Analysis and Synthesis" analyzes hatching, stippling and brush patterns in *vector* form with perceptual grouping, then synthesizes similar patterns. — [PDF](https://research.autodesk.com/app/uploads/2023/03/stroke-pattern-analysis-and.pdf_rec4Yp6nwts1suIhl.pdf)
- StrokeStyles (Goldsmiths eprint) appeared in search results but its content was not reviewed. — [PDF](https://eprints-gro.gold.ac.uk/31944/1/strokestyles-opt.pdf)
- Sketch & Paint is stated to work only for line art with clearly defined lines, not shading or texture. — [arXiv HTML](https://arxiv.org/html/2502.20119v1)
- Calligraphy work handles overlaps by letting crossing pixels carry multiple labels (instance or multi-label segmentation). This is the closest learned analogue to resolving overlaps. — [DOAJ Stroke-Seg](https://doaj.org/article/89257d1957134b9f8323096ba7b85d51); [arXiv 2210.13826](https://arxiv.org/abs/2210.13826v1)
- virtual_sketching's rough-sketch model was trained on QuickDraw-rough data (synthetic roughened strokes), not on dense fills. — [GitHub](https://www.Github.com/MarkMoHR/virtual_sketching)

### Inferences (not sourced; engineering reasoning)
- For dense zig-zag fills, exact stroke recovery is often unnecessary for reproduction. A practical approach is to segment fill regions and regenerate a plausible zig-zag or hatch path with matching direction and spacing, estimating the dominant direction with structure tensors or Gabor or Fourier analysis. Exact inverse recovery should be reserved for sparse outlines and hair scribbles.
- Translucent markers composite roughly multiplicatively, so optical density (−log of intensity) adds up where strokes overlap. Converting the scan to optical density, dividing by the single-stroke density, and rounding gives a per-pixel *stroke count* map. Pixels with count ≥ 2 mark crossings and overlaps. This helps choose between "two strokes crossing" and "one thick stroke", and supplies a density-matching loss for DiffVG-style refinement. No paper found implements this explicitly.
- Sparse line art is the well-served regime (virtual_sketching, keypoint/PolyVector vectorizers, LineDrawer for order). Dense scribbles are unsolved in the literature.

### Gaps
- No source found uses overlap darkness or optical-density additivity for stroke separation in scans.
- No dataset found of scanned marker or child drawings with ground-truth strokes. QuickDraw (online vector) could synthesize training data by rendering strokes with translucent compositing. That idea is an inference and was not verified.

## Q4. Repos, licenses, runtime, maturity (summary table)

### Takeaway
Few options are both permissively licensed and maintained. virtual_sketching (Apache-2.0) and InkSight (Apache-2.0) are the most usable learned models, and DiffVG and Kotovenko's code (MIT per listing) are useful for optimization. Simo-Serra's cleanup is non-commercial only. Most junction-aware SIGGRAPH vectorizers have no verified code.

### Cited Findings
| Method | Output | Code / License | Maturity notes |
|---|---|---|---|
| Potrace | outlines only | open source; no centerline | stable; centerline not planned — [FAQ](https://potrace.sourceforge.net/faq.html) |
| Autotrace | centerline option | open source | artifacts reported — [Inkscape bug](https://bugs.launchpad.net/inkscape/+bug/170537/comments/5) |
| virtual_sketching (Mo 2021) | ordered strokes with width | Apache-2.0, TF1.12–1.15 | random start, so sample several runs; old dependencies — [GitHub](https://www.Github.com/MarkMoHR/virtual_sketching) |
| Deep Vectorization of Technical Drawings | primitives | MPL-2.0 (aggregator, unverified) | technical drawings — [ecosyste.ms](https://repos.ecosyste.ms/hosts/GitHub/repositories/Vahe1994%2FDeep-Vectorization-of-Technical-Drawings) |
| Sketch simplification (Simo-Serra) | clean raster | non-commercial custom license | pretrained models — [GitHub](https://www.github.com/bobbens/sketch_simplification) |
| InkSight | ordered digital ink | Apache-2.0 code, weights, data | handwriting-focused — [HF](https://huggingface.co/Derendering/InkSight-Small-p/blob/main/README.md?code=true) |
| PEN-Net | trajectory | repo exists, license unknown | glyphs — [arXiv](https://arxiv.org/pdf/2210.15879.pdf) |
| Kotovenko brushstrokes | brush params | MIT (per listing), TF1/TF2 | paint style — [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fcompvis%2Fbrushstroke-parameterized-style-transfer) |
| Paint Transformer | stroke params | PaddlePaddle + PyTorch port, license unverified | painting — [arXiv](https://arxiv.org/abs/2108.03798) |
| DiffVG | differentiable rasterizer | CUDA + PyTorch | no topology changes — [paper](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf) |
| PolyVector / Keypoint PolyVector Flow | junction-correct curves | code not verified | research — [arXiv](https://arxiv.org/pdf/1801.01922) |
| LineDrawer, Sketch & Paint, Single-Line Drawing Vectorization | stroke order | no code verified | research — [LineDrawer](https://cislab.hkust-gz.edu.cn/publications/linedrawer-stroke-level-process-reconstruction-of-complex-line-art-based-on-human-perception/) |

### Inferences
- A pragmatic stack: (1) color/ink segmentation; (2) optical-density stroke-count map; (3) skeleton graph with direction-continuity pairing at junctions, or virtual_sketching for the outlines; (4) DiffVG refinement of width and path against the density image; (5) separate fill-region handling that regenerates zig-zags rather than inverting them.

### Gaps
- No runtime benchmarks were found for any method on full-page scans.
- Licenses for the Paint Transformer, PEN-Net and Deep Vectorization repos need checking against their actual LICENSE files.
