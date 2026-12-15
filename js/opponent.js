import { BOARD } from './config.js';
import { randomCountry } from './countries.js';

// Each match rolls a fresh temperament. The label is internal only.
export const SKILLS = Object.freeze([
  Object.freeze({ id: 'rookie', hole: 0.06, board: 0.48 }),
  Object.freeze({ id: 'casual', hole: 0.13, board: 0.55 }),
  Object.freeze({ id: 'pro', hole: 0.27, board: 0.55 }),
  Object.freeze({ id: 'unhinged', hole: 0.33, board: 0.4 }),
]);

const LEAVE_CHANCE = 0.1;
const BAGS = 5;

function makeBag(skill) {
  const roll = Math.random();
  let x;
  let y;
  let inHole = false;
  let onBoard = false;

  if (roll < skill.hole) {
    inHole = true;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 5;
    x = BOARD.holeX + Math.cos(angle) * dist;
    y = BOARD.holeY + Math.sin(angle) * dist;
  } else if (roll < skill.hole + skill.board) {
    onBoard = true;
    let guard = 0;
    do {
      x = BOARD.x + 22 + Math.random() * (BOARD.w - 44);
      y = BOARD.y + 22 + Math.random() * (BOARD.h - 44);
      guard += 1;
    } while (Math.hypot(x - BOARD.holeX, y - BOARD.holeY) < BOARD.holeR + 16 && guard < 20);
  } else {
    const kind = Math.random();
    if (kind < 0.5) {
      // short
      x = BOARD.x + Math.random() * BOARD.w;
      y = BOARD.y + BOARD.h + 16 + Math.random() * 80;
    } else if (kind < 0.75) {
      // long
      x = BOARD.x + Math.random() * BOARD.w;
      y = BOARD.y - 20 - Math.random() * 50;
    } else {
      // wide
      const left = Math.random() < 0.5;
      x = left
        ? BOARD.x - 20 - Math.random() * 45
        : BOARD.x + BOARD.w + 20 + Math.random() * 45;
      y = BOARD.y + Math.random() * BOARD.h;
    }
  }

  return {
    x,
    y,
    z: inHole ? 14 : 0,
    rotation: (Math.random() - 0.5) * 0.6,
    inHole,
    onBoard,
    points: inHole ? 3 : onBoard ? 1 : 0,
    thrown: false,
  };
}

export function createOpponent(excludeCountryCode = null) {
  const country = randomCountry(excludeCountryCode);
  const skill = SKILLS[Math.floor(Math.random() * SKILLS.length)];
  const leaves = Math.random() < LEAVE_CHANCE;
  const times = Array.from({ length: BAGS }, () => 1.2 + Math.random() * 24.8).sort(
    (a, b) => a - b,
  );

  return {
    country,
    name: `Stranger from ${country.name}`,
    skill,
    throws: times.map((at) => ({ at, bag: makeBag(skill) })),
    leftAt: leaves ? 4 + Math.random() * 20 : null,
    left: false,
  };
}

export function opponentScore(opponent) {
  return opponent.throws.reduce((sum, t) => sum + (t.bag.thrown ? t.bag.points : 0), 0);
}

export function thrownCount(opponent) {
  return opponent.throws.filter((t) => t.bag.thrown).length;
}
