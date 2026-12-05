# Flomaster

A drawing app that behaves like a box of fibre-tip colouring pens: flat saturated ink, crisp edges, and
hard-edged darker bands wherever strokes cross or the pen goes back over its own line.

The name is the everyday Egyptian word for felt-tip pens, which comes from the Flo-Master trademark.

## Run

```sh
npm install
npm run dev        # develop
npm run build      # -> dist/index.html, one self-contained file that works offline
```

## Deploy

The repository is set up for Vercel (`vercel.json`): import it at vercel.com/new and every push to `main`
deploys. When served from a site the app is installable (Add to Home Screen / Install app) and works offline.

## How the ink works

The engine is WebGL2 (`src/engine.ts`, `src/shaders.ts`).

- **A stroke is drawn into its own layer.** Within one pass the ink does not build on itself, so the body
  of a line is flat. When the pen returns over its own line (measured by arc length), the earlier pass is
  banked and the new pass adds on top. That produces the overlap bands of hand colouring.
- **The layer is pressed onto the paper as dye.** Ink is stored as absorbance and mixed subtractively
  (yellow over blue goes green). Coats of the same ink saturate: a second coat darkens, a third barely.
- **Texture comes from the paper.** A fibre map (`src/paper.ts`) pushes the edge in and out and lets ink
  creep along fibres; a worn pen skips the paper's tooth and leaves dry lanes.
- **Strokes are kept as vectors.** Undo is exact, the page is restored on reload, and Shift+Save re-inks
  the drawing at double resolution.

## Controls

Pens are in the tray at the bottom. `1`–`4` choose the nib, `[` `]` change width, `E` is the eraser,
`M` turns the pen sound on or off,
`Ctrl+Z` / `Ctrl+Shift+Z` undo and redo, `Ctrl+S` saves a PNG (`Shift` for double size).

## Tests

```sh
npm run build
node tools/shots.cjs sheet   # scripted calibration sheet -> tools/out/sheet.png
node tools/app.cjs           # real pointer input: draw, erase, undo/redo, clear, reload, mobile
node tools/sound.cjs         # the pen sound plays while drawing, stops on lift, and mutes
```

Both need Playwright with Chromium available to Node.

## Status

Early. The ink has not yet been calibrated against scans of real pen marks, the Broad nib is round (not
a chisel), and a re-inked export can differ slightly from the live drawing where the pen rested.
