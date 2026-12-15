import { WORLD, BOARD, BAG_RADIUS, THROW } from './config.js';
import { aimFromPull } from './physics.js';

// Paper-and-ink palette, shared by the canvas and the result boards.
const INK = '#1c1915';
const PAPER = '#f6efe2';
const PAPER_2 = '#fffaf0';
const TOMATO = '#ff4d2e';
const COBALT = '#2b4bff';
const BUTTER = '#ffc93c';
const GREEN = '#2f6b3c';
const WOOD_TOP = '#f0c58d';
const WOOD_MID = '#dda264';
const WOOD_LOW = '#b9783c';

const YOU = Object.freeze({
  body: TOMATO,
  light: '#ff8168',
  stitch: '#fff3e8',
});

const THEM = Object.freeze({
  body: COBALT,
  light: '#6b84ff',
  stitch: '#eef2ff',
});

const FONT = '"Bricolage Grotesque", "Segoe UI", ui-rounded, system-ui, sans-serif';

export function createViewport(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(1, rect.width);
  const cssH = Math.max(1, rect.height);

  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.min(cssW / WORLD.w, cssH / WORLD.h);
  return {
    canvas,
    ctx,
    dpr,
    cssW,
    cssH,
    scale,
    ox: (cssW - WORLD.w * scale) / 2,
    oy: (cssH - WORLD.h * scale) / 2,
  };
}

export function screenToWorld(viewport, clientX, clientY) {
  const rect = viewport.canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left - viewport.ox) / viewport.scale,
    y: (clientY - rect.top - viewport.oy) / viewport.scale,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCourt(ctx) {
  ctx.save();

  // hard offset shadow, like the paper cards in the UI
  roundRect(ctx, 15, 18, WORLD.w - 24, WORLD.h - 28, 30);
  ctx.fillStyle = INK;
  ctx.fill();

  roundRect(ctx, 10, 12, WORLD.w - 24, WORLD.h - 28, 30);
  const bg = ctx.createLinearGradient(0, 12, 0, WORLD.h);
  bg.addColorStop(0, '#eef4df');
  bg.addColorStop(0.55, '#deedc7');
  bg.addColorStop(1, '#cfe2b4');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.clip();

  // mowed stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  for (let y = 12; y < WORLD.h; y += 88) {
    ctx.fillRect(10, y, WORLD.w - 20, 44);
  }

  // warm glow so the wooden board stays the focus
  const glow = ctx.createRadialGradient(200, 210, 30, 200, 210, 230);
  glow.addColorStop(0, 'rgba(255, 250, 240, 0.85)');
  glow.addColorStop(1, 'rgba(255, 250, 240, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(10, 12, WORLD.w - 20, WORLD.h - 24);

  // grass flecks
  ctx.fillStyle = 'rgba(31, 81, 48, 0.16)';
  for (let y = 40; y < WORLD.h - 26; y += 22) {
    for (let x = 30 + (Math.round(y / 22) % 3) * 9; x < WORLD.w - 22; x += 37) {
      ctx.beginPath();
      ctx.ellipse(x, y, 1.4, 2.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // throw line
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([9, 9]);
  ctx.beginPath();
  ctx.moveTo(92, THROW.y + 26);
  ctx.lineTo(WORLD.w - 92, THROW.y + 26);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const x of [92, WORLD.w - 92]) {
    ctx.beginPath();
    ctx.arc(x, THROW.y + 26, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = GREEN;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(28, 25, 21, 0.48)';
  ctx.font = `800 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('THROW LINE', WORLD.w / 2, THROW.y + 46);

  ctx.restore();
}

function drawBoard(ctx, compact = false) {
  if (!compact) {
    roundRect(ctx, BOARD.x + 5, BOARD.y + 6, BOARD.w, BOARD.h, 16);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 16);
  const wood = ctx.createLinearGradient(0, BOARD.y, 0, BOARD.y + BOARD.h);
  wood.addColorStop(0, WOOD_TOP);
  wood.addColorStop(0.5, WOOD_MID);
  wood.addColorStop(1, WOOD_LOW);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // planks + grain
  ctx.save();
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 16);
  ctx.clip();
  ctx.strokeStyle = 'rgba(70, 38, 12, 0.2)';
  ctx.lineWidth = 1.5;
  for (let y = BOARD.y + 46; y < BOARD.y + BOARD.h; y += 46) {
    ctx.beginPath();
    ctx.moveTo(BOARD.x, y);
    ctx.lineTo(BOARD.x + BOARD.w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i += 1) {
    const x = BOARD.x + 20 + i * 38;
    ctx.beginPath();
    ctx.moveTo(x, BOARD.y + 10);
    ctx.bezierCurveTo(x + 8, BOARD.y + 80, x - 8, BOARD.y + 160, x + 6, BOARD.y + BOARD.h - 10);
    ctx.stroke();
  }
  ctx.restore();

  // inner frame
  roundRect(ctx, BOARD.x + 8, BOARD.y + 8, BOARD.w - 16, BOARD.h - 16, 11);
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // hole
  const hole = ctx.createRadialGradient(
    BOARD.holeX,
    BOARD.holeY - 7,
    3,
    BOARD.holeX,
    BOARD.holeY,
    BOARD.holeR,
  );
  hole.addColorStop(0, '#080605');
  hole.addColorStop(0.78, '#171006');
  hole.addColorStop(1, '#2c1a0a');
  ctx.beginPath();
  ctx.arc(BOARD.holeX, BOARD.holeY, BOARD.holeR, 0, Math.PI * 2);
  ctx.fillStyle = hole;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(BOARD.holeX, BOARD.holeY, BOARD.holeR + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([4, 6]);
  ctx.arc(BOARD.holeX, BOARD.holeY, BOARD.holeR + 10, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);

  if (!compact) {
    ctx.save();
    ctx.fillStyle = 'rgba(70, 38, 12, 0.45)';
    ctx.font = `800 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('C O R N H O L E', BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 26);
    ctx.restore();
  }
}

function drawBag(ctx, bag, accent, opts = {}) {
  const lift = Math.max(0, bag.z || 0);
  const scale = (opts.scale ?? 1) * (1 + Math.min(160, lift) * 0.0006);
  const drawY = bag.y - Math.min(140, lift) * 0.08;

  if (opts.shadow !== false) {
    ctx.save();
    ctx.globalAlpha = 0.2 * (1 - Math.min(1, lift / 260));
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(bag.x + 2, bag.y + 7, BAG_RADIUS * 0.95, BAG_RADIUS * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.translate(bag.x, drawY);
  ctx.rotate(bag.rotation || 0);
  ctx.scale(scale, scale);

  const w = BAG_RADIUS * 2;
  const h = BAG_RADIUS * 1.86;

  roundRect(ctx, -w / 2, -h / 2, w, h, 9);
  const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  body.addColorStop(0, accent.light);
  body.addColorStop(1, accent.body);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  roundRect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 6);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = accent.stitch;
  ctx.globalAlpha = (opts.alpha ?? 1) * 0.85;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = opts.alpha ?? 1;

  ctx.beginPath();
  ctx.moveTo(-w / 2 + 7, 0);
  ctx.lineTo(w / 2 - 7, 0);
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

function drawBagInHole(ctx, bag, accent) {
  const progress = bag.holeProgress ?? 0;
  ctx.save();
  ctx.beginPath();
  ctx.arc(BOARD.holeX, BOARD.holeY, BOARD.holeR - 2, 0, Math.PI * 2);
  ctx.clip();
  drawBag(
    ctx,
    { ...bag, x: BOARD.holeX, y: BOARD.holeY, z: 0 },
    accent,
    { scale: 1 - progress * 0.32, alpha: 1 - progress * 0.15, shadow: false },
  );
  ctx.restore();
}

function drawAim(ctx, aim, readyBag, offset) {
  if (!aim || !readyBag) return;
  const info = aimFromPull(aim.pullX, aim.pullY);
  if (!info) return;

  const bx = readyBag.x + offset.x;
  const by = readyBag.y + offset.y;
  const fx = aim.startX + aim.pullX;
  const fy = aim.startY + aim.pullY;
  const { power } = info;

  ctx.save();

  // rubber band to the finger
  ctx.strokeStyle = 'rgba(28, 25, 21, 0.3)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(fx, fy);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = PAPER_2;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // power ring
  ctx.beginPath();
  ctx.arc(bx, by, 29, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(28, 25, 21, 0.13)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(bx, by, 29, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
  ctx.strokeStyle = power > 0.92 ? BUTTER : TOMATO;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

export function drawScene(viewport, state) {
  const { ctx, cssW, cssH, scale, ox, oy } = viewport;
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawCourt(ctx);
  drawBoard(ctx);

  const aim = state.aim;
  const offset = aim
    ? { x: aim.pullX * 0.16, y: aim.pullY * 0.16 }
    : { x: 0, y: 0 };

  const bags = (state.bags ?? []).map((bag) =>
    aim && bag === state.readyBag
      ? { ...bag, x: bag.x + offset.x, y: bag.y + offset.y }
      : bag,
  );
  bags.sort((a, b) => (a.z || 0) - (b.z || 0));

  for (const bag of bags) {
    if (bag.inHole) drawBagInHole(ctx, bag, YOU);
    else drawBag(ctx, bag, YOU);
  }

  drawAim(ctx, aim, state.readyBag, offset);

  if (state.readyBag && !aim) {
    const pulse = 1 + Math.sin((state.time ?? 0) / 320) * 0.06;
    ctx.save();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = 'rgba(255, 77, 46, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(state.readyBag.x, state.readyBag.y, BAG_RADIUS * 1.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawMiniBoard(canvas, bags, accent = YOU) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const region = {
    x: BOARD.x - 26,
    y: BOARD.y - 22,
    w: BOARD.w + 52,
    h: BOARD.h + 52,
  };
  const scale = Math.min(rect.width / region.w, rect.height / region.h);
  const ox = (rect.width - region.w * scale) / 2 - region.x * scale;
  const oy = (rect.height - region.h * scale) / 2 - region.y * scale;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawBoard(ctx, true);
  for (const bag of bags) {
    if (bag.inHole) drawBagInHole(ctx, bag, accent);
    else drawBag(ctx, bag, accent, { shadow: false });
  }
  ctx.restore();
}

export const BAG_STYLE = Object.freeze({ you: YOU, them: THEM });
