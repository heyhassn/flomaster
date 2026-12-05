// The Flomaster box: 24 washable fibre-tip colours, and the nibs they can be drawn with.
export type NibName = 'fine' | 'medium' | 'broad' | 'brush';

export interface Nib {
  label: string;
  size: number;        // default line width, css px
  min: number; max: number;
  edge: number;        // tiny irregularity of the edge (css px); the line itself stays clean
  aa: number;          // edge transition width (css px)
  rim: number; rimW: number;   // ink collecting along the sides: strength, and width as a fraction of the nib radius
  lanes: number;       // fibre lanes per css px of nib radius
  laneAmp: number;     // how visible the lanes are on a new pen
  pool: number;        // dot left where the nib lands and lifts
  corner: number;      // dark dot where the line turns sharply
  dotR: number;        // size of the landing / lifting / corner dots, in nib radii
  cap: number;         // how far the blunt end reaches past the path, in nib radii (1 would be a round end)
  slow: number;        // how much darker the line gets where the hand slows (thin nibs show it most)
  speedW: number;      // line thins with speed
  press: number;       // line follows stylus pressure
  taper: number;       // flick at the end of a fast stroke
  grain: number;       // mottled soak of the ink into the paper
}

export const NIBS: Record<NibName, Nib> = {
  fine:   { label: 'Fine',   size: 3.5, min: 1, max: 16,  edge: 0.3,  aa: 0.55, rim: 0,    rimW: 0.3,  lanes: 0.5,  laneAmp: 0.05, pool: 1.2, corner: 1.9, dotR: 1.45, cap: 0.7, slow: 0.6, speedW: 0,    press: 0.15, taper: 0, grain: 0.18 },
  medium: { label: 'Medium', size: 8,   min: 2, max: 48,  edge: 0.35, aa: 0.55, rim: 0.10, rimW: 0.3,  lanes: 0.55, laneAmp: 0.11, pool: 0.65, corner: 1.0, dotR: 1.15, cap: 0.55, slow: 0.4, speedW: 0.03, press: 0.2,  taper: 0, grain: 0.26 },
  broad:  { label: 'Broad',  size: 22,  min: 6, max: 110, edge: 0.8,  aa: 0.7,  rim: 0.3,  rimW: 0.3,  lanes: 0.5,  laneAmp: 0.07, pool: 0.06, corner: 0.18, dotR: 0.55, cap: 0.42, slow: 0.12, speedW: 0.03, press: 0.15, taper: 0.1, grain: 0.32 },
  brush:  { label: 'Brush',  size: 13,  min: 3, max: 80,  edge: 0.35, aa: 0.55, rim: 0.10, rimW: 0.25, lanes: 0.55, laneAmp: 0.14, pool: 0.06, corner: 0.1, dotR: 0.55, cap: 0.6, slow: 0.15, speedW: 0.5,  press: 0.9,  taper: 0.9, grain: 0.26 },
};

export interface Ink { name: string; hex: string; }

// colours as one coat looks on white paper: washable ink is translucent, so these are a little lighter
// than the cap; a second pass deepens them
export const INKS: Ink[] = [
  { name: 'Black', hex: '#26262a' }, { name: 'Grey', hex: '#9a9ba0' }, { name: 'Brown', hex: '#9a5a34' }, { name: 'Maroon', hex: '#b8324a' },
  { name: 'Red', hex: '#ee3b3b' }, { name: 'Scarlet', hex: '#f55a2c' }, { name: 'Orange', hex: '#f9922e' }, { name: 'Apricot', hex: '#fbc777' },
  { name: 'Yellow', hex: '#fbe53c' }, { name: 'Lime', hex: '#b5dc3a' }, { name: 'Green', hex: '#3fbf62' }, { name: 'Forest', hex: '#1f8d55' },
  { name: 'Teal', hex: '#1fa6b3' }, { name: 'Aqua', hex: '#74d8d6' }, { name: 'Sky', hex: '#62b4f2' }, { name: 'Blue', hex: '#3f6fd8' },
  { name: 'Navy', hex: '#3a3fc0' }, { name: 'Violet', hex: '#7c56d6' }, { name: 'Purple', hex: '#a14bc0' }, { name: 'Magenta', hex: '#ee45b8' },
  { name: 'Pink', hex: '#f886b4' }, { name: 'Skin', hex: '#f4c9a6' }, { name: 'Cream', hex: '#f0e5cf' }, { name: 'Silver', hex: '#c8c9cc' },
];
