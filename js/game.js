import {
  BAGS_PER_SIDE,
  MATCH_SECONDS,
  PHYSICS,
  STEP,
} from './config.js';
import {
  bagPoints,
  createBag,
  resolveBagCollisions,
  settleAll,
  stepBag,
  throwBag,
} from './physics.js';
import { createOpponent, opponentScore } from './opponent.js';
import { recordMatch } from './passport.js';
import { createViewport, drawScene, screenToWorld } from './render.js';

const STREAK_KEY = 'cornhole.streak';

function readStreak() {
  try {
    return Number(sessionStorage.getItem(STREAK_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveStreak(value) {
  try {
    sessionStorage.setItem(STREAK_KEY, String(value));
  } catch {
    // storage can be blocked; the streak still works for this match.
  }
}

export function createGame(canvas, ui) {
  let viewport = createViewport(canvas);
  let rafId = null;

  const state = {
    phase: 'idle',
    startedAt: 0,
    elapsed: 0,
    timeLeft: MATCH_SECONDS,
    lastFrame: 0,
    accumulator: 0,
    userBags: [],
    readyBag: null,
    thrown: 0,
    aim: null,
    opponent: null,
    lastCountry: null,
    streak: readStreak(),
  };

  function draw(time = performance.now()) {
    drawScene(viewport, {
      bags: state.readyBag ? [...state.userBags, state.readyBag] : state.userBags,
      readyBag: state.readyBag,
      aim: state.aim,
      time,
    });
  }

  function allUserBagsSettled() {
    return state.userBags.every((bag) => bag.settled || bag.inHole);
  }

  function updateOpponent(elapsed) {
    const opponent = state.opponent;
    if (!opponent) return;

    if (opponent.leftAt !== null && !opponent.left && elapsed >= opponent.leftAt) {
      opponent.left = true;
      ui.setOpponentLeft();
      ui.toast(`${opponent.name} left the match.`);
    }

    if (opponent.left) return;
    for (const entry of opponent.throws) {
      if (!entry.bag.thrown && elapsed >= entry.at) entry.bag.thrown = true;
    }
  }

  function stepWorld(dt) {
    for (const bag of state.userBags) stepBag(bag, dt);
    resolveBagCollisions(state.userBags);
  }

  function endMatch(reason) {
    if (state.phase !== 'playing') return;
    state.phase = 'over';
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;

    settleAll(state.userBags);
    state.aim = null;
    state.readyBag = null;

    // If the player finished early, the stranger's last throws resolve too.
    if (reason === 'done' && state.opponent && !state.opponent.left) {
      for (const entry of state.opponent.throws) entry.bag.thrown = true;
    }

    const youScore = state.userBags.reduce((sum, bag) => sum + bagPoints(bag), 0);
    const themScore = state.opponent ? opponentScore(state.opponent) : 0;
    const left = Boolean(state.opponent?.left);

    let outcome;
    if (youScore > themScore) outcome = 'win';
    else if (youScore < themScore) outcome = 'loss';
    else outcome = 'tie';

    if (outcome === 'win') state.streak += 1;
    else state.streak = 0;
    saveStreak(state.streak);

    ui.setStreak(state.streak);
    ui.setTimer(0);
    ui.setBags(BAGS_PER_SIDE - state.thrown);
    draw();

    const opponent = state.opponent;
    const passport = opponent
      ? recordMatch({
          country: opponent.country,
          won: outcome === 'win',
          you: youScore,
          them: themScore,
          left,
        })
      : { count: 0, stamp: null };

    ui.showResult({
      outcome,
      kicker: reason === 'time' ? 'Time!' : 'Both boards finished',
      title: outcome === 'win' ? 'You win' : outcome === 'loss' ? 'You lose' : 'Tie game',
      note: left
        ? `${opponent.name} left the match.`
        : 'Board = 1 point · Hole = 3 points',
      streak: state.streak,
      passport,
      you: {
        score: youScore,
        bags: state.userBags,
      },
      them: {
        score: themScore,
        bags: opponent ? opponent.throws.filter((t) => t.bag.thrown).map((t) => t.bag) : [],
        country: opponent?.country ?? { flag: '🌍', name: 'Stranger' },
        name: opponent?.name ?? 'Stranger',
        left,
      },
    });
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    if (state.phase !== 'playing') return;

    const dt = Math.min(64, now - state.lastFrame);
    state.lastFrame = now;
    state.elapsed = (now - state.startedAt) / 1000;
    state.timeLeft = Math.max(0, MATCH_SECONDS - state.elapsed);

    updateOpponent(state.elapsed);

    state.accumulator += dt / 1000;
    let steps = 0;
    while (state.accumulator >= STEP && steps < 10) {
      stepWorld(STEP);
      state.accumulator -= STEP;
      steps += 1;
    }

    ui.setTimer(state.timeLeft);
    draw(now);

    if (state.timeLeft <= 0) {
      endMatch('time');
      return;
    }

    if (state.thrown >= BAGS_PER_SIDE && allUserBagsSettled()) {
      endMatch('done');
    }
  }

  function startLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    state.lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function startMatch() {
    state.phase = 'playing';
    state.startedAt = performance.now();
    state.elapsed = 0;
    state.timeLeft = MATCH_SECONDS;
    state.accumulator = 0;
    state.userBags = [];
    state.thrown = 0;
    state.aim = null;
    state.readyBag = createBag('you', 0);
    state.opponent = createOpponent(state.lastCountry);
    state.lastCountry = state.opponent.country.code;

    ui.hideResult();
    ui.resetHint();
    ui.setOpponent(state.opponent.country, state.opponent.name);
    ui.setTimer(MATCH_SECONDS);
    ui.setBags(BAGS_PER_SIDE);
    ui.setStreak(state.streak);

    startLoop();
  }

  function updateAim(point) {
    if (!state.aim || !state.readyBag) return;
    state.aim.pullX = point.x - state.aim.startX;
    state.aim.pullY = point.y - state.aim.startY;
  }

  function pointerDown(event) {
    if (state.phase !== 'playing' || !state.readyBag || state.aim) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // some browsers refuse capture; dragging still works without it
    }
    const point = screenToWorld(viewport, event.clientX, event.clientY);
    state.aim = {
      id: event.pointerId,
      startX: point.x,
      startY: point.y,
      pullX: 0,
      pullY: 0,
    };
    updateAim(point);
  }

  function pointerMove(event) {
    if (!state.aim || event.pointerId !== state.aim.id) return;
    event.preventDefault();
    updateAim(screenToWorld(viewport, event.clientX, event.clientY));
  }

  function pointerUp(event) {
    if (!state.aim || event.pointerId !== state.aim.id) return;
    event.preventDefault();
    const aim = state.aim;
    state.aim = null;

    if (!state.readyBag) return;
    if (Math.hypot(aim.pullX, aim.pullY) < PHYSICS.minPull) return;
    if (!throwBag(state.readyBag, aim.pullX, aim.pullY)) return;

    state.userBags.push(state.readyBag);
    state.thrown += 1;
    ui.setBags(BAGS_PER_SIDE - state.thrown);
    ui.hideHint();
    state.readyBag =
      state.thrown < BAGS_PER_SIDE ? createBag('you', state.thrown) : null;
  }

  function pointerCancel(event) {
    if (!state.aim || event.pointerId !== state.aim.id) return;
    state.aim = null;
  }

  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove, { passive: false });
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('pointercancel', pointerCancel);
  canvas.addEventListener('lostpointercapture', pointerCancel);

  function resize() {
    viewport = createViewport(canvas);
    draw();
  }

  return {
    start: startMatch,
    playAgain: startMatch,
    resize,
    state,
  };
}
