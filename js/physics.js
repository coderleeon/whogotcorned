import { WORLD, BOARD, BAG_RADIUS, THROW, BOARD_Z, PHYSICS } from './config.js';

export function isOverBoard(x, y) {
  return x >= BOARD.x && x <= BOARD.x + BOARD.w && y >= BOARD.y && y <= BOARD.y + BOARD.h;
}

function surfaceAt(x, y) {
  return isOverBoard(x, y) ? BOARD_Z : 0;
}

export function createBag(owner, index, overrides = {}) {
  return {
    owner,
    index,
    x: overrides.x ?? THROW.x + ((index % 2) * 2 - 1) * 6,
    y: overrides.y ?? THROW.y,
    z: overrides.z ?? PHYSICS.startZ,
    vx: 0,
    vy: 0,
    vz: 0,
    rotation: overrides.rotation ?? (Math.random() - 0.5) * 0.4,
    spin: 0,
    launched: false,
    settled: false,
    inHole: false,
    holeProgress: 0,
    age: 0,
  };
}

/**
 * Turn a drag into a throw direction and power.
 * Pull down to sling the bag up, or swipe up to flick it forward.
 * Both gestures feel natural, so support both.
 */
export function aimFromPull(pullX, pullY) {
  const pull = Math.hypot(pullX, pullY);
  if (pull < PHYSICS.minPull) return null;

  const power = Math.min(1, pull / PHYSICS.maxPull);
  const forward = pullY < 0;
  const aimX = (forward ? pullX : -pullX) / pull;
  const aimY = (forward ? pullY : -pullY) / pull;
  let angle = Math.atan2(aimX, -aimY);
  angle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, angle));

  return { x: Math.sin(angle), y: -Math.cos(angle), power };
}

/** Fling a bag. pullX/pullY is the vector from where the drag started. */
export function throwBag(bag, pullX, pullY) {
  const aim = aimFromPull(pullX, pullY);
  if (!aim) return false;

  const speed = PHYSICS.minSpeed + aim.power * (PHYSICS.maxSpeed - PHYSICS.minSpeed);

  bag.vx = aim.x * speed;
  bag.vy = aim.y * speed;
  bag.vz = speed * PHYSICS.lift;
  bag.spin = (Math.random() - 0.5) * 3;
  bag.launched = true;
  bag.settled = false;
  return true;
}

function resolveWalls(bag) {
  const r = BAG_RADIUS;
  if (bag.x < r) {
    bag.x = r;
    bag.vx = Math.abs(bag.vx) * PHYSICS.wallBounce;
  } else if (bag.x > WORLD.w - r) {
    bag.x = WORLD.w - r;
    bag.vx = -Math.abs(bag.vx) * PHYSICS.wallBounce;
  }
  if (bag.y < r) {
    bag.y = r;
    bag.vy = Math.abs(bag.vy) * PHYSICS.wallBounce;
  } else if (bag.y > WORLD.h - r) {
    bag.y = WORLD.h - r;
    bag.vy = -Math.abs(bag.vy) * PHYSICS.wallBounce;
  }
}

// A bag on the floor can't slide underneath the raised board.
function resolveBoardObstacle(bag) {
  if (bag.z > 1) return;
  const r = BAG_RADIUS;
  const left = BOARD.x - r;
  const right = BOARD.x + BOARD.w + r;
  const top = BOARD.y - r;
  const bottom = BOARD.y + BOARD.h + r;
  if (bag.x <= left || bag.x >= right || bag.y <= top || bag.y >= bottom) return;

  const dl = bag.x - left;
  const dr = right - bag.x;
  const dt = bag.y - top;
  const db = bottom - bag.y;
  const min = Math.min(dl, dr, dt, db);

  if (min === dl) {
    bag.x = left;
    bag.vx = -Math.abs(bag.vx) * 0.35;
  } else if (min === dr) {
    bag.x = right;
    bag.vx = Math.abs(bag.vx) * 0.35;
  } else if (min === dt) {
    bag.y = top;
    bag.vy = -Math.abs(bag.vy) * 0.35;
  } else {
    bag.y = bottom;
    bag.vy = Math.abs(bag.vy) * 0.35;
  }
}

function checkHole(bag) {
  if (!bag.launched || bag.inHole) return;
  if (bag.z > BOARD_Z + 4 || !isOverBoard(bag.x, bag.y)) return;
  // A bag skidding fast across the hole can skip over it.
  if (Math.hypot(bag.vx, bag.vy) > 220) return;
  const dist = Math.hypot(bag.x - BOARD.holeX, bag.y - BOARD.holeY);
  if (dist < BOARD.holeR - 8) {
    bag.inHole = true;
    bag.holeProgress = 0;
    bag.x = BOARD.holeX;
    bag.y = BOARD.holeY;
    bag.vx = 0;
    bag.vy = 0;
    bag.vz = 0;
    bag.z = BOARD_Z;
    bag.settled = true;
  }
}

export function stepBag(bag, dt) {
  if (!bag.launched) return;
  bag.age += dt;

  if (bag.inHole) {
    bag.holeProgress = Math.min(1, bag.holeProgress + dt * 2.6);
    bag.z = Math.max(-14, bag.z - dt * 55);
    return;
  }

  resolveBoardObstacle(bag);

  const surface = surfaceAt(bag.x, bag.y);
  const airborne = bag.z > surface + 0.5 || bag.vz > 1;

  if (airborne) {
    bag.x += bag.vx * dt;
    bag.y += bag.vy * dt;
    bag.z += bag.vz * dt;
    bag.vz -= PHYSICS.gravity * dt;

    const drag = Math.exp(-PHYSICS.airDrag * dt);
    bag.vx *= drag;
    bag.vy *= drag;

    if (bag.z <= surface) {
      bag.z = surface;
      if (bag.vz < -PHYSICS.minBounce) {
        bag.vz = -bag.vz * PHYSICS.boardBounce;
        bag.vx *= 0.66;
        bag.vy *= 0.66;
      } else {
        bag.vz = 0;
      }
    }
  } else {
    bag.z = surface;
    const friction = surface > 0 ? PHYSICS.boardFriction : PHYSICS.groundFriction;
    const decay = Math.exp(-friction * dt);
    bag.vx *= decay;
    bag.vy *= decay;
    bag.x += bag.vx * dt;
    bag.y += bag.vy * dt;
    if (Math.hypot(bag.vx, bag.vy) < PHYSICS.settleSpeed) {
      bag.vx = 0;
      bag.vy = 0;
      bag.settled = true;
    }
  }

  bag.rotation += bag.spin * dt;
  resolveBoardObstacle(bag);
  resolveWalls(bag);
  checkHole(bag);
}

export function resolveBagCollisions(bags) {
  const minDist = BAG_RADIUS * 2;
  for (let i = 0; i < bags.length; i += 1) {
    const a = bags[i];
    if (!a.launched || a.inHole) continue;
    for (let j = i + 1; j < bags.length; j += 1) {
      const b = bags[j];
      if (!b.launched || b.inHole) continue;
      // Give a fresh throw a moment to clear the launch line.
      if (a.age < 0.2 || b.age < 0.2) continue;
      if (Math.abs(a.z - b.z) > 12) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq === 0 || distSq >= minDist * minDist) continue;

      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;

      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = (-(1 + 0.25) * rel) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Only wake resting bags for a real hit, not for a hairline overlap.
        if (-rel > PHYSICS.settleSpeed) {
          a.settled = false;
          b.settled = false;
        }
      }

      checkHole(a);
      checkHole(b);
    }
  }
}

export function bagPoints(bag) {
  if (!bag.launched) return 0;
  if (bag.inHole) return 3;
  if (bag.z >= BOARD_Z - 1.5 && isOverBoard(bag.x, bag.y)) return 1;
  return 0;
}

/** Run the world forward until every bag is at rest (used at match end). */
export function settleAll(bags, maxSteps = 1400) {
  for (let i = 0; i < maxSteps; i += 1) {
    for (const bag of bags) {
      if (!bag.launched || bag.inHole) continue;
      stepBag(bag, 1 / 120);
    }
    resolveBagCollisions(bags);

    const moving = bags.some((bag) => bag.launched && !bag.inHole && !bag.settled);
    if (!moving) return;
  }
}

/** Predict where a throw will come to rest (no bag-bag collisions). */
export function predictLanding(fromX, fromY, pullX, pullY) {
  const bag = createBag('preview', 0, { x: fromX, y: fromY, z: PHYSICS.startZ });
  if (!throwBag(bag, pullX, pullY)) return null;

  for (let i = 0; i < 900; i += 1) {
    stepBag(bag, 1 / 120);
    if (bag.inHole) return { x: bag.x, y: bag.y, hole: true };
    if (bag.settled) break;
  }
  return { x: bag.x, y: bag.y, hole: bag.inHole };
}
