'use strict';

// 현미경으로 들여다보는 느낌으로 게임 화면을 그린다. (game.js의 값을 읽기만 한다)
// kind: 'me' 나, 'prey' 먹을 수 있음, 'danger' 위험, 'even' 비슷한 크기
const RIM = {
  me: [236, 250, 255],
  prey: [140, 235, 120],
  danger: [255, 84, 68],
  even: [190, 204, 200],
};
const HALO = { me: 0.3, prey: 0.34, danger: 0.6, even: 0.15 };   // 둘레 빛의 세기
const NUCLEUS = [176, 170, 205];
const ORGANELLE = [232, 214, 168];
const GLASS = [206, 234, 230];     // 모든 생물에 섞는 맑은 물빛

const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lighter = (c, t) => mix(c, [255, 255, 255], t);
const darker = (c, t) => mix(c, [4, 14, 18], t);

function disc(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

// ───────── 미리 그려 두는 조각 ─────────
// 그러데이션은 느리므로 한 번만 그려 두고 도장처럼 찍는다
const stamps = new Map();

function paint(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size / 2);
  return c;
}

const STAMP_STYLES = {
  // 유리구슬: 속은 거의 비치고 가장자리만 밝다
  ball(g, h, color) {
    const body = g.createRadialGradient(h, h, 0, h, h, h);
    body.addColorStop(0, rgba(color, 0.06));
    body.addColorStop(0.7, rgba(color, 0.14));
    body.addColorStop(0.9, rgba(lighter(color, 0.4), 0.5));
    body.addColorStop(1, rgba(lighter(color, 0.4), 0));
    g.fillStyle = body;
    g.fillRect(0, 0, h * 2, h * 2);
    const shine = g.createRadialGradient(h * 0.66, h * 0.62, 0, h * 0.66, h * 0.62, h * 0.26);
    shine.addColorStop(0, 'rgba(255,255,255,0.45)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.fillRect(0, 0, h * 2, h * 2);
  },
  // 비쳐 보이는 덩어리: 핵, 먹은 것
  solid(g, h, color) {
    const body = g.createRadialGradient(h, h, 0, h, h, h);
    body.addColorStop(0, rgba(color, 0.5));
    body.addColorStop(0.75, rgba(color, 0.42));
    body.addColorStop(1, rgba(color, 0));
    g.fillStyle = body;
    g.fillRect(0, 0, h * 2, h * 2);
  },
  // 은은하게 번지는 빛
  glow(g, h, color) {
    const light = g.createRadialGradient(h, h, 0, h, h, h);
    light.addColorStop(0, rgba(color, 0.8));
    light.addColorStop(0.58, rgba(color, 0.62));
    light.addColorStop(0.78, rgba(color, 0.2));
    light.addColorStop(1, rgba(color, 0));
    g.fillStyle = light;
    g.fillRect(0, 0, h * 2, h * 2);
  },
  // 몸 둘레로만 번지는 빛. 가운데는 비워서 몸이 투명하게 보인다
  aura(g, h, color) {
    const light = g.createRadialGradient(h, h, 0, h, h, h);
    light.addColorStop(0, rgba(color, 0.06));
    light.addColorStop(0.4, rgba(color, 0.14));
    light.addColorStop(0.6, rgba(color, 0.62));
    light.addColorStop(0.78, rgba(color, 0.2));
    light.addColorStop(1, rgba(color, 0));
    g.fillStyle = light;
    g.fillRect(0, 0, h * 2, h * 2);
  },
};

function stamp(style, color, x, y, r, alpha = 1) {
  const key = style + color.join();
  let image = stamps.get(key);
  if (!image) {
    image = paint(128, (g, h) => STAMP_STYLES[style](g, h, color));
    stamps.set(key, image);
  }
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = before;
}

// 세포질을 채우는 작은 알갱이
const granules = paint(256, (g, h) => {
  for (let i = 0; i < 170; i++) {
    const a = Math.random() * Math.PI * 2, q = Math.sqrt(Math.random()) * h;
    const light = Math.random() < 0.75;
    g.beginPath();
    g.arc(h + Math.cos(a) * q, h + Math.sin(a) * q, 0.7 + Math.random() ** 3 * 2.6, 0, Math.PI * 2);
    g.fillStyle = light ? `rgba(240,255,250,${0.15 + Math.random() * 0.35})` : `rgba(10,40,44,${0.15 + Math.random() * 0.25})`;
    g.fill();
  }
});

// ───────── 세포의 바탕 ─────────
// shape(각도)는 그 방향 가장자리의 [x, y]를 돌려준다
function outline(shape, n = 40) {
  const path = new Path2D();
  const points = Array.from({ length: n }, (_, i) => shape(i / n * TAU));
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  path.moveTo(...middle(points[n - 1], points[0]));
  for (let i = 0; i < n; i++) path.quadraticCurveTo(...points[i], ...middle(points[i], points[(i + 1) % n]));
  path.closePath();
  return path;
}

function roundShape(r, seed, wobble = 1) {
  return (a) => {
    const q = r * (1 + wobble * (0.03 * Math.sin(a * 3 + time * 1.4 + seed) + 0.02 * Math.sin(a * 5 - time * 1.1 + seed)));
    return [Math.cos(a) * q, Math.sin(a) * q];
  };
}

// 살짝 휘는 막대 모양
function rodShape(r, seed, length, width) {
  const power = (v, n) => Math.sign(v) * Math.abs(v) ** n;
  return (a) => {
    const x = power(Math.cos(a), 0.72);
    const bend = Math.sin(time * 1.3 + seed) * 0.12 * x * x;
    return [x * r * length, (power(Math.sin(a), 0.85) * width + bend) * r];
  };
}

// 천적의 몸에 돋은 가시
function spines(r, shape, count = 30) {
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU;
    const [x, y] = shape(a), [lx, ly] = shape(a - 0.035), [rx, ry] = shape(a + 0.035);
    const long = 1.13 + 0.02 * Math.sin(time * 3 + i * 2);
    ctx.moveTo(lx, ly);
    ctx.lineTo(x * long, y * long);
    ctx.lineTo(rx, ry);
  }
  ctx.fillStyle = rgba(RIM.danger, 0.75);
  ctx.fill();
}

// 속이 비치는 몸과 흐르는 알갱이를 그리고 inside로 세포 안을 채운 뒤 막을 덮는다
function body(path, r, color, kind, { alert = false, seed = 0, grain = 0.5, inside } = {}) {
  const tint = mix(color, GLASS, 0.4);
  const fill = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 1.15);
  fill.addColorStop(0, rgba(tint, 0.07));
  fill.addColorStop(0.65, rgba(tint, 0.15));
  fill.addColorStop(1, rgba(lighter(tint, 0.2), 0.42));
  ctx.fillStyle = fill;
  ctx.fill(path);

  ctx.save();
  ctx.clip(path);
  ctx.save();
  ctx.globalAlpha *= grain;
  ctx.rotate(time * 0.09 + seed);
  ctx.drawImage(granules, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
  ctx.restore();
  if (inside) inside();
  if (alert) {
    ctx.fillStyle = 'rgba(255,84,68,0.42)';
    ctx.fill(path);
  }
  ctx.restore();

  const line = 1 / scale;
  ctx.strokeStyle = rgba(RIM[kind], 0.3);
  ctx.lineWidth = (kind === 'me' ? 6 : 4.5) * line;
  ctx.stroke(path);
  ctx.strokeStyle = rgba(lighter(RIM[kind], 0.2), 0.95);
  ctx.lineWidth = (kind === 'me' ? 2.6 : kind === 'even' ? 1.2 : 1.8) * line;
  ctx.stroke(path);
}

function halo(r, kind, sx = 1, sy = 1) {
  ctx.save();
  ctx.scale(sx, sy);
  stamp('aura', RIM[kind], 0, 0, r * 1.6, HALO[kind]);
  ctx.restore();
}

// ───────── 세포 안의 구조 ─────────
function nucleus(x, y, r) {
  stamp('solid', NUCLEUS, x, y, r);
  stamp('ball', NUCLEUS, x, y, r, 0.8);
  stamp('solid', [128, 118, 172], x + r * 0.2, y + r * 0.12, r * 0.38);
}

function mitochondrion(x, y, angle, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.48, 0, 0, TAU);
  ctx.fillStyle = rgba(ORGANELLE, 0.28);
  ctx.fill();
  ctx.strokeStyle = rgba(ORGANELLE, 0.6);
  ctx.lineWidth = r * 0.1;
  ctx.stroke();
  // 안쪽 주름
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    const side = i % 2 ? 1 : -1;
    ctx.moveTo(i * r * 0.32, side * r * 0.38);
    ctx.lineTo(i * r * 0.32, -side * r * 0.12);
  }
  ctx.stroke();
  ctx.restore();
}

// 부풀었다가 꺼지며 물을 퍼내는 주머니
function contractileVacuole(x, y, r, phase) {
  const t = (time * 0.35 + phase) % 1;
  const size = r * (t < 0.85 ? 0.35 + 0.65 * t / 0.85 : 1 - (t - 0.85) / 0.15 * 0.65);
  stamp('ball', [196, 232, 240], x, y, size, 0.9);
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU;
    ctx.moveTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    ctx.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7);
  }
  ctx.strokeStyle = 'rgba(215,240,245,0.45)';
  ctx.lineWidth = r * 0.14;
  ctx.stroke();
}

// 끝으로 갈수록 가늘어지는 팔이나 촉수. point(t)는 t(0~1) 위치의 [x, y]
function tapered(point, from, to, steps = 12) {
  const left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = point(t), [nx, ny] = point(Math.min(1, t + 0.02)), [px, py] = point(Math.max(0, t - 0.02));
    const dx = nx - px, dy = ny - py, l = Math.hypot(dx, dy) || 1;
    const w = (from + (to - from) * t) / 2;
    left.push([x - dy / l * w, y + dx / l * w]);
    right.unshift([x + dy / l * w, y - dx / l * w]);
  }
  ctx.beginPath();
  for (const p of left) ctx.lineTo(...p);
  const [ex, ey] = point(1), [bx, by] = point(0.96);
  const a = Math.atan2(ey - by, ex - bx);
  ctx.arc(ex, ey, to / 2, a + Math.PI / 2, a - Math.PI / 2, true);
  for (const p of right) ctx.lineTo(...p);
}

// 가는 편모
function flagellum(r, side, length, seed, color) {
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    ctx.lineTo(-r * (0.95 + t * length), r * (side * (1 - t * 0.4) + Math.sin(t * 11 - time * 12 + seed) * 0.15 * Math.min(1, t * 2)));
  }
  ctx.strokeStyle = rgba(lighter(color, 0.45), 0.7);
  ctx.lineWidth = Math.max(1 / scale, r * 0.035);
  ctx.stroke();
}

// ───────── 기본 생물과 나 ─────────
function drawCell(c, stage, kind, cells) {
  const r = c.r, color = STAGES[stage].color;
  const alert = c.windup > 0 || c.lunge > 0;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.heading);
  ctx.lineCap = ctx.lineJoin = 'round';
  halo(r, kind);
  if (stage < 2) drawBacterium(c, r, stage, color, kind, alert);
  else if (stage < 4) drawEukaryote(c, r, stage, color, kind, alert, cells);
  else drawAnimal(c, r, color, kind, alert, cells);
  ctx.restore();
}

function drawBacterium(c, r, stage, color, kind, alert) {
  if (stage === 1) for (const side of [-0.35, -0.1, 0.15, 0.38]) flagellum(r, side, 1.35, c.seed + side * 9, color);
  const shape = rodShape(r, c.seed, 1.14, 0.8);
  // 표면의 짧은 털
  ctx.beginPath();
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * TAU, [x, y] = shape(a);
    ctx.moveTo(x, y);
    ctx.lineTo(x * 1.1 + Math.sin(time * 5 + i) * r * 0.02, y * 1.12);
  }
  ctx.strokeStyle = rgba(lighter(color, 0.4), 0.45);
  ctx.lineWidth = 0.9 / scale;
  ctx.stroke();
  if (kind === 'danger') spines(r, shape);
  body(outline(shape), r * 1.1, color, kind, {
    alert, seed: c.seed, grain: 0.75,
    inside() {
      // 핵막 없이 뭉쳐 있는 DNA
      stamp('solid', lighter(color, 0.7), 0, 0, r * 0.55, 0.45);
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60 * TAU;
        ctx.lineTo(Math.cos(t * 2 + c.seed) * r * 0.42 * Math.cos(t * 0.5), Math.sin(t * 5 + time * 0.3) * r * 0.2);
      }
      ctx.strokeStyle = 'rgba(245,255,250,0.5)';
      ctx.lineWidth = r * 0.03;
      ctx.stroke();
    },
  });
}

function eukaryoteInside(c, r) {
  // 세포질이 천천히 돌면서 소기관을 나른다
  const flow = time * 0.12 + c.seed;
  stamp('ball', [190, 226, 225], Math.cos(flow + 2.6) * r * 0.55, Math.sin(flow + 2.6) * r * 0.55, r * 0.17, 0.75);
  stamp('ball', [190, 226, 225], Math.cos(flow + 5.1) * r * 0.64, Math.sin(flow + 5.1) * r * 0.64, r * 0.11, 0.75);
  for (let i = 0; i < 4; i++) {
    const a = flow + i / 4 * TAU, q = r * (i % 2 ? 0.7 : 0.58);
    mitochondrion(Math.cos(a) * q, Math.sin(a) * q, a + 1.2 + Math.sin(time + i) * 0.2, r * 0.14);
  }
  // 핵을 감싼 막
  ctx.strokeStyle = 'rgba(225,205,240,0.3)';
  ctx.lineWidth = r * 0.025;
  for (const q of [0.4, 0.47]) {
    ctx.beginPath();
    ctx.arc(-r * 0.08, 0, r * q, 0.5, 3.6);
    ctx.stroke();
  }
  nucleus(-r * 0.08, 0, r * 0.33);
}

function colonyCells(r, count) {
  const color = STAGES[3].color;
  for (let i = 0; i < count; i++) {
    const a = i / Math.max(count, MAX_CELLS) * TAU + time * 0.35, x = Math.cos(a) * r * 1.06, y = Math.sin(a) * r * 1.06;
    stamp('ball', color, x, y, r * 0.31);
    stamp('solid', NUCLEUS, x, y, r * 0.11, 0.85);
  }
}

function drawEukaryote(c, r, stage, color, kind, alert, cells) {
  if (stage === 2) flagellum(r, 0, 1.2, c.seed, color);
  if (stage === 3) colonyCells(r, cells === undefined ? 7 : cells);
  const shape = roundShape(r, c.seed);
  if (kind === 'danger') spines(r, shape);
  body(outline(shape), r, color, kind, { alert, seed: c.seed, inside: () => eukaryoteInside(c, r) });
}

function drawAnimal(c, r, color, kind, alert, cells) {
  for (let k = 0; k < 7; k++) {
    const a = 0.75 + k / 6 * (TAU - 1.5);
    ctx.save();
    ctx.rotate(a);
    clearLimb((t) => [r * (1 + t * 0.58), r * Math.sin(t * 4 - time * 3.5 + k + c.seed) * 0.14 * t], r * 0.13, r * 0.02, color);
    ctx.restore();
  }
  colonyCells(r, cells || 0);
  const shape = roundShape(r, c.seed, 0.8);
  if (kind === 'danger') spines(r, shape);
  body(outline(shape), r, color, kind, {
    alert, seed: c.seed, grain: 0.3,
    inside() {
      bodyWall(r, c.seed, color, 0.84);
      // 속이 비치는 소화관
      ctx.beginPath();
      ctx.moveTo(r * 0.95, 0);
      ctx.bezierCurveTo(r * 0.5, -r * 0.08, r * 0.45, -r * 0.4, -r * 0.05, -r * 0.36);
      ctx.bezierCurveTo(-r * 0.65, -r * 0.32, -r * 0.65, r * 0.32, -r * 0.05, r * 0.36);
      ctx.bezierCurveTo(r * 0.45, r * 0.4, r * 0.5, r * 0.08, r * 0.95, 0);
      ctx.fillStyle = rgba(ORGANELLE, 0.14);
      ctx.fill();
      ctx.strokeStyle = rgba(lighter(color, 0.6), 0.4);
      ctx.lineWidth = r * 0.025;
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        stamp('solid', [190, 206, 130], Math.sin(i * 2.3 + time * 0.5) * r * 0.26 - r * 0.08, Math.cos(i * 1.7 + time * 0.4) * r * 0.14, r * 0.08);
      }
    },
  });
}

// 맑고 가는 팔이나 촉수
function clearLimb(point, from, to, color, steps = 12) {
  tapered(point, from, to, steps);
  ctx.fillStyle = rgba(mix(color, GLASS, 0.5), 0.2);
  ctx.fill();
  ctx.strokeStyle = rgba(mix(color, GLASS, 0.5), 0.6);
  ctx.lineWidth = 1 / scale;
  ctx.stroke();
}

// 다세포 생물의 두 겹 몸벽
function bodyWall(r, seed, color, inner) {
  ctx.strokeStyle = rgba(lighter(color, 0.6), 0.32);
  ctx.lineWidth = r * 0.022;
  ctx.stroke(outline(roundShape(r * inner, seed, 0.8)));
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * TAU;
    ctx.moveTo(Math.cos(a) * r * inner, Math.sin(a) * r * inner);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.strokeStyle = rgba(lighter(color, 0.6), 0.2);
  ctx.stroke();
}

// ───────── 특별한 생물 ─────────
const SPECIES_ART = {
  ecoli(c, r, color, kind) {
    ctx.rotate(c.heading);
    halo(r, kind, 1.25, 0.75);
    for (const side of [-0.3, 0, 0.3]) flagellum(r, side, 1.9, c.seed + side * 8, color);
    body(outline(rodShape(r, c.seed, 1.25, 0.6), 28), r * 1.15, color, kind, {
      seed: c.seed, grain: 0.7,
      inside: () => stamp('solid', [255, 250, 225], 0, 0, r * 0.5, 0.45),
    });
  },

  cyano(c, r, color, kind) {
    ctx.rotate(c.heading);
    halo(r, kind, 1.3, 0.5);
    const bead = (i) => [i * r * 0.36, Math.sin(time * 1.1 + i * 0.8 + c.seed) * r * 0.13];
    // 사슬을 감싼 투명한 점액층
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) ctx.lineTo(...bead(i));
    ctx.strokeStyle = rgba(lighter(color, 0.5), 0.1);
    ctx.lineWidth = r * 0.78;
    ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      const [x, y] = bead(i);
      const special = i === 1;   // 질소를 고정하는 크고 맑은 세포
      stamp('ball', special ? [205, 225, 150] : color, x, y, r * (special ? 0.32 : 0.26));
      if (!special) stamp('solid', color, x, y, r * 0.2, 0.9);
    }
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      const [x, y] = bead(i), q = r * (i === 1 ? 0.3 : 0.24);
      ctx.moveTo(x + q, y);
      ctx.arc(x, y, q, 0, TAU);
    }
    ctx.strokeStyle = rgba(RIM[kind], 0.75);
    ctx.lineWidth = 1.2 / scale;
    ctx.stroke();
  },

  paramecium(c, r, color, kind) {
    ctx.rotate(c.heading);
    halo(r, kind, 1.3, 0.68);
    // 앞은 둥글고 뒤로 갈수록 뾰족한 짚신 모양
    const shape = (a) => [Math.cos(a) * r * 1.28, Math.sin(a) * r * (0.5 - 0.1 * Math.cos(a)) + Math.sin(Math.cos(a) * 2.4) * r * 0.07];
    // 물결치듯 움직이는 섬모
    ctx.beginPath();
    for (let i = 0; i < 84; i++) {
      const a = i / 84 * TAU, [x, y] = shape(a), beat = Math.sin(time * 15 - i * 0.55);
      ctx.moveTo(x, y);
      ctx.lineTo(x * 1.06 - r * (0.05 + 0.07 * beat), y + Math.sin(a) * r * (0.17 + 0.03 * beat));
    }
    ctx.strokeStyle = rgba(lighter(color, 0.4), 0.7);
    ctx.lineWidth = 0.9 / scale;
    ctx.stroke();
    body(outline(shape), r * 1.2, color, kind, {
      seed: c.seed,
      inside() {
        ctx.save();
        ctx.scale(1.3, 0.8);
        nucleus(-r * 0.04, 0, r * 0.24);
        ctx.restore();
        contractileVacuole(r * 0.74, -r * 0.05, r * 0.14, 0);
        contractileVacuole(-r * 0.76, r * 0.02, r * 0.14, 0.5);
        for (let i = 0; i < 5; i++) {
          const a = time * 0.25 + i * 1.3 + c.seed;
          stamp('solid', [128, 140, 70], Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.24, r * 0.075, 0.8);
        }
        // 먹이가 들어가는 홈
        ctx.beginPath();
        ctx.moveTo(r * 0.55, r * 0.44);
        ctx.quadraticCurveTo(r * 0.3, r * 0.05, r * 0.02, r * 0.26);
        ctx.strokeStyle = 'rgba(20,40,60,0.5)';
        ctx.lineWidth = r * 0.07;
        ctx.stroke();
      },
    });
  },

  volvox(c, r, color, kind) {
    halo(r, kind);
    const path = new Path2D();
    path.arc(0, 0, r, 0, TAU);
    body(path, r, color, kind, {
      seed: c.seed, grain: 0.12,
      inside() {
        const spin = time * 0.3 + c.seed;
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU - spin * 0.6;
          stamp('solid', [110, 190, 96], Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.16, 0.6);
          stamp('ball', [130, 205, 110], Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * (0.19 + 0.04 * (i % 3)), 0.95);
        }
        // 공 표면에 고르게 박혀 도는 작은 세포들
        for (const front of [false, true]) {
          ctx.beginPath();
          for (let i = 0; i < 80; i++) {
            const y = 1 - (i + 0.5) / 80 * 2, ring = Math.sqrt(1 - y * y), a = i * 2.39996 + spin;
            if (Math.sin(a) > 0 !== front) continue;
            const x = Math.cos(a) * ring * r * 0.97, q = r * (front ? 0.032 : 0.02);
            ctx.moveTo(x + q, y * r * 0.97);
            ctx.arc(x, y * r * 0.97, q, 0, TAU);
          }
          ctx.fillStyle = front ? 'rgba(190,245,160,0.7)' : 'rgba(150,215,140,0.28)';
          ctx.fill();
        }
      },
    });
  },

  tardigrade(c, r, color, kind) {
    ctx.rotate(c.heading);
    halo(r, kind, 1.15, 0.95);
    // 발톱이 달린 통통한 다리 여덟 개
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const x = r * (0.58 - i * 0.42), swing = Math.sin(time * 5 + i * 1.6 + side) * r * 0.1;
        tapered((t) => [x + swing * t, side * r * (0.5 + t * 0.46)], r * 0.36, r * 0.2, 4);
        ctx.fillStyle = rgba(mix(color, GLASS, 0.4), 0.3);
        ctx.fill();
        ctx.strokeStyle = rgba(mix(color, GLASS, 0.4), 0.6);
        ctx.lineWidth = 1 / scale;
        ctx.stroke();
        ctx.beginPath();
        for (const claw of [-0.08, 0, 0.08]) {
          ctx.moveTo(x + swing + claw * r * 0.7, side * r * 0.95);
          ctx.lineTo(x + swing + claw * r * 1.5, side * r * 1.08);
        }
        ctx.strokeStyle = rgba(lighter(color, 0.5), 0.9);
        ctx.lineWidth = r * 0.03;
        ctx.stroke();
      }
    }
    const shape = (a) => {
      const folds = 1 + 0.035 * Math.cos(Math.cos(a) * 15);
      return [Math.cos(a) * r * 1.12, Math.sin(a) * r * (0.66 - 0.07 * Math.cos(a)) * folds];
    };
    body(outline(shape, 60), r * 1.1, color, kind, {
      seed: c.seed, grain: 0.5,
      inside() {
        stamp('solid', [196, 176, 120], -r * 0.15, 0, r * 0.4, 0.6);
        // 껍질의 주름
        for (let i = -4; i <= 3; i++) {
          const x = i * r * 0.23;
          ctx.beginPath();
          ctx.moveTo(x, -r * 0.7);
          ctx.quadraticCurveTo(x + r * 0.13, 0, x, r * 0.7);
          ctx.strokeStyle = 'rgba(70,60,50,0.22)';
          ctx.lineWidth = r * 0.03;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,235,210,0.22)';
          ctx.translate(r * 0.035, 0);
          ctx.stroke();
          ctx.translate(-r * 0.035, 0);
        }
        ctx.fillStyle = 'rgba(20,30,34,0.75)';
        for (const side of [-1, 1]) {
          disc(r * 0.8, side * r * 0.2, r * 0.045);
          ctx.fill();
        }
      },
    });
    // 둥근 주둥이
    stamp('ball', color, r * 1.12, 0, r * 0.2);
    if (c.armor) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 1.16, 0, 0, TAU);
      ctx.fillStyle = 'rgba(250,240,215,0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(252,240,212,0.9)';
      ctx.lineWidth = 3.5 / scale;
      ctx.stroke();
    }
  },

  hydra(c, r, color, kind) {
    const t = c.flip > 0 ? 1 - c.flip / FLIP_TIME : 0;
    const lift = Math.sin(Math.PI * t);
    const length = (kind === 'danger' ? TENTACLE_RANGE / scale : r * 0.5) * (1 - 0.75 * lift);
    if (c.windup > 0) ctx.translate(Math.sin(time * 45) * r * 0.05, 0);
    if (c.flip > 0) {
      // 진행 방향으로 몸이 접혔다 펴지며 반 바퀴 넘어간다
      ctx.rotate(c.heading);
      ctx.scale(Math.max(0.35, Math.abs(Math.cos(Math.PI * t))), 1 + 0.2 * lift);
    }
    halo(r, kind);
    for (let k = 0; k < 9; k++) {
      const point = (q) => [r * 0.99 + (length + r * 0.01) * q, Math.sin(q * 5 - time * 1.8 + k * 1.7) * r * 0.2 * q];
      ctx.save();
      ctx.rotate(k / 9 * TAU + Math.sin(time * 0.7 + k) * 0.12);
      clearLimb(point, r * 0.17, r * 0.03, color, 16);
      ctx.restore();
    }
    const shape = roundShape(r, c.seed, 0.8);
    if (kind === 'danger') spines(r, shape, 36);
    body(outline(shape), r, color, kind, {
      seed: c.seed, grain: 0.5,
      inside() {
        bodyWall(r, c.seed, color, 0.8);
        if (c.windup > 0) stamp('solid', [255, 235, 205], 0, 0, r * 0.95, 0.8);
        // 별 모양으로 오므린 입
        stamp('ball', lighter(color, 0.3), 0, 0, r * 0.4);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
        }
        ctx.strokeStyle = rgba(lighter(color, 0.5), 0.55);
        ctx.lineWidth = r * 0.03;
        ctx.stroke();
      },
    });
  },

  amoeba(c, r, color, kind) {
    halo(r * 1.05, kind);
    const shape = (a) => {
      const q = r * (0.97 + 0.15 * Math.sin(a * 4 + time * 0.8 + c.seed) + 0.08 * Math.sin(a * 7 - time * 1.1 + c.seed) + 0.04 * Math.sin(a * 11 + time));
      return [Math.cos(a) * q, Math.sin(a) * q];
    };
    if (c.arm > 0) {
      // 몸이 늘어나 만들어진 헛발
      const tip = c.r + armLength(c), x = Math.cos(c.armAngle), y = Math.sin(c.armAngle);
      const root = Math.min(tip, Math.hypot(...shape(c.armAngle)) * 0.6);
      // 몸 안쪽에 겹치는 부분은 비쳐 보이지 않게 잘라 낸다
      const outside = new Path2D();
      outside.rect(-tip * 2, -tip * 2, tip * 4, tip * 4);
      outside.addPath(outline(shape, 56));
      ctx.save();
      ctx.clip(outside, 'evenodd');
      const point = (t) => {
        const side = Math.sin(t * 7 + time * 5) * r * 0.05 * t, far = root + (tip - root) * t;
        return [x * far - y * side, y * far + x * side];
      };
      tapered(point, r * 0.8, r * 0.3, 14);
      ctx.fillStyle = 'rgba(255,110,95,0.35)';
      ctx.fill();
      ctx.strokeStyle = rgba(RIM[kind], 0.95);
      ctx.lineWidth = 1.6 / scale;
      ctx.stroke();
      for (let i = 2; i < 9; i++) stamp('solid', [255, 215, 205], ...point((i / 9 + time * 0.6) % 1), r * 0.05, 0.8);
      ctx.restore();
    }
    if (kind === 'danger') spines(r, shape, 34);
    body(outline(shape, 56), r * 1.1, color, kind, {
      alert: c.windup > 0 || c.arm > 0, seed: c.seed, grain: 0.95,
      inside() {
        // 가장자리는 맑고 안쪽은 탁하다
        stamp('solid', mix(color, GLASS, 0.5), 0, 0, r * 0.8, 0.35);
        contractileVacuole(-r * 0.42, r * 0.3, r * 0.2, 0.2);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.15 + time * 0.16 + c.seed, q = r * (0.45 + 0.2 * Math.sin(i * 3 + time * 0.3));
          stamp(i % 2 ? 'ball' : 'solid', i % 2 ? [226, 218, 180] : [186, 200, 130], Math.cos(a) * q, Math.sin(a) * q, r * (0.08 + 0.02 * (i % 3)), 0.85);
        }
        nucleus(r * 0.16, -r * 0.12, r * 0.27);
      },
    });
  },
};

function drawSpecies(c, kind) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.lineCap = ctx.lineJoin = 'round';
  SPECIES_ART[c.species](c, c.r, SPECIES[c.species].color, kind);
  ctx.restore();
}

// ───────── 생물 그림 저장 ─────────
// 세부 묘사가 많아 매번 그리면 느리다. 생물마다 작은 캔버스에 그려 두고 몇 장면마다 새로 그린다.
// 위치와 방향은 매번 반영하므로 움직임은 부드럽다.
const REDRAW_EVERY = 4;
const UPRIGHT = new Set(['volvox', 'amoeba', 'hydra']);   // 방향에 따라 몸을 돌리지 않는 생물
let frameCount = 0;

function drawLive(c, kind) {
  if (c.species) drawSpecies(c, kind);
  else drawCell(c, stageOf(c.r), kind);
}

function drawCreature(c, kind) {
  // 공격하거나 공중제비를 넘는 동안은 빠르게 변하므로 바로 그린다
  if (c.windup > 0 || c.lunge > 0 || c.arm > 0 || c.flip > 0) {
    c.art = null;
    drawLive(c, kind);
    return;
  }
  const reach = c.species === 'hydra' && kind === 'danger' ? c.r * 1.2 + TENTACLE_RANGE / scale : c.r * (c.species === 'ecoli' ? 3 : 2.4);
  let art = c.art;
  const stale = !art || art.kind !== kind || art.stage !== stageOf(c.r) || art.armor !== c.armor
    || Math.abs(art.scale / scale - 1) > 0.05 || frameCount - art.frame >= REDRAW_EVERY;
  if (stale) {
    const size = Math.ceil(reach * 2 * scale * dpr);
    if (!art) {
      const image = document.createElement('canvas');
      image.width = image.height = 0;
      // 생물마다 새로 그리는 때를 엇갈리게 한다
      art = c.art = { image, pen: image.getContext('2d'), offset: Math.floor(c.seed * 7) % REDRAW_EVERY };
      art.frame = frameCount - art.offset;
    } else {
      art.frame = frameCount;
    }
    if (art.image.width < size || art.image.width > size * 1.3) art.image.width = art.image.height = Math.ceil(size * 1.08);
    Object.assign(art, { kind, stage: stageOf(c.r), armor: c.armor, scale });
    const screen = ctx, heading = c.heading, half = art.image.width / 2;
    ctx = art.pen;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, half * 2, half * 2);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, half, half);
    ctx.translate(-c.x, -c.y);
    c.heading = 0;
    drawLive(c, kind);
    c.heading = heading;
    ctx = screen;
  }
  const half = art.image.width / 2 / (art.scale * dpr);
  ctx.save();
  ctx.translate(c.x, c.y);
  if (!UPRIGHT.has(c.species)) ctx.rotate(c.heading);
  ctx.drawImage(art.image, -half, -half, half * 2, half * 2);
  ctx.restore();
}

// ───────── 보스: 윤충 ─────────
// 털이 줄지어 차례로 움직여서 바퀴가 도는 것처럼 보인다
function corona(x, y, R, spin, color, fast) {
  stamp('ball', mix(color, GLASS, 0.5), x, y, R);
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU, wave = Math.sin(i * 1.4 - spin * 3);
    const q = R * (1.28 + 0.14 * wave), lean = 0.25 * wave;
    ctx.moveTo(x + Math.cos(a) * R * 0.98, y + Math.sin(a) * R * 0.98);
    ctx.lineTo(x + Math.cos(a + lean) * q, y + Math.sin(a + lean) * q);
  }
  ctx.strokeStyle = rgba(lighter(color, 0.5), 0.75);
  ctx.lineWidth = Math.max(1 / scale, R * 0.035);
  ctx.stroke();
  if (fast) {
    // 빠르게 돌 때 흐릿하게 남는 자국
    ctx.beginPath();
    ctx.arc(x, y, R * 1.25, spin, spin + 2.2);
    ctx.moveTo(x + Math.cos(spin + Math.PI) * R * 1.25, y + Math.sin(spin + Math.PI) * R * 1.25);
    ctx.arc(x, y, R * 1.25, spin + Math.PI, spin + Math.PI + 2.2);
    ctx.strokeStyle = rgba(lighter(color, 0.6), 0.35);
    ctx.lineWidth = R * 0.12;
    ctx.stroke();
  }
}

// 소용돌이가 닿는 범위와 빨려 드는 물살. 몸을 기준으로 앞쪽(+x)에 그린다
function vortex(b, r) {
  const range = BOSS.suckRange / scale + r * 0.4, mouth = r * 1.1;
  const ready = b.mode === 'windup' ? 1 - b.timer / bossTime(b, 'windup') : 1;
  ctx.beginPath();
  ctx.moveTo(mouth, 0);
  ctx.arc(mouth, 0, range, -BOSS.cone, BOSS.cone);
  ctx.closePath();
  ctx.fillStyle = `rgba(200,240,255,${0.04 + 0.08 * ready})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(220,248,255,${0.12 + 0.25 * ready})`;
  ctx.lineWidth = 1.5 / scale;
  ctx.setLineDash([8 / scale, 8 / scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (b.mode !== 'suck') return;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const t = (time * 0.9 + i * 0.618) % 1, side = ((i * 0.37) % 1) * 2 - 1;
    const point = (q) => {
      const a = side * BOSS.cone * 0.9 * (1 - q * 0.7) + (1 - q) * 0.5 * Math.sign(side);
      const dist = (range - r * 0.2) * (1 - q) + r * 0.2;
      return [mouth + Math.cos(a) * dist, Math.sin(a) * dist];
    };
    ctx.moveTo(...point(t));
    ctx.lineTo(...point(Math.min(1, t + 0.12)));
  }
  ctx.strokeStyle = 'rgba(225,250,255,0.5)';
  ctx.lineWidth = 2 / scale;
  ctx.stroke();
}

function drawBoss(b) {
  const r = b.r, color = SPECIES.rotifer.color;
  const tired = b.mode === 'rest' && !b.dying;
  const kind = tired ? 'prey' : 'danger';
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.dying > 0) {
    ctx.globalAlpha = Math.max(0, b.dying / BOSS_DYING);
    ctx.scale(0.6 + 0.4 * b.dying / BOSS_DYING, 0.6 + 0.4 * b.dying / BOSS_DYING);
  }
  ctx.rotate(b.heading);
  ctx.lineCap = ctx.lineJoin = 'round';
  if (b.mode === 'windup' || b.mode === 'suck') vortex(b, r);
  halo(r, kind, 1.6, 0.85);

  // 마디가 있는 꼬리와 두 발가락
  // 꼬리를 휘두를 때는 한쪽으로 들었다가 반대쪽으로 크게 친다
  const swing = 1 - b.timer / bossTime(b, b.mode === 'whip' ? 'whip' : 'whipReady');
  const sway = b.mode === 'whipReady' ? -1.6 * swing : b.mode === 'whip' ? -1.6 + 3.2 * swing : Math.sin(time * 1.6 + b.seed);
  const bend = b.mode === 'whip' || b.mode === 'whipReady' ? sway * 0.6 : 0;   // 꼬리 전체를 크게 돌린다
  const foot = (t) => {
    const x = -r * t * 1.05, y = r * (Math.sin(t * 2.5 + time * 2) * 0.1 * t + sway * 0.3 * t * t);
    return [-r * 0.75 + x * Math.cos(bend) - y * Math.sin(bend), x * Math.sin(bend) + y * Math.cos(bend)];
  };
  clearLimb(foot, r * 0.55, r * 0.16, color, 14);
  ctx.beginPath();
  for (let i = 1; i <= 4; i++) {
    const [x, y] = foot(i / 5), w = r * (0.55 - (0.39 * i) / 5) / 2;
    ctx.moveTo(x, y - w);
    ctx.lineTo(x, y + w);
  }
  ctx.strokeStyle = rgba(lighter(color, 0.5), 0.35);
  ctx.lineWidth = 1 / scale;
  ctx.stroke();
  const [tx, ty] = foot(1);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(tx, ty);
    tapered((t) => [-r * 0.28 * t, side * r * 0.1 * t], r * 0.09, r * 0.02, 5);
    ctx.fillStyle = rgba(mix(color, GLASS, 0.5), 0.3);
    ctx.fill();
    ctx.strokeStyle = rgba(mix(color, GLASS, 0.5), 0.6);
    ctx.lineWidth = 1 / scale;
    ctx.stroke();
    ctx.restore();
  }

  const shape = (a) => {
    const c = Math.cos(a), w = r * 0.62 * (1 - 0.22 * Math.max(0, c) ** 3);
    return [c * r * 0.95 - r * 0.1, Math.sin(a) * w * (1 + 0.03 * Math.sin(a * 3 + time * 2))];
  };
  body(outline(shape, 48), r, color, kind, {
    alert: b.mode === 'windup' || b.mode === 'aim' || b.mode === 'whipReady' || b.mode === 'charge', seed: b.seed, grain: 0.4,
    inside() {
      // 몸통의 마디
      ctx.strokeStyle = rgba(lighter(color, 0.6), 0.18);
      ctx.lineWidth = r * 0.02;
      for (const x of [-0.75, -0.45, 0.3]) {
        ctx.beginPath();
        ctx.ellipse(x * r, 0, r * 0.08, r * 0.6, 0, 0, TAU);
        ctx.stroke();
      }
      // 위와 장, 그 안을 도는 먹이 알갱이
      stamp('solid', [206, 196, 130], -r * 0.22, 0, r * 0.42, 0.45);
      stamp('ball', [226, 214, 160], -r * 0.22, 0, r * 0.42);
      for (let i = 0; i < 5; i++) {
        const a = time * 0.8 + i * 1.3;
        stamp('solid', [176, 196, 112], -r * 0.22 + Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.2, r * 0.06);
      }
      // 알
      stamp('ball', [235, 225, 190], -r * 0.7, r * 0.25, r * 0.15);
      // 씹는 턱. 빨아들일 때는 빠르게 움직인다
      const chew = Math.sin(time * (b.mode === 'suck' ? 18 : 5)) * 0.25;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(r * 0.42, 0);
        ctx.rotate(side * (0.4 + chew));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.12, side * r * 0.1, r * 0.22, side * r * 0.02);
        ctx.quadraticCurveTo(r * 0.12, side * r * 0.03, 0, 0);
        ctx.fillStyle = 'rgba(240,230,200,0.7)';
        ctx.fill();
        ctx.restore();
      }
      if (b.hurt > 0) stamp('solid', [255, 255, 255], 0, 0, r * 1.2, b.hurt * 2);
    },
  });
  // 머리의 바퀴 두 개. 지치면 오므린다
  const fast = b.mode === 'suck' || (b.mode === 'windup' && b.timer < bossTime(b, 'windup') * 0.5);
  for (const side of [-1, 1]) corona(r * (0.62 + 0.36 * b.open), side * r * 0.3 * b.open, r * 0.3 * b.open, b.spin * side, color, fast);

  ctx.restore();
}

// 보스가 화면 밖에 있으면 가장자리에 방향을 표시한다
function drawBossPointer(b) {
  const x = W / 2 + (b.x - player.x) * scale, y = H / 2 + (b.y - player.y) * scale;
  const margin = 40;
  if (x > -b.r * scale && x < W + b.r * scale && y > -b.r * scale && y < H + b.r * scale) return;
  const a = Math.atan2(y - H / 2, x - W / 2);
  const reach = Math.min((W / 2 - margin) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - margin) / Math.abs(Math.sin(a) || 1e-6));
  ctx.save();
  ctx.translate(W / 2 + Math.cos(a) * reach, H / 2 + Math.sin(a) * reach);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fillStyle = `rgba(255,107,94,${0.65 + 0.3 * Math.sin(time * 6)})`;
  ctx.fill();
  ctx.restore();
}

// ───────── 배경과 능력 표시 ─────────
const wrap = (v, size) => ((v % size) + size) % size;

// 화면 전체를 덮는 그러데이션은 창 크기가 바뀔 때만 새로 만든다
let water = null, lens = null;
function prepareScreen() {
  if (water && water.width === W && water.height === H) return;
  const full = (stops, inner, outer) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const light = g.createRadialGradient(W / 2, H / 2, inner, W / 2, H / 2, outer);
    for (const [at, color] of stops) light.addColorStop(at, color);
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
    return c;
  };
  water = full([[0, '#1b5350'], [0.6, '#0e3536'], [1, '#051416']], 0, Math.hypot(W, H) / 2);
  // 접안렌즈처럼 가장자리가 어두워진다
  lens = full([[0, 'rgba(0,6,8,0)'], [1, 'rgba(0,6,8,0.62)']], Math.min(W, H) * 0.46, Math.hypot(W, H) * 0.54);
}

function drawBackground() {
  prepareScreen();
  ctx.drawImage(water, 0, 0, W, H);
  // 물속에 떠다니는 찌꺼기
  for (let i = 0; i < 60; i++) {
    const depth = 0.2 + (i % 5) * 0.13;
    const x = wrap(i * 197.3 - player.x * scale * depth, W + 40) - 20;
    const y = wrap(i * 331.7 + (i * i * 13) % 170 - player.y * scale * depth + time * 4, H + 40) - 20;
    stamp('solid', [196, 230, 214], x, y, 1.5 + (i % 5) * 1.1, 0.12 + depth * 0.3);
  }
}

function drawAbilities() {
  const p = player;
  if (p.snared > 0) {
    disc(p.x, p.y, p.r * 1.18);
    ctx.strokeStyle = rgba(SPECIES.hydra.color, 0.9);
    ctx.lineWidth = 4 / scale;
    ctx.stroke();
  }
  if (has('poison')) stamp('glow', [186, 226, 84], p.x, p.y, (p.r + POISON_RANGE / scale) * 1.15, 0.13);
  if (has('wall') && p.wallTimer <= 0) {
    // 육각형이 이어진 단단한 벽
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU + time * 0.1, q = p.r * (i % 2 ? 1.25 : 1.33);
      ctx.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(150,210,255,0.35)';
    ctx.lineWidth = 6 / scale;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(205,235,255,0.95)';
    ctx.lineWidth = 1.6 / scale;
    ctx.stroke();
  }
  if (p.spore > 0) {
    stamp('solid', [196, 168, 112], p.x, p.y, p.r * 1.3);
    disc(p.x, p.y, p.r * 1.2);
    ctx.strokeStyle = '#fff1cf';
    ctx.lineWidth = 3 / scale;
    ctx.stroke();
  }
}

function draw() {
  // 창 크기나 배율이 바뀌거나 브라우저가 캔버스를 초기화해도 화면 전체에 그린다
  if (W !== innerWidth || H !== innerHeight || dpr !== screenRatio()) resize();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  frameCount++;
  drawBackground();
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-player.x, -player.y);

  for (const f of foods) {
    const r = (5 + Math.sin(time * 3 + f.seed)) / scale;
    stamp('glow', [240, 226, 130], f.x, f.y, r * 2, 0.3);
    stamp('solid', [246, 232, 140], f.x, f.y, r * 1.1);
    stamp('solid', [255, 246, 190], f.x, f.y, r * 0.7);
    stamp('ball', [240, 226, 130], f.x, f.y, r);
  }

  // 작은 것부터 그려서 큰 생물이 위에 보이게 한다
  creatures.sort((a, b) => a.r - b.r);
  const R = viewRadius();
  for (const c of creatures) {
    // 화면 밖의 생물은 그리지 않는다 (촉수와 팔 길이만큼 여유를 둔다)
    if (Math.hypot(c.x - player.x, c.y - player.y) > R + c.r * 2 + ARM_LENGTH / scale) continue;
    const kind = canEat(c) ? 'prey' : isDanger(c) ? 'danger' : 'even';
    drawCreature(c, kind);
  }
  if (boss) drawBoss(boss);

  if (state !== 'over' && state !== 'menu') {
    ctx.globalAlpha = player.safe > 0 ? 0.65 + 0.3 * Math.sin(time * 14) : 1;
    drawCell(player, player.stage, 'me', player.cells);
    ctx.globalAlpha = 1;
    drawAbilities();
  }

  for (const q of particles) stamp('ball', q.color, q.x, q.y, q.r * q.life * 1.3, Math.max(0, q.life));
  ctx.restore();
  ctx.drawImage(lens, 0, 0, W, H);
  if (boss && !boss.dying && state !== 'over') drawBossPointer(boss);
}
