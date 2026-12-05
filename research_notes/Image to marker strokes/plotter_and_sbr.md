# Plotter, robot-drawing and stroke-based-rendering pipelines: image to few, long, fixed-width marker strokes

Scope: algorithms and tools that turn an image into pen paths drawn with a fixed tip and a limited palette, and ways to make those paths look hand-drawn. Researched 2026-12-05. Licenses were checked against the repository or README where possible; the notes say where they could not be confirmed.

## 1. Classic stroke-based rendering (SBR) and pen-and-ink algorithms

### Takeaway
The literature already contains the main building blocks. Hertzmann 1998 gives a coarse-to-fine layered loop that places long curved spline strokes only where the canvas still differs from the target. Salisbury 1997 and Winkenbach and Salesin 1994 match tone with stroke textures that follow an orientation field. Kang et al. 2007 give an edge tangent flow (ETF) and FDoG filter for clean contour lines. TSP art and circular scribble art draw the whole image as one continuous line. With a fixed-width marker, stroke size is no longer a variable, so tone has to come from stroke spacing, layering or crosshatching.

### Cited Findings
**Survey and framing**
- Hertzmann, "A Survey of Stroke-Based Rendering," IEEE CG&A 23(4), Jul/Aug 2003, pp. 70–81, DOI 10.1109/MCG.2003.1210867. It defines SBR as automatic NPR built by placing discrete elements (paint strokes, stipples) and frames SBR algorithms as optimization problems, where an energy measures how closely the rendering matches the input. Its index keywords include greedy and iterative algorithms. — [PDF](https://www.dgp.toronto.edu/~hertzman/sbr02/hertzmann-cga03.pdf); [metadata](https://isgwww.cs.uni-magdeburg.de/~stefans/npr/entry-Hertzmann-2003-SSR.html); [SIGGRAPH 2002 course](https://dgp.toronto.edu/~hertzman/sbr02/)
- A newer survey covers heuristic and deep-learning SBR: "Stroke-based Rendering: From Heuristics to Deep Learning" (arXiv 2302.00595, 2023). — [arXiv](https://ar5iv.labs.arxiv.org/html/2302.00595)

**Hertzmann 1998, "Painterly Rendering with Curved Brush Strokes of Multiple Sizes"** (SIGGRAPH 98, pp. 453–460)
- The painting is built up in layers, starting with a rough sketch made with a large brush. Strokes are spline curves chosen to match colours in the source image. They are long and curved and are aligned to the normals of image gradients, so they follow isocontours. — [Project page](https://mrl.cs.nyu.edu/publications/painterly98/); [PDF](https://www.cs.princeton.edu/courses/archive/fall00/cs597b/papers/hertzmann98.pdf)
- Each layer uses a smaller brush radius than the last, and strokes are placed only where the canvas differs enough from the blurred reference. Parameters: approximation threshold T, brush sizes R1..Rn, curvature filter fc, blur factor fσ, minimum and maximum stroke length, grid size. — [Waterloo CS798 assignment](https://cs.uwaterloo.ca/~csk/Old/cs798/winter2004/a1/)
- A known weakness: a Sobel gradient is a poor estimate of colour isocontours. — [SIGGRAPH 02 course notes](https://www.cs.ucdavis.edu/~ma/SIGGRAPH02/course23/notes/S02c23_3.pdf)

**Litwinowicz 1997**, "Processing images and video for an impressionist effect," SIGGRAPH 97, pp. 407–414. This is the standard reference for painterly video and stroke clipping at edges. — [Princeton NPR lecture](https://www.cs.princeton.edu/courses/archive/spring03/cs426/lectures/19-npr.pdf)

**Pen-and-ink and hatching**
- Winkenbach and Salesin, "Computer-generated pen-and-ink illustration," SIGGRAPH 94, pp. 91–100. The model is annotated with procedural stroke textures and a tonal reference image is rendered. "Prioritized stroke textures" map a tone value to an arrangement of strokes, adding crosshatch layers as tone gets darker. — [Princeton lecture](https://www.cs.princeton.edu/courses/archive/spring03/cs426/lectures/19-npr.pdf); [Praun et al. PDF](https://gfx.cs.princeton.edu/proj/hatching/hatching.pdf)
- Salisbury, Wong, Hughes and Salesin, "Orientable Textures for Image-Based Pen-and-Ink Illustration," SIGGRAPH 97, pp. 401–406, DOI 10.1145/258734.258890. Inputs are a greyscale target (darkness), example strokes (texture) and a user-painted direction field (orientation). The system places strokes that match the target's tone. — [UW project](https://grail.cs.washington.edu/projects/orient); [paper](https://cs.brown.edu/people/jhughes/papers/Salisbury-OTF-1997/paper.pdf)
- Praun, Hoppe, Webb and Finkelstein, "Real-Time Hatching," SIGGRAPH 2001. Hatch strokes are pre-rendered into mip-mapped "tonal art maps," one image per tone level. The method builds on the art maps of Klein et al. Page ranges vary between sources (579–584 or 581–586). — [Project](https://gfx.cs.princeton.edu/proj/hatching); [SIGGRAPH history](https://history.siggraph.org/?p=116957)

**Edge tangent flow and coherent lines**
- Kang, Lee and Chui, "Coherent Line Drawing," NPAR 2007, pp. 43–50, DOI 10.1145/1274871.1274878. An edge tangent flow (ETF) field, a smoothed tangent field, steers a flow-based difference-of-Gaussians (FDoG) filter. The output is coherent, smooth and stylistic lines, and the authors call it simple to implement. The authors argue DoG works better than Canny for stylized lines. Follow-up: "Flow-Based Image Abstraction," IEEE TVCG 2009. — [UMSL profile](https://profiles.umsl.edu/en/publications/coherent-line-drawing/); [paper PDF](https://umsl.edu/cmpsci/about/People/Faculty/HenryKang/coon.pdf); [TVCG 2009 PDF](https://www.cs.princeton.edu/courses/archive/spr17/cos426/papers/Kang09.pdf)

**Continuous-line, TSP and scribble art**
- Secord, "Weighted Voronoi Stippling," NPAR 2002. Lloyd relaxation on a density-weighted centroidal Voronoi diagram spaces points evenly while matching tone. — [PDF](https://www.cs.ubc.ca/labs/imager/tr/2002/secord2002b/secord.2002b.pdf)
- Kaplan and Bosch, "TSP Art," Bridges 2005. Stipple points from Secord's method (or a grid method by Bosch and Herman) become the "cities," and one tour through them, solved with Concorde's Lin-Kernighan, gives a single continuous line. — [PDF](https://cs.uwaterloo.ca/~csk/publications/Papers/kaplan_bosch_2005.pdf); [page](https://cs.uwaterloo.ca/~csk/other/tsp/)
- Chiu, Lo, Lee and Chu, "Tone- and Feature-Aware Circular Scribble Art," CGF 34(7) (Pacific Graphics 2015), DOI 10.1111/cgf.12761. A parametric circular curve is traced along a virtual path. The method adapts path density and structure, curve size, drawing speed and orientation to reproduce tone and key edges. It prevents the path from crossing image features and from self-intersecting, which it lists as a difference from TSP art. — [EG diglib](https://diglib.eg.org/handle/10.1111/cgf12761); [project](https://cgv.cs.nthu.edu.tw/projects/Recreational_Graphics/CircularScribbleArt); [SIGGRAPH 2015 poster](https://history.siggraph.org/wp-content/uploads/2022/10/2015-Poster-01-Chiu_Continuous-Circular-Scribble-Arts.pdf)
- Jobard and Lefer, "Creating evenly-spaced streamlines of arbitrary density." vpype-flow-imager credits this algorithm for its streamline placement. — [vpype-flow-imager](https://github.com/serycjon/vpype-flow-imager)

### Inferences
- A felt-tip pipeline could look like this. (1) Quantize the image to the palette. (2) For each colour region, take an orientation field: ETF, or gradient normals as in Hertzmann. (3) Fill with evenly spaced streamlines (Jobard–Lefer) or with a boustrophedon zig-zag along the field, spacing set by tone. For a fixed tip, darker means tighter spacing or extra crosshatch passes, as in the prioritized-stroke-texture idea. (4) Draw FDoG/ETF contours in the darkest pen last.
- Hertzmann's "only paint where error is high" loop carries over to a fixed tip if the brush radius stays constant and the levels are reinterpreted as passes or colours.
- A boustrophedon fill joined into one polyline per region is the cheapest way to keep pen lifts low. TSP or circular-scribble paths suit a looser "scribble" look.

### Gaps
- I could not get primary-source text for Haeberli 1990 ("Paint by Numbers," SIGGRAPH 90; random or interactive stroke sampling at points). These details come from background knowledge only.
- I found no primary paper on "artistic thresholding" or "scribble rendering" in this pass, and no specific paper on boustrophedon fills along an orientation field. The boustrophedon idea is standard in coverage path planning, but it is uncited here.
- I did not read the Litwinowicz algorithm details (stroke clipping at Sobel edges, gradient-aligned orientation, random perturbation) in the primary text.

## 2. Plotter tools: vpype ecosystem, DrawingBotV3, StippleGen, linedraw, path optimisation, AxiDraw

### Takeaway
vpype (MIT, Python) is the main open toolchain for plotter geometry. Its built-in `linemerge`, `linesort`, `linesimplify`, `reloop` and `multipass` cut pen lifts, and plug-ins add image fills: `hatched` (MIT), `vpype-flow-imager` (GPLv3, with a CMYK mode), `occult` and others. DrawingBotV3 (GPL-3.0 code, paid premium tier) is the most complete GUI for image to paths, with CMYK separation and colour matching across about 50 "path finding modules." plotterfun (MIT) runs similar algorithms in the browser with JavaScript web workers.

### Cited Findings
**vpype** (abey79/vpype), MIT.
- Core commands: `linemerge` (merge paths whose ends are within a tolerance), `linesort` (reorder paths to reduce pen-up travel), `linesimplify`, `reloop` (randomize the seam of closed paths), `multipass`.
- Output: SVG through `write`, and HPGL through `write --device` (e.g. hp7475a). G-code comes from vpype-gcode and embroidery formats from vpype-embroidery.
- Plug-ins listed in the README: vsketch, vpype-perspective, vpype-pixelart, hatched, vpype-flow-imager, occult (hidden-line removal), deduplicate, deoverlap, vpype-explorations, vpype-gcode, vpype-dxf, vpype-embroidery, vpype-vectrace, vpype-ttf, vpype-gscrib, vpype-cfill, vpype-watercolor.
— [GitHub](https://github.com/abey79/vpype)

**hatched** (abey79/hatched), MIT. Blurs the image, then thresholds it into zones (3 thresholds by default, giving black, dark, light and white; the library accepts any number). It fills each zone with straight hatch lines at `hatch_angle`, or with concentric circles (`--circular`, `--center`). `--pitch` sets the densest spacing. Output is SVG in image coordinates, or a vpype layer. — [GitHub](https://github.com/abey79/hatched)

**vpype-flow-imager** (serycjon/vpype-flow-imager), GNU GPLv3. Its k-d tree searcher is CC0.
- Draws evenly spaced streamlines (Jobard–Lefer) over an OpenSimplex or curl-noise field. `edge_field_multiplier` blends in a field that follows image edges. `dark_field_multiplier` adds a field that curls around dark areas.
- Spacing is set by `min_sep` and `max_sep` (default 0.8 and 10), stroke length by `min_length` and `max_length`. `n_fields` of 3, 4 or 6 gives triangular, square or hex patterns, and `rotate` enables crosshatching.
- `--cmyk` splits the image into one layer per channel. A shared `flow_seed` keeps the flow consistent across layers. HNSWlib handles nearest-neighbour lookups.
- Speed: an example with `n_fields=6` took about 3 minutes on a laptop.
— [GitHub](https://github.com/serycjon/vpype-flow-imager)

**DrawingBotV3** (SonarSonic/DrawingBotV3), Java.
- The repository LICENSE is GPL-3.0. — [LICENSE](https://raw.githubusercontent.com/SonarSonic/DrawingBotV3/master/LICENSE)
- It ships as a free build and a premium build; the premium build needs a license key and adds about 47 PFMs, for roughly 50 in total. The free build has Sketch Lines, Sketch Squares and Spiral. — [Search summary of repo and docs](https://github.com/SonarSonic/DrawingBotV3); [releases](https://github.com/SonarSonic/DrawingBotV3/releases)
- PFM families:
  - Sketch: Lines, Curves, Squares, Quad/Cubic Beziers, Catmull-Roms, Shapes, Sobel Edges, Waves, Flow Field, Superformula, Sweeping Curves.
  - Streamlines: Edge Field, Flow Field, Superformula. These space lines by brightness along a vector field.
  - Spiral: Spiral, Sawtooth, Circular Scribbles.
  - Hatch: Sawtooth, Circular Scribbles.
  - Adaptive, LBG and Voronoi: stippling, TSP, triangulation, tree, dashes, letters.
  - Grid: shapes, dashes, letters, for half-tone styles.
  - Composite: Mosaic Rectangles, Voronoi, Triangulation, SLIC segments; Layers.
- Every PFM can run with CMYK separation or "Colour Match" against a pen set. Streamline and Grid PFMs are recommended for these modes.
— [DrawingBotV3 docs, PFMs](https://docs.drawingbotv3.com/en/latest/pfms.html)

**linedraw** (LingDong-/linedraw), MIT, Python with PIL, NumPy and optional OpenCV. Converts an image to contour lines plus hatching (patch size e.g. 8, 16 or 32), with Perlin noise for a sketchy look. Outputs an SVG of polylines with stroke order optimized for plotters. — [GitHub](https://github.com/LingDong-/linedraw)

**StippleGen** (Evil Mad Scientist, Processing). Weighted Voronoi stippling (Secord) plus TSP path generation. I could not confirm its license in this pass. — [EMS post](https://www.evilmadscientist.com/2012/stipplegen-weighted-voronoi-stippling-and-tsp-paths-in-processing/embed/); [EMS wiki](https://wiki.evilmadscientist.com/Advanced_stippling)

**plotterfun** (mitxela/plotterfun, fork graza/plotterfun), MIT.
- A browser app; each algorithm is a separate JS file run as a web worker. Live at mitxela.com/plotterfun.
- Algorithms: Squiggle (with left/right, spiral and polygon-spiral variants), a StippleGen-style stippler with 2-opt routing, a Linedraw port, Delaunay, sawtooth, springs, halftone, mosaic, needles, spiral, truchetLines, waves and others.
— [GitHub](https://github.com/graza/plotterfun)

**Browser-side plotter control**
- saxi: web UI to drive an AxiDraw. License is AGPL-3.0. The original nornagon/saxi is archived and development moved to alexrudd2/saxi.
- axidraw-web drives an AxiDraw from the browser over WebUSB.
- @thi.ng/axidraw is an npm package for AxiDraw.
— [saxi README](https://unpkg.com/saxi@0.17.1/README.md); [releases](https://www.github.com/nornagon/saxi/releases); [@thi.ng/axidraw](https://www.npmjs.com/package/@thi.ng/axidraw)

### Inferences
- Colour separation in these tools follows two patterns: CMYK channel split (flow-imager, DrawingBotV3) or palette matching (DrawingBotV3 "Colour Match"; FRIDA uses K-means, see section 3). For felt-tip markers that are not CMYK, K-means or a fixed-palette nearest-colour quantization in Lab space, then one fill per colour mask, is the simpler fit.
- Pen-lift reduction recipe, using vpype's own operations: `linemerge` (join near endpoints), then `linesort` (greedy nearest-neighbour ordering, optionally 2-opt), then `linesimplify`. Re-implementing these in JS is straightforward.

### Gaps
- I did not confirm the licenses of StippleGen, occult or vpype-cfill, or the latest vpype version number (the README capture showed no releases).
- I did not inspect whether DrawingBotV3's premium PFMs are under GPL or a separate commercial license; the repo LICENSE is GPL-3.0.
- I did not cover the Inkscape AxiDraw extension's (EMS) Hatch Fill and Reorder features in this pass.

## 3. Robot painting with stroke planning and feedback (FRIDA, e-David, others)

### Takeaway
Robot painters handle a fixed brush and a few colours by planning strokes in a simulator, discretizing the palette, and repeatedly photographing the canvas and replanning. FRIDA (GPL-3.0) does this with a differentiable, data-driven stroke model and K-means palette selection. e-David uses camera feedback with candidate strokes tried out greedily.

### Cited Findings
**FRIDA** (cmubig/FRIDA), GPL-3.0.
- Builds "a fully differentiable simulation environment for painting using real data" (real2sim2real). Strokes are optimized in simulation against weighted losses: `l2`, `clip_conv_loss`, `clip_fc_loss`, `text`, `style`, `emotion`.
- `--n_colors` sets the number of discrete paints. `--use_colors_from` picks the palette by K-means from an image.
- `--num_adaptations` sets how many times the robot stops, photographs the canvas and replans.
- Supports UFactory xArm and Franka Emika; Rethink Sawyer only in the ICRA 2023 tag. It mentions a spring-loaded Sharpie end-effector and an `--ink` flag for markers or brush pens.
- Papers: FRIDA, ICRA 2023, arXiv 2210.00664; CoFRIDA, ICRA 2024, which fine-tunes Stable Diffusion for co-painting.
— [GitHub](https://github.com/cmubig/FRIDA)

**e-David** (Univ. Konstanz)
- Deussen, Lindemeier, Pirk and Tautzenberger, "Feedback-guided Stroke Placement for a Painting Machine" (2012). A modified one-arm industrial robot paints while a camera compares the canvas with the target. Strokes are computed iteratively from the difference between target and canvas, which corrects for brush inaccuracy and unpredictable paint mixing. — [Konstanz pub](https://graphics.uni-konstanz.de/publikationen/Deussen2012FeedbackguidedStroke/index.html); [Lindemeier 2013 PDF](https://graphics.uni-konstanz.de/publikationen/Lindemeier2013ImageStylizationPainting/Lindemeier2013ImageStylizationPainting.pdf)
- Wikipedia describes trying out all 540 stroke candidates at each location and picking the best match. This figure comes from a secondary source and is unverified. — [Wikipedia](https://en.wikipedia.org/wiki/EDavid_(robot))
- The project page says a camera checks the canvas after each step, and that the project now runs on two robots and a plotter. — [Project page](https://cgmi.uni-konstanz.de/en/forschung/e-david)

**Berio et al., graffiti robots.** These use sigma-lognormal strokes executed on a compliant Baxter (IROS 2016) and on a 7-axis Franka arm with a chalk marker (RO-MAN 2025). Details are in section 4. — [IROS 2016 PDF](https://calinon.ch/papers/Berio-IROS2016.pdf); [arXiv 2507.03166](https://arxiv.org/html/2507.03166v1)

### Inferences
- In a purely digital setting there is no physical uncertainty, so the e-David and FRIDA loop reduces to "render the strokes so far, take the error image, place the next stroke where the error is highest." This is the same greedy loop as Hertzmann 1998, and it runs cheaply on a canvas or WebGL buffer.
- FRIDA's differentiable optimization (PyTorch, CLIP) is too heavy for a fast browser pipeline. Its K-means palette step and its periodic replan structure are worth copying.

### Gaps
- I did not research Spawnbot, "Picasso"-branded robots or other commercial robot artists. I found no reliable source on how they plan strokes.
- I did not read FRIDA's brush stroke model (learned from real stroke samples) in the primary paper.

## 4. Making strokes look human: motor models, jitter, ordering

### Takeaway
The best-supported model of human pen motion is Plamondon's Kinematic Theory. In its sigma-lognormal (ΣΛ) form, a trajectory is a sum of time-overlapping strokes, each with a lognormal speed profile. Berio et al. use it as a graphics curve generator and for robot drawing. Minimum-jerk models (Flash and Hogan) are an older and simpler alternative used to imitate hand-drawn lines. Perlin-noise displacement (as in linedraw) and seam randomization (vpype `reloop`) are cheap visual tricks.

### Cited Findings
- Kinematic Theory and ΣΛ: handwriting is modelled as many time-shifted stroke primitives that overlap. Each has a lognormal speed profile, and the pen-tip velocity is their vector sum. Each stroke's key parameters are its time delay and response time. — [Berio et al. 2017 IGS](https://eprints-gro.gold.ac.uk/20757/1/berio-igs2017.pdf); [Berio 2017 page](https://doc.gold.ac.uk/autograff/post/papers/igs2017/)
- Berio, Fol Leymarie and Plamondon (2017) proposed ΣΛ as a curve generator for computer graphics, so its kinematics can drive realistic stroke animation. — [Goldsmiths research](https://research.gold.ac.uk/id/eprint/20757)
- Berio et al. 2021 cover the inverse problem: recovering kinematics from geometry only, by segmenting traces into strokes using curvature features. — [PDF](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Synthetic handwriting with ΣΛ, used to train recognizers: Martín-Albo, Plamondon and Vidal (2014). A 3D on-air signature synthesizer (iDeLog3D) also uses the model. — [arXiv 2401.16329](https://ar5iv.labs.arxiv.org/html/2401.16329)
- "Image-driven Robot Drawing with Rapid Lognormal Movements" (Berio, Clivaz, Stroh, Deussen, Plamondon, Calinon, Leymarie, RO-MAN 2025, arXiv 2507.03166):
  - Makes ΣΛ differentiable inside DiffVG, so strokes can be optimized against an image.
  - Adds a minimum-time smoothing criterion described as consistent with motor control.
  - Reproduces graffiti on a Franka arm with a chalk marker.
  - Argues that articulated arms can imitate dynamic strokes that plotters cannot.
  — [arXiv HTML](https://arxiv.org/html/2507.03166v1); [Konstanz page](https://graphics.uni-konstanz.de/publikationen/Berio2025ImagedrivenRobot/index.html); [project](https://doc.gold.ac.uk/autograff/post/papers/rapid_dslm/)
- Minimum-jerk precedents:
  - AlMeraj et al. used the minimum-jerk model of reaching to mimic hand-drawn lines.
  - Shinoda et al. minimized jerk for calligraphic B-spline traces.
  - Fujioka et al. used minimum-jerk B-splines for robot Japanese calligraphy.
  - Flash and Hogan (1985) is cited as the origin of the minimum-jerk criterion.
  — [Berio GI2017](https://calinon.ch/papers/Berio-GI2017.pdf); [RO-MAN 2025 PDF](https://eprints.goldsmiths.ac.uk/39491/7/Berio-ROMAN2025.pdf)
- Sketchy lines with Perlin noise: linedraw adds Perlin noise to polylines for a hand-drawn look. — [linedraw](https://github.com/LingDong-/linedraw)
- Randomized seams: vpype `reloop` randomizes the start point of closed paths, so closures do not line up mechanically. — [vpype](https://github.com/abey79/vpype)

### Inferences
These techniques are not individually sourced as a recipe.
- **Resampling with a speed profile:** take each geometric stroke (a zig-zag leg, a contour) and give it a minimum-jerk speed profile, or a ΣΛ profile where corners of the zig-zag become stroke boundaries. Then resample by time. This gives slower ink-heavy corners, faster straight runs and slight corner rounding or overshoot, because overlapping lognormals smooth sharp turns.
- **Low-frequency drift:** add 1D Perlin or simplex displacement along the normal, a few percent of the stroke spacing, with a spatial period of tens of millimetres. Optionally add a slight per-stroke rotation or scale of the fill direction so zig-zag rows are not perfectly parallel.
- **Ordering habits** (heuristic, unsourced): light colours before dark, contours last; fill each region in one continuous boustrophedon; keep the fill angle consistent per region, about 30–60° as for a right-handed diagonal; let strokes overshoot region edges slightly, since a marker does not stop exactly at the line.

### Gaps
- I did not obtain the Flash and Hogan 1985 text, or peer-reviewed quantitative data on jitter amplitude, overshoot or stroke-ordering habits of people colouring with markers.
- Pressure and ink modelling for felt-tip markers (ink pooling at slow speed or at stops) was not found in the sources reviewed.

## 5. What can run in a browser (JS/WASM) quickly

### Takeaway
Most of the geometric pipeline fits easily in a browser: palette quantization, threshold or tone fills, hatching and boustrophedon, ETF/FDoG lines, Jobard–Lefer streamlines, weighted Voronoi stippling with greedy or 2-opt TSP, linemerge and linesort, and a ΣΛ or minimum-jerk timing pass. plotterfun (MIT, web workers) is evidence that this works. The heavy parts are FRIDA-style differentiable or CLIP optimization and Concorde-quality TSP on large point sets.

### Cited Findings
- plotterfun runs about 20 image-to-path algorithms (squiggle, stipple with 2-opt, linedraw port, Delaunay, halftone, waves and others) in the browser as web workers. MIT license. — [GitHub](https://github.com/graza/plotterfun)
- saxi gives a web UI for AxiDraw (AGPL-3.0), and axidraw-web drives a plotter over WebUSB from the browser. — [saxi README](https://unpkg.com/saxi@0.17.1/README.md)
- vpype-flow-imager (Python with HNSWlib) took about 3 minutes for a 6-field example on a laptop. This suggests a naive JS port of dense streamlines needs a spatial grid instead of approximate nearest-neighbour search to be fast. — [vpype-flow-imager](https://github.com/serycjon/vpype-flow-imager)
- Kang et al. describe the ETF/FDoG method as simple to implement. It consists of separable image filters that map well to GPU or WebGL. — [Coherent Line Drawing](https://profiles.umsl.edu/en/publications/coherent-line-drawing/)

### Inferences
- Python tools that could be ported rather than run: hatched (threshold plus hatch lines, a few hundred lines) and linedraw. vpype `linemerge` and `linesort` port easily. linesort is a greedy nearest-neighbour ordering; I infer this from its description, "reorders paths to reduce pen-up travel."
- Pyodide could run vpype and hatched in WASM, but cold-start and package size make a native JS reimplementation preferable for an interactive app. This point is unverified.

### Gaps
- I did not check for existing JS/WASM ports of vpype, hatched, the Jobard–Lefer algorithm or ETF/FDoG, or check npm for packages such as "streamlines" or "flow-field." I also did not benchmark Pyodide startup.
