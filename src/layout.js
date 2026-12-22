import { FLOOR } from './modelKit.js';
import { GROUND_HEIGHT } from './house.js';

export const SLAB = 0.22;
export const FLOOR_Y = FLOOR + GROUND_HEIGHT + SLAB;
export const CEILING_Y = FLOOR_Y + 3.2;
export const WALL = 0.16;
export const OUTER_X = 6.65,
  OUTER_Z = 5.05;
export const balcony = { left: -3.75, right: 2.55, front: 7.03, door: -0.42, width: 1.44 };

// The flight runs west, from the foyer to the landing by the side window.
const count = 16,
  tread = 0.26,
  foot = -1.24;
export const stair = {
  count,
  tread,
  foot,
  top: foot - count * tread,
  rise: (FLOOR_Y - FLOOR) / count,
  z: 3.82,
  half: 0.55,
};
