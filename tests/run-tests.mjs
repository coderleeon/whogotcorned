import assert from 'node:assert/strict';
import { BOARD, PHYSICS, THROW } from '../js/config.js';
import { COUNTRY_LIST, flagEmoji, flagUrl } from '../js/countries.js';
import { createOpponent, opponentScore, SKILLS } from '../js/opponent.js';
import { PASSPORT_KEY, loadPassport, recordMatch } from '../js/passport.js';
import { ONLINE_MAX, ONLINE_MIN, formatOnline, randomOnlineCount } from '../js/presence.js';
import {
  bagPoints,
  createBag,
  isOverBoard,
  predictLanding,
  settleAll,
  stepBag,
  throwBag,
} from '../js/physics.js';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL  ${name}`);
    console.log(`      ${error.message}`);
  }
}

console.log('\ncountries');

test('192 countries are available', () => {
  assert.equal(COUNTRY_LIST.length, 192);
});

test('country codes are unique and excluded places are absent', () => {
  const codes = new Set(COUNTRY_LIST.map((c) => c.code));
  assert.equal(codes.size, COUNTRY_LIST.length);
  const names = COUNTRY_LIST.map((c) => c.name.toLowerCase());
  assert.ok(!names.some((n) => n.includes('north korea')));
  assert.ok(!names.some((n) => n.includes('antarctica')));
});

test('flags are derived from country codes', () => {
  assert.equal(flagEmoji('BR'), '\u{1F1E7}\u{1F1F7}');
  assert.equal(flagUrl('BR'), 'https://flagcdn.com/w80/br.png');
  assert.ok(COUNTRY_LIST.every((c) => c.flagUrl.endsWith(`/${c.code.toLowerCase()}.png`)));
});

console.log('\nphysics');

test('a full pull sends the bag onto the board', () => {
  const landing = predictLanding(THROW.x, THROW.y, 0, PHYSICS.maxPull);
  assert.ok(landing, 'expected a landing');
  assert.ok(
    isOverBoard(landing.x, landing.y),
    `expected the board, got ${Math.round(landing.x)},${Math.round(landing.y)}`,
  );
});

test('a tiny pull falls short of the board', () => {
  const landing = predictLanding(THROW.x, THROW.y, 0, 18);
  assert.ok(landing, 'expected a landing');
  assert.ok(
    !isOverBoard(landing.x, landing.y),
    `expected short, got ${Math.round(landing.x)},${Math.round(landing.y)}`,
  );
});

test('an upward flick also throws toward the board', () => {
  const landing = predictLanding(THROW.x, THROW.y, 0, -PHYSICS.maxPull);
  assert.ok(landing, 'expected a landing');
  assert.ok(
    isOverBoard(landing.x, landing.y),
    `expected the board, got ${Math.round(landing.x)},${Math.round(landing.y)}`,
  );
});

test('some pull lands in or next to the hole', () => {
  let best = null;
  for (let pull = 20; pull <= PHYSICS.maxPull; pull += 1) {
    const landing = predictLanding(THROW.x, THROW.y, 0, pull);
    if (!landing) continue;
    const dist = Math.hypot(landing.x - BOARD.holeX, landing.y - BOARD.holeY);
    if (!best || dist < best.dist) best = { dist, pull, landing };
  }
  assert.ok(best, 'expected at least one landing');
  assert.ok(best.dist < 30, `closest hole distance was ${best.dist.toFixed(1)} at pull ${best.pull}`);
});

test('well-judged pulls land on the board', () => {
  for (const pull of [65, 70, 80, 85, 90, 95]) {
    const landing = predictLanding(THROW.x, THROW.y, 0, pull);
    assert.ok(landing, `no landing for pull ${pull}`);
    assert.ok(
      isOverBoard(landing.x, landing.y),
      `pull ${pull} landed at ${Math.round(landing.x)},${Math.round(landing.y)}`,
    );
  }
});

test('a bag can be thrown and settles', () => {
  const bag = createBag('you', 0);
  assert.equal(throwBag(bag, 0, 78), true);
  for (let i = 0; i < 1200 && !bag.settled && !bag.inHole; i += 1) stepBag(bag, 1 / 120);
  assert.ok(bag.settled || bag.inHole, 'bag never came to rest');
  assert.ok(bag.x > 0 && bag.x < 400 && bag.y > 0 && bag.y < 680);
});

test('board bag scores 1, hole bag scores 3, floor bag scores 0', () => {
  assert.equal(
    bagPoints({ launched: true, inHole: false, z: 14, x: BOARD.x + 50, y: BOARD.y + 50 }),
    1,
  );
  assert.equal(
    bagPoints({ launched: true, inHole: true, z: 14, x: BOARD.holeX, y: BOARD.holeY }),
    3,
  );
  assert.equal(
    bagPoints({ launched: true, inHole: false, z: 0, x: 200, y: 600 }),
    0,
  );
});

test('settleAll leaves every bag at rest', () => {
  const bags = [createBag('you', 0), createBag('you', 1)];
  throwBag(bags[0], 0, 104);
  throwBag(bags[1], 8, 72);
  settleAll(bags);
  for (const bag of bags) {
    assert.ok(bag.settled || bag.inHole, 'bag still moving');
  }
});

console.log('\nopponent');

test('opponent rolls a country, a temperament and five bags', () => {
  for (let i = 0; i < 100; i += 1) {
    const opponent = createOpponent();
    assert.match(opponent.name, /^Stranger from .+/);
    assert.ok(COUNTRY_LIST.some((c) => c.code === opponent.country.code));
    assert.ok(SKILLS.includes(opponent.skill));
    assert.equal(opponent.throws.length, 5);
    for (const entry of opponent.throws) {
      assert.ok(entry.at > 0 && entry.at < 27);
      assert.ok(entry.bag.x > -50 && entry.bag.x < 450);
      assert.ok(entry.bag.y > -20 && entry.bag.y < 450);
      assert.equal(entry.bag.thrown, false);
    }
    assert.equal(opponentScore(opponent), 0);
  }
});

test('opponent score only counts thrown bags', () => {
  const opponent = createOpponent();
  for (const entry of opponent.throws) entry.bag.thrown = true;
  assert.equal(
    opponentScore(opponent),
    opponent.throws.reduce((sum, t) => sum + t.bag.points, 0),
  );
});

console.log('\npresence');

test('online count is always odd and between 22k and 98k', () => {
  for (let i = 0; i < 3000; i += 1) {
    const count = randomOnlineCount();
    assert.equal(count % 2, 1);
    assert.ok(count >= ONLINE_MIN && count <= ONLINE_MAX);
    assert.ok(count >= 22000 && count <= 98000);
  }
});

test('online count formats with thousands separators', () => {
  assert.equal(formatOnline(48271), '48,271');
});

console.log('\npassport');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

test('a win stamps a country once and counts repeat wins', () => {
  const storage = memoryStorage();
  const first = recordMatch(
    { country: { code: 'BR', name: 'Brazil' }, won: true, you: 8, them: 5 },
    storage,
  );
  assert.equal(first.count, 1);
  assert.equal(first.isNew, true);
  assert.equal(first.stamp.wins, 1);

  const again = recordMatch(
    { country: { code: 'BR', name: 'Brazil' }, won: true, you: 9, them: 2 },
    storage,
  );
  assert.equal(again.count, 1);
  assert.equal(again.isNew, false);
  assert.equal(again.stamp.wins, 2);
  assert.equal(again.stamp.bestMargin, 7);
});

test('a loss does not stamp', () => {
  const storage = memoryStorage();
  const result = recordMatch(
    { country: { code: 'KE', name: 'Kenya' }, won: false, you: 2, them: 6 },
    storage,
  );
  assert.equal(result.count, 0);
  assert.equal(result.stamp, null);
  assert.equal(loadPassport(storage).length, 0);
});

test('passport stamps survive a reload', () => {
  const storage = memoryStorage();
  recordMatch({ country: { code: 'JP', name: 'Japan' }, won: true, you: 7, them: 3 }, storage);
  const reloaded = loadPassport(storage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].code, 'JP');
  assert.ok(storage.getItem(PASSPORT_KEY).includes('Japan'));
});

console.log(`\n${passed} passed, ${failures.length} failed\n`);
if (failures.length > 0) process.exitCode = 1;
