'use strict';

// ───────── 1장 보스: 윤충 ─────────
// 머리의 털을 바퀴처럼 돌려 소용돌이를 만들고, 빨려 온 것을 삼킨다.
// 쫓아오다가 공격 묶음(빨아들이기, 연속 돌진 등) 하나를 무작위로 고르고, 끝나면 지쳐서 초록빛이 된다.
// 지쳤을 때만 깎아 먹을 수 있다. 뒤로 돌아가면 꼬리로 친다. 체력이 절반 아래면 더 빠르고 공격이 길어진다.
const BOSS = {
  atUm: 1000,           // 내 크기가 이만큼(µm) 되면 나타난다. 1000 = 1.00 mm
  size: 2.8,            // 내 크기의 몇 배인지
  hp: 8,                // 몇 번 깎아 먹어야 이기는지
  chaseSpeed: 150,      // 쫓아오는 속도 (내 기본 속도는 240)
  catchUp: 270,         // 멀리 떨어졌을 때 따라오는 속도
  chargeSpeed: 640,     // 돌진 속도
  suckRange: 480,       // 소용돌이가 닿는 거리
  suckPower: [360, 390],// 빨아들이는 힘 [처음, 화났을 때]. 어디서나 내 속도보다 세서 가속을 두 번 써야 빠져나간다
  cone: 1.2,            // 소용돌이의 폭 (앞쪽으로 좌우 각도, 라디안)
  suckFalloff: 0.15,    // 소용돌이 끝으로 갈수록 약해지는 정도 (0이면 어디서나 같은 힘)
  // 각 행동을 하는 시간(초): [처음, 화났을 때]
  times: {
    enter: [2.4, 2.4], chase: [1.6, 1.1], windup: [0.9, 0.65], suck: [2.6, 3.0],
    aim: [0.5, 0.4], charge: [0.6, 0.6], rest: [2.7, 2.1], whipReady: [0.45, 0.35], whip: [0.35, 0.35],
  },
  // 쫓아온 뒤 고르는 공격 묶음. 끝은 항상 지침(rest)
  plans: [
    [
      ['windup', 'suck', 'rest'],
      ['aim', 'charge', 'aim', 'charge', 'rest'],
      ['aim', 'charge', 'windup', 'suck', 'rest'],
    ],
    [
      ['windup', 'suck', 'aim', 'charge', 'aim', 'charge', 'rest'],
      ['aim', 'charge', 'aim', 'charge', 'aim', 'charge', 'rest'],
      ['aim', 'charge', 'windup', 'suck', 'aim', 'charge', 'rest'],
    ],
  ],
};
const BOSS_DYING = 1.4;

let boss = null;          // 싸우는 중인 보스
let bossDone = false;     // 이번 판에서 보스를 이겼는지
let checkpoint = null;    // 보스전 직전의 내 상태 (지면 여기서 다시 한다)
let cleared = false;
try { cleared = localStorage.getItem('microbe-cleared') === '1'; } catch { /* 저장을 못 쓰는 환경 */ }

const angry = (b) => b.hp <= b.maxHp / 2;
const bossTime = (b, mode) => BOSS.times[mode][angry(b) ? 1 : 0];

// 보스가 나타나는 크기(반지름). 화면에 보이는 µm 크기에서 거꾸로 계산한다
function bossAt() {
  const a = STAGES[STAGES.length - 2], z = STAGES[STAGES.length - 1];
  return a.radius * (z.radius / a.radius) ** (Math.log(BOSS.atUm / a.um) / Math.log(z.um / a.um));
}

const bossSound = {
  roar() {
    tone(120, 50, 1.2, { type: 'sawtooth', volume: 0.2 });
    tone(180, 70, 1.0, { type: 'triangle', volume: 0.35, delay: 0.1 });
  },
  hurt() {
    tone(320, 110, 0.25, { type: 'square', volume: 0.18 });
    tone(640, 300, 0.12, { volume: 0.25 });
  },
  tired() { tone(300, 150, 0.5, { type: 'triangle', volume: 0.2 }); },
  win() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.4, { type: 'triangle', volume: 0.3, delay: i * 0.12 }));
  },
};

function showNotice(title, text, seconds = 4) {
  const name = document.createElement('b');
  name.textContent = title;
  $('notice').replaceChildren(name, ' ' + text);
  noticeTimer = seconds;
}

function startBoss(intro) {
  const p = player;
  checkpoint = {
    r: p.r, targetR: p.targetR, stage: p.stage, abilities: [...p.abilities], eaten,
  };
  // 다른 천적들은 겁먹고 도망간다
  for (const c of creatures) {
    if (c.r > p.r) {
      c.windup = c.lunge = c.arm = c.flip = 0;
      c.heading = c.wander = Math.atan2(c.y - p.y, c.x - p.x);
      c.fresh = 4;
    }
  }
  const a = rand(0, TAU), dist = viewRadius() * 1.2;
  boss = {
    x: p.x + Math.cos(a) * dist, y: p.y + Math.sin(a) * dist, vx: 0, vy: 0,
    r: p.r * BOSS.size, heading: a + Math.PI, species: 'rotifer', seed: rand(0, 100),
    hp: BOSS.hp, maxHp: BOSS.hp, mode: 'enter', timer: BOSS.times.enter[0],
    hurt: 0, lock: 0, dying: 0, spin: 0, open: 1, queue: [], plan: -1, whipLock: 0,
  };
  bossSound.roar();
  if (intro) {
    state = 'intro';
    showCard(
      '보스 등장: 윤충',
      '머리의 털을 바퀴처럼 돌려\n소용돌이로 먹이를 빨아들이는 포식자예요.',
      '앞쪽이 밝아지면 소용돌이가 와요. 미리 피하고,\n빨려 들면 가속을 두 번 써서 옆으로 빠져나가세요!\n붉게 번쩍이면 돌진해요. 뒤로 가면 꼬리로 쳐요.\n지쳐서 초록빛이 되면 몸에 부딪쳐 깎아 먹으세요.\n' + BOSS.hp + '번 깎아 먹으면 이겨요.',
      '싸우기', 900,
    );
  }
}

// 졌을 때 보스전 직전으로 돌아간다
function retryBoss() {
  const cp = checkpoint;
  startAudio();
  reset();
  Object.assign(player, {
    r: cp.r, targetR: cp.targetR, stage: cp.stage, abilities: new Set(cp.abilities),
    energy: 100, cells: MAX_CELLS, safe: 2,
  });
  eaten = cp.eaten;
  scale = targetScale();
  creatures = [];
  foods = [];
  for (let i = 0; i < SETTINGS.creatureCount; i++) spawnCreature(true);
  for (let i = 0; i < SETTINGS.foodCount; i++) spawnFood(true);
  startBoss(false);
  state = 'play';
  keys.clear();
  $('overlay').hidden = true;
  $('hud').hidden = false;
}

// 주소 끝에 ?boss를 붙이면 다세포 생물로 시작해서 바로 보스전을 한다 (시험용)
const SKIP_TO_BOSS = new URLSearchParams(location.search).has('boss');

function skipToBoss() {
  const pool = Object.keys(ABILITIES);
  const abilities = new Set();
  // 진화할 때마다 하나씩 고른 것처럼 능력 4개를 무작위로 준다
  while (abilities.size < STAGES.length - 1) abilities.add(pool[Math.floor(Math.random() * pool.length)]);
  Object.assign(player, {
    stage: STAGES.length - 1, r: bossAt() + 1, targetR: bossAt() + 1, cells: MAX_CELLS, abilities, energy: 100,
  });
  scale = targetScale();
  creatures = [];
  foods = [];
  for (let i = 0; i < SETTINGS.creatureCount; i++) spawnCreature(true);
  for (let i = 0; i < SETTINGS.foodCount; i++) spawnFood(true);
  keys.clear();
  $('hud').hidden = false;
  startBoss(true);
}

function setBossMode(b, mode) {
  b.mode = mode;
  b.timer = bossTime(b, mode);
  if (mode === 'windup' || mode === 'aim' || mode === 'whipReady') sound.warn(-(player.x - b.x) * scale / (W / 2));
  if (mode === 'rest') bossSound.tired();
}

// 지금 행동이 끝나면 다음 행동으로 넘어간다
function nextBossMode(b) {
  if (b.mode === 'chase') {
    // 같은 공격 묶음이 연달아 나오지 않게 한다
    const plans = BOSS.plans[angry(b) ? 1 : 0];
    let pick = Math.floor(Math.random() * plans.length);
    if (pick === b.plan) pick = (pick + 1 + Math.floor(Math.random() * (plans.length - 1))) % plans.length;
    b.plan = pick;
    b.queue = plans[pick].slice();
  }
  setBossMode(b, b.queue.shift() || 'chase');
}

const BOSS_SPEED = { enter: 170, windup: 30, suck: 40, aim: 0, rest: 25, whipReady: 20, whip: 20 };
const BOSS_TURN = { enter: 3, chase: 1.8, windup: 2.6, suck: 0.9, aim: 7, charge: 0, rest: 0.4, whipReady: 0, whip: 0 };
const BOSS_SPIN = { enter: 4, chase: 4, aim: 6, charge: 3, suck: 24, rest: 0.4, whipReady: 4, whip: 4 };

const mouthOf = (b) => [b.x + Math.cos(b.heading) * b.r * 1.1, b.y + Math.sin(b.heading) * b.r * 1.1];

// 소용돌이 안에 있으면 입 쪽으로 끌어당긴다. 입에 닿을 만큼 가까우면 true
function suckIn(b, o, power, dt) {
  const [mx, my] = mouthOf(b);
  const dx = o.x - mx, dy = o.y - my, d = Math.hypot(dx, dy) || 1;
  const range = BOSS.suckRange / scale + b.r * 0.4;
  const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - b.heading), Math.cos(Math.atan2(dy, dx) - b.heading)));
  if (d > range || off > BOSS.cone) return false;
  const pull = Math.min(d, power * (1 - BOSS.suckFalloff * d / range) / scale * dt);
  o.x -= dx / d * pull;
  o.y -= dy / d * pull;
  return d < b.r * 0.4;
}

// 매 장면 보스를 움직인다. 내가 잡아먹혀서 게임이 끝나면 true
function updateBoss(dt) {
  const b = boss;
  if (!b) return false;
  const p = player, unit = 1 / scale;
  b.hurt = Math.max(0, b.hurt - dt);
  b.lock = Math.max(0, b.lock - dt);
  b.whipLock = Math.max(0, b.whipLock - dt);
  b.open += ((b.mode === 'rest' ? 0.55 : 1) - b.open) * (1 - Math.exp(-5 * dt));
  if (b.dying > 0) {
    b.dying -= dt;
    b.spin += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.random() < dt * 12) burst(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r, b.r * 0.5, SPECIES.rotifer.color, 4);
    if (b.dying <= 0) clearChapter();
    return false;
  }

  const ox = p.x - b.x, oy = p.y - b.y, d = Math.hypot(ox, oy) || 1;
  b.timer -= dt;
  const hx = Math.cos(b.heading), hy = Math.sin(b.heading);
  const behind = ox * hx + oy * hy;
  if (b.timer <= 0) nextBossMode(b);
  // 뒤로 돌아가 있으면 꼬리를 휘두른다
  if (b.mode === 'chase' && b.whipLock <= 0 && behind < -0.4 * b.r && d < 2.3 * b.r) {
    b.whipLock = 3;
    b.queue = ['whip'];
    setBossMode(b, 'whipReady');
  }
  if (b.mode === 'whip' && behind < -0.3 * b.r && d < 2.4 * b.r && p.safe <= 0) return takeHit(b, ox, oy, d);
  let speed = BOSS_SPEED[b.mode];
  if (b.mode === 'chase') speed = d * scale > 420 ? BOSS.catchUp : BOSS.chaseSpeed;
  if (b.mode === 'charge') speed = BOSS.chargeSpeed;
  b.heading = turn(b.heading, Math.atan2(oy, ox), BOSS_TURN[b.mode] * dt);
  const k = 1 - Math.exp(-(b.mode === 'charge' ? 10 : 3) * dt);
  b.vx += (Math.cos(b.heading) * speed * unit - b.vx) * k;
  b.vy += (Math.sin(b.heading) * speed * unit - b.vy) * k;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const spin = b.mode === 'windup' ? 4 + 20 * (1 - b.timer / bossTime(b, 'windup')) : BOSS_SPIN[b.mode];
  b.spin += spin * dt;

  if (b.mode === 'suck') {
    const power = BOSS.suckPower[angry(b) ? 1 : 0];
    suckIn(b, p, power, dt);
    // 작은 생물과 영양분도 빨려 들어가 먹힌다
    for (let i = creatures.length - 1; i >= 0; i--) {
      const c = creatures[i];
      if (c.r < b.r * 0.5 && suckIn(b, c, power * 1.3, dt)) {
        burst(c.x, c.y, c.r, creatureColor(c), 5);
        creatures.splice(i, 1);
      }
    }
    for (let i = foods.length - 1; i >= 0; i--) {
      if (suckIn(b, foods[i], power * 1.5, dt)) foods.splice(i, 1);
    }
  }

  // 몸은 앞뒤로 긴 막대 모양으로 본다
  const along = Math.max(-0.95 * b.r, Math.min(0.55 * b.r, ox * hx + oy * hy));
  const cx = b.x + hx * along, cy = b.y + hy * along;
  const nx = p.x - cx, ny = p.y - cy, nd = Math.hypot(nx, ny) || 1;
  const [mx, my] = mouthOf(b);
  const atMouth = Math.hypot(p.x - mx, p.y - my) < b.r * 0.5 + p.r * 0.8;
  const touching = nd < b.r * 0.62 + p.r * 0.85;
  if (!touching && !atMouth) return false;

  if (b.mode === 'rest') {
    if (b.lock <= 0) biteBoss(b, ox / d, oy / d);
  } else if (atMouth || (touching && (along > 0.3 * b.r || b.mode === 'charge'))) {
    if (b.mode !== 'enter' && p.safe <= 0) return takeHit(b, ox, oy, d);
  }
  // 단단한 몸에 부딪히면 밀려난다
  if (touching) {
    const push = b.r * 0.62 + p.r * 0.85;
    p.x = cx + nx / nd * push;
    p.y = cy + ny / nd * push;
    p.vx = nx / nd * 260 * unit;
    p.vy = ny / nd * 260 * unit;
  }
  return false;
}

function biteBoss(b, ux, uy) {
  const p = player;
  b.hp--;
  b.hurt = 0.3;
  b.lock = 0.45;
  grow(p.targetR ** 2 * 0.03);
  p.vx = ux * 320 / scale;
  p.vy = uy * 320 / scale;
  sound.eat(0.8);
  bossSound.hurt();
  burst(p.x - ux * p.r, p.y - uy * p.r, p.r, SPECIES.rotifer.color, 12);
  if (b.hp === Math.floor(b.maxHp / 2)) showNotice('윤충이 화났어요!', '공격이 더 빨라지고 길게 이어져요. 끝까지 피하세요!');
  if (b.hp <= 0) {
    b.dying = BOSS_DYING;
    b.vx *= 0.2;
    b.vy *= 0.2;
    p.safe = BOSS_DYING + 1;
    bossSound.win();
    burst(b.x, b.y, b.r * 1.5, SPECIES.rotifer.color, 40);
  }
}

function clearChapter() {
  boss = null;
  bossDone = true;
  checkpoint = null;
  cleared = true;
  try { localStorage.setItem('microbe-cleared', '1'); } catch { /* 저장을 못 쓰는 환경 */ }
  const um = sizeUm(player.r);
  if (um > best) {
    best = um;
    try { localStorage.setItem('microbe-best', String(um)); } catch { /* 저장을 못 쓰는 환경 */ }
  }
  state = 'clear';
  sound.evolve();
  showCard(
    '1장 클리어!',
    `윤충을 물리쳤어요!\n크기 ${formatUm(um)} · 먹은 생물 ${eaten}마리`,
    '2장 "캄브리아기 바다"는 곧 만나요.\n계속 커지거나 처음부터 다시 할 수 있어요.',
    '계속 커지기', 900, '처음부터',
  );
}
