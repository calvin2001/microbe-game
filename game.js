'use strict';

// ───────── 바꿔보기 쉬운 설정 ─────────
const SETTINGS = {
  playerSpeed: 240,      // 내 속도
  dashSpeed: 620,        // 가속할 때 속도
  dashTime: 0.22,        // 가속이 이어지는 시간(초)
  dashCost: 50,          // 가속 한 번에 쓰는 에너지
  energyRegen: 8,        // 1초마다 차는 에너지 (진핵세포부터 두 배)
  creatureCount: 26,     // 주변 생물 수
  preySpeed: 150,        // 먹이가 도망가는 속도
  hunger: 0.003,         // 1초마다 줄어드는 크기 비율 (0이면 배고픔 없음)
  shieldRegen: 18,       // 보호 세포 하나가 다시 생기는 시간(초)
  foodCount: 60,         // 영양분 수
  growth: 0.16,          // 생물을 먹었을 때 커지는 정도
  foodGrowth: 0.004,     // 영양분을 먹었을 때 커지는 정도
  volume: 0.5,           // 효과음 크기 (0~1)
  music: 0.5,            // 배경음악 크기 (0~1)
  eatRatio: 1.08,        // 상대보다 이 배수 이상 커야 먹을 수 있음
};

// 천적의 난이도: [처음, 마지막 단계에 도착했을 때]
// 커질수록 왼쪽 값에서 오른쪽 값으로 서서히 바뀌고, 마지막 단계 이후에도 조금 더 어려워진다
const DIFFICULTY = {
  predators: [3, 13],       // 나보다 큰 생물의 최대 수
  chance: [0.2, 0.5],       // 새 생물이 천적일 확률
  speed: [160, 280],        // 쫓아오는 속도
  sight: [240, 420],        // 나를 알아채는 거리
  lungeSpeed: [400, 640],   // 덮치는 속도
  windup: [0.6, 0.3],       // 덮치기 전에 번쩍이는 시간(초)
  rest: [3.5, 1.4],         // 다시 덮치기까지 쉬는 시간(초)
  combo: [-0.3, 0.6],       // 연달아 한 번 더 덮칠 확률 (0보다 작으면 안 함)
};

// radius: 이 크기가 되면 진화, um: 화면에 보여줄 크기(마이크로미터)
const STAGES = [
  { name: '원핵세포', radius: 14, um: 1, color: [126, 200, 140] },
  {
    name: '큰 원핵세포', radius: 26, um: 5, color: [98, 196, 186],
    text: '편모가 생겼어요!',
    detail: '스페이스바나 클릭으로 순간 가속할 수 있어요.',
  },
  {
    name: '진핵세포', radius: 45, um: 20, color: [232, 170, 98],
    text: '삼킨 세균이 소화되지 않고 미토콘드리아가 됐어요!',
    detail: '에너지가 두 배 빨리 차고 조금 더 빨라져요.\n실제 생물학의 세포내 공생설에서 따온 진화예요.',
  },
  {
    name: '세포 군체', radius: 75, um: 80, color: [186, 146, 226],
    text: '작은 세포들이 모여 함께 움직여요!',
    detail: '주변 세포가 공격을 대신 막아줘요.\n잃은 세포는 시간이 지나면 다시 생겨요.',
  },
  {
    name: '다세포 생물', radius: 120, um: 300, color: [236, 122, 130],
    text: '입과 촉수가 생겼어요!',
    detail: '가까운 먹이를 끌어당겨요.\n이제 얼마나 커질 수 있는지 도전해 보세요.',
  },
];
// 특별한 생물. stage: 이 단계부터 나옴, chance: 나올 확률, size: 내 크기의 몇 배인지, growth: 먹었을 때 성장 배수
const SPECIES = {
  ecoli: {
    name: '대장균', text: '떼로 몰려다녀요. 작지만 한꺼번에 먹을 수 있어요',
    stage: 0, chance: 0.05, size: [0.3, 0.4], growth: 1, color: [225, 205, 120],
  },
  cyano: {
    name: '남세균', text: '도망가지 않고, 먹으면 가속 에너지가 차요',
    stage: 0, chance: 0.16, size: [0.4, 0.75], growth: 0.6, color: [64, 190, 170],
  },
  paramecium: {
    name: '짚신벌레', text: '아주 빠르지만, 잡으면 성장 효과가 두 배예요',
    stage: 1, chance: 0.12, size: [0.5, 0.8], growth: 2, color: [170, 205, 235],
  },
  volvox: {
    name: '볼복스', text: '먹으면 작은 세포들이 흩어져 나와요',
    stage: 3, chance: 0.12, size: [0.6, 0.85], growth: 0.5, color: [120, 205, 90],
  },
  tardigrade: {
    name: '물곰', text: '껍질이 단단해요. 두 번 부딪쳐야 먹을 수 있어요',
    stage: 4, chance: 0.14, size: [0.65, 0.9], growth: 2.5, color: [215, 170, 130],
  },
  amoeba: {
    name: '아메바', text: '느리지만 팔을 뻗어 잡아요. 번쩍이면 옆으로 피하세요',
    stage: 2, chance: 0.28, size: [1.25, 1.8], growth: 1, color: [205, 175, 215], predator: true, max: 3,
  },
  hydra: {
    name: '히드라', text: '촉수에 닿으면 느려져요. 가끔 공중제비로 다가오니 조심하세요',
    stage: 3, chance: 0.22, size: [1.2, 1.6], growth: 1.2, color: [235, 150, 105], predator: true, max: 2,
  },
};
const SWARM_SIZE = 6;
const TENTACLE_RANGE = 120;               // 히드라의 촉수가 닿는 거리
const FLIP_TIME = 0.8, FLIP_SPEED = 210;  // 히드라가 공중제비를 넘는 시간(초)과 속도
const ARM_TIME = 0.8, ARM_LENGTH = 190;   // 아메바가 팔을 뻗는 시간(초)과 길이

// 진화할 때 무작위로 3개가 나오고 하나를 고른다
const ABILITIES = {
  poison: { name: '독', text: '가까이 온 천적이 느려져요' },
  spore: { name: '포자', text: 'E 또는 오른쪽 클릭: 2초 무적, 대신 못 움직여요' },
  mouth: { name: '큰 입', text: '나와 비슷한 크기도 먹을 수 있어요' },
  wall: { name: '세포벽', text: '공격을 한 번 막고, 45초 뒤 다시 생겨요' },
  flagella: { name: '강한 편모', text: '이동 속도가 10% 빨라져요' },
  enzyme: { name: '소화 효소', text: '생물을 먹으면 30% 더 커져요' },
  storage: { name: '영양 저장', text: '배고픔이 없어지고 영양분 효과가 두 배예요' },
  eyespot: { name: '안점', text: '천적이 덮치기 전에 더 오래 번쩍여요' },
};
const POISON_RANGE = 150;
const SPORE_TIME = 2, SPORE_COOLDOWN = 14;
const WALL_COOLDOWN = 45;
const MAX_CELLS = 4;
const TAU = Math.PI * 2;

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);

let W = 0, H = 0, dpr = 1;
let state = 'menu';      // menu, play, pause, evolve, over
let time = 0;
let scale = 1;
let player, creatures, foods, particles, eaten;
let buttonTimer = 0;
const keys = new Set();
const pointer = { x: 0, y: 0, active: false };

let best = 0;
try { best = Number(localStorage.getItem('microbe-best')) || 0; } catch { /* 저장을 못 쓰는 환경 */ }

// ───────── 도우미 ─────────
const screenRatio = () => Math.min(window.devicePixelRatio || 1, 2);

function resize() {
  dpr = screenRatio();
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
}

function stageOf(r) {
  let s = 0;
  while (s + 1 < STAGES.length && r >= STAGES[s + 1].radius) s++;
  return s;
}

// 커질수록 카메라가 멀어진다
function targetScale() {
  const screen = Math.max(0.65, Math.min(1.3, Math.min(W, H) / 800));
  const last = STAGES[STAGES.length - 1].radius;
  // 마지막 단계부터는 화면 속 내 크기가 더 커지지 않게 한다
  return 1.7 * Math.pow(14 / Math.min(player.r, last), 0.8) * Math.min(1, last / player.r) * screen;
}

const viewRadius = () => Math.hypot(W, H) / 2 / scale;

function sizeUm(r) {
  const s = Math.min(stageOf(r), STAGES.length - 2);
  const a = STAGES[s], b = STAGES[s + 1];
  const t = Math.log(r / a.radius) / Math.log(b.radius / a.radius);
  return a.um * Math.pow(b.um / a.um, t);
}

function formatUm(um) {
  if (um >= 1000) return (um / 1000).toFixed(2) + ' mm';
  return (um < 10 ? um.toFixed(1) : Math.round(um)) + ' µm';
}

// ───────── 효과음 ─────────
// 소리 파일 없이 브라우저가 직접 만들어 낸다
let audio = null, master = null;
let muted = false;
let lastFoodSound = 0, lastWarnSound = 0;
try { muted = localStorage.getItem('microbe-muted') === '1'; } catch { /* 저장을 못 쓰는 환경 */ }

function setupAudio(context) {
  audio = context;
  master = audio.createGain();
  master.gain.value = muted ? 0 : SETTINGS.volume * 4;
  const limiter = audio.createDynamicsCompressor();
  master.connect(limiter).connect(audio.destination);
  setupMusic(limiter);
}

// 브라우저는 클릭이나 키 입력이 있어야 소리를 허용한다
function startAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!audio && Context) setupAudio(new Context());
  if (audio?.state === 'suspended') audio.resume();
}

// from에서 to로 높이가 변하는 짧은 소리
function tone(from, to, length, { type = 'sine', volume = 0.3, delay = 0, pan = 0 } = {}) {
  if (!audio || muted) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const side = audio.createStereoPanner();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(volume * 0.02, start + length);
  gain.gain.linearRampToValueAtTime(0, start + length + 0.015);
  side.pan.value = Math.max(-0.8, Math.min(0.8, pan));
  osc.connect(gain).connect(side).connect(master);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

const sound = {
  // 큰 먹이일수록 낮은 소리
  eat(ratio) {
    const f = 620 - 320 * Math.min(1, ratio);
    tone(f, f * 2.1, 0.13, { volume: 0.4 });
    tone(f * 0.5, f * 0.8, 0.16, { volume: 0.2, delay: 0.03 });
  },
  food() {
    if (time - lastFoodSound < 0.07 && time >= lastFoodSound) return;
    lastFoodSound = time;
    const f = rand(900, 1150);
    tone(f, f * 1.3, 0.05, { volume: 0.07 });
  },
  dash() { tone(240, 720, 0.2, { type: 'triangle', volume: 0.3 }); },
  // 천적이 있는 쪽에서 들린다
  warn(pan) {
    if (time - lastWarnSound < 0.15 && time >= lastWarnSound) return;
    lastWarnSound = time;
    tone(190, 250, 0.11, { type: 'square', volume: 0.13, pan });
    tone(190, 280, 0.13, { type: 'square', volume: 0.13, pan, delay: 0.13 });
  },
  shield() {
    tone(900, 260, 0.25, { type: 'triangle', volume: 0.4 });
    tone(1350, 500, 0.18, { volume: 0.2 });
  },
  spore() { tone(420, 130, 0.35, { type: 'triangle', volume: 0.35 }); },
  evolve() {
    [392, 494, 587, 784].forEach((f, i) => tone(f, f * 1.01, 0.32, { type: 'triangle', volume: 0.28, delay: i * 0.1 }));
  },
  choose() { tone(523, 784, 0.14, { type: 'triangle', volume: 0.28 }); },
  over() {
    tone(330, 70, 0.7, { type: 'triangle', volume: 0.45 });
    tone(165, 45, 0.8, { volume: 0.35, delay: 0.08 });
  },
};

// ───────── 배경음악 ─────────
// 진화할수록 악기가 한 겹씩 늘고, 천적이 다가오면 심장 박동이 들린다
const STEP = 60 / 72 / 2;      // 8분음표 길이(초). 72를 키우면 빨라진다
const CHORDS = [               // 16걸음마다 바뀌는 화음 (숫자는 음 높이)
  { bass: 45, notes: [57, 60, 64, 71] },
  { bass: 41, notes: [53, 57, 60, 64] },
  { bass: 48, notes: [55, 60, 64, 74] },
  { bass: 40, notes: [55, 59, 62, 67] },
];
const BUBBLES = [69, 72, 74, 76, 79, 81];
const MELODY = {               // 걸음: [음 높이, 길이(걸음)]
  0: [76, 4], 6: [74, 2], 8: [72, 6], 16: [69, 4], 22: [72, 2], 24: [76, 6],
  32: [79, 4], 38: [76, 2], 40: [74, 6], 48: [71, 4], 54: [74, 2], 56: [67, 6],
};
let musicBus = null, echo = null, noise = null;
let musicOff = false;
let musicStep = 0, nextStepTime = 0, nextBeatTime = 0;
try { musicOff = localStorage.getItem('microbe-music-off') === '1'; } catch { /* 저장을 못 쓰는 환경 */ }

const pitch = (n) => 440 * 2 ** ((n - 69) / 12);

function setupMusic(output) {
  musicBus = audio.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(output);
  // 물속처럼 울리는 메아리
  echo = audio.createDelay(1);
  echo.delayTime.value = STEP * 1.5;
  const feedback = audio.createGain();
  feedback.gain.value = 0.38;
  echo.connect(feedback).connect(echo);
  echo.connect(musicBus);
  noise = audio.createBuffer(1, audio.sampleRate * 0.1, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rand(-1, 1);
  musicStep = 0;
  nextStepTime = nextBeatTime = 0;
}

function note(n, start, length, { type = 'sine', volume = 0.1, attack = 0.02, wet = false, bend = 1 } = {}) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(pitch(n), start);
  if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(pitch(n) * bend, start + length);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(volume * 0.02, start + length);
  gain.gain.linearRampToValueAtTime(0, start + length + 0.03);
  osc.connect(gain).connect(musicBus);
  if (wet) gain.connect(echo);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function tick(start, volume) {
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  filter.type = 'highpass';
  filter.frequency.value = 5000;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(volume * 0.02, start + 0.07);
  source.connect(filter).connect(gain).connect(musicBus);
  source.start(start);
  source.stop(start + 0.08);
}

// layers: 지금 단계 (0이면 화음만, 4면 전부)
function playStep(step, start, layers) {
  const chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
  const s = step % 16;
  if (s === 0) {
    for (const n of chord.notes) note(n, start, STEP * 19, { type: 'triangle', volume: 0.07, attack: 1.6 });
  }
  if (Math.random() < (layers >= 1 ? 0.45 : 0.14)) {
    const n = BUBBLES[Math.floor(Math.random() * BUBBLES.length)];
    note(n, start, 0.35, { volume: 0.07, wet: true, bend: 1.03 });
  }
  if (layers >= 2 && (s === 0 || s === 6 || s === 10)) {
    note(chord.bass, start, STEP * 3, { type: 'triangle', volume: 0.2 });
  }
  if (layers >= 3 && step % 128 >= 64 && MELODY[step % 64]) {
    const [n, length] = MELODY[step % 64];
    note(n, start, STEP * length, { type: 'triangle', volume: 0.11, attack: 0.05, wet: true });
  }
  if (layers >= 4) {
    if (s % 8 === 0) note(40, start, 0.2, { volume: 0.3, attack: 0.005, bend: 0.5 });
    if (s % 2 === 1) tick(start, 0.05);
  }
}

// 0 = 천적이 멀리 있음, 1 = 바로 옆
function threat() {
  if (state !== 'play') return 0;
  let gap = Infinity;
  for (const c of creatures) {
    if (isDanger(c)) gap = Math.min(gap, Math.hypot(c.x - player.x, c.y - player.y) - c.r - player.r);
  }
  return Math.max(0, Math.min(1, 1 - gap * scale / 280));
}

// 화면을 그릴 때마다 불러서, 조금 뒤에 날 소리를 미리 예약한다
function updateMusic() {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  const level = muted || musicOff ? 0 : SETTINGS.music * 1.6 * (state === 'play' || state === 'evolve' ? 1 : 0.45);
  musicBus.gain.setTargetAtTime(level, now, 0.25);
  if (nextStepTime < now) nextStepTime = now + 0.05;
  while (nextStepTime < now + 0.25) {
    playStep(musicStep, nextStepTime, state === 'over' ? 0 : player.stage);
    musicStep++;
    nextStepTime += STEP;
  }
  const fear = threat();
  if (fear > 0 && now >= nextBeatTime) {
    const volume = 0.25 + 0.35 * fear;
    note(38, now + 0.02, 0.16, { type: 'triangle', volume, attack: 0.006, bend: 0.6 });
    note(35, now + 0.2, 0.18, { type: 'triangle', volume: volume * 0.75, attack: 0.006, bend: 0.6 });
    nextBeatTime = now + 1.05 - 0.5 * fear;
  }
}

function setMusicOff(value) {
  musicOff = value;
  $('music').textContent = musicOff ? '음악 켜기' : '음악 끄기';
  try { localStorage.setItem('microbe-music-off', musicOff ? '1' : '0'); } catch { /* 저장을 못 쓰는 환경 */ }
}

function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : SETTINGS.volume * 4;
  $('mute').textContent = muted ? '소리 켜기' : '소리 끄기';
  try { localStorage.setItem('microbe-muted', muted ? '1' : '0'); } catch { /* 저장을 못 쓰는 환경 */ }
}

// 0 = 시작, 1 = 마지막 단계 도착, 이후 최대 1.4까지
function dangerLevel() {
  const last = STAGES.length - 1;
  const next = STAGES[player.stage + 1];
  if (!next) return Math.min(1.4, 1 + Math.log(player.r / STAGES[last].radius) * 0.35);
  const from = STAGES[player.stage].radius;
  const t = Math.max(0, Math.min(1, (player.r - from) / (next.radius - from)));
  return (player.stage + t) / last;
}

function hard(key) {
  const [from, to] = DIFFICULTY[key];
  return from + (to - from) * dangerLevel();
}

// ───────── 생성 ─────────
function pickSpecies(big) {
  for (const [id, s] of Object.entries(SPECIES)) {
    if (Boolean(s.predator) === big && player.stage >= s.stage && Math.random() < s.chance) {
      // 처음 나오는 단계에는 한 마리, 이후 단계마다 한 마리씩 늘어난다
      const limit = Math.min(s.max ?? Infinity, player.stage - s.stage + 1);
      if (s.predator && creatures.filter((c) => c.species === id).length >= limit) continue;
      return id;
    }
  }
  return null;
}

const speciesName = (c) => (c.species ? SPECIES[c.species].name : STAGES[stageOf(c.r)].name);
const creatureColor = (c) => (c.species ? SPECIES[c.species].color : STAGES[stageOf(c.r)].color);

function addCreature(props) {
  const c = {
    vx: 0, vy: 0, heading: rand(0, TAU), wander: rand(0, TAU), seed: rand(0, 100), pace: 1,
    windup: 0, lunge: 0, rest: 0, combo: false,   // 덮치기
    species: null, arm: 0, armAngle: 0, fresh: 0, swarm: null, armor: false, flip: 0,
    ...props,
  };
  creatures.push(c);
  return c;
}

// 볼복스가 터지면 나오는 작은 세포들
function scatter(c) {
  const start = rand(0, TAU);
  for (let i = 0; i < 5; i++) {
    const a = start + i / 5 * TAU;
    addCreature({
      x: c.x + Math.cos(a) * c.r * 0.5, y: c.y + Math.sin(a) * c.r * 0.5, r: c.r * 0.4,
      heading: a, wander: a, fresh: 0.5,
    });
  }
}

function spawnCreature(starting) {
  const predators = creatures.filter((c) => c.r > player.r).length;
  const big = !starting && predators < Math.round(hard('predators')) && Math.random() < hard('chance');
  const species = pickSpecies(big);
  const size = species ? SPECIES[species].size : big ? [1.25, 1.9] : [0.42, 0.85];
  const angle = rand(0, TAU);
  const dist = viewRadius() * (starting ? rand(0.3, 1.5) : rand(1.15, 1.7));
  const x = player.x + Math.cos(angle) * dist, y = player.y + Math.sin(angle) * dist;
  const r = player.r * rand(...size);
  if (species === 'ecoli') {
    // 한 떼는 같은 방향으로 움직인다
    const swarm = { wander: rand(0, TAU) };
    for (let i = 0; i < SWARM_SIZE; i++) {
      const a = i / SWARM_SIZE * TAU, gap = i ? r * 2.6 : 0;
      addCreature({ x: x + Math.cos(a) * gap, y: y + Math.sin(a) * gap, r: r * rand(0.9, 1.1), species, swarm });
    }
    return;
  }
  addCreature({ x, y, r, species, pace: rand(0.85, 1.1), rest: rand(0, 2), armor: species === 'tardigrade' });
}

function spawnFood(anywhere) {
  const angle = rand(0, TAU);
  const R = viewRadius();
  const dist = anywhere ? R * 1.3 * Math.sqrt(Math.random()) : R * rand(1.02, 1.3);
  foods.push({
    x: player.x + Math.cos(angle) * dist,
    y: player.y + Math.sin(angle) * dist,
    seed: rand(0, 100),
  });
}

function burst(x, y, r, color, count) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU), v = rand(0.5, 3) * r;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r * rand(0.08, 0.2), life: 1, color });
  }
}

function reset() {
  player = {
    x: 0, y: 0, vx: 0, vy: 0, r: STAGES[0].radius, targetR: STAGES[0].radius,
    heading: 0, seed: 1, stage: 0, energy: 100, dash: 0, safe: 2, cells: 0, cellTimer: 0,
    abilities: new Set(), wallTimer: 0, spore: 0, sporeTimer: 0, snared: 0,
  };
  creatures = [];
  foods = [];
  particles = [];
  eaten = 0;
  scale = targetScale();
  for (let i = 0; i < SETTINGS.creatureCount; i++) spawnCreature(true);
  for (let i = 0; i < SETTINGS.foodCount; i++) spawnFood(true);
}

// ───────── 게임 진행 ─────────
const has = (id) => player.abilities.has(id);
const canEat = (c) => player.r > c.r * (has('mouth') ? 0.95 : SETTINGS.eatRatio);
const isDanger = (c) => !canEat(c) && c.r > player.r * SETTINGS.eatRatio;

function spore() {
  if (state !== 'play' || !has('spore') || player.sporeTimer > 0) return;
  player.spore = SPORE_TIME;
  player.sporeTimer = SPORE_COOLDOWN;
  player.safe = Math.max(player.safe, SPORE_TIME);
  player.dash = 0;
  sound.spore();
}

function steer() {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x--;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x++;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y--;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y++;
  if (x || y) {
    const l = Math.hypot(x, y);
    return { x: x / l, y: y / l };
  }
  if (!pointer.active) return { x: 0, y: 0 };
  const dx = pointer.x - W / 2, dy = pointer.y - H / 2;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { x: 0, y: 0 };
  const power = Math.min(1, d / 110);
  return { x: dx / d * power, y: dy / d * power };
}

function dash() {
  if (state !== 'play' || player.stage < 1 || player.spore > 0 || player.dash > 0 || player.energy < SETTINGS.dashCost) return;
  player.energy -= SETTINGS.dashCost;
  player.dash = SETTINGS.dashTime;
  sound.dash();
  burst(player.x, player.y, player.r * 0.7, [200, 240, 230], 8);
}

// 공격을 받는다. 막지 못해서 게임이 끝나면 true
function takeHit(c, ox, oy, d) {
  const p = player, unit = 1 / scale;
  const wall = has('wall') && p.wallTimer <= 0;
  if (!wall && p.cells <= 0) {
    gameOver(c);
    return true;
  }
  if (wall) {
    p.wallTimer = WALL_COOLDOWN;
  } else {
    p.cells--;
    p.cellTimer = 0;
  }
  p.safe = 1.6;
  sound.shield();
  p.vx = ox / d * 700 * unit;
  p.vy = oy / d * 700 * unit;
  burst(p.x, p.y, p.r, STAGES[3].color, 14);
  return false;
}

const armLength = (c) => ARM_LENGTH / scale * Math.sin(Math.PI * (1 - c.arm / ARM_TIME));

// 아메바의 팔이 나에게 닿았는지
function armHits(c) {
  if (c.arm <= 0) return false;
  const dx = player.x - c.x, dy = player.y - c.y;
  const ax = Math.cos(c.armAngle), ay = Math.sin(c.armAngle);
  const along = Math.max(0, Math.min(c.r + armLength(c), dx * ax + dy * ay));
  return Math.hypot(dx - ax * along, dy - ay * along) < player.r * 0.9 + c.r * 0.16;
}

function grow(area) {
  // 마지막 단계에서는 커질수록 성장이 느려진다
  const last = STAGES[STAGES.length - 1].radius;
  if (player.targetR > last) area *= (last / player.targetR) ** 2;
  player.targetR = Math.sqrt(player.targetR ** 2 + area);
}

function update(dt) {
  const p = player;
  const unit = 1 / scale;   // 화면에서 느끼는 속도를 일정하게 유지

  noticeTimer = Math.max(0, noticeTimer - dt);

  // 내 움직임
  p.spore = Math.max(0, p.spore - dt);
  p.sporeTimer = Math.max(0, p.sporeTimer - dt);
  p.wallTimer = Math.max(0, p.wallTimer - dt);
  const dir = p.spore > 0 ? { x: 0, y: 0 } : steer();
  p.dash = Math.max(0, p.dash - dt);
  p.safe = Math.max(0, p.safe - dt);
  p.energy = Math.min(100, p.energy + SETTINGS.energyRegen * (p.stage >= 2 ? 2 : 1) * dt);
  let speed = SETTINGS.playerSpeed * (p.stage >= 2 ? 1.1 : 1) * (has('flagella') ? 1.1 : 1) * (p.snared > 0 ? 0.45 : 1) * unit;
  p.snared = Math.max(0, p.snared - dt);
  let dx = dir.x, dy = dir.y;
  if (p.dash > 0) {
    speed = SETTINGS.dashSpeed * unit;
    dx = Math.cos(p.heading);
    dy = Math.sin(p.heading);
  }
  const ease = 1 - Math.exp(-(p.dash > 0 ? 18 : 7) * dt);
  p.vx += (dx * speed - p.vx) * ease;
  p.vy += (dy * speed - p.vy) * ease;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.dash <= 0 && (dir.x || dir.y)) p.heading = turn(p.heading, Math.atan2(dir.y, dir.x), 10 * dt);
  // 배고픔: 먹지 않으면 줄어들지만 이전 단계로 돌아가지는 않는다
  p.targetR = Math.max(STAGES[p.stage].radius, p.targetR * (1 - (has('storage') ? 0 : SETTINGS.hunger) * dt));
  p.r += (p.targetR - p.r) * (1 - Math.exp(-7 * dt));

  // 군체의 세포 회복
  if (p.stage >= 3 && p.cells < MAX_CELLS) {
    p.cellTimer += dt;
    if (p.cellTimer >= SETTINGS.shieldRegen) { p.cells++; p.cellTimer = 0; }
  }

  scale += (targetScale() - scale) * (1 - Math.exp(-2.5 * dt));
  const R = viewRadius();
  const reach = p.stage >= 4 ? p.r * 2 : 0;

  // 영양분
  for (let i = foods.length - 1; i >= 0; i--) {
    const f = foods[i];
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (d < p.r * 1.05) {
      grow(p.targetR ** 2 * SETTINGS.foodGrowth * (has('storage') ? 2 : 1));
      sound.food();
      foods.splice(i, 1);
    } else if (d > R * 1.4) {
      foods.splice(i, 1);
    } else if (d < reach) {
      f.x += (p.x - f.x) * 4 * dt;
      f.y += (p.y - f.y) * 4 * dt;
    }
  }
  while (foods.length < SETTINGS.foodCount) spawnFood(false);

  // 다른 생물
  for (let i = creatures.length - 1; i >= 0; i--) {
    const c = creatures[i];
    const ox = p.x - c.x, oy = p.y - c.y;
    const d = Math.hypot(ox, oy) || 1;
    if (d > R * 1.9) { creatures.splice(i, 1); continue; }

    const edible = canEat(c);
    const danger = isDanger(c);
    const gap = d - p.r - c.r;
    if (c.swarm) {
      c.swarm.wander += rand(-1, 1) * dt;
      c.wander = c.swarm.wander;
    } else {
      c.wander += rand(-2, 2) * dt;
    }
    let want = c.wander, v = 55;
    let agility = 3.5;
    c.rest = Math.max(0, c.rest - dt);
    const amoeba = c.species === 'amoeba';
    if (c.fresh > 0) {
      // 볼복스에서 막 튀어나온 세포, 또는 부딪쳐 튕겨 나간 물곰
      c.fresh -= dt;
      want = c.heading;
      v = 300;
    } else if (c.species === 'hydra') {
      want = c.heading;
      v = 0;
      if (c.flip > 0) {
        c.flip = Math.max(0, c.flip - dt);
        v = FLIP_SPEED;
      } else if (c.windup > 0) {
        // 몸을 떨며 준비하다가 넘는다. 내가 더 크면 반대쪽으로 도망간다
        c.windup -= dt;
        if (c.windup <= 0) {
          c.heading = want = edible ? Math.atan2(-oy, -ox) : Math.atan2(oy, ox);
          c.flip = FLIP_TIME;
          c.rest = rand(3.5, 5.5);
        }
      } else if (c.rest <= 0 && gap < 330 * unit && p.safe <= 0) {
        c.windup = 0.6 + (has('eyespot') ? 0.3 : 0);
      }
      // 넘는 동안에는 촉수로 바닥을 짚고 있어서 잡지 못한다
      if (danger && c.flip <= 0 && gap < TENTACLE_RANGE * unit && p.safe <= 0) p.snared = 0.1;
    } else if (c.arm > 0) {
      c.arm = Math.max(0, c.arm - dt);
      want = c.armAngle;
      v = 0;
    } else if (c.lunge > 0) {
      // 덮치는 중에는 방향을 바꾸지 못하므로 옆으로 피할 수 있다
      c.lunge -= dt;
      if (c.lunge <= 0 && !c.combo && danger && p.safe <= 0 && Math.random() < hard('combo')) {
        c.combo = true;
        c.windup = hard('windup');
        sound.warn(-ox * scale / (W / 2));
      }
      want = c.heading;
      v = hard('lungeSpeed');
    } else if (c.windup > 0) {
      c.windup -= dt;
      want = Math.atan2(oy, ox);
      v = 30;
      agility = 8;
      if (c.windup <= 0) {
        c.rest = hard('rest') * rand(0.8, 1.2);
        if (amoeba) {
          c.arm = ARM_TIME;
          c.armAngle = want;
        } else {
          c.lunge = 0.5;
        }
      }
    } else if (danger && gap < hard('sight') * unit && p.safe <= 0) {
      want = Math.atan2(oy, ox);
      v = hard('speed') * (amoeba ? 0.55 : 1);
      if (gap < (amoeba ? 160 : 130) * unit && c.rest <= 0) {
        c.windup = hard('windup') + (has('eyespot') ? 0.3 : 0);
        c.combo = false;
        sound.warn(-ox * scale / (W / 2));
      }
    } else if (c.species === 'cyano') {
      v = 14;
    } else if (c.species === 'volvox') {
      v = 40;
    } else if (c.species === 'tardigrade' && c.armor) {
      v = 45;
    } else if (edible && gap < (c.species === 'paramecium' ? 190 : 130) * unit) {
      want = Math.atan2(-oy, -ox);
      v = SETTINGS.preySpeed + p.stage * 8;
      if (amoeba) v *= 0.6;
      if (c.species === 'paramecium') {
        // 지그재그로 도망간다
        want += Math.sin(time * 7 + c.seed) * 0.7;
        v = 235;
        agility = 7;
      }
      c.wander = want;
      if (c.swarm) {
        c.swarm.wander = want;
        v *= 0.8;
      }
    }
    if (danger && has('poison') && gap < POISON_RANGE * unit) v *= 0.8;
    c.heading = turn(c.heading, want, agility * dt);
    const k = 1 - Math.exp(-(c.lunge > 0 ? 14 : 4) * dt);
    c.vx += (Math.cos(c.heading) * v * c.pace * unit - c.vx) * k;
    c.vy += (Math.sin(c.heading) * v * c.pace * unit - c.vy) * k;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (edible && d < reach + c.r) {
      c.x += ox / d * 110 * unit * dt;
      c.y += oy / d * 110 * unit * dt;
    }

    noticeSpecies(c, d);
    if (danger && p.safe <= 0 && armHits(c)) {
      if (takeHit(c, ox, oy, d)) return;
      continue;
    }
    const touching = d < Math.max(p.r, c.r) + Math.min(p.r, c.r) * 0.15;
    if (!touching || c.fresh > 0) continue;
    if (edible && c.armor) {
      // 첫 충돌에는 껍질만 깨지고 튕겨 나간다
      c.armor = false;
      c.heading = c.wander = Math.atan2(-oy, -ox);
      c.fresh = 0.45;
      p.vx = ox / d * 260 * unit;
      p.vy = oy / d * 260 * unit;
      sound.shield();
      burst(c.x, c.y, c.r, [240, 225, 200], 8);
    } else if (edible) {
      const bonus = c.species ? SPECIES[c.species].growth : 1;
      grow(c.r ** 2 * SETTINGS.growth * bonus * (has('enzyme') ? 1.3 : 1));
      if (c.species === 'cyano') p.energy = Math.min(100, p.energy + 40);
      eaten++;
      sound.eat(c.r / p.r);
      burst(c.x, c.y, c.r, creatureColor(c), 10);
      creatures.splice(i, 1);
      if (c.species === 'volvox') scatter(c);
    } else if (danger && p.safe <= 0) {
      if (takeHit(c, ox, oy, d)) return;
    }
  }
  while (creatures.length < SETTINGS.creatureCount) spawnCreature();

  if (p.stage + 1 < STAGES.length && p.r >= STAGES[p.stage + 1].radius) evolve();
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt * 1.8;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (q.life <= 0) particles.splice(i, 1);
  }
}

function turn(from, to, amount) {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + diff * Math.min(1, amount);
}

// ───────── 화면 전환 ─────────
function showCard(title, message, detail, label, delay = 0) {
  $('title').textContent = title;
  $('message').textContent = message;
  $('detail').textContent = detail;
  const b = $('button');
  b.textContent = label;
  b.hidden = false;
  $('choices').hidden = true;
  $('overlay').hidden = false;
  // 가속하려고 누른 클릭이 안내 창을 바로 닫지 않게 잠깐 막는다
  clearTimeout(buttonTimer);
  b.disabled = delay > 0;
  if (delay) buttonTimer = setTimeout(() => { b.disabled = false; b.focus(); }, delay);
  else b.focus();
}

function play() {
  startAudio();
  if (state === 'menu' || state === 'over') reset();
  state = 'play';
  keys.clear();
  $('overlay').hidden = true;
  $('hud').hidden = false;
}

function evolve() {
  const p = player;
  p.stage++;
  p.energy = 100;
  p.safe = 2.5;
  if (p.stage === 3) p.cells = MAX_CELLS;
  const s = STAGES[p.stage];
  burst(p.x, p.y, p.r * 1.5, s.color, 30);
  state = 'evolve';
  sound.evolve();
  showCard(s.name + '로 진화!', s.text, s.detail, '계속하기', 700);
  showChoices();
}

function showChoices() {
  const pool = Object.keys(ABILITIES).filter((id) => !has(id));
  const picks = [];
  while (picks.length < 3 && pool.length) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  clearTimeout(buttonTimer);
  $('button').hidden = true;
  const box = $('choices');
  box.replaceChildren(...picks.map((id, i) => {
    const b = document.createElement('button');
    const name = document.createElement('b');
    const text = document.createElement('span');
    b.type = 'button';
    b.disabled = true;
    b.dataset.id = id;
    name.textContent = `${i + 1}. ${ABILITIES[id].name}`;
    text.textContent = ABILITIES[id].text;
    b.append(name, text);
    b.addEventListener('click', () => choose(id));
    return b;
  }));
  box.hidden = false;
  buttonTimer = setTimeout(() => {
    for (const b of box.children) b.disabled = false;
  }, 700);
}

function choose(id) {
  if (state !== 'evolve') return;
  player.abilities.add(id);
  play();
  sound.choose();
}

function gameOver(killer) {
  state = 'over';
  sound.over();
  burst(player.x, player.y, player.r, STAGES[player.stage].color, 24);
  const um = sizeUm(player.r);
  const record = um > best;
  if (record) {
    best = um;
    try { localStorage.setItem('microbe-best', String(um)); } catch { /* 저장을 못 쓰는 환경 */ }
  }
  showCard(
    '잡아먹혔어요',
    `${speciesName(killer)}에게 먹혔어요.\n크기 ${formatUm(um)} · 먹은 생물 ${eaten}마리`,
    record ? '최고 기록이에요!' : `최고 기록 ${formatUm(best)}`,
    '다시 하기', 700,
  );
}

function pause() {
  if (state !== 'play') return;
  state = 'pause';
  showCard('일시정지', '잠깐 쉬어가요.', '', '계속하기');
}

// 새로운 생물을 처음 만나면 이름과 특징을 알려준다
const met = new Set();
let noticeTimer = 0;
function noticeSpecies(c, d) {
  if (!c.species || met.has(c.species) || noticeTimer > 0 || d * scale > Math.min(W, H) * 0.45) return;
  met.add(c.species);
  noticeTimer = 5;
  const name = document.createElement('b');
  name.textContent = SPECIES[c.species].name;
  $('notice').replaceChildren(name, ' ' + SPECIES[c.species].text);
}

function updateHud() {
  $('notice').hidden = noticeTimer <= 0 || state !== 'play';
  const p = player, next = STAGES[p.stage + 1];
  $('stageName').textContent = STAGES[p.stage].name;
  const from = STAGES[p.stage].radius;
  const t = next ? (p.r - from) / (next.radius - from) : 1;
  $('growBar').style.width = Math.max(0, Math.min(1, t)) * 100 + '%';
  $('nextText').textContent = next ? `다음: ${next.name}` : '마지막 단계 · 계속 커져 보세요';
  $('energyBox').hidden = p.stage < 1;
  $('energyBar').style.width = p.energy + '%';
  $('abilityText').textContent = [...p.abilities].map((id) => {
    const wait = id === 'spore' ? p.sporeTimer : id === 'wall' ? p.wallTimer : 0;
    return ABILITIES[id].name + (wait > 0 ? ` ${Math.ceil(wait)}초` : '');
  }).join(' · ');
  $('sizeText').textContent = formatUm(sizeUm(p.r));
  $('eatenText').textContent = `먹은 생물 ${eaten}` + (p.stage >= 3 ? ` · 보호 세포 ${p.cells}` : '');
}

// ───────── 그리기 ─────────
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function blob(r, seed, sx, sy, spikes) {
  ctx.beginPath();
  const n = spikes ? 44 : 30;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    let q = r * (1 + 0.035 * Math.sin(a * 3 + time * 2 + seed) + 0.025 * Math.sin(a * 5 - time * 1.6 + seed));
    if (spikes && i % 2) q *= 1.12;
    ctx.lineTo(Math.cos(a) * q * sx, Math.sin(a) * q * sy);
  }
  ctx.closePath();
}

function disc(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

// kind: 'me' 나, 'prey' 먹을 수 있음, 'danger' 위험, 'even' 비슷한 크기
function drawCell(c, stage, kind, cells) {
  const r = c.r, color = STAGES[stage].color;
  const round = stage >= 2;
  const line = 1 / scale;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.heading);
  ctx.lineCap = 'round';

  // 편모
  if (stage === 1 || stage === 2) {
    ctx.strokeStyle = rgba(color, 0.75);
    ctx.lineWidth = r * 0.08;
    for (const side of stage === 1 ? [-0.25, 0.25] : [0]) {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        ctx.lineTo(-r * (0.95 + t * 1.1), r * (side + Math.sin(t * 8 - time * 12 + c.seed) * 0.16 * t));
      }
      ctx.stroke();
    }
  }

  // 촉수
  if (stage === 4) {
    ctx.strokeStyle = rgba(color, 0.8);
    ctx.lineWidth = r * 0.09;
    for (let k = 0; k < 8; k++) {
      const a = 0.6 + k / 7 * (TAU - 1.2);
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        ctx.lineTo(r * (0.92 + t * 0.6), r * Math.sin(t * 4 - time * 4 + k + c.seed) * 0.14 * t);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // 군체의 주변 세포
  if (stage >= 3) {
    const count = cells === undefined ? (stage === 3 ? MAX_CELLS : 0) : cells;
    for (let i = 0; i < count; i++) {
      const a = i / MAX_CELLS * TAU + time * 0.35;
      disc(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, r * 0.27);
      ctx.fillStyle = rgba(STAGES[3].color, 0.55);
      ctx.fill();
      ctx.strokeStyle = rgba(STAGES[3].color, 1);
      ctx.lineWidth = 1.5 * line;
      ctx.stroke();
    }
  }

  // 몸
  blob(r, c.seed, round ? 1 : 1.12, round ? 1 : 0.84, kind === 'danger');
  // 덮치기 직전에는 몸이 빨갛게 번쩍인다
  const alert = c.windup > 0 || c.lunge > 0;
  ctx.fillStyle = alert ? 'rgba(255,90,75,0.75)' : rgba(color, kind === 'me' ? 0.55 : 0.34);
  ctx.fill();
  ctx.lineWidth = (kind === 'me' ? 3.5 : 2.5) * line;
  ctx.strokeStyle = { me: '#ffffff', prey: '#9fe07a', danger: '#ff6b5e', even: '#c9d3cf' }[kind];
  ctx.stroke();

  // 안쪽
  if (!round) {
    ctx.strokeStyle = rgba([235, 250, 235], 0.65);
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      ctx.lineTo(r * (t - 0.5) * 0.9, Math.sin(t * 14 + c.seed) * r * 0.2);
    }
    ctx.stroke();
  } else {
    disc(-r * 0.12, 0, r * 0.32);
    ctx.fillStyle = rgba([70, 40, 90], 0.65);
    ctx.fill();
    disc(-r * 0.06, r * 0.05, r * 0.11);
    ctx.fillStyle = rgba([235, 200, 240], 0.7);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.6 + c.seed;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.16, r * 0.085, a + 1.2, 0, TAU);
      ctx.fillStyle = rgba([255, 214, 130], 0.8);
      ctx.fill();
    }
  }

  // 입
  if (stage === 4) {
    const open = 0.16 + 0.07 * Math.sin(time * 5 + c.seed);
    ctx.beginPath();
    ctx.ellipse(r * 0.72, 0, r * 0.15, r * (open + 0.1), 0, 0, TAU);
    ctx.fillStyle = '#3a0d18';
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground() {
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
  g.addColorStop(0, '#12413f');
  g.addColorStop(1, '#061719');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 깊이에 따라 다르게 흐르는 물속 입자
  for (let i = 0; i < 70; i++) {
    const depth = 0.15 + (i % 5) * 0.12;
    const x = (((i * 197.3 - player.x * scale * depth) % (W + 40)) + W + 40) % (W + 40) - 20;
    const y = (((i * 331.7 - player.y * scale * depth + time * 4) % (H + 40)) + H + 40) % (H + 40) - 20;
    disc(x, y, 1 + (i % 5) * 0.9);
    ctx.fillStyle = `rgba(190,230,215,${0.05 + depth * 0.1})`;
    ctx.fill();
  }
}

const OUTLINE = { prey: '#9fe07a', danger: '#ff6b5e', even: '#c9d3cf' };

function drawSpecies(c, kind) {
  const r = c.r, color = SPECIES[c.species].color, line = 1 / scale;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE[kind];
  ctx.lineWidth = 2.5 * line;

  if (c.species === 'ecoli') {
    ctx.rotate(c.heading);
    ctx.strokeStyle = rgba(color, 0.7);
    ctx.lineWidth = 1.5 * line;
    for (const side of [-0.3, 0, 0.3]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        ctx.lineTo(-r * (1.1 + t * 1.3), r * (side + Math.sin(t * 7 - time * 14 + c.seed) * 0.2 * t));
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r * 0.65, 0, 0, TAU);
    ctx.fillStyle = rgba(color, 0.6);
    ctx.fill();
    ctx.strokeStyle = OUTLINE[kind];
    ctx.lineWidth = 2 * line;
    ctx.stroke();
  }

  if (c.species === 'tardigrade') {
    ctx.rotate(c.heading);
    // 통통한 다리 여덟 개
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const x = r * (0.6 - i * 0.42), swing = Math.sin(time * 6 + i * 1.6 + side) * r * 0.08;
        disc(x + swing, side * r * 0.72, r * 0.2);
        ctx.fillStyle = rgba(color, 0.75);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.08, r * 0.7, 0, 0, TAU);
    ctx.fillStyle = rgba(color.map((v) => v * 0.7), 1);
    ctx.fill();
    ctx.stroke();
    // 몸의 마디
    ctx.strokeStyle = 'rgba(60,35,25,0.5)';
    for (const x of [-0.5, -0.08, 0.34]) {
      ctx.beginPath();
      ctx.ellipse(r * x, 0, r * 0.1, r * 0.56, 0, -1.4, 1.4);
      ctx.stroke();
    }
    disc(r * 0.98, 0, r * 0.16);
    ctx.fillStyle = '#4a2a22';
    ctx.fill();
    for (const side of [-1, 1]) {
      disc(r * 0.72, side * r * 0.25, r * 0.07);
      ctx.fill();
    }
    if (c.armor) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.36, r * 1.08, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(250,235,205,0.85)';
      ctx.lineWidth = 5 * line;
      ctx.stroke();
    }
  }

  if (c.species === 'hydra') {
    const t = c.flip > 0 ? 1 - c.flip / FLIP_TIME : 0;
    const lift = Math.sin(Math.PI * t);
    const length = (kind === 'danger' ? TENTACLE_RANGE / scale : r * 0.5) * (1 - 0.75 * lift);
    if (c.windup > 0) ctx.translate(Math.sin(time * 45) * r * 0.05, 0);
    if (c.flip > 0) {
      // 진행 방향으로 몸이 접혔다 펴지며 반 바퀴 넘어간다
      ctx.rotate(c.heading);
      ctx.scale(Math.max(0.35, Math.abs(Math.cos(Math.PI * t))), 1 + 0.2 * lift);
    }
    ctx.strokeStyle = rgba(color, 0.75);
    ctx.lineWidth = r * 0.1;
    for (let k = 0; k < 9; k++) {
      ctx.save();
      ctx.rotate(k / 9 * TAU + Math.sin(time * 0.7 + k) * 0.12);
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        ctx.lineTo(r * 0.9 + length * t, Math.sin(t * 5 - time * 2.5 + k * 1.7) * r * 0.16 * t);
      }
      ctx.stroke();
      ctx.restore();
    }
    blob(r, c.seed, 1, 1, kind === 'danger');
    ctx.fillStyle = rgba(color, c.windup > 0 ? 0.85 : 0.5);
    ctx.fill();
    ctx.strokeStyle = OUTLINE[kind];
    ctx.lineWidth = 2.5 * line;
    ctx.stroke();
    disc(0, 0, r * (0.3 + 0.05 * Math.sin(time * 2 + c.seed)));
    ctx.fillStyle = '#4a1d18';
    ctx.fill();
  }

  if (c.species === 'cyano') {
    // 구슬처럼 이어진 세포
    ctx.rotate(c.heading);
    for (let i = -2; i <= 2; i++) {
      disc(i * r * 0.42, Math.sin(time * 1.5 + i + c.seed) * r * 0.12, r * 0.3);
      ctx.fillStyle = rgba(color, i === 1 ? 0.95 : 0.6);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (c.species === 'paramecium') {
    ctx.rotate(c.heading);
    // 몸을 둘러싼 섬모
    ctx.strokeStyle = rgba(color, 0.8);
    ctx.lineWidth = 1.5 * line;
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU, wave = Math.sin(time * 16 + i * 0.9) * 0.1;
      ctx.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.58);
      ctx.lineTo(Math.cos(a + wave) * r * 1.4, Math.sin(a + wave) * r * 0.78);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.2, r * 0.58, 0, 0, TAU);
    ctx.fillStyle = rgba(color, 0.45);
    ctx.fill();
    ctx.strokeStyle = OUTLINE[kind];
    ctx.lineWidth = 2.5 * line;
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,60,110,0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.32, r * 0.2, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    disc(r * 0.75, 0, r * 0.12);
    ctx.fill();
    disc(-r * 0.75, 0, r * 0.12);
    ctx.fill();
  }

  if (c.species === 'volvox') {
    disc(0, 0, r);
    ctx.fillStyle = rgba(color, 0.2);
    ctx.fill();
    ctx.stroke();
    // 천천히 도는 겉면의 세포와 안쪽의 딸 군체
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + time * 0.4, q = Math.sqrt((i + 0.5) / 26) * r * 0.93;
      disc(Math.cos(a) * q, Math.sin(a) * q, r * 0.055);
      ctx.fillStyle = rgba(color, 0.9);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU - time * 0.25 + c.seed;
      disc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2);
      ctx.fillStyle = 'rgba(60,140,50,0.85)';
      ctx.fill();
    }
  }

  if (c.species === 'amoeba') {
    const alert = c.windup > 0 || c.arm > 0;
    if (c.arm > 0) {
      const tip = c.r + armLength(c), x = Math.cos(c.armAngle) * tip, y = Math.sin(c.armAngle) * tip;
      for (const [width, style] of [[0.42, OUTLINE[kind]], [0.34, '#b8646a']]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(x, y);
        ctx.strokeStyle = style;
        ctx.lineWidth = r * width;
        ctx.stroke();
      }
    }
    // 흐물흐물하게 늘어나는 몸
    ctx.beginPath();
    const n = kind === 'danger' ? 60 : 40;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      let q = r * (0.98 + 0.15 * Math.sin(a * 4 + time * 0.9 + c.seed) + 0.09 * Math.sin(a * 7 - time * 1.3 + c.seed));
      if (kind === 'danger' && i % 2) q *= 1.09;
      ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fillStyle = alert ? 'rgba(255,90,75,0.75)' : rgba(color, 0.4);
    ctx.fill();
    ctx.strokeStyle = OUTLINE[kind];
    ctx.lineWidth = 2.5 * line;
    ctx.stroke();
    disc(r * 0.15, -r * 0.1, r * 0.27);
    ctx.fillStyle = 'rgba(70,40,90,0.7)';
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + c.seed;
      disc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.11);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAbilities() {
  const p = player;
  if (p.snared > 0) {
    disc(p.x, p.y, p.r * 1.18);
    ctx.strokeStyle = rgba(SPECIES.hydra.color, 0.9);
    ctx.lineWidth = 4 / scale;
    ctx.stroke();
  }
  if (has('poison')) {
    disc(p.x, p.y, p.r + POISON_RANGE / scale);
    ctx.fillStyle = 'rgba(190,230,90,0.06)';
    ctx.fill();
  }
  if (has('wall') && p.wallTimer <= 0) {
    disc(p.x, p.y, p.r * 1.28);
    ctx.strokeStyle = 'rgba(140,205,255,0.85)';
    ctx.lineWidth = 3 / scale;
    ctx.stroke();
  }
  if (p.spore > 0) {
    disc(p.x, p.y, p.r * 1.2);
    ctx.fillStyle = 'rgba(214,190,140,0.85)';
    ctx.fill();
    ctx.strokeStyle = '#fff1cf';
    ctx.lineWidth = 5 / scale;
    ctx.stroke();
  }
}

function draw() {
  // 창 크기나 배율이 바뀌거나 브라우저가 캔버스를 초기화해도 화면 전체에 그린다
  if (W !== innerWidth || H !== innerHeight || dpr !== screenRatio()) resize();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground();
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-player.x, -player.y);

  for (const f of foods) {
    disc(f.x, f.y, (3.2 + Math.sin(time * 3 + f.seed)) / scale);
    ctx.fillStyle = '#e9e08a';
    ctx.fill();
  }

  // 작은 것부터 그려서 큰 생물이 위에 보이게 한다
  creatures.sort((a, b) => a.r - b.r);
  for (const c of creatures) {
    const kind = canEat(c) ? 'prey' : isDanger(c) ? 'danger' : 'even';
    if (c.species) drawSpecies(c, kind);
    else drawCell(c, stageOf(c.r), kind);
  }

  if (state !== 'over' && state !== 'menu') {
    ctx.globalAlpha = player.safe > 0 ? 0.65 + 0.3 * Math.sin(time * 14) : 1;
    drawCell(player, player.stage, 'me', player.cells);
    ctx.globalAlpha = 1;
    drawAbilities();
  }

  for (const q of particles) {
    disc(q.x, q.y, q.r * q.life);
    ctx.fillStyle = rgba(q.color, q.life * 0.8);
    ctx.fill();
  }
  ctx.restore();
}

// ───────── 입력 ─────────
addEventListener('resize', resize);
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) setMuted(!muted);
  if (e.code === 'KeyN' && !e.repeat) setMusicOff(!musicOff);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'play') pause();
    else if (state === 'pause') play();
    return;
  }
  if (state === 'evolve' && /^(Digit|Numpad)[1-3]$/.test(e.code)) {
    $('choices').children[Number(e.code.slice(-1)) - 1]?.click();
    return;
  }
  if (state !== 'play') {
    if (e.repeat) e.preventDefault();
    return;
  }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'Space' && !e.repeat) dash();
  if (e.code === 'KeyE') spore();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pause(); });
addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
});
canvas.addEventListener('pointerdown', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
  if (e.button === 2) spore();
  else dash();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
$('button').addEventListener('click', play);
$('mute').addEventListener('click', () => {
  setMuted(!muted);
  $('mute').blur();   // 스페이스바를 눌렀을 때 다시 눌리지 않게 한다
});
$('music').addEventListener('click', () => {
  setMusicOff(!musicOff);
  $('music').blur();
});

// ───────── 시작 ─────────
let last = 0;
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000 || 0);
  last = now;
  if (state !== 'pause') {
    time += dt;
    updateParticles(dt);
  }
  if (state === 'play') update(dt);
  if (state !== 'menu') updateHud();
  updateMusic();
  draw();
  requestAnimationFrame(frame);
}

resize();
reset();
setMuted(muted);
setMusicOff(musicOff);
showCard(
  '미생물 진화',
  '작은 생물을 먹고 커져서 진화하세요.\n초록 테두리는 먹이, 가시 돋은 빨간 테두리는 천적이에요.\n천적이 붉게 번쩍이면 곧 덮쳐요. 옆으로 피하세요!',
  `이동: 마우스 또는 방향키 / WASD\n일시정지: P · 소리: M · 음악: N` + (best ? `\n최고 기록 ${formatUm(best)}` : ''),
  '시작하기',
);
requestAnimationFrame(frame);
