// The Flomaster box: 24 fibre-tip colours, and the nibs they can be drawn with.
export type NibName = 'fine' | 'medium' | 'broad' | 'brush';

export interface Nib {
  label: string;
  size: number;        // default line width, css px
  min: number; max: number;
  edgeFib: number;     // how far paper fibres push the edge in and out (css px)
  edgeFine: number;
  aa: number;          // edge transition width (css px): small = crisp
  wick: number;        // length of the tiny hairs along fibres (css px)
  rim: number; rimW: number;   // richer ink along the edge
  mot: number;         // blotchiness from the paper
  laneFreq: number;    // dry fibre lanes across the nib
  tooth: number;       // paper tooth skipped when dry
  pool: number;        // dot left where the nib lands and lifts
  speedW: number;      // line thins with speed
  press: number;       // line follows stylus pressure
  taper: number;       // flick at the end of a fast stroke
}

export const NIBS: Record<NibName, Nib> = {
  fine:   { label: 'Fine',   size: 3.5, min: 1.5, max: 8,  edgeFib: 0.55, edgeFine: 0.3,  aa: 0.6, wick: 0.9, rim: 0.10, rimW: 1.0, mot: 0.05, laneFreq: 1.6, tooth: 0.5, pool: 0.14, speedW: 0.05, press: 0.2, taper: 0.2 },
  medium: { label: 'Medium', size: 8,   min: 4,   max: 16, edgeFib: 0.7,  edgeFine: 0.4,  aa: 0.6, wick: 1.1, rim: 0.14, rimW: 1.8, mot: 0.07, laneFreq: 3.2, tooth: 0.7, pool: 0.16, speedW: 0.07, press: 0.25, taper: 0.25 },
  broad:  { label: 'Broad',  size: 20,  min: 12,  max: 44, edgeFib: 1.1,  edgeFine: 0.5,  aa: 0.7, wick: 1.3, rim: 0.16, rimW: 2.4, mot: 0.08, laneFreq: 6.5, tooth: 0.8, pool: 0.12, speedW: 0.04, press: 0.15, taper: 0.15 },
  brush:  { label: 'Brush',  size: 13,  min: 5,   max: 30, edgeFib: 0.8,  edgeFine: 0.4,  aa: 0.6, wick: 1.1, rim: 0.12, rimW: 1.6, mot: 0.06, laneFreq: 4.5, tooth: 0.8, pool: 0.12, speedW: 0.5,  press: 0.9, taper: 0.9 },
};

export interface Ink { name: string; ar: string; hex: string; }

// colours as they look as one coat on white paper
export const INKS: Ink[] = [
  { name: 'Black', ar: 'أسود', hex: '#1b1b1d' },
  { name: 'Grey', ar: 'رمادي', hex: '#8f9094' },
  { name: 'Brown', ar: 'بني', hex: '#8a4b2a' },
  { name: 'Maroon', ar: 'نبيتي', hex: '#b01f3a' },
  { name: 'Red', ar: 'أحمر', hex: '#f0283a' },
  { name: 'Scarlet', ar: 'قرمزي', hex: '#fb4c20' },
  { name: 'Orange', ar: 'برتقالي', hex: '#fc8a1e' },
  { name: 'Apricot', ar: 'مشمشي', hex: '#ffc46a' },
  { name: 'Yellow', ar: 'أصفر', hex: '#ffe22e' },
  { name: 'Lime', ar: 'ليموني', hex: '#b9e02c' },
  { name: 'Green', ar: 'أخضر', hex: '#1fb561' },
  { name: 'Forest', ar: 'أخضر غامق', hex: '#12814e' },
  { name: 'Teal', ar: 'تركواز غامق', hex: '#0f9fb4' },
  { name: 'Aqua', ar: 'تركواز', hex: '#6fdcdc' },
  { name: 'Sky', ar: 'سماوي', hex: '#58b4ff' },
  { name: 'Blue', ar: 'أزرق', hex: '#1e6fe0' },
  { name: 'Navy', ar: 'كحلي', hex: '#2233c8' },
  { name: 'Violet', ar: 'بنفسجي', hex: '#7a4fe0' },
  { name: 'Purple', ar: 'موف', hex: '#a23cc4' },
  { name: 'Magenta', ar: 'فوشيا', hex: '#f52fc0' },
  { name: 'Pink', ar: 'وردي', hex: '#ff7fb0' },
  { name: 'Skin', ar: 'بيج', hex: '#f6c9a4' },
  { name: 'Cream', ar: 'كريمي', hex: '#f1e6cf' },
  { name: 'Silver', ar: 'فضي', hex: '#c9cacc' },
];
