/* The shared layout of the hero line-up. Kept apart from the 3D scene
   so the page can place labels under each figure without pulling
   three.js into the main bundle. */

// The row is SPAN world units wide and is scaled to fill the canvas width.
export const SPAN = 11;
// How far up the canvas the floor sits, as a share of its height.
export const FLOOR = 0.2;

/* Left to right: the reaching figure; the crouching figure and the one
   with the bat as the single drawing they were made as (never split);
   the folded-arms figure in the right corner.

   x is the centre, h the height in world units. delay is when its lines
   start drawing themselves in, in seconds. */
export const POSES = [
  { file: 'pose-reach', x: -3.75, h: 5.7, depth: 0.8, phase: 1.7, glow: 0.42, delay: 0, label: 'Stories', dots: 700 },
  { file: 'pose-pair', x: 0.2, h: 5.3, depth: 1.0, phase: 0.0, glow: 0.55, delay: 0.9, label: 'Videos', dots: 1000 },
  { file: 'pose-arms', x: 3.95, h: 5.7, depth: 0.7, phase: 3.1, glow: 0.55, delay: 1.8, label: 'Communities', dots: 700 },
];
