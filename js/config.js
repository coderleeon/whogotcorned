// Shared world + tuning constants.
// The game is drawn in a fixed 400 x 680 "world" and scaled to fit any screen.

export const WORLD = Object.freeze({ w: 400, h: 680 });

export const BOARD = Object.freeze({
  x: 70,
  y: 80,
  w: 260,
  h: 240,
  holeX: 200,
  holeY: 190,
  holeR: 28,
});

export const BAG_RADIUS = 19;
export const THROW = Object.freeze({ x: 200, y: 560 });

export const MATCH_SECONDS = 30;
export const BAGS_PER_SIDE = 5;
export const BOARD_Z = 14;

export const PHYSICS = Object.freeze({
  gravity: 1400,
  maxPull: 115,
  minPull: 10,
  minSpeed: 170,
  maxSpeed: 400,
  lift: 1.5,
  startZ: 26,
  airDrag: 0.08,
  boardFriction: 9,
  groundFriction: 3.4,
  wallBounce: 0.42,
  boardBounce: 0.32,
  minBounce: 70,
  settleSpeed: 8,
  maxAimAngle: 1.22, // radians off straight-up
});

export const STEP = 1 / 120;
