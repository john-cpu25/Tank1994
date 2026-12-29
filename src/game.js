'use strict';
// ================== CƠ BẢN ==================
const cv = document.getElementById('c'); let ctx = cv.getContext('2d', { alpha: false });
let W = 0, H = 0, DPR = 1, OVL = null;
function resize() {
  W = innerWidth; H = innerHeight;
  // giới hạn độ phân giải vẽ (màn 2K/4K + phóng to Windows làm canvas quá lớn → giật)
  let lq = false; try { lq = lowQ(); } catch (e) {}
  DPR = lq ? Math.min(1, 1440 / Math.max(1, W)) : Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5, 2200 / Math.max(1, W)));
  OVL = null;
  cv.width = W * DPR; cv.height = H * DPR;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
}
addEventListener('resize', resize); resize();

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const $ = id => document.getElementById(id);

// ================== LƯU TIẾN TRÌNH ==================
const FULL = typeof FULL_EDITION !== 'undefined' && FULL_EDITION; // bản riêng: full nâng cấp
const SAVE_KEY = FULL ? 'tankzors_full_v1' : 'tankzors_remake_v2';
// ===== Độ khó người chơi chọn =====
const PDIFF = [
  { name: 'Dễ', col: '#5af08a', desc: 'Địch rất yếu, bắn chậm; 6 mạng · thưởng ×1', dmgIn: 0.4, ehp: 0.6, fire: 1.7, reward: 1, stars: 1, lives: 6 },
  { name: 'Thường', col: '#3ee8ff', desc: 'Dễ thở hơn bản gốc; 4 mạng · thưởng xu ×1.5, sao ×1.5', dmgIn: 0.65, ehp: 0.8, fire: 1.3, reward: 1.5, stars: 1.5, lives: 4 },
  { name: 'Khó', col: '#ffb43e', desc: 'Như bản gốc Nokia; 3 mạng · thưởng xu ×2.2, sao ×2', dmgIn: 1, ehp: 1, fire: 1, reward: 2.2, stars: 2, lives: 3 },
  { name: 'Ác mộng', col: '#ff4a7a', desc: 'Địch trâu, bắn dồn dập; 3 mạng · thưởng xu ×3, sao ×3', dmgIn: 1.4, ehp: 1.3, fire: 0.8, reward: 3, stars: 3, lives: 3 },
];
// ===== Chất lượng hình ảnh: 'cao' | 'thap' | 'auto' (tự hạ khi máy chậm) =====
let LOWQ = false;
function lowQ() { return save.q === 'thap' || (save.q === 'auto' && LOWQ); }
const FPSM = { t: 0, n: 0, fps: 60, slow: 0, show: false };
function PD() { return PDIFF[save && save.pdiff != null ? save.pdiff : 1] || PDIFF[1]; }
function defSave() {
  return { unlocked: 1, done: {}, coins: 200, stars: 0, sound: true,
    ammo: { light: 100, plasma: 0, dbl: 0, dplasma: 0, ap: 0, ap2: 0, warhead: 0 },
    sp: { arty: 0, mine5: 0, mine9: 0, tnt70: 0, tnt100: 0, tnt160: 0, air: 0 },
    it: { repair: 1, speed: 1, freeze: 0, life: 0 },
    armTemp: 0, armPerm: 0, shield: 0, chassis: 0, radar: 0, thermal: 0,
    rs: { bullet: 0, art: 0, mine: 0, tnt: 0, armor: 0, shield: 0, air: 0, bonus: 0 },
    selAmmo: 'light', selSp: 'arty', hd: true, q: 'auto', pdiff: 1, vol: { start: 0.7, over: 0.7, engine: 0.8, sfx: 1 } };
}
function loadSave() {
  const d = defSave();
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.ammo) {
      for (const k of ['ammo', 'sp', 'it', 'rs', 'vol']) s[k] = Object.assign(d[k], s[k]);
      Object.assign(d, s);
    }
  } catch (e) {}
  return d;
}
let save = loadSave();
// Bản full: mở hết màn, nghiên cứu tối đa, giáp/khiên/khung gầm/radar/ảnh nhiệt tối đa, đạn & vật phẩm luôn đầy
function fullTopUp() {
  if (!FULL) return;
  save.unlocked = MAPS.length;
  for (const r of RESEARCH) save.rs[r.id] = r.max;
  save.chassis = 1; save.radar = 1; save.thermal = 4;
  save.armTemp = Math.max(save.armTemp, tempMax()); save.armPerm = permMax(); save.shield = shieldMax();
  for (const a of AMMO) save.ammo[a.id] = ammoMax(a);
  for (const sp of SPEC) save.sp[sp.id] = Math.max(save.sp[sp.id], 20);
  save.it.repair = Math.max(save.it.repair, 10); save.it.speed = Math.max(save.it.speed, 10); save.it.freeze = Math.max(save.it.freeze, 10); save.it.life = Math.max(save.it.life, 5);
  save.coins = Math.max(save.coins, 99999); save.stars = Math.max(save.stars, 999);
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

// ================== DỮ LIỆU GAME (theo nguyên tác) ==================
// Đạn chính: giá tính cho 10 viên, rs = cấp nghiên cứu "Đạn" cần có
const AMMO = [
  { id: 'light', name: 'Đạn thường', icon: 4, dmg: 1, n: 1, kind: 'light', cd: 0.45, price: 5, max: 100, rs: 0 },
  { id: 'plasma', name: 'Plasma', icon: 5, dmg: 1, n: 1, kind: 'plasma', cd: 0.35, price: 10, max: 100, rs: 1 },
  { id: 'dbl', name: 'Đạn kép', icon: 6, dmg: 1, n: 2, kind: 'light', cd: 0.45, price: 15, max: 40, rs: 2 },
  { id: 'dplasma', name: 'Plasma kép', icon: 7, dmg: 1, n: 2, kind: 'plasma', cd: 0.35, price: 20, max: 40, rs: 3 },
  { id: 'ap', name: 'Xuyên giáp', icon: 15, dmg: 3, n: 1, kind: 'ap', cd: 0.5, price: 30, max: 10, rs: 4 },
  { id: 'ap2', name: 'Xuyên giáp mạnh', icon: 16, dmg: 5, n: 1, kind: 'ap', cd: 0.5, price: 35, max: 10, rs: 5 },
  { id: 'warhead', name: 'Đầu đạn', icon: 8, dmg: 9, n: 1, kind: 'rocket', cd: 0.6, price: 45, max: 10, rs: 6 },
];
const AMMO_DESC = {
  light: 'Sát thương 1. Vũ khí cơ bản.', plasma: 'Sát thương 1, nạp nhanh hơn.', dbl: 'Hai viên song song, mỗi viên 1.',
  dplasma: 'Hai viên plasma, nạp nhanh.', ap: 'Sát thương 3, xuyên qua đạn thường của địch.', ap2: 'Sát thương 5, xuyên qua đạn địch.',
  warhead: 'Sát thương 9, nổ lan quanh điểm trúng.',
};
const SPEC = [
  { id: 'arty', name: 'Pháo kích', icon: 9, price: 60, rk: 'art', rl: 1, desc: 'Bắn vượt mọi tường vào địch gần nhất (tầm 7–8 ô).' },
  { id: 'mine5', name: 'Mìn TMD-5', icon: 10, price: 10, rk: 'mine', rl: 1, desc: 'Sát thương 5 khi xe địch đè lên.' },
  { id: 'mine9', name: 'Mìn TMD-9', icon: 18, price: 25, rk: 'mine', rl: 2, desc: 'Sát thương 9 khi xe địch đè lên.' },
  { id: 'tnt70', name: 'Thuốc nổ x70', icon: 19, price: 35, rk: 'tnt', rl: 1, desc: '8 sát thương, nổ sau 5 giây, đường kính 5 ô.' },
  { id: 'tnt100', name: 'Thuốc nổ x100', icon: 11, price: 60, rk: 'tnt', rl: 2, desc: '12 sát thương, đường kính 7 ô.' },
  { id: 'tnt160', name: 'Thuốc nổ x160', icon: 20, price: 110, rk: 'tnt', rl: 3, desc: '20 sát thương, đường kính 9 ô.' },
  { id: 'air', name: 'Không kích', icon: 22, price: 170, rk: 'air', rl: 1, radar: true, desc: 'Máy bay ném bom dọc hướng xe đang nhìn. Cần Radar.' },
];
const RESEARCH = [
  { id: 'bullet', name: 'Đạn', base: 5, max: 6, icon: 5, desc: l => ['Plasma', 'Đạn kép', 'Plasma kép', 'Xuyên giáp', 'Xuyên giáp mạnh', 'Đầu đạn'][l] },
  { id: 'art', name: 'Pháo kích', base: 6, max: 5, icon: 9, desc: l => ['Mở pháo kích', 'Sát thương +3', 'Tầm +1 ô', 'Sát thương +3', 'Vùng nổ lớn hơn'][l] },
  { id: 'mine', name: 'Mìn', base: 6, max: 2, icon: 10, desc: l => ['Mìn TMD-5', 'Mìn TMD-9'][l] },
  { id: 'tnt', name: 'Thuốc nổ', base: 6, max: 3, icon: 19, desc: l => ['Thuốc nổ x70', 'Thuốc nổ x100', 'Thuốc nổ x160'][l] },
  { id: 'armor', name: 'Giáp', base: 8, max: 3, icon: 25, desc: l => ['Giáp tạm thời', 'Giáp vĩnh viễn', 'Giảm 30% giá giáp & sửa, tăng giới hạn giáp'][l] },
  { id: 'shield', name: 'Khiên năng lượng', base: 8, max: 4, icon: 23, desc: l => ['Mở khiên', 'Khiên hồi nhanh hơn', 'Khiên hồi nhanh hơn nữa', 'Hồi nhanh + giới hạn khiên gấp đôi'][l] },
  { id: 'air', name: 'Không kích', base: 9, max: 3, icon: 22, desc: l => ['Mở không kích (cần Radar)', 'Bom mạnh hơn, vùng nổ rộng hơn', 'Thêm 2 quả bom'][l] },
  { id: 'bonus', name: 'Phần trăm thưởng', base: 9, max: 3, icon: [0, 15], desc: l => [`Thưởng cuối màn +5%`, '+10%', '+15%'][l] },
];
const TANK_PRM = [
  [[1, 3, 1, 0, 0], [1, 3, 1, 0, 1], [1, 5, 1, 0, 1], [1, 3, 2, 4, 0], [1, 5, 2, 0, 2]],
  [[1, 5, 1, 0, 0], [1, 7, 1, 0, 0], [1, 9, 1, 0, 0], [1, 8, 3, 5, 0], [1, 7, 1, 0, 0]],
  [[1, 6, 2, 0, 0], [1, 8, 2, 0, 0], [1, 9, 2, 3, 0], [1, 9, 4, 7, 0], [1, 10, 7, 0, 0]],
  [[2, 1, 1, 0, 0], [2, 3, 1, 0, 0], [2, 3, 1, 0, 1], [2, 5, 1, 0, 2], [2, 1, 1, 0, 2]],
  [[3, 8, 3, 0, 0], [3, 10, 3, 3, 0], [3, 12, 3, 4, 0], [3, 16, 5, 8, 0], [3, 60, 3, 10, 0]],
  [[3, 8, 4, 0, 0], [3, 10, 4, 3, 0], [3, 12, 4, 4, 0], [3, 16, 6, 8, 0], [3, 2, 4, 30, 0]],
  [[4, 5, 1, 0, 0], [4, 10, 1, 0, 0], [4, 15, 1, 0, 0], [4, 30, 1, 0, 0], [4, 90, 1, 0, 0]],
  [[3, 20, 3, 7, 0], [3, 30, 3, 15, 0], [3, 40, 5, 20, 1], [3, 90, 7, 40, 1], [3, 150, 6, 60, 1]],
];
const TURRET_PRM = [[8, 1], [15, 1], [8, 2], [15, 2], [15, 3], [15, 4], [20, 5], [25, 6], [35, 7], [35, 7]];
const KINDS = { 1: 'light', 2: 'kamikaze', 3: 'heavy', 4: 'siege' };
// tốc độ theo nguyên tác: nhẹ 0.1, nặng 0.05, cảm tử 0.2, công thành 0.1, người chơi 0.2 (đổi sang ô/giây)
const KIND = {
  light: { spd: 2.4, hs: 0.4, coin: 10, name: 'Tăng nhẹ' },
  kamikaze: { spd: 3.6, hs: 0.38, coin: 8, name: 'Cảm tử' },
  heavy: { spd: 1.4, hs: 0.43, coin: 25, name: 'Tăng nặng' },
  siege: { spd: 2.0, hs: 0.43, coin: 25, name: 'Pháo công thành' },
  turret: { spd: 0, hs: 0.45, coin: 20, name: 'Tháp pháo' },
  player: { spd: 3.4, hs: 0.42, coin: 0 },
};
const WALL = {
  stone: { hp: 2 }, conc: { hp: 5 }, iron: { hp: Infinity }, iron2: { hp: Infinity },
  cactus: { hp: 1 }, tree: { hp: 1 }, spike: { hp: Infinity, pass: true },
};
const MAX_ENEMY_TOTAL = 200, MAX_ALLY_TOTAL = 60;
function ammoMax(a) { return 999; }
function armorDisc() { return save.rs.armor >= 3 ? 0.7 : 1; }
function maxHP() { return 5 + (save.chassis ? 9 : 0) + save.armTemp + save.armPerm; }
function repairKitPrice() { return Math.round(maxHP() * (save.rs.armor >= 3 ? 4 : 8)); }
function shieldMax() { return save.rs.shield >= 4 ? 12 : 6; }
function tempMax() { return save.rs.armor >= 3 ? 20 : 10; }
function permMax() { return save.rs.armor >= 3 ? 40 : 20; }

// ================== NHẠC (file của bạn: Sound/01 Stage Start, 02 Game Over) ==================
const MUSIC = (() => {
  const el = {};
  function get(k) { if (!el[k] && typeof MUSIC_SRC !== 'undefined' && MUSIC_SRC[k]) { el[k] = new Audio(MUSIC_SRC[k]); el[k].volume = 0.7; } return el[k]; }
  function stop() { for (const k in el) { el[k].pause(); el[k].currentTime = 0; } }
  function play(k) { stop(); if (!save.sound) return; const a = get(k); if (a) { a.volume = Math.min(1, save.vol[k] ?? 0.7); a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } }
  function busy(k) { const a = el[k]; return !!a && !a.paused && !a.ended; }
  return { play, stop, busy };
})();
// ================== ÂM THANH (tự tổng hợp) ==================
const SFX = (() => {
  let ac = null, noise = null, master = null;
  function init() {
    if (ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.45 * (save.vol ? save.vol.sfx : 1); master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function nz(dur, freq, vol, type = 'lowpass', t0 = 0) {
    const t = ac.currentTime + t0;
    const s = ac.createBufferSource(); s.buffer = noise;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.25), t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  function tone(freq, dur, vol, type = 'square', t0 = 0, f2) {
    const t = ac.currentTime + t0;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }
  let last = {};
  function play(name, vol = 1) {
    if (!save.sound || !ac) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 45) return;
    last[name] = now;
    switch (name) {
      case 'shot': nz(0.12, 2500, 0.25 * vol); tone(180, 0.08, 0.08 * vol, 'square', 0, 60); break;
      case 'plasma': tone(900, 0.15, 0.1 * vol, 'sawtooth', 0, 200); nz(0.08, 4000, 0.1 * vol, 'highpass'); break;
      case 'rocket': nz(0.4, 1200, 0.25 * vol, 'bandpass'); break;
      case 'hit': tone(700 + rnd(300), 0.06, 0.07 * vol, 'triangle', 0, 300); break;
      case 'wall': nz(0.1, 900, 0.18 * vol); break;
      case 'boom': nz(0.7, 900, 0.6 * vol); tone(90, 0.5, 0.25 * vol, 'sine', 0, 30); break;
      case 'bigboom': nz(1.2, 700, 0.8 * vol); tone(70, 0.9, 0.35 * vol, 'sine', 0, 25); break;
      case 'pickup': tone(660, 0.08, 0.12); tone(880, 0.08, 0.12, 'square', 0.07); tone(1320, 0.12, 0.1, 'square', 0.14); break;
      case 'coin': tone(988, 0.06, 0.1); tone(1319, 0.15, 0.1, 'square', 0.05); break;
      case 'deny': tone(160, 0.15, 0.12, 'square'); break;
      case 'click': tone(1200, 0.03, 0.06, 'square'); break;
      case 'place': tone(300, 0.08, 0.1, 'triangle', 0, 200); break;
      case 'plane': nz(2.0, 600, 0.25, 'bandpass'); break;
      case 'whistle': tone(1400, 0.6, 0.05, 'sine', 0, 500); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 0.12, 'square', i * 0.13)); break;
      case 'lose': [400, 330, 260, 200].forEach((f, i) => tone(f, 0.3, 0.12, 'square', i * 0.18)); break;
      case 'spawn': tone(200, 0.3, 0.08, 'sine', 0, 600); break;
    }
  }
  // --- tiếng động cơ (file Sound/03 Tank Move, lặp liền mạch) ---
  let eng = null, engBuf = null, engLoading = false;
  function engLoad() {
    if (engBuf || engLoading || !ac || typeof MUSIC_SRC === 'undefined' || !MUSIC_SRC.move) return;
    engLoading = true;
    const bin = atob(MUSIC_SRC.move.split(',')[1]), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    ac.decodeAudioData(u.buffer, b => { engBuf = b; }, () => {});
  }
  function engine(level, rate) {
    if (!ac) return;
    if (!engBuf) { engLoad(); return; }
    if (!eng) {
      const src = ac.createBufferSource(); src.buffer = engBuf; src.loop = true;
      src.loopStart = 0.06; src.loopEnd = engBuf.duration - 0.04;
      const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(ac.destination); src.start(0, 0.06);
      eng = { src, g };
    }
    const v = save.sound ? level * 0.45 * save.vol.engine : 0, t = ac.currentTime;
    // chỉ đặt lại khi giá trị đổi: gọi mỗi khung hình làm hàng đợi âm thanh phình to → khựng
    if (eng.lv === v && eng.rt === rate) return; eng.lv = v; eng.rt = rate;
    eng.g.gain.setTargetAtTime(v, t, v > eng.g.gain.value ? 0.08 : 0.18);
    eng.src.playbackRate.setTargetAtTime(rate, t, 0.25);
  }
  function setSfx(v) { if (master) master.gain.value = 0.45 * v; }
  return { init, play, engine, setSfx };
})();

// ================== BÀN PHÍM ==================
const keys = {};
const dirStack = [];
const DIRKEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
addEventListener('keydown', e => {
  SFX.init();
  if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code in DIRKEYS) { const i = dirStack.indexOf(e.code); if (i >= 0) dirStack.splice(i, 1); dirStack.push(e.code); }
  onKey(e.code);
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  const i = dirStack.indexOf(e.code); if (i >= 0) dirStack.splice(i, 1);
});
addEventListener('mousedown', () => SFX.init());
cv.addEventListener('mousedown', e => { if (state === 'play') { keys['Mouse' + e.button] = true; e.preventDefault(); } });
addEventListener('mouseup', e => { keys['Mouse' + e.button] = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; dirStack.length = 0; if (state === 'play') openPause(); });

// ================== BẢN ĐỒ ==================
function decodeMap(idx) {
  if (idx === -1) return genEndlessMap();
  const M = MAPS[idx];
  const w = M.w, h = M.h, out = [];
  for (let i = 0; i < w * h; i++) out.push(parseInt(M.d.substr(i * 2, 2), 16) + 1);
  return { w, h, codes: out, p: M.p };
}

let G = null; // trạng thái màn chơi hiện tại

// ================== CHẾ ĐỘ VÔ HẠN ==================
// Bản đồ ngẫu nhiên đối xứng, địch kéo đến theo từng đợt, mỗi đợt đông và mạnh hơn; chơi tới khi hết mạng.
function genEndlessMap() {
  const w = 28, h = 22, codes = new Array(w * h).fill(0).map(() => irnd(1, 6));
  const at = (x, y) => y * w + x;
  // vạt cát
  for (let k = 0; k < 4; k++) { const cx = irnd(3, w - 4), cy = irnd(4, h - 5), r = rnd(2, 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, (y - cy) * 1.2) < r + rnd(-0.6, 0.6)) codes[at(x, y)] = irnd(11, 14); }
  const ph = [[3, 1], [w >> 1, 1], [w - 4, 1]], pp = [w >> 1, h - 2];
  const nearHangar = (x, y) => ph.concat([pp]).some(([hx, hy]) => Math.abs(hx - x) <= 2 && Math.abs(hy - y) <= 2);
  const put = (x, y, code) => {
    for (const xx of [x, w - 1 - x]) if (xx >= 0 && xx < w && y >= 0 && y < h && !nearHangar(xx, y)) {
      const sand = codes[at(xx, y)] >= 11 && codes[at(xx, y)] <= 14;
      codes[at(xx, y)] = code === 'tree' ? (sand ? 143 : 145) : code;
    }
  };
  // cụm tường đối xứng trái–phải: thùng gỗ, bê tông, thép, bụi cây
  const n = irnd(16, 22);
  for (let i = 0; i < n; i++) {
    const x = irnd(1, (w >> 1) - 1), y = irnd(3, h - 4), r = Math.random();
    const code = r < 0.45 ? 130 : r < 0.75 ? 138 + irnd(0, 2) : r < 0.85 ? 141 : 'tree';
    const shape = irnd(0, 3);
    if (shape === 0) for (let k = 0; k < irnd(2, 5); k++) put(x + k, y, code);            // hàng ngang
    else if (shape === 1) for (let k = 0; k < irnd(2, 4); k++) put(x, y + k, code);       // hàng dọc
    else if (shape === 2) { put(x, y, code); put(x + 1, y, code); put(x, y + 1, code); put(x + 1, y + 1, code); } // khối 2×2
    else { put(x, y, code); put(x + 1, y, code); put(x + 2, y, code); put(x + 1, y + 1, code); } // chữ T
  }
  for (let i = 0; i < 4; i++) { const x = irnd(1, (w >> 1) - 2), y = irnd(4, h - 5); if (!nearHangar(x, y) && codes[at(x, y)] < 11) { codes[at(x, y)] = 99; codes[at(w - 1 - x, y)] = 99; } }
  for (const [x, y] of ph) codes[at(x, y)] = 101;
  codes[at(pp[0], pp[1])] = 100;
  const p = new Array(198).fill(0);
  p[1] = 4; p[10] = 1; p[19] = 1; p[22] = 6; p[24] = 1; p[26] = 1; p[126] = 4; p[127] = 4; p[140] = 1;
  for (let i = 0; i < 3; i++) { p[33 + i] = 9999; p[53 + i] = 1; }
  p[141] = 0; p[151] = 1;
  return { w, h, codes, p };
}
const ENDLESS_INFO = { n: 'Vô hạn', b: '', v: '', hi: [] };
function startEndless() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (save.ammo.light < 30) save.ammo.light = 30;
  fullTopUp(); persist();
  const g = newGame(-1, false);
  g.info = ENDLESS_INFO; g.enemyQ = []; g.allyQ = [];
  g.endless = { wave: 0, score: 0, breakT: 3 };
  g.obj = { kind: 'endless', timer: 0, text: 'Chế độ vô hạn — chuẩn bị, đợt 1 sắp tới!', short: 'Vô hạn' };
  state = 'play'; hideScreens(); MUSIC.play('start');
}
function endlessBest() { return save.endless || (save.endless = { wave: 0, score: 0 }); }
function endlessUpdate(dt) {
  const g = G, E = g.endless;
  if (!E || g.ended) return;
  const alive = g.tanks.filter(t => t.alive && t.fac === 1 && t.kind !== 'turret').length;
  if (E.breakT > 0) {
    E.breakT -= dt;
    g.obj.text = `Vô hạn · Đợt ${E.wave + 1} bắt đầu sau ${Math.ceil(Math.max(0, E.breakT))}s · Điểm ${E.score} · Kỷ lục đợt ${endlessBest().wave}`;
    if (E.breakT <= 0) endlessWave();
    return;
  }
  g.obj.text = `Vô hạn · Đợt ${E.wave} · Còn ${g.enemyQ.length + alive} địch · Điểm ${E.score} · Kỷ lục đợt ${endlessBest().wave}`;
  if (!g.enemyQ.length && alive === 0) {
    // hết đợt: thưởng
    const coin = Math.round((30 + E.wave * 15) * PD().reward), pts = E.wave * 100;
    E.score += pts; save.coins += coin; g.earned += coin;
    let msg = `Đã qua đợt ${E.wave}! +${coin} xu, +${pts} điểm`;
    if (E.wave % 5 === 0) { const st = Math.round(2 * PD().stars); save.stars += st; g.starsGot = (g.starsGot || 0) + st; msg += `, +${st} ★`; }
    toast(msg, 3, 'good'); SFX.play('win');
    const p = g.player; if (p && p.alive) p.hp = Math.min(p.maxhp, p.hp + Math.ceil(p.maxhp * 0.3));
    E.breakT = 5; persist();
  }
}
function endlessWave() {
  const g = G, E = g.endless; E.wave++;
  g.diff = Math.min(4, Math.floor((E.wave - 1) / 3));
  g.enemyLimit = Math.min(10, 3 + Math.floor(E.wave / 2));
  const count = Math.min(40, 4 + E.wave * 2);
  // trọng số loại xe theo đợt: 0–2 tăng nhẹ, 3 cảm tử, 4–5 tăng nặng, 6 pháo công thành, 7 trùm
  const wts = [[0, 6], [1, 4], [2, Math.min(5, E.wave)], [3, E.wave >= 2 ? 3 : 0], [4, E.wave >= 3 ? 3 : 0], [5, E.wave >= 6 ? 3 : 0], [6, E.wave >= 4 ? 2 : 0]];
  const tot = wts.reduce((a, b) => a + b[1], 0);
  const q = [];
  for (let i = 0; i < count; i++) { let r = Math.random() * tot; for (const [t, wgt] of wts) { if ((r -= wgt) < 0) { q.push(t); break; } } }
  if (E.wave % 5 === 0) for (let i = 0; i < Math.floor(E.wave / 5); i++) q.push(7);
  g.enemyQ = q; g.bossesLeft = q.filter(t => t === 7).length;
  for (const b of g.blds) if (b.kind === 'hangar' && b.fac === 1) { b.left = 9999; b.active = true; b.spawnT = rnd(0.3, 1.5); }
  // tiếp tế đầu đợt
  for (let i = 0; i < (E.wave % 3 === 0 ? 2 : 1); i++) { const s = findFreeSpot2(); if (s) g.bonuses.push({ x: s.x, y: s.y, t: ['fix', 'money', 'speed', 'star', 'box1'][irnd(0, 4)], ph: 0, life: 30 }); }
  toast(E.wave % 5 === 0 ? `ĐỢT ${E.wave} — XE TRÙM XUẤT HIỆN!` : `ĐỢT ${E.wave} — ${q.length} xe địch`, 2.5, E.wave % 5 === 0 ? 'warn' : '');
  SFX.play('spawn');
}
function findFreeSpot2() {
  const g = G;
  for (let k = 0; k < 60; k++) { const x = irnd(1, g.w - 2), y = irnd(4, g.h - 4), c = g.cells[y * g.w + x]; if (!c.w && !c.b) return { x: x + 0.5, y: y + 0.5 }; }
  return null;
}

function newGame(levelIdx, demo = false) {
  const m = decodeMap(levelIdx);
  const g = {
    lvl: levelIdx, demo, w: m.w, h: m.h, p: m.p, cells: [], tanks: [], bullets: [], shells: [], fx: [],
    bonuses: [], mines: [], tnts: [], planes: [], blds: [], flags: [], palms: [], buttons: [], triggers: [], jobs: [], craters: [], wrecks: [], clouds: [], burns: [],
    player: null, lives: PD().lives + save.it.life, enemyQ: [], allyQ: [], time: 0, freezeT: 0, shake: 0,
    ended: false, endT: 0, result: null, carrying: null, kills: 0, earned: 0, toasts: [],
    respawnT: 0, speedT: 0, showMap: true,
    camX: m.w / 2, camY: m.h / 2, bossesLeft: 0, initAllies: 0,
  };
  G = g;
  const diff = clamp(m.p[24] - 1, 0, 4); g.diff = diff;
  for (let i = 0; i < m.w * m.h; i++) g.cells.push({ g: 0, w: null, b: null, trig: false });
  for (let i = 0; i < m.codes.length; i++) {
    const x = i % m.w, y = (i / m.w) | 0;
    placeCode(m.codes[i], x, y);
  }
  // hàng đợi xe tăng
  const eLimit = m.p[1], aLimit = m.p[10];
  g.enemyLimit = clamp(eLimit || 1, 1, 20); g.allyLimit = clamp(aLimit || 1, 1, 12);
  const hasEH = g.blds.some(b => b.kind === 'hangar' && b.fac === 1);
  const hasAH = g.blds.some(b => b.kind === 'hangar' && b.fac === 0);
  g.info = MAPS[levelIdx];
  // thứ tự xuất hiện giống bản gốc: lần lượt theo loại (trùm ra sau cùng)
  for (let t = 0; t < 8; t++) for (let k = 0; k < m.p[2 + t]; k++) g.enemyQ.push(t);
  for (let t = 0; t < 8; t++) for (let k = 0; k < m.p[11 + t]; k++) g.allyQ.push(t);
  if (g.enemyQ.length > MAX_ENEMY_TOTAL) g.enemyQ.length = MAX_ENEMY_TOTAL;
  if (g.allyQ.length > MAX_ALLY_TOTAL) g.allyQ.length = MAX_ALLY_TOTAL;
  // gara: số lượt xuất xe & trạng thái bật/tắt theo tham số bản đồ
  let ei = 0, ai = 0;
  for (const b of g.blds) if (b.kind === 'hangar') {
    if (b.fac === 1) { const k = Math.min(ei, 9); b.idx = ++ei; b.left = m.p[33 + k]; b.active = m.p[53 + k] === 1; }
    else { const k = Math.min(ai, 4); b.idx = ++ai; b.left = m.p[141 + k]; b.active = m.p[151 + k] === 1; }
    if (demo) { b.left = 999; b.active = true; }
  }
  initTriggers(demo);
  if (!hasEH) g.enemyQ = [];
  // nơi xuất phát
  const ah = g.blds.filter(b => b.kind === 'hangar' && b.fac === 0);
  if (ah.length) { const s = m.p[140] % 128; g.spawn = ah[(s >= 1 && s <= ah.length) ? s - 1 : 0]; }
  else g.spawn = findFreeSpot();
  if (!hasAH) g.allyQ.length = Math.min(g.allyQ.length, 6);
  g.initAllies = g.allyQ.length;
  // mỗi màn chiến dịch đều kết thúc bằng 1 xe trùm (nếu màn gốc chưa có)
  if (!demo && levelIdx >= 0 && hasEH && g.enemyQ.length && !g.enemyQ.includes(7)) {
    g.enemyQ.push(7);
    for (const b of g.blds) if (b.kind === 'hangar' && b.fac === 1) b.left += 1;
  }
  g.bossesLeft = g.enemyQ.filter(t => t === 7).length;
  if (demo) { g.player = null; }
  g.obj = buildObjective(m.p[26]);
  makeGround();
  for (let i = 0; i < Math.max(2, Math.round(g.w * g.h / 140)); i++) g.clouds.push({ x: rnd(-4, g.w + 4), y: rnd(-2, g.h + 2), f: irnd(0, 2) * 2, s: rnd(0.25, 0.5), sc: rnd(4.5, 7) });
  if (!demo) spawnPlayer(true);
  g.camX = g.spawn.x; g.camY = g.spawn.y;
  return g;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = irnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function placeCode(code, x, y) {
  const g = G, c = g.cells[y * g.w + x];
  const inr = (a, b) => code >= a && code <= b;
  const cx = x + 0.5, cy = y + 0.5;
  if (inr(11, 14) || inr(56, 90) || inr(241, 249) || inr(210, 230) || code === 110 || code === 111 || code === 112 || code === 125 || code === 126 || code === 127) c.g = 1;
  if (inr(34, 52) || inr(201, 209) || inr(170, 190) || code === 105 || code === 106 || code === 107 || code === 120 || code === 121 || code === 122) c.g = 2;
  if (inr(24, 33) || inr(95, 98)) c.g = 3;
  c.gf = code >= 1 && code <= 90 ? code - 1 : code >= 250 ? code - 150 : -1;
  if (code === 102 || code === 107 || code === 112) { c.trig = true; g.triggers.push({ tx: x, ty: y, x: cx, y: cy }); }
  if (code >= 250 || (code >= 7 && code <= 10)) g.craters.push({ x: cx + rnd(-0.2, 0.2), y: cy + rnd(-0.2, 0.2), r: rnd(0.25, 0.45) });
  const base = inr(130, 150) ? 130 : inr(170, 190) ? 170 : inr(210, 230) ? 210 : -1;
  if (base >= 0) {
    const k = code - base;
    let t = null, v = 0;
    if (k <= 7) { t = 'stone'; v = k; }
    else if (k <= 10) { t = 'conc'; v = k - 8; }
    else if (k === 11) t = 'iron';
    else if (k === 12) t = 'iron2';
    else if (k <= 14) t = 'cactus';
    else if (k === 15) t = 'tree';
    else if (k <= 18) t = 'spike';
    else if (k === 19) g.mines.push({ x: cx, y: cy, fac: 1, dmg: 6 });
    else if (k === 20) g.mines.push({ x: cx, y: cy, fac: 0, dmg: 6 });
    if (t) c.w = { t, hp: WALL[t].hp, max: WALL[t].hp, v };
  }
  if (code === 95 || code === 96) g.mines.push({ x: cx, y: cy, fac: 1, dmg: 6 });
  if (code === 97 || code === 98) g.mines.push({ x: cx, y: cy, fac: 0, dmg: 6 });
  const bb = inr(161, 169) ? 161 : inr(201, 209) ? 201 : inr(241, 249) ? 241 : -1;
  if (bb >= 0) g.bonuses.push({ x: cx, y: cy, t: ['speed', 'life', 'timer', 'fix', 'star', 'money', 'box1', 'box2', 'box3'][code - bb], ph: rnd(6) });
  if (code === 99) g.palms.push({ x: cx, y: cy, v: irnd(0, 2) });
  if (inr(151, 159) || inr(191, 199) || inr(231, 239)) addTurret(cx, cy, 1);
  if (code === 160 || code === 200 || code === 240) addTurret(cx, cy, 0);
  const addB = (kind, fac, solid, hp) => {
    const b = { kind, fac, x: cx, y: cy, tx: x, ty: y, solid, hp, max: hp, alive: true, spawnT: 1 + rnd(1), hit: 0 };
    g.blds.push(b); c.b = b; return b;
  };
  if (code === 91) addB('reactor', 0, true, Math.max(1, g.p[127]));
  if (code === 92) addB('reactor', 1, true, Math.max(1, g.p[127]));
  if (code === 93) addB('radar', 0, true, Math.max(2, g.p[126]));
  if (code === 94) addB('radar', 1, true, Math.max(2, g.p[126]));
  if (code === 100 || code === 105 || code === 110) addB('hangar', 0, false, Infinity);
  if (code === 101 || code === 106 || code === 111) addB('hangar', 1, false, Infinity);
  if (code === 115 || code === 120 || code === 125) g.flags.push({ x: cx, y: cy, col: 'yellow', ox: cx, oy: cy, active: true });
  if (code === 116 || code === 121 || code === 126) g.flags.push({ x: cx, y: cy, col: 'blue', ox: cx, oy: cy, active: true });
  if (code === 117 || code === 122 || code === 127) g.flags.push({ x: cx, y: cy, col: 'red', ox: cx, oy: cy, active: true });
}

function findFreeSpot() {
  const g = G;
  for (let r = 0; r < Math.max(g.w, g.h); r++)
    for (let y = g.h - 1; y >= 0; y--) for (let x = 0; x < g.w; x++) {
      if (Math.abs(x - g.w / 2) > r + 0.5 && y < g.h - 1 - r) continue;
      const c = g.cells[y * g.w + x];
      if (!c.w && !c.b && !g.tanks.some(t => Math.floor(t.x) === x && Math.floor(t.y) === y)) return { x: x + 0.5, y: y + 0.5, kind: 'spot', fac: 0 };
    }
  return { x: 0.5, y: 0.5, kind: 'spot', fac: 0 };
}


// ================== CÔNG TẮC / NÚT BẤM (theo bản gốc) ==================
function initTriggers(demo) {
  const g = G, p = g.p;
  g.treg = {};
  g.triggers.forEach((t, i) => {
    const k = Math.min(i, 19);
    t.type = demo ? 0 : p[63 + 3 * k]; t.param = p[64 + 3 * k];
    const d = p[65 + 3 * k]; t.delay = d > 128 ? d - 128 : d * 0.04;
    const sen = p[156 + k], adv = p[176 + k];
    t.byUser = !!(sen & 1); t.byAlly = !!(sen & 2); t.byEnemy = !!(sen & 4); t.byBullet = !!(sen & 8); t.byExpl = !!(sen & 16);
    t.sens = sen;
    t.enabled = !!(adv & 1); t.activated = !!(adv & 2); t.multi = !!(adv & 4); t.visible = !!(adv & 8);
    t.col = adv >= 32 ? ((adv & 16) === ((adv & 32) >> 1) ? 'blue' : (adv & 32) ? 'yellow' : 'green') : adv >= 16 ? 'green' : 'red';
    t.running = false; t.timer = 0; t.clicked = false; t.idx = k + 1;
    g.treg[k + 1] = t;
  });
}
function trigFire(t) { t.activated = true; }
function updateTriggers(dt) {
  const g = G;
  for (const t of g.triggers) {
    if (t.enabled && !t.running) {
      if (t.sens) {
        const tank = g.tanks.find(o => o.alive && o.kind !== 'turret' && Math.floor(o.x) === t.tx && Math.floor(o.y) === t.ty);
        if (tank) {
          if (!t.clicked && ((tank.isPlayer && t.byUser) || (tank.fac === 1 && t.byEnemy) || (tank.fac === 0 && !tank.isPlayer && t.byAlly))) { t.activated = true; t.clicked = true; if (t.visible) SFX.play('click'); }
        } else if (!t.byBullet || !t.bulletHit) t.clicked = false;
        t.bulletHit = false;
      }
      if (t.activated) { t.running = true; t.timer = t.delay; t.activated = false; t.enabled = false; }
    }
    if (t.running) {
      t.timer -= dt;
      if (t.timer <= 0) { t.running = false; t.enabled = t.multi; t.pressT = 0.6; runTrigger(t); }
    }
    if (t.pressT) t.pressT = Math.max(0, t.pressT - dt);
  }
  for (let i = g.jobs.length - 1; i >= 0; i--) {
    const j = g.jobs[i]; j.t -= dt;
    if (j.t > 0) continue;
    j.fn();
    if (j.count === -1 || --j.count > 0) j.t = j.every; else { g.jobs.splice(i, 1); if (j.done) j.done(); }
  }
}
function airCoord(t, param, mul) {
  const g = G, p = g.p;
  let idx = -1;
  if (param % 4 === 3) idx = 2; else if (param % 4 === 2) idx = 1; else if (param % 2 === 1) idx = 0;
  if (idx < 0) return { x: t.x, y: t.y, dmg: param / 4 };
  return { x: p[27 + idx * 2] + 0.5, y: clamp(p[28 + idx * 2] - 1, 0, g.h - 1) + 0.5, dmg: (param - idx - 1) / 4 };
}
function inSquare(t, o, r) { return Math.abs(o.x - t.x) <= r + 0.01 && Math.abs(o.y - t.y) <= r + 0.01; }
const TRIG_BLOCK = { 1: 'stone', 8: 'stone', 9: 'stone', 10: 'stone', 2: 'conc', 3: 'conc', 4: 'iron', 5: 'iron2', 6: 'cactus', 7: 'tree', 11: 'spike' };
function placeWall(tx, ty, wt, killer) {
  const g = G;
  if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return false;
  const c = g.cells[ty * g.w + tx];
  const tank = g.tanks.find(o => o.alive && Math.abs(o.x - (tx + 0.5)) < 0.9 && Math.abs(o.y - (ty + 0.5)) < 0.9);
  if (tank) { if (killer) killTank(tank, -1); else return true; }
  c.w = { t: wt, hp: WALL[wt].hp, max: WALL[wt].hp, v: 0 }; wallCell(tx, ty);
  debris(tx + 0.5, ty + 0.5, 5, '#999');
  return true;
}
function runTrigger(t) {
  const g = G, P = t.param;
  switch (t.type) {
    case 1: case 2: case 3: case 4: {
      const sx = t.tx + [0, 0, -2, 0, 2][t.type], sy = t.ty + [0, 2, 0, -2, 0][t.type];
      const horiz = t.type === 1 || t.type === 3;
      let type = P & 15; const killer = !!(P & 16), single = !!(P & 32);
      const wt = TRIG_BLOCK[type]; if (!wt) break;
      placeWall(sx, sy, wt, killer);
      if (!single) for (const s of [1, -1]) {
        let x = sx, y = sy;
        for (let k = 0; k < 200; k++) {
          if (horiz) x += s; else y += s;
          if (x < 0 || y < 0 || x >= g.w || y >= g.h) break;
          const c = g.cells[y * g.w + x]; if (c.w || (c.b && c.b.solid)) break;
          placeWall(x, y, wt, killer);
        }
      }
      SFX.play('place');
      break;
    }
    case 5: case 6: case 7: case 8: {
      const dx = [0, 0, -1, 0, 1][t.type - 4], dy = [0, 1, 0, -1, 0][t.type - 4];
      let x = t.tx, y = t.ty;
      for (let k = 0; k < 200; k++) {
        x += dx; y += dy;
        if (x < 0 || y < 0 || x >= g.w || y >= g.h) break;
        const c = g.cells[y * g.w + x];
        if (c.w) {
          c.w = null; debris(x + 0.5, y + 0.5, 10, '#888');  wallCell(x, y);
          const r = P >= 16 ? 4 : P >= 5 ? 3 : P >= 1 ? 2 : 0;
          if (r) explode(x + 0.5, y + 0.5, r * 0.75, P, -1, true); else boomFx(x + 0.5, y + 0.5, 1, true);
          break;
        }
      }
      break;
    }
    case 9: case 10: case 11: {
      const ally = !!(P & 128), num = P & 127;
      for (const h of g.blds) if (h.kind === 'hangar' && h.fac === (ally ? 0 : 1) && (num === 0 || h.idx === num))
        h.active = t.type === 9 ? true : t.type === 10 ? false : !h.active;
      break;
    }
    case 15: case 16: case 17: {
      const sw = !!(P & 128), r = (P & 127) * 2; let cnt = 0;
      for (const h of g.blds) if (h.kind === 'hangar' && inSquare(t, h, r)) {
        const nv = t.type === 15 ? true : t.type === 16 ? false : !h.active;
        if (nv !== h.active) cnt++; h.active = nv;
      }
      if (sw && cnt === 0 && t.type !== 17) t.enabled = true;
      break;
    }
    case 12: case 18: {
      const a = airCoord(t, P); const dmg = a.dmg || 18;
      const tg = [0, 1, 2].map(i => ({ x: a.x + i * 3, y: a.y - i * 3 }));
      g.planes.push({ x: tg[0].x - 14, y: tg[0].y + 14, vx: 7.8, vy: -7.8, diag: true, targets: tg, dmg, r: dmg <= 16 ? 2.2 : 2.8, fac: -1, trav: 0 });
      SFX.play('plane'); toast('Yểm trợ trên không đang tới!', 1.5, 'good');
      break;
    }
    case 19: {
      const a = airCoord(t, P); const dmg = a.dmg || 12;
      explode(a.x, a.y, dmg <= 16 ? 2.4 : 3.2, dmg, -1, true);
      break;
    }
    case 20: {
      const gated = P >= 128, msg = P & 127;
      if (gated && !g.objDone) { t.enabled = true; toast('Chưa hoàn thành mục tiêu!', 1.2, 'warn'); break; }
      if (msg && g.info.hi[msg - 1]) toast(g.info.hi[msg - 1], 4);
      endMission(true);
      break;
    }
    case 21: case 22: case 23: case 24: case 25: case 26: case 27: {
      const h = g.info.hi[t.type - 21]; if (h) toast(h, 5);
      break;
    }
    case 31: case 32: {
      let n = P, count = 1;
      if (P >= 32) { n = P & 31; count = (P - n) / 32; if (count === 1) count = -1; }
      const fire = t.type === 31
        ? () => { const o = g.treg[n]; if (o) trigFire(o); }
        : () => { for (const o of g.triggers) if (o !== t && inSquare(t, o, n * 2)) trigFire(o); };
      t.enabled = false;
      fire();
      if (count === 1) { t.enabled = t.multi; break; }
      g.jobs.push({ t: Math.max(0.2, t.delay), every: Math.max(0.2, t.delay), count: count === -1 ? -1 : count - 1, fn: fire, done: () => { t.enabled = t.multi; } });
      break;
    }
    case 33: { const o = g.treg[P]; if (o) o.enabled = true; break; }
    case 34: { const o = g.treg[P]; if (o) o.enabled = false; break; }
    case 35: { const o = g.treg[P]; if (o) o.enabled = !o.enabled; break; }
    case 36: case 37: case 38:
      for (const o of g.triggers) if (inSquare(t, o, P * 2)) o.enabled = t.type === 36 ? true : t.type === 37 ? false : !o.enabled;
      break;
    case 40: case 41:
      for (const o of g.tanks) if (o.kind === 'turret' && inSquare(t, o, P * 2)) o.off = t.type === 41;
      break;
  }
}

// ================== MỤC TIÊU NHIỆM VỤ ==================
function reachableSet() {
  const g = G, seen = new Uint8Array(g.w * g.h), st = [];
  const s = Math.floor(g.spawn.y) * g.w + Math.floor(g.spawn.x); seen[s] = 1; st.push(s);
  while (st.length) {
    const i = st.pop(), x = i % g.w, y = (i / g.w) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const j = ny * g.w + nx; if (seen[j]) continue;
      const c = g.cells[j];
      if (c.w && (c.w.hp === Infinity)) continue;
      if (c.b && c.b.solid) continue;
      seen[j] = 1; st.push(j);
    }
  }
  return seen;
}
function buildObjective(code) {
  const g = G, o = { code, kind: 'kill', timer: 0, timerMode: null, minAllies: 0, defend: false, need: null };
  const WINT = { 20: 40, 21: 60, 22: 120, 23: 180, 24: 300, 50: 60, 51: 120, 52: 180, 53: 300, 54: 420 };
  const LOSET = { 30: 60, 31: 120, 32: 180, 35: 60, 36: 120, 37: 180, 40: 60, 41: 120, 42: 180 };
  if (code === 2) o.kind = 'reach';
  else if (code >= 12 && code <= 14) { o.kind = 'kill'; o.minAllies = code - 11; }
  else if (code >= 15 && code <= 17) { o.kind = 'reach'; o.minAllies = code - 14; }
  else if (code === 3 || (code >= 40 && code <= 42)) o.kind = 'red';
  else if (code === 4) o.kind = 'reachKill';
  else if (code === 5) o.kind = 'reachBoss';
  else if (code === 6 || (code >= 35 && code <= 37)) o.kind = 'blue';
  else if (code >= 20 && code <= 24) o.kind = 'survive';
  else if (code >= 50 && code <= 54) { o.kind = 'survive'; o.defend = true; }
  else if (code === 55) { o.kind = 'kill'; o.defend = true; }
  else if (code === 56) o.kind = 'radar';
  else if (code === 57) o.kind = 'reactor';
  else if (code === 58) o.kind = 'radarReactor';
  else if (code === 59) o.kind = 'turrets';
  else if (code === 60) o.kind = 'turretsKill';
  else if (code === 66) { o.kind = 'survive'; o.timer = 120; o.timerMode = 'win'; }
  if (WINT[code]) { o.timer = WINT[code]; o.timerMode = 'win'; }
  if (LOSET[code]) { o.timer = LOSET[code]; o.timerMode = 'lose'; }
  // kiểm tra tính khả thi; bản đồ có công tắc thì tin theo thiết kế gốc
  const reach = g.triggers.length ? new Uint8Array(g.w * g.h).fill(1) : reachableSet();
  const ok = f => reach[Math.floor(f.y) * g.w + Math.floor(f.x)];
  const flags = c => g.flags.filter(f => f.col === c && ok(f));
  const totalE = g.enemyQ.length + g.tanks.filter(t => t.fac === 1 && t.kind !== 'turret').length;
  const has = (k, f) => g.blds.some(b => b.kind === k && b.fac === f);
  if (o.kind.startsWith('reach') && !flags('yellow').length) o.kind = 'kill';
  if (o.kind === 'reachBoss' && g.bossesLeft === 0) o.kind = 'reach';
  if (o.kind === 'red' && (!flags('red').length || !g.blds.some(b => b.kind === 'hangar' && b.fac === 0))) o.kind = 'kill';
  if (o.kind === 'blue') { g.flags.filter(f => f.col === 'blue' && !ok(f)).forEach(f => f.active = false); if (!flags('blue').length) o.kind = 'kill'; }
  if ((o.kind === 'radar' || o.kind === 'radarReactor') && !has('radar', 1)) o.kind = has('reactor', 1) ? 'reactor' : 'kill';
  if (o.kind === 'radarReactor' && !has('reactor', 1)) o.kind = 'radar';
  if (o.kind === 'reactor' && !has('reactor', 1)) o.kind = 'kill';
  const turE = g.tanks.filter(t => t.fac === 1 && t.kind === 'turret').length;
  if ((o.kind === 'turrets' || o.kind === 'turretsKill') && !turE) o.kind = 'kill';
  if (o.defend && !has('radar', 0)) o.defend = false;
  if (o.kind === 'kill' && totalE === 0 && g.triggers.some(t => t.type === 20)) o.kind = 'trigger';
  if (o.kind === 'kill' && totalE === 0) {
    if (turE) o.kind = 'turrets'; else { o.kind = 'survive'; o.timer = o.timer || 45; o.timerMode = 'win'; }
  }
  if (o.minAllies > g.initAllies) o.minAllies = 0;
  o.gate = g.triggers.some(t => t.type === 20 && t.param >= 128);
  o.text = briefObjective() || objText(o);
  o.short = objText(o);
  return o;
}
function briefObjective() {
  const b = (G.info && G.info.b) || '';
  const m = b.match(/(?:Nhiệm vụ(?: của bạn)?|Thử thách|Mục đích của nhiệm vụ|Yêu cầu)\s*:\s*([^\n]+)/i);
  if (!m) return '';
  let t = m[1].trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 110 ? t.slice(0, 107) + '…' : t;
}
function objText(o) {
  const t = o.timer ? fmtTime(o.timer) : '';
  let s = {
    kill: 'Tiêu diệt toàn bộ xe tăng địch',
    reach: 'Lái xe tới lá cờ vàng',
    reachKill: 'Tiêu diệt toàn bộ địch rồi tới lá cờ vàng',
    reachBoss: 'Hạ gục xe tăng trùm rồi tới lá cờ vàng',
    red: 'Cướp cờ đỏ của địch và mang về gara của ta (ô sọc xanh)',
    blue: 'Thu thập tất cả cờ xanh',
    survive: `Trụ vững trong ${t}`,
    radar: 'Phá hủy radar của địch',
    reactor: 'Phá hủy lò phản ứng của địch',
    radarReactor: 'Phá hủy radar và lò phản ứng của địch',
    turrets: 'Phá hủy toàn bộ tháp pháo địch',
    turretsKill: 'Phá hủy toàn bộ tháp pháo và xe tăng địch',
    trigger: 'Hoàn thành nhiệm vụ theo chỉ dẫn',
  }[o.kind];
  if (o.timerMode === 'lose') s += ` trong vòng ${t}`;
  if (o.defend) s += ' — bảo vệ radar của ta';
  if (o.minAllies) s += ` — giữ ít nhất ${o.minAllies} xe đồng minh sống sót`;
  return s;
}
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function enemiesLeft() {
  let cap = 0;
  for (const b of G.blds) if (b.kind === 'hangar' && b.fac === 1) cap += b.left;
  return Math.min(G.enemyQ.length, cap) + G.tanks.filter(t => t.alive && t.fac === 1 && t.kind !== 'turret').length;
}
function alliesLeft() { return G.allyQ.length + G.tanks.filter(t => t.alive && t.fac === 0 && !t.isPlayer && t.kind !== 'turret').length; }
function checkObjective() {
  const g = G, o = g.obj;
  if (g.ended || g.demo) return;
  if (g.endless) return endlessUpdate(G._dt || 1 / 60);
  const el = enemiesLeft();
  const tur = g.tanks.some(t => t.alive && t.fac === 1 && t.kind === 'turret');
  const bAlive = (k, f) => g.blds.some(b => b.kind === k && b.fac === f && b.alive);
  if (o.minAllies && alliesLeft() < o.minAllies) return endMission(false, 'Quá nhiều xe đồng minh đã bị tiêu diệt');
  if (o.defend && !bAlive('radar', 0)) return endMission(false, 'Radar của ta đã bị phá hủy');
  if (o.timer && g.time >= o.timer) {
    if (o.timerMode === 'win') return winObj();
    return endMission(false, 'Hết thời gian');
  }
  switch (o.kind) {
    case 'kill': if (el === 0) winObj(); break;
    case 'turrets': if (!tur) winObj(); break;
    case 'turretsKill': if (!tur && el === 0) winObj(); break;
    case 'radar': if (!bAlive('radar', 1)) winObj(); break;
    case 'reactor': if (!bAlive('reactor', 1)) winObj(); break;
    case 'radarReactor': if (!bAlive('radar', 1) && !bAlive('reactor', 1)) winObj(); break;
    case 'blue': if (!g.flags.some(f => f.col === 'blue' && f.active)) winObj(); break;
  }
}
function flagTouched(f) {
  const g = G, o = g.obj;
  if (f.col === 'yellow') {
    if (o.kind === 'reach') winObj();
    else if (o.kind === 'reachKill') { if (enemiesLeft() === 0) winObj(); else toast(`Còn ${enemiesLeft()} xe địch!`, 1.2, 'warn'); }
    else if (o.kind === 'reachBoss') { if (g.bossesLeft <= 0) winObj(); else toast('Phải hạ xe tăng trùm trước!', 1.2, 'warn'); }
  } else if (f.col === 'blue' && f.active) {
    f.active = false; SFX.play('pickup');
    if (o.kind === 'blue') {
      const left = g.flags.filter(q => q.col === 'blue' && q.active).length;
      toast(left ? `Tốt! Còn ${left} cờ xanh` : 'Đã lấy đủ cờ!', 1.5, 'good');
    } else { toast('Đã gọi yểm trợ trên không!', 1.5, 'good'); const t0 = { x: f.x, y: f.y }; const tg = [0, 1, 2].map(i => ({ x: f.x + 2 + i * 3, y: f.y - 2 - i * 3 })); G.planes.push({ x: tg[0].x - 14, y: tg[0].y + 14, vx: 7.8, vy: -7.8, diag: true, targets: tg, dmg: 12, r: 1.6, fac: 0, trav: 0 }); }
  } else if (f.col === 'red' && f.active && o.kind === 'red') {
    f.active = false; g.carrying = f; SFX.play('pickup'); toast('Đã cướp cờ! Mang về gara của ta', 2, 'good');
  }
}
function winObj() {
  const g = G;
  if (!g.obj.gate) return endMission(true);
  if (!g.objDone) { g.objDone = true; toast('Mục tiêu đã hoàn thành! Hãy tới điểm kết thúc', 3, 'good'); }
}
function endMission(win, reason) {
  const g = G;
  if (g.ended) return;
  g.ended = true; g.result = win; g.endT = 0; g.reason = reason || '';
  if (win) {
    const base = 100 + 10 * g.lvl;
    const extra = Math.round((g.earned + base) * 0.05 * save.rs.bonus);
    const bonus = Math.round((base + extra) * PD().reward);
    g.earned += bonus; save.coins += bonus;
    const st = Math.round((save.done[g.lvl] ? 1 : 3) * PD().stars); save.stars += st; g.starsGot = (g.starsGot || 0) + st;
    save.done[g.lvl] = true;
    save.unlocked = Math.max(save.unlocked, Math.min(MAPS.length, g.lvl + 2));
    SFX.play('win');
  } else {
    SFX.play('lose'); if (!MUSIC.busy('over')) MUSIC.play('over');
    if (g.endless) { const B = endlessBest(), E = g.endless; g.newRecord = E.wave > B.wave || (E.wave === B.wave && E.score > B.score); if (E.score > B.score) B.score = E.score; if (E.wave > B.wave) B.wave = E.wave; }
  }
  persist();
}

// ================== THỰC THỂ ==================
function makeTank(x, y, fac, kind, o = {}) {
  const k = KIND[kind];
  const t = {
    x, y, fac, kind, dir: fac === 1 ? 2 : 0, hs: k.hs, speed: k.spd, hp: o.hp || 5, maxhp: o.hp || 5,
    shield: o.shield || 0, maxShield: o.shield || 0, wpn: o.wpn || 1, cd: rnd(0.5, 1.5), alive: true,
    boss: !!o.boss, isPlayer: !!o.isPlayer, odo: 0, trackOdo: 0, flash: 0, turretDir: 0, path: null,
    think: rnd(0.3), stuck: 0, wander: 0, wdir: 0, target: null, spawnFx: 1, radius: o.radius || 9, id: Math.random(),
  };
  t.turretDir = t.dir; t.ang = t.dir * 4; t.tang = t.dir * 4;
  if (o.spdLvl) t.speed *= 1 + 0.15 * o.spdLvl;
  if (t.boss) { t.hs = 0.45; t.speed *= 0.9; }
  G.tanks.push(t);
  return t;
}
function addTurret(x, y, fac) {
  const g = G, ti = clamp((g.p[fac === 1 ? 19 : 20] || 1) - 1, 0, 9);
  const [hp, wpn] = TURRET_PRM[ti];
  const t = makeTank(x, y, fac, 'turret', { hp, wpn, radius: Math.max(5, g.p[22] || 6) });
  t.dir = t.turretDir = irnd(0, 3); t.spawnFx = 0; t.rotT = rnd(3, 8); t.tang = t.turretDir * 4;
  return t;
}
function drawBossBanner(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const a = Math.min(1, t / 0.4, (3.2 - t) / 0.25), pulse = 0.5 + 0.5 * Math.sin(performance.now() / 90);
  // viền đỏ nhấp nháy
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
  vg.addColorStop(0, 'rgba(255,0,0,0)'); vg.addColorStop(1, `rgba(220,20,10,${0.45 * a * (0.5 + 0.5 * pulse)})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // dải băng cảnh báo
  const bh = 96, y = H * 0.3 - bh / 2;
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(10,6,8,0.82)'; ctx.fillRect(0, y, W, bh);
  ctx.save(); ctx.beginPath(); ctx.rect(0, y - 8, W, 8); ctx.rect(0, y + bh, W, 8); ctx.clip();
  ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, y - 8, W, bh + 16); ctx.fillStyle = '#ffb020';
  const off = (performance.now() / 20) % 32;
  for (let x = -32 + off; x < W + 32; x += 32) { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 16, y - 8); ctx.lineTo(x + 8, y + bh + 8); ctx.lineTo(x - 8, y + bh + 8); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 40px "Chakra Petch", "Segoe UI", sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#000';
  const txt1 = '⚠  XE TĂNG TRÙM XUẤT HIỆN!  ⚠';
  ctx.strokeText(txt1, W / 2, y + 38); ctx.fillStyle = `rgb(255,${Math.round(60 + 80 * pulse)},40)`; ctx.fillText(txt1, W / 2, y + 38);
  ctx.font = '700 17px "Chakra Petch", "Segoe UI", sans-serif'; ctx.fillStyle = '#ffd9a0';
  ctx.fillText(G.endless ? `Đợt ${G.endless.wave} — hạ gục nó để qua đợt` : ['kill', 'turretsKill', 'reachKill', 'reachBoss'].includes(G.obj && G.obj.kind) ? 'Hạ gục xe trùm để hoàn thành màn' : 'Cẩn thận — xe trùm rất trâu và bắn mạnh!', W / 2, y + 74);
  ctx.globalAlpha = 1;
}
function planeFx(pl, dt) {
  const g = G;
  // khói động cơ + rung nhẹ khi bay ngang qua người chơi
  if (!lowQ() && Math.random() < dt * 30) {
    const a = pl.diag ? Math.atan2(pl.vy, pl.vx) : Math.atan2(DY[pl.dir], DX[pl.dir]), side = Math.random() < 0.5 ? -1 : 1;
    const ex = pl.x - Math.cos(a) * 0.6 - Math.sin(a) * side * 0.95, ey = pl.y - Math.sin(a) * 0.6 + Math.cos(a) * side * 0.95;
    g.fx.push({ t: 'smoke', x: ex, y: ey, vx: -Math.cos(a) * 0.5, vy: -Math.sin(a) * 0.5, life: 0.9, max: 0.9, r: 0.22, sky: true });
  }
  const p = g.player;
  if (p && Math.hypot(pl.x - p.x, pl.y - p.y) < 6) g.shake = Math.max(g.shake, 0.18);
}
function bossAlert(h) {
  const g = G;
  g.quake = 3; g.bossBanner = 3.2;
  SFX.play('bigboom', 1); setTimeout(() => SFX.play('bigboom', 0.8), 350); setTimeout(() => SFX.play('whistle', 0.7), 700);
  g.fx.push({ t: 'ring', x: h.x, y: h.y, life: 1.2, max: 1.2, r: 4, col: '255,60,40' });
  g.fx.push({ t: 'light', x: h.x, y: h.y, life: 1.5, max: 1.5, r: 5, c: [255, 60, 30] });
  for (let i = 0; i < 14; i++) g.fx.push({ t: 'dust', x: h.x + rnd(-2.5, 2.5), y: h.y + rnd(-2.5, 2.5), r: rnd(0.4, 0.8), life: 1.2, max: 1.2 });
}
function spawnFromQueue(h, type) {
  const g = G;
  const prm = TANK_PRM[type][g.diff];
  const kind = KINDS[prm[0]];
  const t = makeTank(h.x, h.y, h.fac, kind, { hp: prm[1], wpn: prm[2], shield: prm[3], spdLvl: prm[4], boss: type === 7 });
  if (kind === 'siege') t.wpn = 0;
  if (type === 7 && !g.demo) bossAlert(h);
  if (h.fac === 1 && !g.demo) { const m = PD().ehp; t.hp = t.maxhp = Math.max(1, Math.round(t.maxhp * m)); if (t.maxShield) t.shield = t.maxShield = Math.round(t.maxShield * m); }
  t.dir = t.turretDir = h.fac === 1 ? 2 : 0; t.ang = t.dir * 4;
  SFX.play('spawn', 0.5);
  g.fx.push({ t: 'ring', x: h.x, y: h.y, life: 0.6, max: 0.6, r: 1.4, col: h.fac === 1 ? '255,90,60' : '120,255,90' });
  g.fx.push({ t: 'light', x: h.x, y: h.y, life: 0.6, max: 0.6, r: 2.2, c: h.fac === 1 ? [255, 80, 50] : [110, 255, 80] });
  return t;
}
function spawnPlayer(first) {
  const g = G, s = g.spawn;
  let p = g.player;
  if (!p) {
    p = makeTank(s.x, s.y, 0, 'player', { hp: maxHP(), isPlayer: true });
  } else {
    p.x = s.x; p.y = s.y; p.alive = true; p.hp = p.maxhp; p.dir = p.turretDir = 0; p.spawnFx = 1;
    if (!g.tanks.includes(p)) g.tanks.push(p);
  }
  p.speed = KIND.player.spd;
  p.maxhp = maxHP(); p.hp = p.maxhp; p.maxShield = save.shield; p.shield = save.shield;
  p.ang = 0; p.cd = 0; p.scd = 0;
  g.player = p;
  p.invuln = 2;
  if (!first) toast('Xe mới xuất kích!', 1.2);
}

function tileAt(x, y) {
  const g = G; x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return null;
  return g.cells[y * g.w + x];
}
function tankBlocked(t, x, y) {
  const g = G, hs = t.hs;
  const x0 = Math.floor(x - hs), x1 = Math.floor(x + hs - 1e-4), y0 = Math.floor(y - hs), y1 = Math.floor(y + hs - 1e-4);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return true;
    const c = g.cells[ty * g.w + tx];
    if (c.w) return true;
    if (c.b && c.b.solid && c.b.alive) return true;
  }
  for (const o of g.tanks) {
    if (o === t || !o.alive) continue;
    const lim = hs + o.hs - 0.02;
    const ox = Math.abs(o.x - x), oy = Math.abs(o.y - y);
    if (ox < lim && oy < lim) {
      const cx = Math.abs(o.x - t.x), cy = Math.abs(o.y - t.y);
      if (cx < lim && cy < lim) { if (Math.max(ox, oy) < Math.max(cx, cy) - 1e-6) return true; }
      else return true;
    }
  }
  return false;
}
function moveTank(t, dir, d, player) {
  if (dir !== t.dir) {
    if (player && (dir & 1) !== (t.dir & 1)) {
      // khi rẽ: đặt xe vào giữa ô (n + 0.5) để nòng súng thẳng hàng với ô, không bắn lệch nửa ô
      if (dir & 1) { const c = Math.round(t.y - 0.5) + 0.5, s2 = Math.round(t.y * 2) / 2; if (!tankBlocked(t, t.x, c)) t.y = c; else if (!tankBlocked(t, t.x, s2)) t.y = s2; }
      else { const c = Math.round(t.x - 0.5) + 0.5, s2 = Math.round(t.x * 2) / 2; if (!tankBlocked(t, c, t.y)) t.x = c; else if (!tankBlocked(t, s2, t.y)) t.x = s2; }
    }
    t.dir = dir;
  }
  const nx = t.x + DX[dir] * d, ny = t.y + DY[dir] * d;
  if (!tankBlocked(t, nx, ny)) {
    t.x = nx; t.y = ny; t.odo += d;
    { // tự căn giữa làn khi chạy thẳng (mọi xe)
      const horiz = dir & 1, v = horiz ? t.y : t.x, c = Math.round(v - 0.5) + 0.5, df = c - v;
      if (Math.abs(df) > 1e-3) { const st = Math.sign(df) * Math.min(Math.abs(df), d * 0.6), qx = horiz ? t.x : t.x + st, qy = horiz ? t.y + st : t.y; if (!tankBlocked(t, qx, qy)) { t.x = qx; t.y = qy; } }
    }
    return true;
  }
  let lo = 0, hi = d;
  for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (!tankBlocked(t, t.x + DX[dir] * m, t.y + DY[dir] * m)) lo = m; else hi = m; }
  if (lo > 0.002) { t.x += DX[dir] * lo; t.y += DY[dir] * lo; t.odo += lo; return true; }
  if (player) { // trợ giúp vào góc / vào ngõ hẹp
    const horiz = dir & 1, v = horiz ? t.y : t.x;
    const cands = [Math.floor(v) + 0.5, Math.floor(v) - 0.5, Math.floor(v) + 1.5].filter(c => Math.abs(c - v) <= 0.55).sort((a, b) => Math.abs(a - v) - Math.abs(b - v));
    for (const c of cands) {
      if (Math.abs(c - v) < 1e-3) continue;
      const fx = horiz ? t.x + DX[dir] * 0.15 : c, fy = horiz ? c : t.y + DY[dir] * 0.15;
      if (tankBlocked(t, fx, fy)) continue;
      const st = Math.sign(c - v) * Math.min(Math.abs(c - v), d);
      const px = horiz ? t.x : t.x + st, py = horiz ? t.y + st : t.y;
      if (!tankBlocked(t, px, py)) { t.x = px; t.y = py; t.odo += Math.abs(st); return true; }
    }
  }
  return false;
}

// Di chuyển theo từng ô (xe người chơi): mỗi lần đi trọn 1 ô, dừng ở giữa ô
function gridMove(p, want, step) {
  const cx = v => Math.round(v - 0.5) + 0.5;
  if (p.mv && (Math.abs(p.mv.tx - p.x) > 1.6 || Math.abs(p.mv.ty - p.y) > 1.6)) p.mv = null; // vừa hồi sinh/dịch chuyển
  let guard = 0;
  while (step > 1e-6 && guard++ < 4) {
    if (!p.mv) {
      if (want < 0) { // đứng yên: trượt nốt vào giữa ô nếu đang lệch
        const ax = cx(p.x), ay = cx(p.y);
        if (Math.abs(ax - p.x) > 1e-3 || Math.abs(ay - p.y) > 1e-3) p.mv = { tx: ax, ty: ay, ox: p.x, oy: p.y };
        else return;
      } else {
        // đặt về giữa ô hiện tại rồi xét ô kế tiếp theo hướng muốn đi
        const bx = cx(p.x), by = cx(p.y);
        p.dir = want; p.turretDir = want;
        if (Math.abs(bx - p.x) > 1e-3 || Math.abs(by - p.y) > 1e-3) { p.mv = { tx: bx, ty: by, ox: p.x, oy: p.y }; }
        else {
          const tx = bx + DX[want], ty = by + DY[want];
          if (tankBlocked(p, tx, ty)) return; // tường/xe chắn: chỉ quay nòng
          p.mv = { tx, ty, ox: bx, oy: by };
        }
      }
    }
    const m = p.mv, dx = m.tx - p.x, dy = m.ty - p.y, dist = Math.hypot(dx, dy);
    if (dist <= step) {
      if (tankBlocked(p, m.tx, m.ty)) { p.mv = { tx: m.ox, ty: m.oy, ox: m.tx, oy: m.ty }; return; }
      p.x = m.tx; p.y = m.ty; p.odo += dist; step -= dist; p.mv = null;
      if (want < 0) return;
    } else {
      const nx = p.x + dx / dist * step, ny = p.y + dy / dist * step;
      if (tankBlocked(p, nx, ny)) { p.mv = { tx: m.ox, ty: m.oy, ox: m.tx, oy: m.ty }; return; } // bị chặn giữa đường: lùi về ô cũ
      p.x = nx; p.y = ny; p.odo += step; return;
    }
  }
}
// ================== BẮN ==================
function bullet(t, kind, dmg, off = 0, spd) {
  const d = t.turretDir, px = -DY[d], py = DX[d];
  const reach = t.kind === 'turret' ? 0.5 : 0.55;
  const b = { x: t.x + DX[d] * reach + px * off, y: t.y + DY[d] * reach + py * off, dir: d, kind, dmg, fac: t.fac, owner: t,
    spd: spd || { light: 9, plasma: 10, ap: 11, rocket: 7.5 }[kind], life: 2.6, splash: kind === 'rocket' ? 1.1 : 0 };
  G.bullets.push(b);
  G.fx.push({ t: 'flash', x: b.x, y: b.y, life: 0.07, max: 0.07, r: kind === 'rocket' ? 0.4 : 0.28, col: kind === 'plasma' ? '#8af' : '#ffd36b' });
  return b;
}
function fireWeapon(t, w) {
  const vol = onScreen(t) ? 1 : 0.25;
  switch (w) {
    case 1: bullet(t, 'light', 1); SFX.play('shot', vol); break;
    case 2: bullet(t, 'plasma', 1); SFX.play('plasma', vol); break;
    case 3: bullet(t, 'light', 1, 0.17); bullet(t, 'light', 1, -0.17); SFX.play('shot', vol); break;
    case 4: bullet(t, 'plasma', 1, 0.17); bullet(t, 'plasma', 1, -0.17); SFX.play('plasma', vol); break;
    case 5: bullet(t, 'ap', 3); SFX.play('shot', vol); break;
    case 6: bullet(t, 'ap', 5); SFX.play('shot', vol); break;
    case 7: bullet(t, 'rocket', 6); SFX.play('rocket', vol); break;
  }
}
function enemyInterval(t) { return ((t.kind === 'turret' ? 1.5 : 1.6) - 0.12 * G.diff + rnd(0, 0.5)) * (t.fac === 1 && !G.demo ? PD().fire : 1); }
function curAmmo() { return AMMO.find(a => a.id === save.selAmmo) || AMMO[0]; }
function ammoOk(a) { return save.ammo[a.id] > 0; }
function cycleAmmo(step) {
  const list = AMMO.filter(a => ammoOk(a) || a.id === 'light');
  let i = list.findIndex(a => a.id === save.selAmmo); if (i < 0) i = 0;
  save.selAmmo = list[(i + step + list.length) % list.length].id; SFX.play('click');
}
function playerFire() {
  const g = G, p = g.player;
  if (!p || !p.alive || p.cd > 0) return;
  let a = curAmmo();
  if (!ammoOk(a)) { const alt = AMMO.slice().reverse().find(ammoOk); if (alt) { save.selAmmo = alt.id; a = alt; } }
  const fast = g.speedT > 0 ? 0.75 : 1;
  if (!ammoOk(a)) { // đạn dự phòng: bắn chậm, không tốn đạn
    bullet(p, 'light', 1); p.cd = 1.1 * fast; SFX.play('shot');
    if (!g.reserveWarn) { g.reserveWarn = true; toast('Hết đạn! Đang dùng đạn dự phòng (bắn chậm)', 2, 'warn'); }
    return;
  }
  save.ammo[a.id]--;
  if (a.n === 2) { bullet(p, a.kind, a.dmg, 0.17, 11); bullet(p, a.kind, a.dmg, -0.17, 11); }
  else bullet(p, a.kind, a.dmg, 0, a.kind === 'rocket' ? 8 : 11);
  p.cd = a.cd * fast;
  SFX.play(a.kind === 'plasma' ? 'plasma' : a.kind === 'rocket' ? 'rocket' : 'shot');
}
function useSpecial() {
  const g = G, p = g.player;
  if (!p || !p.alive || p.scd > 0) return;
  const sp = SPEC.find(s => s.id === save.selSp) || SPEC[0];
  if (save.sp[sp.id] <= 0) { SFX.play('deny'); toast(`Hết ${sp.name}! Mua thêm tại gara (phím B)`, 1.5, 'warn'); p.scd = 0.4; return; }
  let used = true;
  switch (sp.id) {
    case 'arty': {
      const range = 7 + (save.rs.art >= 3 ? 1 : 0);
      let best = null, bd = range + 0.5;
      for (const o of g.tanks) if (o.alive && o.fac === 1) { const d = dist(p, o); if (d < bd) { bd = d; best = o; } }
      for (const b of g.blds) if (b.alive && b.fac === 1 && b.kind !== 'hangar') { const d = dist(p, b); if (d < bd) { bd = d; best = b; } }
      const tx = best ? best.x : clamp(p.x + DX[p.turretDir] * 6, 0.5, g.w - 0.5), ty = best ? best.y : clamp(p.y + DY[p.turretDir] * 6, 0.5, g.h - 0.5);
      const dmg = 9 + 3 * Math.min(Math.max(1, save.rs.art), 2) + (save.rs.art >= 4 ? 3 : 0);
      shell(p.x, p.y, tx, ty, dmg, 0, save.rs.art >= 5 ? 2 : 1.5); SFX.play('rocket'); p.scd = 0.8; break;
    }
    case 'mine5': case 'mine9':
      if (g.mines.some(m => Math.hypot(m.x - p.x, m.y - p.y) < 0.6)) { used = false; break; }
      g.mines.push({ x: p.x, y: p.y, fac: 0, dmg: sp.id === 'mine5' ? 5 : 9, own: sp.id }); SFX.play('place'); p.scd = 0.4; break;
    case 'tnt70': case 'tnt100': case 'tnt160': {
      const P = { tnt70: [8, 2.5], tnt100: [12, 3.5], tnt160: [20, 4.5] }[sp.id];
      g.tnts.push({ x: p.x, y: p.y, t: 5, max: 5, fac: 0, dmg: P[0], r: P[1] }); SFX.play('place'); p.scd = 0.5; break;
    }
    case 'air': {
      const d = p.turretDir, n = save.rs.air >= 3 ? 7 : 5;
      g.planes.push({ x: p.x - DX[d] * 16, y: p.y - DY[d] * 16, dir: d, sx: p.x, sy: p.y, trav: 0, drops: 0, n, fac: 0,
        dmg: 12 + 4 * Math.max(1, save.rs.air), r: save.rs.air >= 2 ? 1.8 : 1.4 });
      SFX.play('plane'); p.scd = 1; toast('Máy bay ném bom đang tới!', 1.2, 'good'); break;
    }
  }
  if (used) save.sp[sp.id]--;
}
function useItem(id) {
  const g = G, p = g.player;
  if (!p || !p.alive) return;
  if (save.it[id] <= 0) { SFX.play('deny'); toast({ repair: 'Hết bộ sửa chữa', speed: 'Hết tăng tốc', freeze: 'Hết đóng băng' }[id] + ' — mua tại gara', 1.2, 'warn'); return; }
  if (id === 'repair') { if (p.hp >= p.maxhp) return; p.hp = p.maxhp; toast('Đã sửa xe', 1); }
  if (id === 'speed') { const sand = (tileAt(p.x, p.y) || {}).g === 1; g.speedT = 10 * (sand ? 1.33 : 1) + (save.chassis ? 3 : 0); toast('Tăng tốc!', 1, 'good'); }
  if (id === 'freeze') { g.freezeT = 8 + (save.chassis ? 3 : 0); toast('Đóng băng địch!', 1.2, 'good'); }
  save.it[id]--; SFX.play('pickup');
}
function shell(sx, sy, tx, ty, dmg, fac, r) {
  const d = Math.hypot(tx - sx, ty - sy);
  G.shells.push({ sx, sy, tx: tx + rnd(-0.2, 0.2), ty: ty + rnd(-0.2, 0.2), t: 0, dur: 0.6 + d * 0.08, dmg, fac, r, h: 1 + d * 0.25 });
}

// ================== SÁT THƯƠNG & NỔ ==================
function damageTank(t, dmg, srcFac) {
  if (!t.alive) return;
  if (t.isPlayer && t.invuln > 0) return;
  if (t.isPlayer && !G.demo) dmg *= PD().dmgIn;
  if (t.shield > 0) { const a = Math.min(t.shield, dmg); t.shield -= a; dmg -= a; }
  t.hp -= dmg; t.flash = 0.12;
  if (dmg > 0 && !G.demo) G.fx.push({ t: 'num', x: t.x + rnd(-0.2, 0.2), y: t.y - 0.5, vx: 0, vy: -1.2, life: 0.8, max: 0.8, n: Math.round(dmg * 10) / 10, col: t.isPlayer ? '#ff6a4a' : t.fac === 0 ? '#ffc060' : '#fff4c0' });
  if (t.hp <= 0) killTank(t, srcFac);
}
function killTank(t, srcFac) {
  const g = G;
  t.alive = false;
  const big = t.boss || t.kind === 'heavy' || t.kind === 'siege';
  if (!t.isPlayer) g.wrecks.push(t.kind === 'turret' ? { x: t.x, y: t.y, tang: t.tang, turret: true, f: (Math.round(t.tang) + 8) % 16, life: 9, max: 9 } : { x: t.x, y: t.y, hd: hdTank(t) ? hdKey(t) : null, ang: t.ang, hs: hdSize(t), sheet: SHEET[t.boss ? 'heavy' : t.kind], f: (Math.round(t.ang) + 8) % 16, sc: t.boss ? 1.65 : 1.2, life: 9, max: 9 });
  g.fx.push({ t: 'ring', x: t.x, y: t.y, life: 0.45, max: 0.45, r: big ? 2.2 : 1.6 });
  boomFx(t.x, t.y, big ? 1.4 : 1, true);
  scorch(t.x, t.y, big ? 1.1 : 0.8);
  if (t.kind === 'kamikaze') explode(t.x, t.y, 1.4, 6, t.fac, false);
  if (t.fac === 1 && srcFac === 0) {
    const coin = Math.round((t.boss ? 100 : KIND[t.kind].coin) * PD().reward);
    g.earned += coin; save.coins += coin; g.kills++;
    if (g.endless) g.endless.score += t.boss ? 500 : { light: 10, kamikaze: 15, heavy: 30, siege: 30 }[t.kind] * (1 + Math.floor(g.endless.wave / 5));
    if (!g.demo && Math.random() < (t.boss ? 1 : 0.16)) {
      const types = ['star', 'money', 'money', 'fix', 'speed', 'timer', 'box1', 'box2', 'box3', 'life'];
      g.bonuses.push({ x: Math.floor(t.x) + 0.5, y: Math.floor(t.y) + 0.5, t: types[irnd(0, types.length - 1)], ph: 0, life: 15 });
    }
  }
  if (t.boss && t.fac === 1) { g.bossesLeft--; if (!g.demo) toast('Đã hạ xe tăng trùm!', 2, 'good'); }
  if (t.isPlayer) {
    g.shake = 0.6;
    if (!g.demo) MUSIC.play('over');
    if (g.carrying) { const f = g.carrying; f.x = Math.floor(t.x) + 0.5; f.y = Math.floor(t.y) + 0.5; f.active = true; g.carrying = null; toast('Mất cờ!', 1.5, 'warn'); }
    if (save.armTemp > 0) { save.armTemp--; toast('Mất 1 điểm giáp tạm thời', 1.5, 'warn'); }
    save.shield = 0;
    g.lives--;
    if (save.it.life > g.lives) save.it.life = Math.max(0, g.lives);
    persist();
    if (g.lives <= 0) { g.lives = 0; endMission(false, 'Hết mạng'); }
    else g.respawnT = 2;
  }
}
function damageBld(b, dmg) {
  if (!b.alive || b.hp === Infinity) return;
  b.hp -= dmg; b.hit = 0.12;
  if (b.hp <= 0) {
    b.alive = false; b.solid = false;
    if (b.kind === 'reactor') setTimeout(() => { if (G && G.blds.includes(b)) explode(b.x, b.y, 2.2, 10, -1, true); }, 150);
    boomFx(b.x, b.y, 1.6, true); scorch(b.x, b.y, 1.3); G.shake = Math.max(G.shake, 0.4);
    if (b.fac === 1) { const c = Math.round(b.max * 10); G.earned += c; save.coins += c; }
    if (!G.demo) toast(b.fac === 1 ? `Đã phá hủy ${b.kind === 'radar' ? 'radar' : 'lò phản ứng'} địch!` : `${b.kind === 'radar' ? 'Radar' : 'Lò phản ứng'} của ta bị phá!`, 2, b.fac === 1 ? 'good' : 'warn');
  }
}
function damageWall(c, dmg) {
  if (!c.w || c.w.hp === Infinity) return false;
  c.w.hp -= dmg;
  const i = c._i ?? (c._i = G.cells.indexOf(c));
  if (c.w.hp <= 0) {
    const col = wallColor(c.w.t);
    c.w = null; if (i >= 0) { rubble(i % G.w, (i / G.w) | 0, col); wallCell(i % G.w, (i / G.w) | 0); } return true;
  }
  if (i >= 0) wallCell(i % G.w, (i / G.w) | 0);
  return false;
}
function explode(x, y, r, dmg, fac, walls = true) {
  const g = G;
  for (const t of g.tanks) if (t.alive && t.fac !== fac) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < r + t.hs * 0.6) damageTank(t, dmg, fac);
  }
  for (const b of g.blds) if (b.alive && b.fac !== fac && Math.hypot(b.x - x, b.y - y) < r + 0.4) damageBld(b, dmg);
  if (walls) {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) continue;
      if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r + 0.25) continue;
      const c = g.cells[ty * g.w + tx];
      if (c.w && damageWall(c, dmg)) debris(tx + 0.5, ty + 0.5, 6, '#8a6a4a');
    }
  }
  for (const t of g.triggers) if (t.byExpl && t.enabled && !t.running && Math.hypot(t.x - x, t.y - y) < r + 0.5) t.activated = true;
  boomFx(x, y, r, r > 1.2);
  scorch(x, y, r * 0.8);
}
function boomFx(x, y, r, big) {
  const g = G;
  animFx(big ? 'expl_big' : 'expl_big_red', x, y, Math.max(1.4, r * (big ? 2.4 : 2)), big ? 1.1 : 0.6);
  g.fx.push({ t: 'ring', x, y, life: 0.4, max: 0.4, r: Math.max(1.2, r * 1.6) });
  g.fx.push({ t: 'light', x, y, life: big ? 0.7 : 0.4, max: big ? 0.7 : 0.4, r: Math.max(2.5, r * 3.2), c: [255, 150, 50] });
  if (r > 1.6) for (let k = 0; k < 4; k++) animFx('expl_big', x + rnd(-r, r) * 0.6, y + rnd(-r, r) * 0.6, r * 1.2, rnd(0.8, 1.2));
  for (let i = 0; i < (big ? 8 : 4); i++) {
    const a = rnd(6.283), s = rnd(0.2, 0.8) * r;
    g.fx.push({ t: 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.8, 1.6), max: 1.6, r: rnd(0.2, 0.4) * r });
  }
  for (let i = 0; i < 6; i++) { const a = rnd(6.283), s = rnd(3, 7); g.fx.push({ t: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.2, 0.4), max: 0.4 }); }
  for (let i = 0; i < (big ? 6 : 3); i++) g.fx.push({ t: 'fire', x: x + rnd(-0.4, 0.4) * r, y: y + rnd(-0.4, 0.4) * r, vx: rnd(-0.6, 0.6), vy: rnd(-1, -0.2), life: rnd(0.3, 0.6), max: 0.6, r: rnd(0.18, 0.32) * Math.max(1, r * 0.6) });
  if (r >= 1.2 && g.burns.length < 24) g.burns.push({ x, y, r: Math.min(0.9, r * 0.35), life: big ? rnd(3, 5) : rnd(1.5, 2.5) });
  if (onScreen({ x, y })) {
    // rung màn hình mạnh nhẹ theo cỡ vụ nổ và khoảng cách tới người chơi
    const p = g.player, d = p ? Math.hypot(p.x - x, p.y - y) : 6, fall = Math.max(0.25, 1 - d / 12);
    g.shake = Math.max(g.shake, (big ? 0.8 : 0.32) * Math.min(1.6, 0.6 + r * 0.35) * fall);
    SFX.play(big ? 'bigboom' : 'boom', 0.8);
  }
}
function debris(x, y, n, col) {
  for (let i = 0; i < n; i++) {
    const a = rnd(6.283), s = rnd(1, 3);
    G.fx.push({ t: 'debris', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.3, 0.6), max: 0.6, r: rnd(0.05, 0.1), col });
  }
}

// ================== TRÍ TUỆ NHÂN TẠO ==================
function findPath(t, gx, gy) {
  const g = G, w = g.w, N = w * g.h;
  const sx = clamp(Math.floor(t.x), 0, w - 1), sy = clamp(Math.floor(t.y), 0, g.h - 1);
  gx = clamp(Math.floor(gx), 0, w - 1); gy = clamp(Math.floor(gy), 0, g.h - 1);
  const s = sy * w + sx, goal = gy * w + gx;
  if (s === goal) return [];
  const dist_ = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1);
  const heap = []; // [cost, idx]
  const push = (c, i) => { heap.push([c, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  dist_[s] = 0; push(0, s);
  const turretAt = g.turretGrid;
  let found = false;
  while (heap.length) {
    const [c, i] = pop();
    if (c > dist_[i]) continue;
    if (i === goal) { found = true; break; }
    const x = i % w, y = (i / w) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= w || ny >= g.h) continue;
      const j = ny * w + nx;
      let cost = 1;
      if (j !== goal) {
        const cell = g.cells[j];
        if (cell.w) { const hp = cell.w.hp; if (hp === Infinity) continue; cost = 1 + hp * 1.2; }
        if (cell.b && cell.b.solid && cell.b.alive) continue;
        if (turretAt[j]) continue;
        if (t.fac === 0 && g.mineGrid[j] === 1) cost += 3;
      }
      const nc = c + cost;
      if (nc < dist_[j]) { dist_[j] = nc; prev[j] = i; push(nc, j); }
    }
  }
  if (!found) return null;
  const path = [];
  for (let i = goal; i !== s && i >= 0; i = prev[i]) path.push(i);
  path.reverse();
  return path;
}
function pickTarget(t) {
  const g = G;
  let best = null, bd = 1e9;
  for (const o of g.tanks) {
    if (!o.alive || o.fac === t.fac) continue;
    let d = dist(t, o);
    if (o.isPlayer) d *= 0.75;
    if (o.kind === 'turret') d *= 1.3;
    if (d < bd) { bd = d; best = o; }
  }
  for (const b of g.blds) {
    if (!b.alive || b.fac === t.fac || b.kind === 'hangar') continue;
    let m = 1.6;
    if (t.fac === 1 && g.obj.defend) m = 0.9;
    if (t.fac === 0 && ['radar', 'reactor', 'radarReactor'].includes(g.obj.kind)) m = 0.8;
    const d = dist(t, b) * m;
    if (d < bd) { bd = d; best = b; }
  }
  if (t.fac === 0 && !t.isPlayer && g.player && g.player.alive && (!best || bd > 9)) return { x: g.player.x, y: g.player.y, follow: true };
  if (!best && t.fac === 1) { const h = g.blds.find(b => b.kind === 'hangar' && b.fac === 0); if (h) return { x: h.x, y: h.y, follow: true }; }
  return best;
}
function lineClear(t, tg, maxR) {
  const g = G;
  const ax = Math.abs(tg.x - t.x), ay = Math.abs(tg.y - t.y);
  let dir;
  if (ax < 0.36 && ay <= maxR) dir = tg.y < t.y ? 0 : 2;
  else if (ay < 0.36 && ax <= maxR) dir = tg.x < t.x ? 3 : 1;
  else return -1;
  const steps = Math.floor(Math.max(ax, ay) * 2);
  let soft = 0, lastIdx = -1;
  for (let i = 1; i < steps; i++) {
    const x = t.x + DX[dir] * i * 0.5, y = t.y + DY[dir] * i * 0.5;
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return -1;
    const idx = ty * g.w + tx; if (idx === lastIdx) continue; lastIdx = idx;
    const c = g.cells[idx];
    if (c.w) { if (c.w.hp === Infinity) { if (!WALL[c.w.t].pass) return -1; } else soft += c.w.hp; }
    if (c.b && c.b.solid && c.b.alive && c.b !== tg) return -1;
  }
  if (soft > 5) return -1;
  return dir;
}
function aiUpdate(t, dt) {
  const g = G;
  if (t.fac === 1 && g.freezeT > 0) return;
  t.cd -= dt;
  if (t.kind === 'turret') return turretAI(t, dt);
  t.think -= dt;
  if (t.think <= 0 || (t.target && t.target.alive === false)) {
    t.think = rnd(0.7, 1.2);
    t.target = pickTarget(t);
    t.path = t.target ? findPath(t, t.target.x, t.target.y) : null;
  }
  const tg = t.target;
  if (t.wander > 0) {
    t.wander -= dt;
    if (!moveTank(t, t.wdir, t.speed * dt, false)) t.wdir = irnd(0, 3);
    t.turretDir = t.dir;
    return;
  }
  if (tg && !tg.follow) {
    const d = dist(t, tg);
    if (t.kind === 'kamikaze') {
      if (d < 1.05 + (tg.hs || 0.4)) { t.hp = 0; killTank(t, -1); return; }
    } else if (t.kind === 'siege') {
      if (d < 8.5 && t.cd <= 0) {
        shell(t.x, t.y, tg.x, tg.y, 3 + Math.floor(g.diff / 2), t.fac, 1.0);
        t.cd = (3.4 - g.diff * 0.25 + rnd(0.6)) * (t.fac === 1 && !g.demo ? PD().fire : 1); SFX.play('whistle', onScreen(t) ? 0.6 : 0.15);
      }
      if (d < 5.5) { t.turretDir = t.dir; return; }
    } else {
      const ld = lineClear(t, tg, t.radius);
      if (ld >= 0) {
        // chỉ bắn khi nòng thẳng giữa làn; nếu đang lệch thì trượt vào giữa ô trước
        const off = (ld & 1) ? Math.round(t.y - 0.5) + 0.5 - t.y : Math.round(t.x - 0.5) + 0.5 - t.x;
        if (Math.abs(off) > 0.06) {
          const ad = (ld & 1) ? (off > 0 ? 2 : 0) : (off > 0 ? 1 : 3), d0 = t.dir;
          moveTank(t, ad, Math.min(t.speed * dt, Math.abs(off)), false); t.dir = d0; t.turretDir = ld;
          return;
        }
        t.dir = ld; t.turretDir = ld;
        if (t.cd <= 0) { fireWeapon(t, t.wpn); t.cd = enemyInterval(t); }
        if (d < 5 || t.kind === 'heavy') return;
      }
    }
  }
  if (tg && tg.follow && dist(t, tg) < 2.5) return;
  // đi theo đường
  const p = t.path;
  if (!p || !p.length) { if (!tg) { t.wander = rnd(0.5, 1.5); t.wdir = irnd(0, 3); } return; }
  const idx = p[0], tx = idx % g.w, ty = (idx / g.w) | 0, c = g.cells[idx];
  const cx = tx + 0.5, cy = ty + 0.5;
  let dx = cx - t.x, dy = cy - t.y;
  const blockedByWall = c.w && !WALL[c.w.t].pass;
  const isGoalSolid = (c.b && c.b.solid && c.b.alive) || g.turretGrid[idx];
  if (blockedByWall || isGoalSolid) {
    // đứng ở ô kế bên, quay về phía chướng ngại và bắn
    const ndir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    const alignOff = (ndir & 1) ? dy : dx;
    if (Math.abs(alignOff) > 0.08) { moveTank(t, (ndir & 1) ? (dy > 0 ? 2 : 0) : (dx > 0 ? 1 : 3), Math.min(t.speed * dt, Math.abs(alignOff)), false); return; }
    t.dir = ndir; t.turretDir = ndir;
    if (t.kind === 'kamikaze') { if (blockedByWall && Math.hypot(dx, dy) < 1.1) { t.hp = 0; killTank(t, -1); } return; }
    if (t.kind === 'siege') { if (blockedByWall) { t.path = null; t.wander = 1; t.wdir = irnd(0, 3); } return; }
    if (t.cd <= 0) { fireWeapon(t, t.wpn); t.cd = enemyInterval(t); }
    return;
  }
  if (Math.abs(dx) < 0.06 && Math.abs(dy) < 0.06) { p.shift(); return; }
  let dir;
  if (Math.abs(dx) > 0.06 && Math.abs(dy) > 0.06) dir = Math.abs(dx) < Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  else if (Math.abs(dx) > 0.06) dir = dx > 0 ? 1 : 3; else dir = dy > 0 ? 2 : 0;
  const step = Math.min(t.speed * dt, Math.max(Math.abs(dx), Math.abs(dy)));
  const moved = moveTank(t, dir, step, false);
  t.turretDir = t.dir;
  if (!moved) {
    t.stuck += dt;
    if (t.stuck > 0.6) { t.stuck = 0; t.path = null; t.think = 0.4; t.wander = rnd(0.3, 0.8); t.wdir = irnd(0, 3); }
  } else t.stuck = 0;
}
function turretAI(t, dt) {
  const g = G;
  if (t.off) return;
  let best = null, bd = 1e9, bdir = -1;
  for (const o of g.tanks) {
    if (!o.alive || o.fac === t.fac) continue;
    const d = dist(t, o); if (d > t.radius + 0.5 || d >= bd) continue;
    const ld = lineClear(t, o, t.radius);
    if (ld >= 0) { best = o; bd = d; bdir = ld; }
  }
  if (best) {
    t.turretDir = bdir;
    if (t.cd <= 0) { fireWeapon(t, t.wpn); t.cd = enemyInterval(t); }
  } else {
    t.rotT -= dt;
    if (t.rotT <= 0) { t.rotT = rnd(2, 5); t.turretDir = (t.turretDir + (Math.random() < 0.5 ? 1 : 3)) % 4; }
  }
}

// ================== CẬP NHẬT ==================
function onScreen(o) {
  if (!G) return false;
  const S = G.S || 40;
  return Math.abs(o.x - G.camX) * S < W / 2 + 60 && Math.abs(o.y - G.camY) * S < H / 2 + 60;
}
function update(dt) {
  const g = G;
  g.time += g.ended ? 0 : dt;
  if (g.ended) g.endT += dt;
  g.shake = Math.max(0, g.shake - dt * 1.5);
  if (g.quake > 0) { g.quake -= dt; g.shake = Math.max(g.shake, 0.55 + 0.35 * Math.abs(Math.sin(g.time * 23))); }
  if (g.bossBanner > 0) g.bossBanner -= dt;
  g.freezeT = Math.max(0, g.freezeT - dt);
  g.speedT = Math.max(0, g.speedT - dt);
  // lưới phụ trợ
  g.turretGrid = g.turretGrid && g.turretGrid.length === g.w * g.h ? g.turretGrid.fill(0) : new Uint8Array(g.w * g.h);
  for (const t of g.tanks) if (t.alive && t.kind === 'turret') g.turretGrid[Math.floor(t.y) * g.w + Math.floor(t.x)] = 1;
  if (!g.mineGrid || g.mineT === undefined || (g.mineT -= dt) <= 0) {
    g.mineT = 1; g.mineGrid = new Uint8Array(g.w * g.h);
    for (const m of g.mines) if (m.fac === 1) g.mineGrid[Math.floor(m.y) * g.w + Math.floor(m.x)] = 1;
  }
  // sinh xe
  for (const h of g.blds) {
    if (h.kind !== 'hangar') continue;
    h.spawnT -= dt;
    if (h.spawnT > 0) continue;
    const q = h.fac === 1 ? g.enemyQ : g.allyQ;
    if (!q.length || !h.active || h.left <= 0) continue;
    const alive = g.tanks.filter(t => t.alive && t.fac === h.fac && t.kind !== 'turret' && !t.isPlayer).length;
    const lim = h.fac === 1 ? g.enemyLimit : g.allyLimit;
    if (alive >= lim) { h.spawnT = 0.5; continue; }
    if (h.fac === 0 && g.player && !g.player.alive && h === g.spawn) { h.spawnT = 0.5; continue; }
    const free = !g.tanks.some(t => t.alive && Math.abs(t.x - h.x) < 0.9 && Math.abs(t.y - h.y) < 0.9);
    if (!free) { h.spawnT = 0.4; continue; }
    if (g.demo && q.length < 3) for (let i = 0; i < 6; i++) q.push(irnd(0, 6));
    spawnFromQueue(h, q.shift()); h.left--;
    h.spawnT = h.fac === 1 ? rnd(1.8, 3) : rnd(2, 3);
  }
  if (!g.blds.some(b => b.kind === 'hangar' && b.fac === 0) && g.allyQ.length && g.player) {
    g.allySpawnT = (g.allySpawnT || 2) - dt;
    if (g.allySpawnT <= 0) { g.allySpawnT = 3; const s = findFreeSpot(); spawnFromQueue({ x: s.x, y: s.y, fac: 0 }, g.allyQ.shift()); }
  }
  // người chơi
  const p = g.player;
  if (p) {
    if (!p.alive && !g.ended) { g.respawnT -= dt; if (g.respawnT <= 0) spawnPlayer(false); }
    if (p.alive && !g.ended) {
      p.cd -= dt; p.scd = (p.scd || 0) - dt; p.invuln = Math.max(0, (p.invuln || 0) - dt);
      if (p.maxShield > 0 && p.shield < p.maxShield) p.shield = Math.min(p.maxShield, p.shield + dt * (0.08 + 0.06 * save.rs.shield) * (0.4 + 0.6 * p.hp / p.maxhp));
      gridMove(p, dirStack.length ? DIRKEYS[dirStack[dirStack.length - 1]] : -1, p.speed * (g.speedT > 0 ? 1.5 : 1) * dt);
      if (keys.Space || keys.KeyJ || keys.KeyL || keys.Enter || keys.NumpadEnter || keys.ControlLeft || keys.ControlRight || keys.Mouse0) playerFire();
      if (keys.Mouse2) useSpecial();
      if (keys.KeyK) useSpecial();
      // nhặt đồ
      for (let i = g.bonuses.length - 1; i >= 0; i--) {
        const b = g.bonuses[i];
        if (Math.abs(b.x - p.x) < 0.7 && Math.abs(b.y - p.y) < 0.7) { pickBonus(b.t); g.bonuses.splice(i, 1); }
      }
      for (const f of g.flags) if (f.active && Math.abs(f.x - p.x) < 0.6 && Math.abs(f.y - p.y) < 0.6) flagTouched(f);
      if (g.carrying) {
        const h = g.blds.find(b => b.kind === 'hangar' && b.fac === 0 && Math.abs(b.x - p.x) < 0.7 && Math.abs(b.y - p.y) < 0.7);
        if (h) { g.carrying = null; winObj(); }
      }
    }
  }
  for (const b of g.bonuses) { b.ph += dt; if (b.life !== undefined) b.life -= dt; }
  g.bonuses = g.bonuses.filter(b => b.life === undefined || b.life > 0);
  // xe AI
  for (const t of g.tanks) {
    if (!t.alive) continue;
    t.flash = Math.max(0, t.flash - dt);
    const hpf = t.hp / t.maxhp;
    if (hpf < 0.5 && Math.random() < dt * (hpf < 0.25 ? 14 : 6)) g.fx.push({ t: 'smoke', x: t.x + rnd(-0.2, 0.2), y: t.y + rnd(-0.2, 0.2), vx: rnd(-0.2, 0.2) + 0.3, vy: -rnd(0.3, 0.7), life: rnd(0.8, 1.4), max: 1.4, r: rnd(0.15, 0.3) });
    if (hpf < 0.25 && Math.random() < dt * 10) g.fx.push({ t: 'fire', x: t.x + rnd(-0.2, 0.2), y: t.y + rnd(-0.2, 0.2), vx: rnd(-0.1, 0.1), vy: -0.5, life: rnd(0.35, 0.6), max: 0.6, r: rnd(0.14, 0.24) });
    if (t.kind !== 'turret' && t.odo - (t.dustOdo || 0) > 0.5) { t.dustOdo = t.odo; const c = tileAt(t.x, t.y); if (c && c.g === 1 && onScreen(t)) g.fx.push({ t: 'dust', x: t.x - DX[t.dir] * 0.4, y: t.y - DY[t.dir] * 0.4, vx: rnd(-0.2, 0.2), vy: rnd(-0.2, 0.2), life: 0.9, max: 0.9, r: rnd(0.2, 0.32) }); }
    t.spawnFx = Math.max(0, t.spawnFx - dt * 1.5);
    if (t.kind === 'turret') t.tang = turnTo(t.tang, t.turretDir * 4, dt, 24); else t.ang = turnTo(t.ang, t.dir * 4, dt, 40);
    if (!t.isPlayer && !g.ended) aiUpdate(t, dt);
    // vết xích
    if (t.odo - t.trackOdo > 0.22) { t.trackOdo = t.odo; trackMark(t); }
  }
  g.tanks = g.tanks.filter(t => t.alive || t.isPlayer);
  // mìn
  for (let i = g.mines.length - 1; i >= 0; i--) {
    const m = g.mines[i];
    for (const t of g.tanks) {
      if (!t.alive || t.fac === m.fac || t.kind === 'turret') continue;
      if (Math.abs(t.x - m.x) < 0.5 && Math.abs(t.y - m.y) < 0.5) { g.mines.splice(i, 1); explode(m.x, m.y, 1.0, m.dmg, m.fac, false); break; }
    }
  }
  for (let i = g.tnts.length - 1; i >= 0; i--) { const n = g.tnts[i]; n.t -= dt; if (n.t <= 0) { g.tnts.splice(i, 1); explode(n.x, n.y, n.r || 2.1, n.dmg || 12, n.fac, true); } }
  updateBullets(dt);
  if (!g.ended) updateTriggers(dt);
  // đạn pháo cầu vồng
  for (let i = g.shells.length - 1; i >= 0; i--) {
    const s = g.shells[i]; s.t += dt;
    if (s.t >= s.dur) { g.shells.splice(i, 1); explode(s.tx, s.ty, s.r, s.dmg, s.fac, true); }
  }
  // máy bay
  for (let i = g.planes.length - 1; i >= 0; i--) {
    const pl = g.planes[i], sp = 11 * dt;
    if (pl.diag) {
      pl.x += pl.vx * dt; pl.y += pl.vy * dt; pl.trav += Math.hypot(pl.vx, pl.vy) * dt; planeFx(pl, dt);
      for (const tg of pl.targets) if (!tg.done && Math.hypot(tg.x - pl.x, tg.y - pl.y) < 0.6) {
        tg.done = true; G.shells.push({ sx: tg.x, sy: tg.y, tx: tg.x, ty: tg.y, t: 0, dur: 0.45, dmg: pl.dmg, fac: -1, r: pl.r, h: 0.6, bomb: true });
      }
      if (pl.trav > 45) g.planes.splice(i, 1);
      continue;
    }
    pl.x += DX[pl.dir] * sp; pl.y += DY[pl.dir] * sp; pl.trav += sp;
    planeFx(pl, dt);
    const along = pl.trav - 16;
    if (along > 1 && pl.drops < (pl.n || 5) && along > 1 + pl.drops * 1.6) {
      pl.drops++;
      const bx = pl.x, by = pl.y;
      if (bx > 0 && by > 0 && bx < g.w && by < g.h) G.shells.push({ sx: bx, sy: by, tx: bx, ty: by, t: 0, dur: 0.45, dmg: pl.dmg || 12, fac: pl.fac, r: pl.r || 1.4, h: 0.6, bomb: true });
    }
    if (pl.trav > 50) g.planes.splice(i, 1);
  }
  // hiệu ứng
  for (const f of g.fx) {
    f.life -= dt;
    if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; const k = f.t === 'smoke' ? 0.93 : 0.9; f.vx *= Math.pow(k, dt * 60); f.vy *= Math.pow(k, dt * 60); }
  }
  { let j = 0; for (let i = 0; i < g.fx.length; i++) if (g.fx[i].life > 0) g.fx[j++] = g.fx[i]; g.fx.length = j; }
  const LQx = lowQ();
  for (const w of g.wrecks) {
    w.life -= dt;
    if (!onScreen(w)) continue;
    if (w.life > 5 && Math.random() < dt * (LQx ? 6 : 14)) g.fx.push({ t: 'fire', x: w.x + rnd(-0.3, 0.3), y: w.y + rnd(-0.3, 0.3), vx: rnd(-0.1, 0.1), vy: -0.6, life: rnd(0.4, 0.8), max: 0.8, r: rnd(0.16, 0.3) });
    if (w.life > 2 && Math.random() < dt * (LQx ? 2 : 5)) g.fx.push({ t: 'smoke', x: w.x + rnd(-0.2, 0.2), y: w.y + rnd(-0.2, 0.2), vx: 0.35 + rnd(-0.1, 0.1), vy: -0.55, life: rnd(1.4, 2.2), max: 2.2, r: rnd(0.25, 0.4) });
  }
  // đám cháy trên mặt đất sau vụ nổ lớn
  for (let i = g.burns.length - 1; i >= 0; i--) {
    const b = g.burns[i]; b.life -= dt; if (b.life <= 0) { g.burns.splice(i, 1); continue; }
    if (!onScreen(b)) continue;
    const k = Math.min(1, b.life / 1.5);
    if (Math.random() < dt * 12 * k * (LQx ? 0.5 : 1)) g.fx.push({ t: 'fire', x: b.x + rnd(-b.r, b.r), y: b.y + rnd(-b.r, b.r), vx: 0, vy: -0.5, life: rnd(0.3, 0.6), max: 0.6, r: rnd(0.12, 0.22) * (0.6 + k * 0.4) });
    if (Math.random() < dt * 3 * (LQx ? 0.5 : 1)) g.fx.push({ t: 'smoke', x: b.x + rnd(-b.r, b.r), y: b.y + rnd(-b.r, b.r), vx: 0.3, vy: -0.5, life: rnd(1.2, 2), max: 2, r: rnd(0.22, 0.36) });
  }
  g.wrecks = g.wrecks.filter(w => w.life > 0);
  for (const c of g.clouds) { c.x += c.s * dt; c.y -= c.s * 0.3 * dt; if (c.x > g.w + 6) { c.x = -6; c.y = rnd(0, g.h + 2); } if (c.y < -6) c.y = g.h + 4; }
  if (g.fx.length > 900) g.fx.splice(0, g.fx.length - 900);
  for (const ts of g.toasts) ts.life -= dt;
  g.toasts = g.toasts.filter(ts => ts.life > 0);
  for (const b of g.blds) b.hit = Math.max(0, b.hit - dt);
  checkObjective();
  if (g.ended && g.endT > 1.6 && state === 'play' && !g.demo) showEnd();
}
function updateBullets(dt) {
  const g = G;
  for (const b of g.bullets) {
    let rem = b.spd * dt;
    b.life -= dt;
    while (rem > 0 && b.life > 0) {
      const st = Math.min(0.12, rem); rem -= st;
      b.x += DX[b.dir] * st; b.y += DY[b.dir] * st;
      if (b.x < 0 || b.y < 0 || b.x >= g.w || b.y >= g.h) { b.life = 0; break; }
      const c = g.cells[Math.floor(b.y) * g.w + Math.floor(b.x)];
      if (c.trig) { const t = g.triggers.find(q => q.tx === Math.floor(b.x) && q.ty === Math.floor(b.y)); if (t && t.byBullet && t.enabled && !t.running && !t.clicked) { t.activated = true; t.clicked = true; } if (t) t.bulletHit = true; }
      if (c.w && !WALL[c.w.t].pass) {
        if (b.splash) { explode(b.x, b.y, b.splash, b.dmg, b.fac, true); b.life = 0; break; }
        if (c.w.hp === Infinity) { sparks(b.x, b.y, 4); SFX.play('hit', onScreen(b) ? 0.6 : 0.1); b.life = 0; break; }
        const hp = c.w.hp;
        const destroyed = damageWall(c, b.dmg);
        debris(b.x, b.y, destroyed ? 8 : 3, c.w ? wallColor(c.w.t) : '#8a6a4a');
        if (onScreen(b)) SFX.play('wall', 0.6);
        if (b.kind === 'ap' && destroyed && b.dmg > hp) { b.dmg -= hp; continue; }
        b.life = 0; break;
      }
      if (c.b && c.b.alive && c.b.solid) {
        if (c.b.fac !== b.fac) { if (b.splash) explode(b.x, b.y, b.splash, b.dmg, b.fac, true); else { damageBld(c.b, b.dmg); sparks(b.x, b.y, 4); SFX.play('hit', 0.5); } }
        b.life = 0; break;
      }
      let hit = null;
      for (const t of g.tanks) {
        if (!t.alive || t.fac === b.fac) continue;
        if (Math.abs(t.x - b.x) < t.hs + 0.06 && Math.abs(t.y - b.y) < t.hs + 0.06) { hit = t; break; }
      }
      if (hit) {
        if (b.splash) explode(b.x, b.y, b.splash, b.dmg, b.fac, true);
        else { damageTank(hit, b.dmg, b.fac); sparks(b.x, b.y, 3, b.kind === 'plasma'); if (hit.alive) SFX.play('hit', onScreen(hit) ? 1 : 0.2); }
        b.life = 0; break;
      }
      for (const o of g.bullets) {
        if (o === b || o.life <= 0 || o.fac === b.fac) continue;
        if (Math.abs(o.x - b.x) < 0.22 && Math.abs(o.y - b.y) < 0.22) {
          sparks(b.x, b.y, 3);
          if (b.kind === 'ap' && o.kind !== 'ap') { o.life = 0; b.dmg -= 1; if (b.dmg <= 0) b.life = 0; continue; }
          if (o.kind === 'ap' && b.kind !== 'ap') { b.life = 0; o.dmg -= 1; if (o.dmg <= 0) o.life = 0; break; }
          o.life = 0; b.life = 0; break;
        }
      }
      if (b.life <= 0) break;
    }
    if (b.kind === 'rocket' && Math.random() < 0.6) g.fx.push({ t: 'smoke', x: b.x - DX[b.dir] * 0.2, y: b.y - DY[b.dir] * 0.2, vx: rnd(-0.2, 0.2), vy: rnd(-0.2, 0.2), life: 0.6, max: 0.6, r: 0.12, g: 0.35 });
  }
  g.bullets = g.bullets.filter(b => b.life > 0);
}
function sparks(x, y, n, plasma) {
  animFx(plasma ? 'expl_plasma' : 'expl_small', x, y, 0.8, 0.4);
  for (let i = 0; i < n; i++) { const a = rnd(6.283), s = rnd(2, 5); G.fx.push({ t: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.1, 0.25), max: 0.25 }); }
}
function pickBonus(t) {
  const g = G, p = g.player;
  g.fx.push({ t: 'ring', x: p.x, y: p.y, life: 0.4, max: 0.4, r: 1.1, col: '255,230,120' });
  for (let i = 0; i < 10; i++) { const a = rnd(6.283), sp = rnd(1.5, 3.5); g.fx.push({ t: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.3, 0.6), max: 0.6, gold: true }); }
  SFX.play(t === 'money' ? 'coin' : 'pickup');
  switch (t) {
    case 'speed': g.speedT = 10 + (save.chassis ? 3 : 0); toast('Tăng tốc!', 1.2, 'good'); break;
    case 'life': g.lives++; toast('+1 mạng', 1.2, 'good'); break;
    case 'timer': g.freezeT = 10; toast('Đóng băng địch!', 1.5, 'good'); break;
    case 'fix': p.hp = p.maxhp; toast('Đã sửa xe', 1.2, 'good'); break;
    case 'star': save.stars++; g.starsGot = (g.starsGot || 0) + 1; toast('+1 ngôi sao ★ (dùng để nghiên cứu)', 1.5, 'good'); break;
    case 'money': { const m = Math.round(50 * PD().reward); save.coins += m; g.earned += m; toast('+' + m + ' xu', 1.2, 'good'); break; }
    case 'box1': save.ammo.light = Math.min(ammoMax(AMMO[0]), save.ammo.light + 20); if (save.rs.bullet >= 1) save.ammo.plasma = Math.min(ammoMax(AMMO[1]), save.ammo.plasma + 10); toast('Thùng đạn: +20 đạn thường' + (save.rs.bullet >= 1 ? ', +10 plasma' : ''), 1.5, 'good'); break;
    case 'box2': save.sp.mine5++; save.sp.tnt70++; toast('Thùng: +1 mìn, +1 thuốc nổ', 1.5, 'good'); break;
    case 'box3': save.sp.arty++; save.it.repair++; toast('Thùng: +1 pháo kích, +1 bộ sửa chữa', 1.5, 'good'); break;
  }
}
function toast(text, life = 1.5, cls = '') { if (!G || G.demo) return; G.toasts.push({ text, life, max: life, cls }); if (G.toasts.length > 4) G.toasts.shift(); }

// ================== VẼ: SPRITE GỐC ==================
const IMG = {};
function loadAssets() {
  return Promise.all(Object.entries(ASSETS).map(([k, src]) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = res; im.src = src; }))).then(buildTanks);
}
// ===== Xe vẽ thủ tục (nhìn từ trên, mũi hướng lên): T-90 (người chơi), T-54 (đồng minh) =====
function tankCanvas(fn) { const c = mkCanvas(256, 256), x = c.getContext('2d'); x.lineJoin = 'round'; fn(x); return c; }
function tGrad(x, x0, x1, a, m, b) { const g = x.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(0.5, m); g.addColorStop(1, b); return g; }
function tTrack(x, X, Y, W, H) {
  x.fillStyle = '#1c1d1a'; x.fillRect(X, Y, W, H);
  x.fillStyle = '#3a3b36'; for (let y = Y + 2; y < Y + H - 3; y += 7) x.fillRect(X + 2, y, W - 4, 3);
  x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(X + W / 2 - 1, Y, 2, H);
}
function tRivets(x, pts, col = 'rgba(0,0,0,0.45)') { x.fillStyle = col; for (const [a, b] of pts) { x.beginPath(); x.arc(a, b, 1.6, 0, 7); x.fill(); } }
function makeT90() {
  return tankCanvas(x => {
    const C = ['#4a5236', '#7d8760', '#3c4330'];
    // xích + váy che xích
    tTrack(x, 50, 44, 30, 192); tTrack(x, 176, 44, 30, 192);
    x.fillStyle = tGrad(x, 46, 84, C[2], C[1], C[0]); x.fillRect(46, 40, 36, 196); x.fillStyle = tGrad(x, 174, 212, C[0], C[1], C[2]); x.fillRect(174, 40, 36, 196);
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1.5;
    for (let y = 40; y < 236; y += 28) { x.strokeRect(46.5, y + 0.5, 35, 28); x.strokeRect(174.5, y + 0.5, 35, 28); }
    x.fillStyle = '#2a2d22'; x.fillRect(46, 226, 36, 12); x.fillRect(174, 226, 36, 12);
    // thân
    x.fillStyle = tGrad(x, 80, 176, '#535c3c', '#6f7a52', '#4a5236'); x.fillRect(80, 36, 96, 202);
    // giáp phản ứng nổ phía trước (khối chữ V)
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      x.save(); x.translate(128 + s * (10 + i * 7.5), 44 + i * 3.2); x.rotate(s * 0.28);
      x.fillStyle = i % 2 ? '#6a7450' : '#78835a'; x.fillRect(-4, -8, 8, 15); x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 1; x.strokeRect(-4, -8, 8, 15); x.restore();
    }
    // sàn động cơ & lưới tản nhiệt
    x.fillStyle = '#4c5438'; x.fillRect(86, 182, 84, 46);
    x.fillStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 9; i++) x.fillRect(92 + i * 8.6, 188, 4, 34);
    // thùng dầu phụ phía sau
    for (const cx of [104, 152]) { const g = x.createLinearGradient(cx - 13, 0, cx + 13, 0); g.addColorStop(0, '#3a412c'); g.addColorStop(0.5, '#7a845c'); g.addColorStop(1, '#3a412c'); x.fillStyle = g; x.fillRect(cx - 13, 230, 26, 14); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(cx - 13, 236, 26, 1.5); }
    tRivets(x, [[86, 42], [170, 42], [86, 176], [170, 176]]);
    // bóng tháp pháo
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(132, 134, 56, 50, 0, 0, 7); x.fill();
    // tháp pháo
    const tp = [[96, 96], [160, 96], [180, 118], [178, 160], [156, 178], [100, 178], [78, 160], [76, 118]];
    x.beginPath(); tp.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath();
    const tg = x.createRadialGradient(118, 120, 8, 128, 136, 64); tg.addColorStop(0, '#8a9468'); tg.addColorStop(1, '#4a5236'); x.fillStyle = tg; x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2; x.stroke();
    // khối giáp phản ứng trên tháp (Kontakt-5 dạng nêm)
    for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(128 + s * 12, 98); x.lineTo(128 + s * 50, 98); x.lineTo(128 + s * 58, 120); x.lineTo(128 + s * 20, 116); x.closePath();
      x.fillStyle = '#6d7850'; x.fill(); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 1.5; x.stroke();
      for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(128 + s * (12 + i * 10), 98); x.lineTo(128 + s * (20 + i * 10), 116); x.stroke(); }
    }
    // đèn gây nhiễu hồng ngoại hai bên nòng
    for (const s of [-1, 1]) { x.fillStyle = '#2b2f22'; x.fillRect(128 + s * 26 - 7, 86, 14, 12); x.fillStyle = '#b8402a'; x.fillRect(128 + s * 26 - 5, 87, 10, 4); x.fillStyle = 'rgba(255,200,160,0.6)'; x.fillRect(128 + s * 26 - 4, 87.5, 3, 2); }
    // nắp chỉ huy + súng máy, nắp pháo thủ
    for (const [cx, cy, r] of [[104, 150, 13], [154, 146, 10]]) { const g = x.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r); g.addColorStop(0, '#9aa478'); g.addColorStop(1, '#3a412c'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 1.5; x.stroke(); }
    x.fillStyle = '#222'; x.fillRect(102, 120, 4, 26);
    x.fillStyle = '#3c4330'; x.fillRect(146, 160, 22, 12); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(148, 162, 18, 2);
    // nòng pháo 125mm
    x.fillStyle = tGrad(x, 120, 136, '#2e3324', '#8a9468', '#2e3324'); x.fillRect(121, 20, 14, 82);
    x.fillStyle = tGrad(x, 123, 133, '#30352a', '#9aa478', '#30352a'); x.fillRect(123.5, 0, 9, 24);
    x.fillStyle = tGrad(x, 119, 137, '#2e3324', '#7d8760', '#2e3324'); x.fillRect(119, 48, 18, 16);
    x.fillStyle = '#1a1c16'; x.fillRect(123, 0, 10, 3);
  });
}
function makeT54() {
  return tankCanvas(x => {
    const C = ['#2e4a2a', '#5a7a46', '#24391f'];
    tTrack(x, 58, 40, 24, 196); tTrack(x, 174, 40, 24, 196);
    // chắn bùn + thùng dầu ngoài bên phải
    x.fillStyle = '#3a5532'; x.fillRect(54, 40, 6, 196); x.fillRect(196, 40, 6, 196);
    x.fillStyle = tGrad(x, 80, 176, C[2], C[1], C[0]); x.fillRect(80, 40, 96, 196);
    x.fillStyle = tGrad(x, 80, 176, '#3c5a34', '#6a8a52', '#2e4a2a'); x.beginPath(); x.moveTo(80, 60); x.lineTo(128, 34); x.lineTo(176, 60); x.lineTo(176, 70); x.lineTo(80, 70); x.fill();
    for (const y of [140, 172, 204]) { const g = x.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, '#5a7a46'); g.addColorStop(1, '#24391f'); x.fillStyle = g; x.fillRect(176, y, 26, 26); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.strokeRect(176.5, y + 0.5, 25, 25); }
    x.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 6; i++) x.fillRect(90 + i * 13, 196, 6, 30);
    for (const cx of [102, 150]) { x.fillStyle = tGrad(x, cx - 11, cx + 11, '#24391f', '#6a8a52', '#24391f'); x.fillRect(cx - 11, 232, 22, 12); }
    tRivets(x, [[86, 76], [170, 76], [86, 230], [170, 230]]);
    // tháp pháo vòm tròn đặc trưng
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.arc(132, 128, 50, 0, 7); x.fill();
    const tg = x.createRadialGradient(114, 106, 6, 128, 122, 50); tg.addColorStop(0, '#8ab070'); tg.addColorStop(0.6, '#4e6e3e'); tg.addColorStop(1, '#22361d');
    x.fillStyle = tg; x.beginPath(); x.arc(128, 122, 46, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2; x.stroke();
    for (const [cx, cy, r] of [[108, 132, 12], [150, 128, 10]]) { const g = x.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r); g.addColorStop(0, '#9abf80'); g.addColorStop(1, '#2a4224'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 1.5; x.stroke(); }
    // ngôi sao nhận diện
    x.fillStyle = '#e8e2c8'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.4 : 8; x.lineTo(128 + Math.cos(a) * r, 156 + Math.sin(a) * r); } x.fill();
    // nòng 100mm + bộ hút khói gần nòng
    x.fillStyle = tGrad(x, 121, 135, '#1e2e1a', '#6a8a52', '#1e2e1a'); x.fillRect(122, 8, 12, 76);
    x.fillStyle = tGrad(x, 119, 137, '#1e2e1a', '#7a9a62', '#1e2e1a'); x.fillRect(119.5, 14, 17, 14);
    x.fillStyle = '#121a10'; x.fillRect(122, 6, 12, 3);
  });
}
function buildTanks() {
  if (!IMG.hd_grass) return;
  // xe người chơi và đồng minh dùng ảnh gốc của bạn
}

// vẽ khung thứ i của dải sprite (khung vuông theo chiều cao, hoặc fw x fh)
function spr(name, i, x, y, w, h, fw, fh) {
  const im = IMG[name]; if (!im) return;
  fh = fh || im.height; fw = fw || fh;
  ctx.drawImage(im, i * fw, 0, fw, fh, x, y, w, h);
}
let P = 20; // px mỗi ô trên lớp nền (20 = đúng độ phân giải gốc, 48 = chế độ HD)
function hdOn() { return save.hd !== false && !!IMG.hd_grass; }
const GLOW = {};
// ---- khói, lửa, máy bay ném bom: ảnh vẽ sẵn 1 lần ----
const PUFF = {};
function puffImg(kind) {
  if (PUFF[kind]) return PUFF[kind];
  const S = 64, c = mkCanvas(S, S), x = c.getContext('2d');
  if (kind === 'smoke' || kind === 'dust') {
    const base = kind === 'smoke' ? [52, 50, 46] : [200, 178, 130];
    const R = seeded(kind === 'smoke' ? 7 : 11);
    for (let i = 0; i < 7; i++) { // cụm nhiều quả cầu mềm → khói có hình khối
      const cx = 32 + (R() - 0.5) * 22, cy = 32 + (R() - 0.5) * 22, r = 12 + R() * 10, l = (R() - 0.5) * 30;
      const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
      g.addColorStop(0, `rgba(${base.map(v => Math.max(0, Math.min(255, v + l + 25))).join(',')},0.55)`); g.addColorStop(1, `rgba(${base.join(',')},0)`);
      x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
  } else if (kind === 'fire') {
    const g = x.createRadialGradient(32, 36, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(0.18, 'rgba(255,225,110,0.95)'); g.addColorStop(0.45, 'rgba(255,120,20,0.7)'); g.addColorStop(0.75, 'rgba(190,40,10,0.25)'); g.addColorStop(1, 'rgba(120,20,0,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(50, 20, 60, 40, 32, 62); x.bezierCurveTo(4, 40, 14, 20, 32, 2); x.fill();
  }
  return PUFF[kind] = c;
}
let BOMBER = null;
function bomberImg() { // máy bay ném bom 2 động cơ nhìn từ trên xuống, mũi hướng sang phải
  if (BOMBER) return BOMBER;
  const S = 256, c = mkCanvas(S, S), x = c.getContext('2d'); x.translate(S / 2, S / 2);
  const metal = (x0, y0, x1, y1, a, b, m) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(0.5, m); g.addColorStop(1, b); return g; };
  // cánh chính
  x.fillStyle = metal(0, -110, 0, 110, '#3d4636', '#2c3327', '#6b7660');
  x.beginPath(); x.moveTo(18, -8); x.lineTo(-6, -116); x.lineTo(-30, -116); x.lineTo(-22, -8); x.lineTo(-22, 8); x.lineTo(-30, 116); x.lineTo(-6, 116); x.lineTo(18, 8); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 2; x.stroke();
  // đuôi
  x.beginPath(); x.moveTo(-86, -4); x.lineTo(-104, -42); x.lineTo(-116, -42); x.lineTo(-106, -4); x.lineTo(-106, 4); x.lineTo(-116, 42); x.lineTo(-104, 42); x.lineTo(-86, 4); x.closePath(); x.fill(); x.stroke();
  // thân
  x.fillStyle = metal(0, -16, 0, 16, '#2a3024', '#232820', '#7d8a70');
  x.beginPath(); x.moveTo(96, 0); x.quadraticCurveTo(90, -15, 60, -15); x.lineTo(-100, -8); x.lineTo(-110, 0); x.lineTo(-100, 8); x.lineTo(60, 15); x.quadraticCurveTo(90, 15, 96, 0); x.fill(); x.stroke();
  // kính buồng lái
  x.fillStyle = 'rgba(120,200,255,0.85)'; x.beginPath(); x.ellipse(70, 0, 14, 7, 0, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.6)'; x.beginPath(); x.ellipse(74, -2, 5, 2, 0, 0, 7); x.fill();
  // động cơ
  for (const sy of [-52, 52]) {
    x.fillStyle = metal(0, sy - 11, 0, sy + 11, '#222', '#1a1a1a', '#5a5f58'); x.beginPath(); x.ellipse(14, sy, 30, 10, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#111'; x.beginPath(); x.arc(44, sy, 5, 0, 7); x.fill();
  }
  // phù hiệu
  x.fillStyle = '#e8e2c8'; x.beginPath(); x.arc(-16, -82, 9, 0, 7); x.arc(-16, 82, 9, 0, 7); x.fill();
  x.fillStyle = '#c0281c'; x.beginPath(); x.arc(-16, -82, 5, 0, 7); x.arc(-16, 82, 5, 0, 7); x.fill();
  // khoang bom
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(-40, -6, 50, 12);
  BOMBER = c; IMG.__bomber = c; return c;
}
const RINGC = {}, PADC = {};
function ringImg(col) {
  if (RINGC[col]) return RINGC[col];
  const c = mkCanvas(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 32 * 0.55, 32, 32, 32);
  gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.8, `rgba(${col},0.35)`); gr.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return RINGC[col] = c;
}
function padGlowImg(col) {
  if (PADC[col]) return PADC[col];
  const c = mkCanvas(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 32 * 0.3 / 2.2, 32, 32, 32);
  gr.addColorStop(0, `rgba(${col},0.32)`); gr.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return PADC[col] = c;
}
function glow(r, gg, b) {
  const k = r + ',' + gg + ',' + b;
  if (!GLOW[k]) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${k},1)`); gr.addColorStop(0.25, `rgba(${k},0.55)`); gr.addColorStop(0.6, `rgba(${k},0.15)`); gr.addColorStop(1, `rgba(${k},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); GLOW[k] = c;
  }
  return GLOW[k];
}
function light(c, x, y, r, a = 1) { if (a <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glow(c[0], c[1], c[2]), x - r, y - r, r * 2, r * 2); }
const DARK = {};
function darkSheet(name) {
  if (!DARK[name] && IMG[name]) {
    const im = IMG[name], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    DARK[name] = c;
  }
  return DARK[name];
}
function sprDark(name, i, x, y, w, h, fw, fh) {
  const im = darkSheet(name); if (!im) return;
  fh = fh || im.height; fw = fw || fh;
  ctx.drawImage(im, i * fw, 0, fw, fh, x, y, w, h);
}
function darkImg(name) { return darkSheet(name); }
// cọ HD vẽ thủ tục, cùng phong cách bản đồ mẫu
function hdPalm(v) {
  const key = '__palm' + v; if (IMG[key]) return IMG[key];
  const S = 256, c = mkCanvas(S, S), x = c.getContext('2d'), R = seeded(v * 97 + 13), n = 8 + v;
  x.translate(S / 2, S / 2);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + R() * 0.4, L = 92 + R() * 26, bend = (R() - 0.5) * 0.9;
    const pt = u => { const r = L * u, b = a + bend * u * u; return [Math.cos(b) * r, Math.sin(b) * r]; };
    for (let k = 3; k < 30; k++) {
      const u = k / 30, [px, py] = pt(u), [qx, qy] = pt(u + 0.02), d = Math.atan2(qy - py, qx - px);
      const len = 30 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 4;
      for (const sd of [-1, 1]) {
        const ang = d + sd * (1.05 - u * 0.35), ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
        const g = x.createLinearGradient(px, py, ex, ey);
        g.addColorStop(0, `hsl(${92 + R() * 8},55%,${22 + u * 6}%)`); g.addColorStop(1, `hsl(${80 + R() * 10},62%,${40 + R() * 10}%)`);
        x.strokeStyle = g; x.lineWidth = 3.2 - u * 1.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + ex) / 2 + Math.cos(d) * len * 0.25, (py + ey) / 2 + Math.sin(d) * len * 0.25, ex, ey); x.stroke();
      }
    }
    x.strokeStyle = '#6f7a3a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 0);
    for (let k = 1; k <= 20; k++) { const [px, py] = pt(k / 20 * 0.95); x.lineTo(px, py); } x.stroke();
  }
  const rg = x.createRadialGradient(-3, -3, 1, 0, 0, 14); rg.addColorStop(0, '#9a8a55'); rg.addColorStop(1, '#4a3f22');
  x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 12, 0, 7); x.fill();
  IMG[key] = c; return c;
}
// bãi xuất quân HD: tấm bê tông viền sọc cảnh báo
function hdPad(enemy) {
  const key = '__pad' + (enemy ? 1 : 0); if (IMG[key]) return IMG[key];
  const S = 96, c = mkCanvas(S, S), x = c.getContext('2d');
  x.drawImage(IMG.hd_plate, 0, 0, S, S);
  const col = enemy ? '#c8321e' : '#3c9a3a';
  x.save(); x.beginPath(); x.rect(0, 0, S, S); x.rect(10, 10, S - 20, S - 20); x.clip('evenodd');
  x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, S, S); x.fillStyle = col;
  for (let i = -S; i < S * 2; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 0); x.lineTo(i + 8 - S, S); x.lineTo(i - S, S); x.fill(); }
  x.restore();
  x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2; x.strokeRect(10, 10, S - 20, S - 20);
  x.strokeStyle = col; x.lineWidth = 5; x.globalAlpha = 0.85; x.beginPath(); x.arc(S / 2, S / 2, 22, 0, 7); x.stroke();
  x.fillStyle = col; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(enemy ? '✕' : 'H', S / 2, S / 2 + 1);
  IMG[key] = c; return c;
}
const FLAGC = {};
function flagImg(col) {
  if (FLAGC[col]) return FLAGC[col];
  const im = IMG.hd_flag, c = mkCanvas(im.width, im.height), x = c.getContext('2d');
  x.filter = { yellow: 'none', blue: 'hue-rotate(165deg) saturate(1.4)', red: 'hue-rotate(-55deg) saturate(1.6)' }[col] || 'none'; x.drawImage(im, 0, 0);
  return FLAGC[col] = c;
}
function hdKey(t) { return 'hd_t_' + (t.isPlayer ? 'player' : t.boss ? 'boss' : t.kind); }
function hdTank(t) { return hdOn() && !!IMG[hdKey(t)]; }
function hdSize(t) { return 1.123; } // ảnh 128px, thân xe cao 114px → đúng 1 ô
function drawHDImg(im, x, y, ang, s) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang * Math.PI / 8); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.imageSmoothingEnabled = false; ctx.restore(); }
function drawHDTurret(t, dark) {
  const s = 1.123; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dark ? darkImg('hd_t_turret') : IMG.hd_t_turret, t.x - s / 2, t.y - s / 2, s, s);
  ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.tang * Math.PI / 8);
  const gr = ctx.createLinearGradient(-0.09, 0, 0.09, 0); gr.addColorStop(0, '#2a2c2e'); gr.addColorStop(0.45, dark ? '#333' : '#9ea3a6'); gr.addColorStop(1, '#1c1d1f');
  ctx.fillStyle = gr; ctx.fillRect(-0.075, -0.7, 0.15, 0.68);
  ctx.fillStyle = '#18191a'; ctx.fillRect(-0.1, -0.74, 0.2, 0.09);
  ctx.fillStyle = dark ? '#222' : '#e0a020'; ctx.fillRect(-0.09, -0.5, 0.18, 0.05);
  const rg = ctx.createRadialGradient(-0.06, -0.06, 0.02, 0, 0, 0.27); rg.addColorStop(0, dark ? '#444' : '#8d9295'); rg.addColorStop(1, '#202224');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 0.22, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.03; ctx.stroke();
  ctx.restore(); ctx.imageSmoothingEnabled = false;
}
function drawWallHD(w, x, y) {
  const im = { stone: IMG.hd_crate, conc: IMG.hd_conc, iron: IMG.hd_iron, iron2: IMG.hd_iron2, tree: IMG.hd_bush }[w.t];
  if (!im) { ctx.imageSmoothingEnabled = false; spr('walls', wallFrame(w, x, y), x, y, 1, 1); ctx.imageSmoothingEnabled = true; return; }
  ctx.drawImage(im, x, y, 1, 1);
  if (w.hp < w.max && w.max !== Infinity) {
    const f = 1 - w.hp / w.max;
    ctx.fillStyle = `rgba(0,0,0,${f * 0.4})`; ctx.fillRect(x, y, 1, 1);
    const R = seeded(x * 31 + y * 17); ctx.strokeStyle = `rgba(25,12,4,${0.5 + f * 0.4})`; ctx.lineWidth = 0.035; ctx.beginPath();
    for (let i = 0; i < 1 + f * 5; i++) { let px = x + 0.2 + R() * 0.6, py = y + 0.2 + R() * 0.6; ctx.moveTo(px, py); for (let j = 0; j < 3; j++) { px += R() * 0.3 - 0.15; py += R() * 0.3 - 0.15; ctx.lineTo(px, py); } }
    ctx.stroke();
  }
}
// Lớp tường vẽ sẵn (cùng độ phân giải với nền): mỗi khung hình chỉ dán 1 ảnh thay vì vẽ lại hàng trăm ô tường
// chỉ dán phần ảnh lớn nằm trong khung nhìn (bản đồ to vẽ toàn bộ mỗi khung hình rất tốn)
function blitView(img, g, vx0, vy0, vx1, vy1) {
  const x0 = Math.max(0, Math.floor(vx0)), y0 = Math.max(0, Math.floor(vy0)), x1 = Math.min(g.w, Math.ceil(vx1)), y1 = Math.min(g.h, Math.ceil(vy1));
  if (x1 <= x0 || y1 <= y0) return;
  const k = img.width / g.w;
  ctx.drawImage(img, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, x0, y0, x1 - x0, y1 - y0);
}
function wallCell(x, y) {
  const g = G; if (!g || !g.wallLayer) return;
  const old = ctx, x2 = g.wallLayer.getContext('2d');
  x2.setTransform(P, 0, 0, P, 0, 0); x2.clearRect(x, y, 1, 1);
  const c = g.cells[y * g.w + x]; if (!c || !c.w) return;
  ctx = x2; ctx.imageSmoothingEnabled = hdOn();
  try {
    if (c.w.t === 'spike') spr('spikes', (x + y) % 3, x, y, 1, 1);
    else if (hdOn()) drawWallHD(c.w, x, y);
    else spr('walls', wallFrame(c.w, x, y), x, y, 1, 1);
  } finally { ctx = old; }
}
function buildWallLayer() {
  const g = G; if (!g || !g.ground) return;
  g.wallLayer = mkCanvas(g.ground.width, g.ground.height);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.cells[y * g.w + x].w) wallCell(x, y);
}
function rubble(tx, ty, col) {
  if (!G || !G.ground) return;
  const x2 = G.ground.getContext('2d'), R = seeded(tx * 97 + ty * 13 + G.time * 7);
  for (let i = 0; i < 14; i++) { x2.fillStyle = i % 3 ? col : 'rgba(20,14,8,0.6)'; x2.globalAlpha = 0.75; x2.fillRect(tx * P + P * 0.1 + R() * P * 0.75, ty * P + P * 0.1 + R() * P * 0.75, (1 + R() * 2.5) * P / 20, (1 + R() * 2.5) * P / 20); }
  x2.globalAlpha = 1;
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function seeded(n) { let s = n * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
const GROUND_COL = ['#46552a', '#9c8656', '#56564a', '#3e3d36'];
function makeGround() {
  const g = G, hd = hdOn();
  g.wallLayer = null;
  P = hd ? 48 : 20;
  const c = mkCanvas(g.w * P, g.h * P), x2 = c.getContext('2d');
  x2.imageSmoothingEnabled = hd; x2.imageSmoothingQuality = 'high';
  const gi = IMG.ground; let roadPat = null;
  if (hd) { x2.fillStyle = x2.createPattern(IMG.hd_grass, 'repeat'); x2.fillRect(0, 0, c.width, c.height); }
  for (let ty = 0; ty < g.h; ty++) for (let tx = 0; tx < g.w; tx++) {
    const cell = g.cells[ty * g.w + tx];
    let f = cell.gf;
    if (f === undefined || f < 0) { const R = seeded(tx * 31 + ty * 17); f = [Math.floor(R() * 6), 55 + Math.floor(R() * 5), 33, 23][cell.g]; }
    if (hd && cell.g === 2 && IMG.hd_plate) x2.drawImage(IMG.hd_plate, tx * P, ty * P, P, P);
    else if (hd && cell.g === 3 && IMG.hd_road) { x2.fillStyle = roadPat || (roadPat = x2.createPattern(IMG.hd_road, 'repeat')); x2.fillRect(tx * P, ty * P, P, P); }
    else if (!hd || cell.g >= 2) x2.drawImage(gi, f * 20, 0, 20, 20, tx * P, ty * P, P, P);
  }
  if (hd) {
    // nền HD: vân cỏ/cát liền mạch, chuyển tiếp mềm
    const lay = (img, pred) => {
      const m = mkCanvas(g.w, g.h), m2 = m.getContext('2d');
      for (let ty = 0; ty < g.h; ty++) for (let tx = 0; tx < g.w; tx++) if (pred(g.cells[ty * g.w + tx].g)) { m2.fillStyle = '#fff'; m2.fillRect(tx, ty, 1, 1); }
      const L = mkCanvas(c.width, c.height), l2 = L.getContext('2d');
      l2.imageSmoothingEnabled = true; l2.filter = 'blur(7px)'; l2.drawImage(m, -0.15, -0.15, c.width + 0.3, c.height + 0.3); l2.filter = 'none';
      l2.globalCompositeOperation = 'source-in'; l2.fillStyle = l2.createPattern(img, 'repeat'); l2.fillRect(0, 0, c.width, c.height);
      return L;
    };
    const gL = lay(IMG.hd_grass, k => k === 0), sL = lay(IMG.hd_sand, k => k === 1);
    x2.drawImage(sL, 0, 0); x2.drawImage(gL, 0, 0);
    // sắc độ tổng thể ấm & hơi tối như ảnh mẫu
    x2.globalCompositeOperation = 'multiply'; x2.fillStyle = 'rgba(246,240,226,1)'; x2.fillRect(0, 0, c.width, c.height); x2.globalCompositeOperation = 'source-over';
  }
  g.ground = c;
  const mm = mkCanvas(g.w, g.h), m2 = mm.getContext('2d');
  m2.imageSmoothingEnabled = true; m2.drawImage(c, 0, 0, g.w, g.h);
  g.mmBase = mm;
}
function trackMark(t) {
  if (t.kind === 'turret') return;
  const g = G, x2 = g.ground.getContext('2d'), px = -DY[t.dir], py = DX[t.dir];
  x2.fillStyle = 'rgba(20,15,5,0.16)';
  for (const s of [-1, 1]) {
    const x = (t.x + px * s * t.hs * 0.72) * P, y = (t.y + py * s * t.hs * 0.72) * P;
    const k = P / 20, w = ((t.dir & 1) ? 2 : 3) * k, h = ((t.dir & 1) ? 3 : 2) * k;
    x2.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }
}
function scorch(x, y, r) {
  const x2 = G.ground.getContext('2d');
  const gr = x2.createRadialGradient(x * P, y * P, 0, x * P, y * P, r * P);
  gr.addColorStop(0, 'rgba(10,8,5,0.5)'); gr.addColorStop(0.6, 'rgba(20,15,8,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x2.fillStyle = gr; x2.beginPath(); x2.arc(x * P, y * P, r * P, 0, 7); x2.fill();
}
function wallColor(t) { return { stone: '#a0602c', conc: '#b8a878', cactus: '#4f8a3a', tree: '#2f5a24' }[t] || '#777'; }
function wallFrame(w, x, y) {
  switch (w.t) {
    case 'stone': return Math.min(7, Math.round((1 - w.hp / w.max) * 7));
    case 'conc': return 8 + (w.v % 3);
    case 'iron': return 11;
    case 'iron2': return 12;
    case 'cactus': return 13 + ((x + y) % 2);
    case 'tree': return 15 + ((x * 3 + y) % 3);
  }
  return 0;
}
// góc hiển thị (16 khung) quay dần về hướng thật
function turnTo(cur, target, dt, spd = 40) {
  let d = ((target - cur) % 16 + 24) % 16 - 8;
  const st = spd * dt;
  if (Math.abs(d) <= st) return target;
  return (cur + Math.sign(d) * st + 16) % 16;
}

// ================== VẼ: THẾ GIỚI ==================
const SHEET = { light: 'tank_light', heavy: 'tank_heavy', kamikaze: 'tank_kamikaze', siege: 'tank_siege', player: 'tank_light' };
function drawTank(t) {
  ctx.save();
  if (t.spawnFx > 0) ctx.globalAlpha = 1 - t.spawnFx * 0.7;
  if (t.isPlayer && t.invuln > 0 && Math.floor(t.invuln * 10) % 2) ctx.globalAlpha = 0.45;
  // vòng phe dưới xe
  const ring = t.isPlayer ? 0 : t.fac === 1 ? 1 : 4;
  const rs = t.boss ? 1.7 : 1.3;
  ctx.globalAlpha *= 0.85;
  if (hdOn()) {
    // vòng sáng mờ dưới xe (bình thường, như trước)
    const col = ['80,220,90', '240,70,50', '', '', '90,170,255'][ring], r = rs * 0.52;
    ctx.drawImage(ringImg(col), t.x - r, t.y - r, r * 2, r * 2); // ảnh vẽ sẵn, không tạo gradient mỗi khung hình
  } else spr('rings', ring, t.x - rs / 2, t.y - rs / 2, rs, rs);
  if (t.shield > 0) { ctx.globalAlpha = 0.6 + 0.3 * Math.sin(G.time * 6); spr('rings', 3, t.x - rs / 2 - 0.05, t.y - rs / 2 - 0.05, rs + 0.1, rs + 0.1); }
  ctx.globalAlpha = t.spawnFx > 0 ? 1 - t.spawnFx * 0.7 : 1;
  if (t.kind === 'turret') {
    const f = (Math.round(t.tang) + 8) % 16;
    if (t.off) ctx.filter = 'brightness(0.55)';
    if (hdOn() && IMG.hd_t_turret) drawHDTurret(t); else spr('turret', f, t.x - 0.55, t.y - 0.75, 1.1, 1.3, 22, 26);
    ctx.filter = 'none';
  } else {
    const sc = t.boss ? 1.65 : 1.2, f = (Math.round(t.ang) + 8) % 16;
    if (t.boss && !hdTank(t)) ctx.filter = 'sepia(1) saturate(4) hue-rotate(-40deg) brightness(0.9)';
    if (hdTank(t)) drawHDImg(IMG[hdKey(t)], t.x, t.y, t.ang, hdSize(t));
    else spr(SHEET[t.boss ? 'heavy' : t.kind], f, t.x - sc / 2, t.y - sc / 2, sc, sc);
    ctx.filter = 'none';
    if (t.isPlayer && G.carrying) spr('buildings', 3, t.x - 0.1, t.y - 0.9, 0.8, 0.8);
  }
  if (t.flash > 0) { ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(t.x, t.y, 0.4, 0, 7); ctx.fill(); }
  ctx.restore();
  if (t.fac === 1 && G.freezeT > 0 && !t.boss) { ctx.fillStyle = 'rgba(150,210,255,0.35)'; ctx.beginPath(); ctx.arc(t.x, t.y, 0.5, 0, 7); ctx.fill(); }
  // thanh máu trên đầu mọi xe
  if (!t.alive) return;
  {
    const w = t.boss ? 1.3 : t.kind === 'turret' ? 0.8 : 0.95, h = 0.11, y = t.y - (hdOn() ? 0.72 : t.boss ? 1.12 : t.kind === 'turret' ? 0.82 : 0.95), x0 = t.x - w / 2;
    const fr = Math.max(0, t.hp / t.maxhp), cols = t.isPlayer ? ['#9cff7a', '#2aa020'] : t.fac === 0 ? ['#8ad0ff', '#1a6ad0'] : ['#ff8a6a', '#c01808'];
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x0 - 0.03, y - 0.03, w + 0.06, h + 0.06 + (t.maxShield ? 0.07 : 0));
    ctx.fillStyle = fr <= 0.3 ? '#c02008' : cols[1]; ctx.fillRect(x0, y, w * fr, h);
    ctx.fillStyle = fr <= 0.3 ? '#ffb070' : cols[0]; ctx.fillRect(x0, y, w * fr, h * 0.55);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x0, y, w * fr, h * 0.3);
    if (t.maxhp > 1 && t.maxhp <= 20) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; for (let i = 1; i < t.maxhp; i++) ctx.fillRect(x0 + w * i / t.maxhp - 0.008, y, 0.016, h); }
    if (t.maxShield) { ctx.fillStyle = '#4ab0ff'; ctx.fillRect(x0, y + h + 0.02, w * Math.max(0, t.shield / t.maxShield), 0.05); }
    if (t.boss) { ctx.font = '700 0.2px "Chakra Petch",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd060'; ctx.fillText('TRÙM', t.x, y - 0.06); }
  }
}
function drawBld(b) {
  if (b.kind === 'hangar') return;
  if (!b.alive) { ctx.globalAlpha = 0.6; ctx.filter = 'brightness(0.3)'; spr('big_builds', b.kind === 'radar' ? 0 : 1, b.x - 0.9, b.y - 1.1, 1.8, 1.8); ctx.filter = 'none'; ctx.globalAlpha = 1; return; }
  if (b.hit > 0) ctx.filter = 'brightness(2.2)';
  spr('big_builds', b.kind === 'radar' ? 0 : 1, b.x - 0.9, b.y - 1.1, 1.8, 1.8);
  ctx.filter = 'none';
  if (b.hp < b.max) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(b.x - 0.5, b.y - 1.25, 1, 0.12);
    ctx.fillStyle = b.fac === 1 ? '#e83a2a' : '#7ad04a'; ctx.fillRect(b.x - 0.48, b.y - 1.23, 0.96 * b.hp / b.max, 0.08);
  }
}
const ANIM = { expl_small: [15, 17], expl_plasma: [15, 13], expl_big: [35, 28], expl_big_red: [40, 12], expl_big_plasma: [40, 12] };
function animFx(sheet, x, y, size, dur) { G.fx.push({ t: 'anim', sheet, x, y, size, life: dur, max: dur }); }
function render() {
  const g = G;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0b0c08'; ctx.fillRect(0, 0, W, H);
  const S = g.S = Math.max(34, Math.round(Math.min(W / 24, H / 15)));
  let tx, ty;
  if (g.player && !g.demo) { tx = g.player.alive ? g.player.x : g.spawn.x; ty = g.player.alive ? g.player.y : g.spawn.y; }
  if (g.demo) { if (!g.camT || !g.camT.alive) g.camT = g.tanks.find(o => o.alive && o.kind !== 'turret' && Math.random() < 0.3); tx = g.camT ? g.camT.x : g.w / 2; ty = g.camT ? g.camT.y : g.h / 2; }
  const vw = W / S, vh = H / S;
  tx = g.w <= vw ? g.w / 2 : clamp(tx, vw / 2, g.w - vw / 2);
  ty = g.h <= vh - 1.5 ? g.h / 2 : clamp(ty, vh / 2 - 1, g.h - vh / 2 + 1.2);
  const kk = 1 - Math.pow(0.0005, (g._dt || 1 / 60));
  g.camX += (tx - g.camX) * kk; g.camY += (ty - g.camY) * kk;
  const sh = Math.min(0.35, g.shake * 0.22);
  const tq = g.time * 47, ox = W / 2 - g.camX * S + (sh ? (Math.sin(tq) * 0.7 + rnd(-0.3, 0.3)) * sh * S : 0), oy = H / 2 - g.camY * S + (sh ? (Math.cos(tq * 1.3) * 0.7 + rnd(-0.3, 0.3)) * sh * S : 0);
  const VX0 = -ox / S - 2, VY0 = -oy / S - 2, VX1 = VX0 + W / S + 4, VY1 = VY0 + H / S + 4, LQ = lowQ();
  const inV = (x, y, m = 0) => x > VX0 - m && x < VX1 + m && y > VY0 - m && y < VY1 + m;
  g.ox = ox; g.oy = oy;
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * ox, DPR * oy);
  ctx.imageSmoothingEnabled = false;
  blitView(g.ground, g, VX0, VY0, VX1, VY1);
  const x0 = Math.max(0, Math.floor(g.camX - vw / 2) - 2), x1 = Math.min(g.w - 1, Math.ceil(g.camX + vw / 2) + 2);
  const y0 = Math.max(0, Math.floor(g.camY - vh / 2) - 2), y1 = Math.min(g.h - 1, Math.ceil(g.camY + vh / 2) + 2);
  // quầng sáng gara (như bản gốc)
  for (const b of g.blds) if (b.kind === 'hangar' && (b.active || b.fac === 0)) {
    if (hdOn()) { ctx.drawImage(padGlowImg(b.fac === 1 ? '255,70,40' : '90,230,100'), b.x - 2.2, b.y - 2.2, 4.4, 4.4); }
    else { ctx.globalAlpha = 0.75; spr('overlays', b.fac === 1 ? 1 : 0, b.x - 3, b.y - 3, 6, 6); ctx.globalAlpha = 1; }
  }
  if (hdOn()) { ctx.imageSmoothingEnabled = true; for (const b of g.blds) if (b.kind === 'hangar') ctx.drawImage(hdPad(b.fac === 1), b.x - 0.5, b.y - 0.5, 1, 1); ctx.imageSmoothingEnabled = false; }
  else for (const b of g.blds) if (b.kind === 'hangar') spr('buildings', b.fac === 1 ? 1 : 0, b.x - 0.5, b.y - 0.5, 1, 1);
  // nút bấm
  for (const t of g.triggers) {
    if (!t.visible) continue;
    const base = { red: 0, green: 2, yellow: 4, blue: 6 }[t.col];
    const pressed = t.running || t.pressT > 0 || t.clicked;
    spr('triggers', !t.enabled && !pressed ? 8 : base + (pressed ? 1 : 0), t.x - 0.5, t.y - 0.5, 1, 1);
  }
  // mìn & thuốc nổ
  const pl = g.player, mineSee = 2 + save.thermal;
  for (const m of g.mines) {
    if (m.fac === 1 && !g.demo && (!pl || Math.hypot(m.x - pl.x, m.y - pl.y) > mineSee)) continue;
    spr('mines', m.fac === 1 ? 0 : m.own === 'mine9' ? 2 : 1, m.x - 0.5, m.y - 0.5, 1, 1);
  }
  for (const n of g.tnts) spr('mines', (n.t * 4) % 1 < 0.5 ? 4 : 3, n.x - 0.5, n.y - 0.5, 1, 1);
  // vật phẩm
  const BI = { speed: 0, life: 3, timer: 6, fix: 9, star: 12, money: 15 };
  for (const b of g.bonuses) {
    if (b.life !== undefined && b.life < 3 && (b.life * 5) % 1 < 0.4) continue;
    const f = b.t in BI ? BI[b.t] + Math.floor(b.ph * 6) % 3 : b.t === 'box1' ? 18 : 19;
    spr('powerups', f, b.x - 0.5, b.y - 0.5, 1, 1);
  }
  if (hdOn()) { ctx.imageSmoothingEnabled = true; for (const f of g.flags) if (f.active) { const sw = 1 + Math.sin(g.time * 3 + f.x) * 0.04; ctx.drawImage(flagImg(f.col), f.x - 0.55, f.y - 0.85, 1.1 * sw, 1.1); } ctx.imageSmoothingEnabled = false; }
  else for (const f of g.flags) if (f.active) spr('buildings', { blue: 2, red: 3, yellow: 4 }[f.col], f.x - 0.5, f.y - 0.6, 1, 1);
  // tường
  const hd = hdOn(); ctx.imageSmoothingEnabled = hd;
  if (!g.wallLayer) buildWallLayer();
  if (g.wallLayer) blitView(g.wallLayer, g, VX0, VY0, VX1, VY1);
  // xác xe cháy
  for (const w of g.wrecks) {
    const a = Math.min(1, w.life / 2);
    ctx.globalAlpha = a;
    if (w.turret && hdOn() && IMG.hd_t_turret) { ctx.globalAlpha = a * 0.85; drawHDTurret(w, true); }
    else if (w.hd && hdOn()) { drawHDImg(IMG[w.hd], w.x, w.y, w.ang, w.hs); ctx.globalAlpha = a * 0.75; drawHDImg(darkImg(w.hd), w.x, w.y, w.ang, w.hs); }
    else if (w.turret) { spr('turret', w.f, w.x - 0.55, w.y - 0.75, 1.1, 1.3, 22, 26); ctx.globalAlpha = a * 0.72; sprDark('turret', w.f, w.x - 0.55, w.y - 0.75, 1.1, 1.3, 22, 26); }
    else { spr(w.sheet, w.f, w.x - w.sc / 2, w.y - w.sc / 2, w.sc, w.sc); ctx.globalAlpha = a * 0.72; sprDark(w.sheet, w.f, w.x - w.sc / 2, w.y - w.sc / 2, w.sc, w.sc); }
    ctx.globalAlpha = 1;
  }
  for (const b of g.blds) drawBld(b);
  // bóng đổ xe
  ctx.globalAlpha = 0.32;
  if (!LQ) for (const t of g.tanks) if (t.alive && t.kind !== 'turret' && hdTank(t) && inV(t.x, t.y)) drawHDImg(darkImg(hdKey(t)), t.x + 0.12, t.y + 0.16, t.ang, hdSize(t));
  for (const t of g.tanks) if (t.alive && t.kind !== 'turret' && !hdTank(t)) { const sc = t.boss ? 1.65 : 1.2; sprDark(SHEET[t.boss ? 'heavy' : t.kind], (Math.round(t.ang) + 8) % 16, t.x - sc / 2 + 0.12, t.y - sc / 2 + 0.16, sc, sc); }
  ctx.globalAlpha = 1;
  for (const t of g.tanks) if (t.alive && inV(t.x, t.y)) drawTank(t);
  // đạn
  const BB = { light: 0, plasma: 4, rocket: 8, ap: 13 };
  const BC = { light: '255,220,140', plasma: '110,140,255', rocket: '255,170,80', ap: '255,120,140' };
  for (const b of g.bullets) {
    const lw = b.kind === 'rocket' ? 0.14 : 0.08; ctx.globalAlpha = 0.35; ctx.strokeStyle = `rgb(${BC[b.kind]})`; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - DX[b.dir] * 0.9, b.y - DY[b.dir] * 0.9); ctx.stroke();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - DX[b.dir] * 0.4, b.y - DY[b.dir] * 0.4); ctx.stroke(); ctx.globalAlpha = 1;
    spr('bullets', BB[b.kind] + b.dir, b.x - 0.6, b.y - 0.6, 1.2, 1.2);
  }
  for (const s of g.shells) {
    const f = s.t / s.dur, x = s.sx + (s.tx - s.sx) * f, y = s.sy + (s.ty - s.sy) * f, z = Math.sin(f * Math.PI) * s.h;
    ctx.globalAlpha = 0.6; spr('bullets', s.fac === 0 || s.fac === -1 ? 18 : 17, s.tx - 0.6, s.ty - 0.6, 1.2, 1.2); ctx.globalAlpha = 1;
    if (s.bomb && hdOn()) { // bom rơi: to dần khi gần đất, có bóng
      const k = 0.55 + f * 0.45; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.tx, s.ty, 0.22 * f + 0.05, 0.12 * f + 0.03, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(x, y - z * 2.2); ctx.scale(k, k); ctx.fillStyle = '#2b2f26'; ctx.beginPath(); ctx.ellipse(0, 0, 0.13, 0.28, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a6150'; ctx.fillRect(-0.15, -0.38, 0.3, 0.08); ctx.fillStyle = '#c8a040'; ctx.fillRect(-0.13, 0.05, 0.26, 0.05); ctx.restore();
    } else spr('bullets', s.bomb ? 12 : 22 - Math.floor(f * 4) % 4, x - 0.6, y - z - 0.6, 1.2, 1.2);
  }
  // hiệu ứng
  for (const f of g.fx) {
    const a = Math.max(0, f.life / f.max);
    if (f.t === 'anim') {
      const [fw, n] = ANIM[f.sheet]; const i = Math.min(n - 1, Math.floor((1 - a) * n));
      spr(f.sheet, i, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size, fw, fw);
    } else if (f.t === 'flash') { ctx.globalAlpha = a * 0.8; ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    else if (f.t === 'spark') { ctx.globalAlpha = a; ctx.fillStyle = '#ffe080'; ctx.fillRect(f.x - 0.04, f.y - 0.04, 0.08, 0.08); }
    else if (f.t === 'debris') { ctx.globalAlpha = a; ctx.fillStyle = f.col; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    else if (f.t === 'smoke') { const r = f.r * (2.6 - a * 1.2); ctx.globalAlpha = Math.min(1, a * 1.6) * (f.sky ? 0.5 : 0.8); ctx.imageSmoothingEnabled = true; ctx.drawImage(puffImg('smoke'), f.x - r, f.y - r, r * 2, r * 2); }
    else if (f.t === 'dust') { const r = f.r * (2.4 - a); ctx.globalAlpha = a * 0.55; ctx.imageSmoothingEnabled = true; ctx.drawImage(puffImg('dust'), f.x - r, f.y - r, r * 2, r * 2); }
    else if (f.t === 'fire') { const r = f.r * (1.6 + (1 - a) * 0.8); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.imageSmoothingEnabled = true; ctx.drawImage(puffImg('fire'), f.x - r, f.y - r * 1.3, r * 2, r * 2.4); }
    else if (f.t === 'ring') { const k = 1 - a; ctx.globalAlpha = a * 0.8; ctx.strokeStyle = `rgba(${f.col || '255,220,150'},1)`; ctx.lineWidth = 0.12 * a + 0.02; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.2 + k * 0.9), 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // mây trôi (bóng trên mặt đất)
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, g.w, g.h); ctx.clip();
  if (!LQ) for (const c of g.clouds) if (inV(c.x, c.y, c.sc)) { ctx.globalAlpha = 0.22; spr('clouds', c.f + 1, c.x - c.sc / 2 + 1.5, c.y - c.sc / 3 + 2, c.sc, c.sc * 0.67, 120, 80); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // cây cọ (bóng + tán, phủ lên xe)
  for (const p of g.palms) {
    if (!inV(p.x, p.y, 2)) continue;
    const near = pl && pl.alive && Math.hypot(pl.x - p.x, pl.y - p.y) < 1.5;
    if (hdOn()) { const im = hdPalm(p.v % 3), S = 3.4; ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = LQ ? 0 : 0.4; if (!LQ) ctx.drawImage(darkSheet('__palm' + (p.v % 3)), p.x - S / 2 + 0.45, p.y - S / 2 + 0.55, S, S);
      ctx.globalAlpha = near ? 0.45 : 1; ctx.drawImage(im, p.x - S / 2, p.y - S / 2, S, S); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; }
    else {
    ctx.globalAlpha = 0.5; spr('palms', 3 + (p.v % 2), p.x - 2.2 + 0.5, p.y - 2.2 + 0.6, 4.4, 4.4);
    ctx.globalAlpha = near ? 0.45 : 1; spr('palms', p.v % 3, p.x - 2.2, p.y - 2.2, 4.4, 4.4); ctx.globalAlpha = 1; }
  }
  // máy bay
  for (const p of g.planes) {
    const ang = (p.diag ? Math.atan2(p.vy, p.vx) : Math.atan2(DY[p.dir], DX[p.dir])) + Math.PI / 4;
    if (p.diag) for (const tg of p.targets) if (!tg.done) spr('bullets', 17, tg.x - 0.6, tg.y - 0.6, 1.2, 1.2);
    if (hdOn()) {
      const a2 = ang - Math.PI / 4, S2 = 4.6, im = bomberImg();
      ctx.imageSmoothingEnabled = true;
      ctx.save(); ctx.translate(p.x + 1.6, p.y + 2.2); ctx.rotate(a2); ctx.globalAlpha = 0.35; ctx.drawImage(darkSheet('__bomber'), -S2 / 2, -S2 / 2, S2, S2); ctx.restore();
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a2); ctx.globalAlpha = 1; ctx.drawImage(im, -S2 / 2, -S2 / 2, S2, S2);
      // cánh quạt quay
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#ddd';
      for (const sy of [-52, 52]) { ctx.beginPath(); ctx.ellipse(46 / 256 * S2, sy / 256 * S2, 0.05, 0.42, 0, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 0.8; ctx.strokeStyle = '#111'; ctx.lineWidth = 0.04;
      for (const sy of [-52, 52]) { const r = (g.time * 40) % 6.283; ctx.beginPath(); ctx.moveTo(46 / 256 * S2, sy / 256 * S2 - Math.cos(r) * 0.4); ctx.lineTo(46 / 256 * S2, sy / 256 * S2 + Math.cos(r) * 0.4); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
    } else {
    ctx.save(); ctx.translate(p.x + 1.2, p.y + 1.6); ctx.rotate(ang); ctx.globalAlpha = 0.5; spr('aircrafts', 1, -2.1, -2.1, 4.2, 4.2); ctx.restore();
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); spr('aircrafts', 0, -2.1, -2.1, 4.2, 4.2); ctx.restore();
    }
  }
  // ---- lớp ánh sáng phát quang
  if (!LQ) {
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  const LC = { light: [255, 200, 110], plasma: [90, 120, 255], rocket: [255, 150, 60], ap: [255, 90, 110] };
  for (const b of g.bullets) light(LC[b.kind], b.x, b.y, b.kind === 'rocket' ? 1.1 : 0.75, 0.55);
  for (const f of g.fx) {
    const a = Math.max(0, f.life / f.max);
    if (f.t === 'light') light(f.c, f.x, f.y, f.r * (0.6 + 0.4 * a), a * 0.9);
    else if (f.t === 'anim') light(f.sheet.includes('plasma') ? [80, 110, 255] : [255, 140, 40], f.x, f.y, f.size * 1.1, a * 0.7);
    else if (f.t === 'flash') light([255, 210, 120], f.x, f.y, f.r * 3, a);
    else if (f.t === 'fire') light([255, 120, 30], f.x, f.y, 0.5, a * 0.6);
    else if (f.t === 'spark') light(f.gold ? [255, 220, 100] : [255, 180, 80], f.x, f.y, 0.25, a * 0.7);
  }
  for (const s of g.shells) { const f = s.t / s.dur; light([255, 170, 70], s.sx + (s.tx - s.sx) * f, s.sy + (s.ty - s.sy) * f - Math.sin(f * Math.PI) * s.h, 0.6, 0.6); }
  for (const n of g.tnts) if ((n.t * 4) % 1 < 0.5) light([255, 40, 20], n.x, n.y, 1, 0.7);
  for (const t of g.triggers) if (t.visible && t.enabled) light({ red: [255, 60, 40], green: [80, 255, 60], yellow: [255, 220, 40], blue: [60, 150, 255] }[t.col], t.x, t.y, 0.9, 0.35 + 0.15 * Math.sin(g.time * 4));
  for (const b of g.bonuses) light([255, 230, 140], b.x, b.y, 0.9, 0.25 + 0.1 * Math.sin(b.ph * 5));
  for (const b of g.blds) if (b.kind === 'reactor' && b.alive) light(b.fac === 0 ? [90, 255, 120] : [255, 220, 60], b.x, b.y - 0.2, 1.4, 0.3 + 0.15 * Math.sin(g.time * 3));
  for (const t of g.tanks) if (t.alive && t.shield > 0) light([60, 140, 255], t.x, t.y, 0.9, 0.25);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  // mây bay phía trên
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, g.w, g.h); ctx.clip();
  if (!LQ) for (const c of g.clouds) if (inV(c.x, c.y, c.sc)) { ctx.globalAlpha = 0.13; spr('clouds', c.f, c.x - c.sc / 2, c.y - c.sc / 3, c.sc, c.sc * 0.67, 120, 80); }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (pl && pl.alive && !g.demo) g.atHangar = !!g.blds.find(b => b.kind === 'hangar' && b.fac === 0 && Math.abs(b.x - pl.x) < 0.6 && Math.abs(b.y - pl.y) < 0.6);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const f of g.fx) if (f.t === 'num') {
    const a = Math.max(0, f.life / f.max), sx = f.x * S + ox, sy = f.y * S + oy;
    ctx.globalAlpha = Math.min(1, a * 2); ctx.font = `800 ${Math.round(S * 0.36)}px "Chakra Petch", "Segoe UI", sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText('-' + f.n, sx, sy); ctx.fillStyle = f.col; ctx.fillText('-' + f.n, sx, sy);
  }
  ctx.globalAlpha = 1;
  // tông ấm + tối viền: vẽ sẵn 1 lần (độ phân giải thấp) rồi dán, thay 2 lớp phủ toàn màn hình mỗi khung hình
  if (!OVL || OVL._w !== W || OVL._h !== H) {
    const q = 4, c = mkCanvas(Math.ceil(W / q), Math.ceil(H / q)), x = c.getContext('2d'), w = c.width, h = c.height;
    x.fillStyle = 'rgba(255,150,60,0.05)'; x.fillRect(0, 0, w, h);
    const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); x.fillStyle = vg; x.fillRect(0, 0, w, h);
    OVL = c; OVL._w = W; OVL._h = H;
  }
  if (!LQ) { ctx.imageSmoothingEnabled = true; ctx.drawImage(OVL, 0, 0, W, H); }
  if (g.freezeT > 0) { ctx.fillStyle = `rgba(120,190,255,${Math.min(0.12, g.freezeT * 0.03)})`; ctx.fillRect(0, 0, W, H); }
  if (pl && pl.alive && pl.hp / pl.maxhp < 0.3 && !g.demo) { ctx.fillStyle = `rgba(255,0,0,${0.08 + 0.06 * Math.sin(g.time * 8)})`; ctx.fillRect(0, 0, W, H); }
  if (!g.demo) drawHUD();
}

// ================== HUD (bản đẹp) ==================
const VICON = {};
function vIcon(k) {
  if (VICON[k]) return VICON[k];
  const c = mkCanvas(64, 64), x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round';
  const lg = (y0, y1, a, b) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const hg = (x0, x1, a, b, m) => { const g = x.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(0.45, m || b); g.addColorStop(1, b); return g; };
  const shell = (cx, w, tip, body, band) => {
    x.fillStyle = hg(cx - w / 2, cx + w / 2, '#6b4a14', '#5a3c0c', '#f0c860'); x.fillRect(cx - w / 2, 30, w, 26);
    x.fillStyle = '#3a2808'; x.fillRect(cx - w / 2 - 1, 53, w + 2, 4);
    if (band) { x.fillStyle = band; x.fillRect(cx - w / 2, 33, w, 4); }
    x.fillStyle = hg(cx - w / 2, cx + w / 2, body[0], body[1], body[2]);
    x.beginPath(); x.moveTo(cx - w / 2, 31); x.lineTo(cx - w / 2, 22); x.quadraticCurveTo(cx - w / 2, tip + 4, cx, tip); x.quadraticCurveTo(cx + w / 2, tip + 4, cx + w / 2, 22); x.lineTo(cx + w / 2, 31); x.fill();
  };
  const orb = (cx, cy, r) => {
    const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r * 1.6); g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#7ff0ff'); g.addColorStop(0.6, 'rgba(40,140,255,0.8)'); g.addColorStop(1, 'rgba(40,120,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.6, 0, 7); x.fill();
  };
  const star = (cx, cy, R, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); };
  const mine = (R, ring) => {
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(33, 38, R, R * 0.8, 0, 0, 7); x.fill();
    const g = x.createRadialGradient(26, 26, 2, 32, 34, R); g.addColorStop(0, '#9aa86a'); g.addColorStop(1, '#3c4420'); x.fillStyle = g; x.beginPath(); x.arc(32, 34, R, 0, 7); x.fill();
    x.strokeStyle = ring; x.lineWidth = 3; x.beginPath(); x.arc(32, 34, R - 5, 0, 7); x.stroke();
    const b = x.createRadialGradient(30, 31, 1, 32, 33, 7); b.addColorStop(0, '#ff9a8a'); b.addColorStop(1, '#a01810'); x.fillStyle = b; x.beginPath(); x.arc(32, 33, 6.5, 0, 7); x.fill();
  };
  const tnt = (n, lbl) => {
    for (let i = 0; i < n; i++) { const sx = 32 - (n - 1) * 6 + i * 12; x.fillStyle = hg(sx - 5, sx + 5, '#7a1008', '#6a0c06', '#ff5a3a'); x.fillRect(sx - 5, 16, 10, 38); x.fillStyle = '#e8d8b0'; x.fillRect(sx - 5, 30, 10, 6); }
    x.strokeStyle = '#d0c090'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 16); x.quadraticCurveTo(40, 4, 48, 8); x.stroke();
    x.fillStyle = '#ffd040'; x.beginPath(); x.arc(48, 8, 3, 0, 7); x.fill();
    x.font = '800 15px "Chakra Petch",sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = '#000'; x.strokeText(lbl, 32, 60); x.fillStyle = '#fff'; x.fillText(lbl, 32, 60);
  };
  switch (k) {
    case 'light': shell(32, 14, 6, ['#b07020', '#8a5410', '#ffd070']); break;
    case 'dbl': shell(22, 12, 8, ['#b07020', '#8a5410', '#ffd070']); shell(42, 12, 8, ['#b07020', '#8a5410', '#ffd070']); break;
    case 'plasma': orb(32, 32, 12); break;
    case 'dplasma': orb(22, 32, 9); orb(42, 32, 9); break;
    case 'ap': shell(32, 13, 2, ['#8a9096', '#4a5056', '#e8eef2'], '#d03020'); break;
    case 'ap2': shell(32, 15, 0, ['#4a5056', '#24282c', '#c8d0d6'], '#ffc020'); x.fillStyle = '#ffc020'; x.fillRect(25, 41, 15, 3); break;
    case 'warhead':
      x.fillStyle = hg(24, 40, '#7a1810', '#5a0c08', '#ff6a4a'); x.fillRect(25, 18, 14, 32);
      x.fillStyle = hg(24, 40, '#6a6e72', '#3a3e42', '#e0e4e8'); x.beginPath(); x.moveTo(25, 19); x.quadraticCurveTo(25, 6, 32, 3); x.quadraticCurveTo(39, 6, 39, 19); x.fill();
      x.fillStyle = '#2a2e32'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(32 + s * 7, 40); x.lineTo(32 + s * 14, 54); x.lineTo(32 + s * 7, 52); x.fill(); }
      x.fillStyle = '#ffb030'; x.beginPath(); x.moveTo(27, 50); x.lineTo(32, 62); x.lineTo(37, 50); x.fill(); break;
    case 'arty':
      x.strokeStyle = '#ff5a3a'; x.lineWidth = 3; x.beginPath(); x.arc(32, 36, 18, 0, 7); x.stroke();
      x.beginPath(); for (const [a, b, c2, d] of [[32, 12, 32, 22], [32, 50, 32, 60], [8, 36, 18, 36], [46, 36, 56, 36]]) { x.moveTo(a, b); x.lineTo(c2, d); } x.stroke();
      shell(32, 10, 18, ['#4a5a30', '#2a3418', '#a0b070']); break;
    case 'mine5': mine(22, '#c8b030'); break;
    case 'mine9': mine(26, '#ff7a20'); break;
    case 'tnt70': tnt(2, '70'); break;
    case 'tnt100': tnt(3, '100'); break;
    case 'tnt160': tnt(4, '160'); break;
    case 'air':
      x.fillStyle = hg(14, 50, '#8a949c', '#4a545c', '#dfe6ea');
      x.beginPath(); x.moveTo(32, 4); x.lineTo(36, 22); x.lineTo(60, 34); x.lineTo(60, 39); x.lineTo(36, 34); x.lineTo(35, 50); x.lineTo(44, 57); x.lineTo(44, 60); x.lineTo(32, 56); x.lineTo(20, 60); x.lineTo(20, 57); x.lineTo(29, 50); x.lineTo(28, 34); x.lineTo(4, 39); x.lineTo(4, 34); x.lineTo(28, 22); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 1.5; x.stroke(); break;
    case 'repair':
      x.save(); x.translate(32, 32); x.rotate(-Math.PI / 4);
      x.fillStyle = hg(-6, 6, '#7a8288', '#50585e', '#e8eef2'); x.fillRect(-5, -8, 10, 34);
      x.beginPath(); x.arc(0, -16, 13, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.fillRect(-5, -32, 10, 16); x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#d06a20'; x.fillRect(-6, 10, 12, 18); x.restore(); break;
    case 'speed':
      x.fillStyle = lg(4, 60, '#fff2a0', '#ff9a10');
      x.beginPath(); x.moveTo(38, 3); x.lineTo(14, 36); x.lineTo(30, 36); x.lineTo(24, 61); x.lineTo(50, 26); x.lineTo(34, 26); x.closePath(); x.fill();
      x.strokeStyle = '#8a4a00'; x.lineWidth = 2; x.stroke(); break;
    case 'freeze':
      x.strokeStyle = '#bff0ff'; x.lineWidth = 4;
      for (let i = 0; i < 3; i++) { x.save(); x.translate(32, 32); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, -25); x.lineTo(0, 25); for (const s of [-1, 1]) { x.moveTo(0, s * 14); x.lineTo(-7, s * 21); x.moveTo(0, s * 14); x.lineTo(7, s * 21); } x.stroke(); x.restore(); }
      x.fillStyle = '#5ac8ff'; x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill(); break;
    case 'coin': {
      const g = x.createRadialGradient(24, 22, 2, 32, 32, 26); g.addColorStop(0, '#fff2b0'); g.addColorStop(0.5, '#f2c030'); g.addColorStop(1, '#9a6a08');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 25, 0, 7); x.fill(); x.strokeStyle = '#7a5004'; x.lineWidth = 2.5; x.beginPath(); x.arc(32, 32, 18, 0, 7); x.stroke();
      x.fillStyle = '#7a5004'; star(32, 33, 11, 4.8); x.fill(); break; }
    case 'tankE': case 'tankA': case 'life': {
      const [c1, c2] = { tankE: ['#ff7a5a', '#a0200c'], tankA: ['#a8f07a', '#2a8a20'], life: ['#ffd870', '#b07010'] }[k];
      x.fillStyle = '#1a1a1a'; x.fillRect(12, 12, 11, 44); x.fillRect(41, 12, 11, 44);
      x.fillStyle = '#555'; for (let i = 0; i < 7; i++) { x.fillRect(13, 14 + i * 6, 9, 3); x.fillRect(42, 14 + i * 6, 9, 3); }
      x.fillStyle = lg(16, 54, c1, c2); x.fillRect(19, 18, 26, 34);
      x.fillStyle = lg(22, 46, c1, c2); x.beginPath(); x.arc(32, 36, 10, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2; x.stroke();
      x.fillStyle = c2; x.fillRect(29, 4, 6, 26); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(30, 5, 2, 22); break; }
    case 'armT': case 'armP': case 'shieldI': {
      const [c1, c2] = { armT: ['#c8ced2', '#5a6066'], armP: ['#ffe27a', '#b07010'], shieldI: ['#9ae8ff', '#1a70d0'] }[k];
      x.fillStyle = lg(6, 60, c1, c2); x.beginPath(); x.moveTo(32, 5); x.lineTo(56, 13); x.quadraticCurveTo(56, 46, 32, 60); x.quadraticCurveTo(8, 46, 8, 13); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2.5; x.stroke(); x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 13); x.lineTo(48, 18); x.quadraticCurveTo(48, 42, 32, 52); x.stroke();
      if (k === 'armP') { x.fillStyle = '#7a4a00'; star(32, 32, 11, 5); x.fill(); } break; }
    case 'radar':
      x.strokeStyle = '#3ee8ff'; x.lineWidth = 2; for (const r of [10, 18, 26]) { x.beginPath(); x.arc(32, 32, r, 0, 7); x.stroke(); }
      { const g = x.createConicGradient ? x.createConicGradient(-Math.PI / 2, 32, 32) : null; if (g) { g.addColorStop(0, 'rgba(62,232,255,0.7)'); g.addColorStop(0.2, 'rgba(62,232,255,0)'); g.addColorStop(1, 'rgba(62,232,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 27, 0, 7); x.fill(); } }
      x.fillStyle = '#ff4a6a'; x.beginPath(); x.arc(42, 22, 3.5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 3, 0, 7); x.fill(); break;
    case 'thermal': {
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 26); g.addColorStop(0, '#fff6a0'); g.addColorStop(0.35, '#ff8a20'); g.addColorStop(0.7, '#c01a6a'); g.addColorStop(1, 'rgba(60,20,140,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(32, 32, 28, 18, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(32, 32, 26, 15, 0, 0, 7); x.stroke(); break; }
    case 'research':
      x.fillStyle = lg(20, 60, '#c06aff', '#5a1a9a'); x.beginPath(); x.moveTo(26, 6); x.lineTo(38, 6); x.lineTo(38, 24); x.lineTo(54, 54); x.quadraticCurveTo(56, 60, 50, 60); x.lineTo(14, 60); x.quadraticCurveTo(8, 60, 10, 54); x.lineTo(26, 24); x.closePath(); x.fill();
      x.fillStyle = 'rgba(120,255,240,0.85)'; x.beginPath(); x.moveTo(19, 42); x.lineTo(45, 42); x.lineTo(52, 56); x.lineTo(12, 56); x.closePath(); x.fill();
      x.fillStyle = '#fff'; for (const [a, b2, r] of [[28, 50, 2.5], [36, 47, 1.8], [32, 36, 1.5]]) { x.beginPath(); x.arc(a, b2, r, 0, 7); x.fill(); }
      x.strokeStyle = '#e8d0ff'; x.lineWidth = 2; x.strokeRect(24, 4, 16, 4); break;
    case 'star': x.fillStyle = lg(6, 58, '#fff0a0', '#e88a10'); star(32, 34, 28, 12); x.fill(); x.strokeStyle = '#8a4a00'; x.lineWidth = 2.5; x.stroke(); break;
  }
  return VICON[k] = c;
}
const PANEL_CACHE = new Map();
function hPanel(x, y, w, h, acc = '#3ee8ff') {
  const key = w + '|' + h + '|' + acc + '|' + DPR, M = 12;
  let c = PANEL_CACHE.get(key);
  if (!c) {
    if (PANEL_CACHE.size > 80) PANEL_CACHE.clear();
    c = mkCanvas(Math.ceil((w + M * 2) * DPR), Math.ceil((h + M * 2) * DPR));
    const old = ctx; ctx = c.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, M * DPR, M * DPR);
    hPanelRaw(0, 0, w, h, acc); ctx = old; PANEL_CACHE.set(key, c);
  }
  ctx.drawImage(c, x - M, y - M, w + M * 2, h + M * 2);
}
function hPanelRaw(x, y, w, h, acc) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  chamfer(x, y, w, h, 9);
  const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(46,50,52,0.94)'); gr.addColorStop(0.5, 'rgba(26,28,30,0.94)'); gr.addColorStop(1, 'rgba(14,15,16,0.95)');
  ctx.fillStyle = gr; ctx.fill(); ctx.restore();
  chamfer(x + 0.5, y + 0.5, w - 1, h - 1, 9); ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1; ctx.stroke();
  chamfer(x + 2.5, y + 2.5, w - 5, h - 5, 7.5); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
  ctx.fillStyle = acc; ctx.fillRect(x + 12, y, Math.min(46, w * 0.35), 2.5);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 10, y + 3, w - 20, 1);
  for (const [a, b] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) {
    const r = ctx.createRadialGradient(a - 0.6, b - 0.6, 0.2, a, b, 2); r.addColorStop(0, '#9aa0a4'); r.addColorStop(1, '#2a2c2e'); ctx.fillStyle = r; ctx.beginPath(); ctx.arc(a, b, 1.8, 0, 7); ctx.fill();
  }
}
function vi(k, x, y, s) { ctx.imageSmoothingEnabled = true; ctx.drawImage(vIcon(k), x, y, s, s); }
function tankBadge(x, y, s, col, key) {
  ctx.imageSmoothingEnabled = true;
  const r = ctx.createRadialGradient(x + s / 2, y + s / 2, 1, x + s / 2, y + s / 2, s / 2); r.addColorStop(0, col + '66'); r.addColorStop(1, col + '00');
  ctx.fillStyle = r; ctx.fillRect(x, y, s, s);
  const im = IMG[key] || IMG.hd_tank; if (im) ctx.drawImage(im, x, y, s, s);
}
function bar(x, y, w, h, frac, c1, c2, segs) {
  chamfer(x, y, w, h, 3); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();
  if (frac > 0) {
    ctx.save(); chamfer(x, y, w, h, 3); ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(x, y, w * Math.min(1, frac), h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y + 1, w * Math.min(1, frac), Math.max(1, h * 0.28));
    ctx.restore();
  }
  if (segs > 1 && segs < 40) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; for (let i = 1; i < segs; i++) ctx.fillRect(Math.round(x + w * i / segs) - 1, y, 2, h); }
  chamfer(x + 0.5, y + 0.5, w - 1, h - 1, 3); ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
}
function keyCap(s, x, y) {
  ctx.font = '700 10px "Chakra Petch",sans-serif'; const w = Math.max(15, ctx.measureText(s).width + 8);
  chamfer(x - w, y - 7, w, 14, 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(62,232,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#9ff4ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x - w / 2, y + 0.5);
}
function hudTop(g, p, VW) {
  // --- trên trái: chân dung + giáp + khiên + mạng ---
  hPanel(10, 10, 300, 74);
  const bx = 18, by = 18;
  ctx.save(); ctx.beginPath(); ctx.arc(bx + 29, by + 29, 28, 0, 7);
  const rg = ctx.createRadialGradient(bx + 29, by + 22, 4, bx + 29, by + 29, 30); rg.addColorStop(0, '#3a4a2a'); rg.addColorStop(1, '#0e120a'); ctx.fillStyle = rg; ctx.fill(); ctx.clip();
  ctx.imageSmoothingEnabled = true; if (IMG.hd_t_player) ctx.drawImage(IMG.hd_t_player, bx + 1, by + 1, 56, 56); ctx.restore();
  ctx.strokeStyle = '#3ee8ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bx + 29, by + 29, 28, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx + 29, by + 29, 30.5, 0, 7); ctx.stroke();
  const hp = p ? Math.max(0, p.hp) : 0, mh = p ? p.maxhp : 1, fr = hp / mh;
  const X = 96, W2 = 200;
  txt('GIÁP', X, 23, 11, '#c9b48a', 'left', true);
  txt(`${Math.ceil(hp)}/${mh}`, X + W2, 23, 13, fr > 0.3 ? '#fff' : '#ff7a5a', 'right');
  const low = fr <= 0.3, pulse = low ? 0.75 + 0.25 * Math.sin(g.time * 9) : 1;
  ctx.globalAlpha = pulse; bar(X, 31, W2, 14, fr, low ? '#ff8a5a' : '#ffe070', low ? '#b01808' : '#d07a08', mh); ctx.globalAlpha = 1;
  if (p && p.maxShield > 0) bar(X, 48, W2, 6, p.shield / p.maxShield, '#8ad8ff', '#1a70d0', p.maxShield);
  const ly = 66; ctx.imageSmoothingEnabled = true;
  const n = Math.min(g.lives, 6);
  for (let i = 0; i < n; i++) vi('life', X - 2 + i * 20, ly - 9, 18);
  txt(`×${g.lives}`, X + 6 + n * 20, ly, 13, '#e8e0c8');
  txt('MẠNG', X + W2, ly, 10, '#8a8270', 'right', false);
  // --- trên phải: tiền, sao, địch, quân ta ---
  const el = enemiesLeft(), al = alliesLeft(), PW = 196, px = VW - PW - 10;
  hPanel(px, 10, PW, 74, '#f2c030');
  const cells = [[() => vi('coin', px + 12, 18, 24), save.coins, '#ffd860'], [() => vi('star', px + 106, 17, 26), save.stars, '#ffe890'],
    [() => vi('tankE', px + 12, 49, 26), el, '#ff8a6a'], [() => vi('tankA', px + 106, 49, 26), al, '#9ae07a']];
  cells.forEach(([draw, v, col], i) => { draw(); txt(String(v), px + (i % 2 ? 188 : 94), i < 2 ? 30 : 62, 17, col, 'right'); });
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(px + 98, 18, 1, 58); ctx.fillRect(px + 10, 46, PW - 20, 1);
}
function hudWeapons(VH) {
  const rowH = 34, PW = 132; let y = 94;
  const ammoList = AMMO.filter(a => save.ammo[a.id] > 0 || a.id === save.selAmmo);
  const spList = SPEC.filter(s => save.sp[s.id] > 0 || s.id === save.selSp);
  const totalH = (ammoList.length + spList.length) * rowH + 54;
  hPanel(10, y, PW, totalH);
  const head = (t, k, yy) => { txt(t, 20, yy, 10, '#c9b48a', 'left', true); keyCap(k, PW + 2, yy); };
  head('ĐẠN', 'Q/E', y + 13); y += 24;
  const row = (id, n, sel, acc, ry) => {
    if (sel) {
      const g = ctx.createLinearGradient(14, 0, PW + 6, 0); g.addColorStop(0, acc + '55'); g.addColorStop(1, acc + '08');
      ctx.fillStyle = g; ctx.fillRect(14, ry, PW - 8, rowH - 3); ctx.fillStyle = acc; ctx.fillRect(14, ry, 3, rowH - 3);
    }
    ctx.globalAlpha = n > 0 ? 1 : 0.4; vi(id, 22, ry + 2, 28); ctx.globalAlpha = 1;
    txt(String(n), PW + 2, ry + rowH / 2 - 1, 16, n > 0 ? (sel ? '#fff' : '#d8d0bc') : '#f66', 'right');
  };
  for (const a of ammoList) { row(a.id, save.ammo[a.id], a.id === save.selAmmo, '#c34bff', y); y += rowH; }
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(18, y + 3, PW - 16, 1); y += 6;
  head('ĐẶC BIỆT', '1–7·K', y + 9); y += 20;
  for (const s of spList) { row(s.id, save.sp[s.id], s.id === save.selSp, '#5ab8ff', y); y += rowH; }
  // vật phẩm dùng nhanh
  const items = [['repair', 'R'], ['speed', 'T'], ['freeze', 'G']];
  let ix = 10; const iy = VH - 58;
  for (const [id, key] of items) {
    const n = save.it[id]; hPanel(ix, iy, 84, 48, n > 0 ? '#c34bff' : '#555');
    ctx.globalAlpha = n > 0 ? 1 : 0.35; vi(id, ix + 10, iy + 9, 30); ctx.globalAlpha = 1;
    txt(String(n), ix + 58, iy + 27, 18, n > 0 ? '#fff' : '#888', 'center'); keyCap(key, ix + 80, iy + 12);
    ix += 92;
  }
}

// ================== HUD ==================
function chamfer(x, y, w, h, c) {
  ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.lineTo(x, y + c); ctx.closePath();
}
function panel(x, y, w, h) {
  const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(36,29,21,0.9)'); gr.addColorStop(1, 'rgba(12,10,8,0.9)');
  chamfer(x, y, w, h, 7); ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,40,0.45)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,190,110,0.12)'; ctx.fillRect(x + 7, y + 1, w - 14, 1);
  ctx.fillStyle = 'rgba(255,160,60,0.5)'; for (const [a, b] of [[x + 4, y + h / 2], [x + w - 4, y + h / 2]]) if (h > 40) ctx.fillRect(a - 1, b - 1, 2, 2);
}
function txt(s, x, y, size, col = '#eee', align = 'left', bold = true) {
  ctx.font = `${bold ? '700 ' : '500 '}${size}px "Chakra Petch", "Segoe UI", Tahoma, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function icon(i, x, y, s) { spr('icons', i, x, y, s, s, 19, 19); }
function drawHUD() {
  const g = G, p = g.player;
  const sc = clamp(Math.min(W / 1280, H / 720), 0.75, 1.5);
  ctx.save(); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = false;
  const VW = W / sc, VH = H / sc;
  hudTop(g, p, VW);
  hudWeapons(VH);
  // mục tiêu
  const o = g.obj;
  const ot = g.objDone ? 'Mục tiêu đã xong — hãy tới điểm kết thúc' : o.text;
  const avail = VW - 2 * 330; let fs = 15;
  ctx.font = `700 ${fs}px "Chakra Petch", "Segoe UI", sans-serif`;
  while (fs > 11 && ctx.measureText(ot).width + 34 > avail) { fs--; ctx.font = `700 ${fs}px "Chakra Petch", "Segoe UI", sans-serif`; }
  const tw = Math.min(avail, ctx.measureText(ot).width + 34);
  hPanel(VW / 2 - tw / 2, 10, tw, o.timer ? 56 : 34, '#f0e8c0');
  ctx.save(); ctx.beginPath(); ctx.rect(VW / 2 - tw / 2 + 6, 10, tw - 12, 60); ctx.clip();
  txt(ot, VW / 2, 27, fs, '#f0e8c0', 'center'); ctx.restore();
  if (o.timer) txt(`${o.timerMode === 'win' ? 'Trụ thêm' : 'Còn lại'} ${fmtTime(o.timer - g.time)}`, VW / 2, 50, 15, o.timerMode === 'win' ? '#8ad86a' : '#ff8a6a', 'center');
  // bản đồ radar (chỉ khi đã mua Radar)
  if (g.showMap && save.radar) {
    const ms = Math.min(180 / g.w, 150 / g.h, 6), mw = g.w * ms, mh2 = g.h * ms, mx = VW - mw - 14, my = VH - mh2 - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(mx - 4, my - 4, mw + 8, mh2 + 8);
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.85; ctx.drawImage(g.mmBase, mx, my, mw, mh2); ctx.globalAlpha = 1;
    for (let yy = 0; yy < g.h; yy++) for (let xx = 0; xx < g.w; xx++) {
      const c = g.cells[yy * g.w + xx]; if (!c.w) continue;
      ctx.fillStyle = c.w.hp === Infinity ? (c.w.t === 'spike' ? '#888' : '#5a7a9a') : c.w.t === 'stone' ? '#a0602c' : '#b0a878';
      ctx.fillRect(mx + xx * ms, my + yy * ms, ms, ms);
    }
    for (const b of g.blds) if (b.alive) { ctx.fillStyle = b.fac === 0 ? '#7fff4a' : '#ff4a3a'; ctx.fillRect(mx + b.tx * ms, my + b.ty * ms, ms, ms); }
    for (const f of g.flags) if (f.active) { ctx.fillStyle = { yellow: '#ff0', blue: '#4af', red: '#f33' }[f.col]; ctx.fillRect(mx + (f.x - 0.5) * ms - 1, my + (f.y - 0.5) * ms - 1, ms + 2, ms + 2); }
    if (save.thermal) {
      for (const b of g.bonuses) { ctx.fillStyle = '#ffe070'; ctx.fillRect(mx + b.x * ms - 1.5, my + b.y * ms - 1.5, 3, 3); }
      for (const m of g.mines) if (m.fac === 1 && g.player && Math.hypot(m.x - g.player.x, m.y - g.player.y) < 2 + save.thermal * 3) { ctx.fillStyle = '#f0f'; ctx.fillRect(mx + m.x * ms - 1, my + m.y * ms - 1, 2, 2); }
    }
    for (const t of g.tanks) if (t.alive && (t.fac === 0 || save.thermal)) { ctx.fillStyle = t.isPlayer ? '#fff' : t.fac === 0 ? '#5f5' : '#f55'; const r = t.isPlayer ? 3 : 2; ctx.fillRect(mx + t.x * ms - r, my + t.y * ms - r, r * 2, r * 2); }
    const S = g.S; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + (g.camX - W / S / 2) * ms, my + (g.camY - H / S / 2) * ms, W / S * ms, H / S * ms);
    if (!save.thermal) txt('Mua Ảnh nhiệt để thấy địch', mx + mw / 2, my - 12, 10, '#aaa', 'center', false);
  }
  g.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life * 3, (t.max - t.life) * 6);
    txt(t.text, VW / 2, 92 + i * 28, 19, t.cls === 'warn' ? '#ff9a6a' : t.cls === 'good' ? '#a8f080' : '#fff', 'center');
  });
  ctx.globalAlpha = 1;
  if (g.atHangar && !g.ended) txt('Nhấn B để vào xưởng: mua đồ, sửa xe', VW / 2, VH - 30, 16, '#a8f080', 'center');
  if (p && !p.alive && !g.ended) txt(`Xuất kích lại sau ${g.respawnT.toFixed(1)}s...`, VW / 2, VH / 2 - 40, 24, '#fff', 'center');
  if (g.ended) {
    ctx.globalAlpha = Math.min(1, g.endT * 2);
    txt(g.result ? 'NHIỆM VỤ HOÀN THÀNH!' : 'NHIỆM VỤ THẤT BẠI', VW / 2, VH / 2 - 20, 46, g.result ? '#ffe060' : '#ff5a4a', 'center');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ================== GIAO DIỆN (MENU) ==================
let state = 'menu';
function showScreen(id) {
  $('embers').style.display = '';
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === id));
}
function hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); $('embers').style.display = 'none'; }
function startDemo() { newGame(16, true); G.showMap = false; }
function goMenu() {
  state = 'menu'; MUSIC.stop();
  startDemo();
  $('contBtn').textContent = save.unlocked > 1 ? `Tiếp tục (Màn ${Math.min(save.unlocked, MAPS.length)})` : 'Bắt đầu chơi';
  $('menuCoins').innerHTML = ''; { const im = new Image(); im.src = vIcon('coin').toDataURL(); const st = new Image(); st.src = vIcon('star').toDataURL(); $('menuCoins').append(im, `${save.coins} xu  ·  ${save.stars}`, st); }
  $('soundBtn').textContent = 'Âm thanh: ' + (save.sound ? 'BẬT' : 'TẮT');
  $('hdBtn').textContent = 'Đồ họa: ' + (hdOn() ? 'HD' : 'Pixel gốc');
  showDiff(); showQ();
  { const B = endlessBest(); $('endlessBtn').textContent = 'Chế độ vô hạn' + (B.wave ? ` · kỷ lục đợt ${B.wave}` : ''); }
  showScreen('menu');
}
// ảnh thu nhỏ bản đồ từ ô nền gốc
const THUMB = {};
function mapThumb(i, px = 4) {
  const key = i + ':' + px; if (THUMB[key]) return THUMB[key];
  const m = decodeMap(i), c = mkCanvas(m.w * px, m.h * px), x2 = c.getContext('2d');
  x2.imageSmoothingEnabled = true;
  const BASE = [0, 55, 33, 23];
  for (let k = 0; k < m.codes.length; k++) {
    const code = m.codes[k], tx = k % m.w, ty = (k / m.w) | 0;
    let f = code >= 1 && code <= 90 ? code - 1 : code >= 250 ? code - 150 : -1;
    if (f < 0) { const inr = (a, b) => code >= a && code <= b; f = (inr(170, 190) || inr(201, 209) || [105, 106, 107, 120, 121, 122].includes(code)) ? 33 : (inr(210, 230) || inr(241, 249) || [110, 111, 112, 125, 126, 127].includes(code)) ? 55 : 0; }
    x2.drawImage(IMG.ground, f * 20, 0, 20, 20, tx * px, ty * px, px, px);
    const base = code >= 130 && code <= 150 ? 130 : code >= 170 && code <= 190 ? 170 : code >= 210 && code <= 230 ? 210 : -1;
    let col = null;
    if (base >= 0) { const q = code - base; col = q <= 7 ? '#b0602a' : q <= 10 ? '#cbb07a' : q <= 12 ? '#5d6f86' : q <= 15 ? '#2f5a24' : q <= 18 ? '#777' : null; }
    if ([101, 106, 111].includes(code)) col = '#ff3a1a'; if ([100, 105, 110].includes(code)) col = '#7aff3a';
    if ([115, 120, 125].includes(code)) col = '#ffe030'; if ([116, 121, 126].includes(code)) col = '#40a0ff'; if ([117, 122, 127].includes(code)) col = '#ff3030';
    if (code >= 91 && code <= 94) col = code % 2 ? '#7aff3a' : '#ff6a1a';
    if (col) { x2.fillStyle = col; x2.fillRect(tx * px, ty * px, px, px); }
  }
  THUMB[key] = c; return c;
}
function openLevels() {
  state = 'levels';
  const grid = $('levelGrid'); grid.innerHTML = '';
  for (let i = 0; i < MAPS.length; i++) {
    const b = document.createElement('button');
    const locked = i + 1 > save.unlocked;
    b.className = 'lvl' + (save.done[i] ? ' done' : '') + (locked ? ' locked' : '');
    const t = mapThumb(i, 3), cv2 = document.createElement('canvas');
    cv2.width = 118; cv2.height = 70; const x2 = cv2.getContext('2d'); x2.fillStyle = '#000'; x2.fillRect(0, 0, 118, 70);
    const sc = Math.max(118 / t.width, 70 / t.height); x2.drawImage(t, (118 - t.width * sc) / 2, (70 - t.height * sc) / 2, t.width * sc, t.height * sc);
    b.appendChild(cv2);
    const d = document.createElement('div'); d.className = 't'; d.innerHTML = '<b></b><span></span>';
    d.querySelector('b').textContent = i + 1; d.querySelector('span').textContent = locked ? 'Chưa mở khóa' : MAPS[i].n;
    b.appendChild(d);
    if (!locked) b.onclick = () => { SFX.play('click'); openBrief(i); }; else b.disabled = true;
    grid.appendChild(b);
  }
  showScreen('levels');
}
function unitIcon(sheet, ring, boss, hk) {
  const c = mkCanvas(40, 40), x2 = c.getContext('2d'); x2.imageSmoothingEnabled = false;
  if (hk && hdOn() && IMG['hd_t_' + hk]) { x2.globalAlpha = 0.85; x2.drawImage(IMG.rings, ring * 28, 0, 28, 28, 2, 2, 36, 36); x2.globalAlpha = 1; x2.imageSmoothingEnabled = true; x2.drawImage(IMG['hd_t_' + hk], 0, 0, 40, 40); return c; }
  x2.globalAlpha = 0.85; x2.drawImage(IMG.rings, ring * 28, 0, 28, 28, 2, 2, 36, 36); x2.globalAlpha = 1;
  if (sheet === 'turret') x2.drawImage(IMG.turret, 4 * 22, 0, 22, 26, 9, 5, 22, 26);
  else { if (boss) x2.filter = 'sepia(1) saturate(4) hue-rotate(-40deg)'; x2.drawImage(IMG[sheet], 2 * 24, 0, 24, 24, 4, 4, 32, 32); }
  return c;
}
let briefLvl = 0;
function openBrief(i) {
  briefLvl = i; state = 'brief';
  newGame(i, false); // tải trước để lấy mục tiêu
  const g = G;
  $('briefTitle').textContent = `Màn ${i + 1}: ${MAPS[i].n}`;
  $('briefText').textContent = MAPS[i].b.replace(/\n{3,}/g, '\n\n').trim() || 'Không có lời giới thiệu.';
  $('briefObj').textContent = g.obj.text;
  const cnt = {};
  g.enemyQ.forEach(t => { const k = t === 7 ? 'boss' : KINDS[TANK_PRM[t][0][0]]; cnt[k] = (cnt[k] || 0) + 1; });
  const tur = g.tanks.filter(t => t.fac === 1 && t.kind === 'turret').length; if (tur) cnt.turret = tur;
  const U = $('briefEnemy'); U.innerHTML = '';
  const NAMES = { light: 'Tăng nhẹ', kamikaze: 'Cảm tử', heavy: 'Tăng nặng', siege: 'Pháo công thành', boss: 'Xe tăng trùm', turret: 'Tháp pháo' };
  for (const k of ['light', 'kamikaze', 'heavy', 'siege', 'boss', 'turret']) if (cnt[k]) {
    const d = document.createElement('div'); d.className = 'unit';
    d.appendChild(unitIcon(k === 'boss' ? 'tank_heavy' : k === 'turret' ? 'turret' : SHEET[k], 1, k === 'boss', k));
    const s2 = document.createElement('div'); s2.innerHTML = '<span></span><small></small>'; s2.firstChild.textContent = '×' + cnt[k]; s2.lastChild.textContent = NAMES[k];
    d.appendChild(s2); U.appendChild(d);
  }
  if (!U.children.length) U.innerHTML = '<span class="meta">Không có xe tăng địch</span>';
  $('briefAlly').textContent = g.allyQ.length ? `Đồng minh hỗ trợ: ${g.allyQ.length} xe` : 'Bạn chiến đấu một mình';
  $('briefDiff').textContent = 'Mức màn ' + '●'.repeat(g.diff + 1) + '○'.repeat(4 - g.diff) + ` · ${g.w}×${g.h} · Độ khó: ${PD().name}`;
  const t = mapThumb(i, 6), bm = $('briefMap'), sc = Math.min(220 / t.width, 260 / t.height);
  bm.width = Math.round(t.width * sc); bm.height = Math.round(t.height * sc);
  const bx = bm.getContext('2d'); bx.imageSmoothingEnabled = false; bx.drawImage(t, 0, 0, bm.width, bm.height);
  showScreen('brief');
}
function startLevel() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (save.ammo.light < 30) { save.ammo.light = 30; }
  fullTopUp(); persist();
  newGame(briefLvl, false);
  state = 'play'; hideScreens();
  MUSIC.play('start');
}
function openPause() { if (state !== 'play' || G.ended) return; state = 'pause'; $('pSkip').style.display = G.endless ? 'none' : ''; showScreen('pause'); }
function resume() { state = 'play'; hideScreens(); }
let shopReturn = 'menu';
function openShop(from) {
  shopReturn = from; state = 'shop';
  renderShop(); showScreen('shop');
}
function closeShop() {
  persist();
  if (shopReturn === 'play') { state = 'play'; hideScreens(); }
  else if (shopReturn === 'end') { showScreen('end'); state = 'end'; updateEndCoins(); }
  else goMenu();
}
function renderShop() {
  $('shopCoins').textContent = save.coins; $('shopStars').textContent = save.stars;
  const L = $('shopList'); L.innerHTML = '';
  const head = t => { const h = document.createElement('h3'); const sp = document.createElement('span'); sp.textContent = t; h.appendChild(sp); L.appendChild(h); };
  const row = (ic, name, desc, have, price, cur, lock, onbuy, label = 'Mua') => {
    const d = document.createElement('div'); d.className = 'srow';
    d.innerHTML = `<canvas width="38" height="38"></canvas><div class="sinfo"><b></b><small></small></div><div class="shave"></div>`;
    d.querySelector('b').textContent = name; d.querySelector('small').textContent = desc; d.querySelector('.shave').textContent = have;
    const c2 = d.querySelector('canvas').getContext('2d'); c2.imageSmoothingEnabled = false;
    if (typeof ic === 'string') { c2.imageSmoothingEnabled = true; c2.drawImage(vIcon(ic), 3, 3, 32, 32); }
    else if (typeof ic === 'number') c2.drawImage(IMG.icons, ic * 19, 0, 19, 19, 0, 0, 38, 38); else if (ic) c2.drawImage(IMG.powerups, ic[1] * 20, 0, 20, 20, 0, 0, 38, 38);
    const b = document.createElement('button');
    const wallet = cur === 'sao' ? 'stars' : 'coins';
    if (lock) { b.textContent = lock; b.disabled = true; b.className = 'lock'; }
    else if (price == null) { b.textContent = 'Đã tối đa'; b.disabled = true; }
    else {
      b.textContent = `${label} · ${price} ${cur === 'sao' ? '★' : 'xu'}`; b.disabled = save[wallet] < price;
      b.onclick = () => { if (save[wallet] < price) return; save[wallet] -= price; onbuy(); SFX.play('coin'); persist(); syncPlayer(); renderShop(); };
    }
    d.appendChild(b); L.appendChild(d); return d;
  };
  const inMission = shopReturn === 'play' && G && G.player && G.player.alive;
  if (inMission) {
    head('Xưởng sửa chữa');
    const p = G.player, lost = Math.ceil(p.maxhp - p.hp), sLost = p.maxShield - Math.floor(p.shield);
    const price = Math.max(lost * (save.rs.armor >= 3 ? 3 : 6), sLost > 0 ? 5 : 0);
    row('repair', 'Sửa xe & nạp khiên', 'Rẻ hơn bộ sửa chữa, hồi đầy máu và khiên', `${Math.ceil(p.hp)}/${p.maxhp}`, lost > 0 || sLost > 0 ? price : null, 'xu', '', () => { p.hp = p.maxhp; p.shield = p.maxShield; }, 'Sửa');
  }
  head('Đạn chính (giá cho 10 viên)');
  for (const a of AMMO) {
    const mx = ammoMax(a), lock = save.rs.bullet < a.rs ? `Cần nghiên cứu Đạn cấp ${a.rs}` : '';
    const d = row(a.id, a.name, AMMO_DESC[a.id], `${save.ammo[a.id]}/${mx}`, save.ammo[a.id] >= mx ? null : a.price, 'xu', lock, () => save.ammo[a.id] = Math.min(mx, save.ammo[a.id] + 10), 'Mua 10');
    // mua nhanh 100 viên (giá ×10)
    if (!lock && save.ammo[a.id] < mx) {
      const n = Math.min(100, mx - save.ammo[a.id]), pr = Math.ceil(n / 10) * a.price, b2 = document.createElement('button');
      b2.className = 'sec bulk'; b2.textContent = `+${n} · ${pr} xu`; b2.disabled = save.coins < pr;
      b2.onclick = () => { if (save.coins < pr) return; save.coins -= pr; save.ammo[a.id] = Math.min(mx, save.ammo[a.id] + n); SFX.play('coin'); persist(); syncPlayer(); renderShop(); };
      d.insertBefore(b2, d.lastChild);
    }
  }
  head('Vũ khí phụ');
  for (const s of SPEC) {
    const rn = RESEARCH.find(r => r.id === s.rk).name;
    const lock = save.rs[s.rk] < s.rl ? `Cần nghiên cứu ${rn} cấp ${s.rl}` : s.radar && !save.radar ? 'Cần mua Radar' : '';
    row(s.id, s.name, s.desc, `Có: ${save.sp[s.id]}`, s.price, 'xu', lock, () => save.sp[s.id]++);
  }
  head('Vật phẩm');
  row('repair', 'Bộ sửa chữa', 'Hồi đầy máu ngay trên chiến trường (phím R)', `Có: ${save.it.repair}`, repairKitPrice(), 'xu', '', () => save.it.repair++);
  row('speed', 'Tăng tốc', 'Xe chạy & nạp đạn nhanh hơn ~10 giây (phím T)', `Có: ${save.it.speed}`, 35, 'xu', '', () => save.it.speed++);
  row('freeze', 'Đóng băng', 'Dừng xe, tháp pháo địch ~8 giây (phím G); trùm không bị ảnh hưởng', `Có: ${save.it.freeze}`, 120, 'xu', '', () => save.it.freeze++);
  row('life', 'Mạng dự phòng', 'Mỗi màn có sẵn 3 mạng; mạng mua thêm chỉ mất khi dùng đến', `Có: ${save.it.life}`, 170, 'xu', '', () => save.it.life++);
  head('Giáp & thiết bị');
  row('armT', 'Giáp tạm thời', '+1 máu; mất 1 điểm mỗi lần xe bị hạ', `${save.armTemp}/${tempMax()}`, save.armTemp >= tempMax() ? null : Math.round((95 + 5 * save.armTemp) * armorDisc()), 'xu', save.rs.armor < 1 ? 'Cần nghiên cứu Giáp cấp 1' : '', () => save.armTemp++);
  row('armP', 'Giáp vĩnh viễn', '+1 máu, giữ nguyên khi xe bị hạ', `${save.armPerm}/${permMax()}`, save.armPerm >= permMax() ? null : Math.round((120 + 5 * save.armPerm) * armorDisc()), 'xu', save.rs.armor < 2 ? 'Cần nghiên cứu Giáp cấp 2' : '', () => save.armPerm++);
  row('shieldI', 'Khiên năng lượng', '+1 máu xanh tự hồi; mất khi xe bị hạ', `${save.shield}/${shieldMax()}`, save.shield >= shieldMax() ? null : Math.round(95 * armorDisc()), 'xu', save.rs.shield < 1 ? 'Cần nghiên cứu Khiên cấp 1' : '', () => save.shield++);
  row('tankA', 'Khung gầm cải tiến', '+9 máu gốc, mang 99 viên mỗi loại đạn, vật phẩm lâu hơn', save.chassis ? 'Đã có' : '', save.chassis ? null : 910, 'xu', '', () => save.chassis = 1);
  row('radar', 'Radar', 'Hiện bản đồ nhỏ (phím Tab); cần để gọi không kích', save.radar ? 'Đã có' : '', save.radar ? null : 210, 'xu', '', () => save.radar = 1);
  row('thermal', 'Ảnh nhiệt', 'Radar hiện địch, vật phẩm, mìn; mỗi cấp thấy mìn xa thêm 1 ô', `${save.thermal}/4`, save.thermal >= 4 ? null : 150, 'xu', save.radar ? '' : 'Cần mua Radar', () => save.thermal++);
  head('Nghiên cứu (trả bằng ngôi sao ★)');
  for (const r of RESEARCH) {
    const lv = save.rs[r.id];
    row('research', `${r.name} — cấp ${lv}/${r.max}`, lv < r.max ? `Cấp ${lv + 1}: ${r.desc(lv)}` : 'Đã nghiên cứu xong', '', lv < r.max ? r.base + 2 * lv : null, 'sao', '', () => save.rs[r.id]++, 'Nghiên cứu');
  }
}
function syncPlayer() {
  if (!G || G.demo || !G.player) return;
  const p = G.player, mh = maxHP();
  if (mh > p.maxhp) p.hp += mh - p.maxhp;
  p.maxhp = mh; p.hp = Math.min(p.hp, mh);
  if (save.shield > p.maxShield) p.shield += save.shield - p.maxShield;
  p.maxShield = save.shield;
}
function showEnd() {
  const g = G;
  state = 'end';
  if (g.endless) {
    const E = g.endless, B = endlessBest();
    $('endTitle').textContent = g.newRecord ? 'KỶ LỤC MỚI!' : 'KẾT THÚC CHẾ ĐỘ VÔ HẠN'; $('endTitle').className = g.newRecord ? 'win' : 'lose';
    $('endBanner').src = ASSETS.menu_final_pict;
    $('endReason').textContent = `Trụ được tới đợt ${E.wave} · Điểm ${E.score} · Hạ ${g.kills} xe · Thời gian ${fmtTime(g.time)}\nKỷ lục: đợt ${B.wave} · ${B.score} điểm · Độ khó: ${PD().name}`;
    $('endNext').style.display = 'none'; $('endFinal').style.display = 'none';
    updateEndCoins(); showScreen('end'); return;
  }
  $('endTitle').textContent = g.result ? 'NHIỆM VỤ HOÀN THÀNH' : 'NHIỆM VỤ THẤT BẠI';
  $('endTitle').className = g.result ? 'win' : 'lose';
  $('endBanner').src = g.result ? ASSETS.menu_pict : ASSETS.menu_final_pict;
  $('endReason').textContent = g.result ? `${g.info.v ? g.info.v + '\n\n' : ''}Thời gian: ${fmtTime(g.time)} · Hạ ${g.kills} mục tiêu` : g.reason;
  $('endNext').style.display = g.result && g.lvl + 1 < MAPS.length ? '' : 'none';
  $('endFinal').style.display = g.result && g.lvl + 1 >= MAPS.length ? '' : 'none';
  updateEndCoins();
  showScreen('end');
}
function updateEndCoins() { $('endCoins').textContent = `Kiếm được ${G.earned} xu${G.starsGot ? ` và ${G.starsGot} ★` : ''} · Đang có: ${save.coins} xu, ${save.stars} ★`; }

function onKey(code) {
  if (state === 'play') {
    const g = G;
    if (code === 'Escape' || code === 'KeyP') return openPause();
    if (g.ended) { if (code === 'Enter' && g.endT > 1.6) showEnd(); return; }
    if (code >= 'Digit1' && code <= 'Digit7') { save.selSp = SPEC[+code[5] - 1].id; SFX.play('click'); toast(SPEC[+code[5] - 1].name + ` (còn ${save.sp[save.selSp]})`, 0.9); }
    if (code === 'KeyQ') cycleAmmo(-1);
    if (code === 'KeyE') cycleAmmo(1);
    if (code === 'KeyR') useItem('repair');
    if (code === 'KeyT') useItem('speed');
    if (code === 'KeyG') useItem('freeze');
    if (code === 'KeyB' && g.atHangar) openShop('play');
    if (code === 'Tab') { if (save.radar) g.showMap = !g.showMap; else toast('Cần mua Radar để xem bản đồ', 1.2, 'warn'); }
    if (code === 'KeyM') toggleSound();
    if (code === 'KeyF') FPSM.show = !FPSM.show;
  } else if (state === 'pause') {
    if (code === 'Escape' || code === 'KeyP') resume();
  } else if (state === 'brief') {
    if (code === 'Enter' || code === 'Space') startLevel();
    if (code === 'Escape') openLevels();
  } else if (state === 'end') {
    if (code === 'Enter') { if (G.endless) startEndless(); else if (G.result && G.lvl + 1 < MAPS.length) openBrief(G.lvl + 1); else if (!G.result) openBrief(G.lvl); }
    if (code === 'Escape') goMenu();
  } else if (state === 'volume' && code === 'Escape') closeVolume();
  else if (state === 'shop' && code === 'Escape') closeShop();
  else if ((state === 'levels' || state === 'help') && code === 'Escape') goMenu();
  else if (state === 'menu' && code === 'Enter') openBrief(Math.min(save.unlocked, MAPS.length) - 1);
}
const QN = { auto: 'Tự động', cao: 'Cao', thap: 'Thấp (mượt)' };
function showQ() { $('qBtn').textContent = 'Chất lượng: ' + QN[save.q || 'auto'] + (save.q === 'auto' && LOWQ ? ' → Thấp' : ''); }
function toggleQ() { save.q = { auto: 'cao', cao: 'thap', thap: 'auto' }[save.q || 'auto']; LOWQ = false; FPSM.slow = 0; persist(); showQ(); resize(); if (G) makeGround(); }
function toggleHD() { save.hd = !hdOn(); persist(); $('hdBtn').textContent = 'Đồ họa: ' + (hdOn() ? 'HD' : 'Pixel gốc'); if (G) { makeGround(); } }
function toggleSound() { save.sound = !save.sound; if (!save.sound) MUSIC.stop(); persist(); $('soundBtn').textContent = 'Âm thanh: ' + (save.sound ? 'BẬT' : 'TẮT'); }

// nút bấm
function bind(id, fn) { $(id).addEventListener('click', () => { SFX.init(); SFX.play('click'); fn(); }); }
bind('contBtn', () => openBrief(Math.min(save.unlocked, MAPS.length) - 1));
bind('levelsBtn', openLevels);
bind('shopBtn', () => openShop('menu'));
bind('helpBtn', () => { state = 'help'; showScreen('help'); });
// ===== Âm lượng =====
let volReturn = 'menu';
const VOLS = [['start', 'Nhạc mở đầu màn'], ['over', 'Nhạc kết thúc (Game Over)'], ['engine', 'Tiếng động cơ xe'], ['sfx', 'Tiếng súng, nổ & hiệu ứng']];
function openVolume(from) {
  volReturn = from; state = 'volume'; SFX.init();
  const L = $('volList'); L.innerHTML = '';
  for (const [k, name] of VOLS) {
    const row = document.createElement('div'); row.className = 'vrow';
    const lb = document.createElement('label'), val = document.createElement('span'), r = document.createElement('input');
    lb.textContent = name; r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round(save.vol[k] * 100); val.textContent = r.value + '%';
    r.oninput = () => { save.vol[k] = r.value / 100; val.textContent = r.value + '%'; if (k === 'sfx') SFX.setSfx(save.vol.sfx); persist(); };
    r.onchange = () => { if (k === 'start' || k === 'over') MUSIC.play(k); else if (k === 'sfx') SFX.play('shot'); else if (k === 'engine') { let n = 0; const iv = setInterval(() => { SFX.engine(++n < 60 ? 0.55 : 0, 1); if (n > 70) clearInterval(iv); }, 16); } };
    const top = document.createElement('div'); top.className = 'vtop'; top.append(lb, val);
    row.append(top, r); L.appendChild(row);
  }
  showScreen('volume');
}
function closeVolume() { MUSIC.stop(); if (volReturn === 'pause') { state = 'pause'; showScreen('pause'); } else goMenu(); }
bind('volBtn', () => openVolume('menu'));
bind('pVol', () => openVolume('pause'));
bind('volDone', closeVolume);
bind('soundBtn', toggleSound);
bind('hdBtn', toggleHD);
bind('qBtn', toggleQ);
function showDiff() { const d = PD(); $('diffBtn').innerHTML = ''; const b = document.createElement('b'); b.textContent = d.name; b.style.color = d.col; $('diffBtn').append('Độ khó: ', b); $('diffDesc').textContent = d.desc; }
bind('diffBtn', () => { save.pdiff = ((save.pdiff ?? 1) + 1) % PDIFF.length; persist(); showDiff(); });
bind('resetBtn', () => { if (confirm('Xóa toàn bộ tiến trình và bắt đầu lại từ đầu?')) { save = defSave(); persist(); goMenu(); } });
bind('levelsBack', goMenu);
bind('helpBack', goMenu);
bind('briefStart', startLevel);
bind('briefBack', openLevels);
bind('pResume', resume);
bind('pRestart', () => G.endless ? startEndless() : openBrief(G.lvl));
bind('pSkip', () => { save.unlocked = Math.max(save.unlocked, Math.min(MAPS.length, G.lvl + 2)); persist(); if (G.lvl + 1 < MAPS.length) openBrief(G.lvl + 1); else goMenu(); });
bind('pMenu', goMenu);
bind('shopBack', closeShop);
bind('endNext', () => openBrief(G.lvl + 1));
bind('endRetry', () => G.endless ? startEndless() : openBrief(G.lvl));
bind('endlessBtn', startEndless);
bind('endShop', () => openShop('end'));
bind('endMenu', goMenu);
bind('endFinal', goMenu);

// ================== VÒNG LẶP ==================
let lastT = performance.now();
// lỗi bất ngờ không được làm đứng game: ghi lại 1 lần và chạy tiếp
const ERRSEEN = new Set();
function reportErr(e) { const k = String(e && e.message || e); if (!ERRSEEN.has(k)) { ERRSEEN.add(k); console.error('[Tankzors]', e); } }
function frame(now) {
  const rawDt = (now - lastT) / 1000;
  let dt = Math.min(0.05, rawDt); lastT = now;
  // đo FPS; chế độ 'auto' tự chuyển chất lượng thấp nếu dưới ~45 FPS liên tục 4 giây trong trận
  FPSM.t += rawDt; FPSM.n++; FPSM.worst = Math.max(FPSM.worst || 0, rawDt);
  if (FPSM.t >= 1) {
    FPSM.fps = FPSM.n / FPSM.t; FPSM.t = 0; FPSM.n = 0; FPSM.lastWorst = Math.round((FPSM.worst || 0) * 1000); FPSM.worst = 0;
    if (state === 'play' && save.q === 'auto' && !LOWQ) {
      FPSM.slow = FPSM.fps < 45 ? FPSM.slow + 1 : 0;
      if (FPSM.slow >= 4) { LOWQ = true; resize(); if (G) makeGround(); toast('Máy hơi chậm → đã tự giảm hiệu ứng để mượt hơn (đổi ở menu: Chất lượng)', 3, 'warn'); }
    }
  }
  if (G) {
    G._dt = dt;
    const running = state === 'play' || state === 'menu' || state === 'levels' || state === 'help' || (state === 'end');
    if (running && !(state === 'end' && !G.demo)) {
      // chia nhỏ bước để ổn định
      const n = dt > 0.025 ? 2 : 1;
      try { for (let i = 0; i < n; i++) update(dt / n); } catch (e) { reportErr(e); }
    }
    if (state === 'brief' || state === 'shop' && shopReturn !== 'play' && G.demo) { /* tĩnh */ }
    // động cơ xe người chơi: to khi chạy, rì rì khi đứng yên, tắt khi không ở trong trận
    const p = G.player;
    if (state === 'play' && !G.demo && !G.ended && p && p.alive) {
      const mv = p.odo - (G._odoLast ?? p.odo); G._odoLast = p.odo;
      const moving = mv > 0.0005;
      SFX.engine(moving ? 0.55 : 0.16, moving ? (G.speedT > 0 ? 1.18 : 1.0) : 0.82);
    } else if (state !== 'volume') { SFX.engine(0, 0.8); if (G) G._odoLast = undefined; }
    try { render(); } catch (e) { reportErr(e); try { ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } catch (_) {} }
    if (G.bossBanner > 0 && !G.demo) drawBossBanner(G.bossBanner);
    if (FPSM.show) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.font = '700 13px sans-serif'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 90, H - 26, 180, 20); ctx.fillStyle = FPSM.fps >= 55 ? '#7f7' : FPSM.fps >= 40 ? '#fd6' : '#f77'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.round(FPSM.fps) + ' FPS · khựng ' + (FPSM.lastWorst || 0) + ' ms' + (lowQ() ? ' · thấp' : ''), W / 2, H - 16); }
  }
  requestAnimationFrame(frame);
}
document.querySelectorAll('.coinIco').forEach(e => e.src = vIcon('coin').toDataURL());
if (FULL) { fullTopUp(); persist(); document.title = 'Tankzors – Bản Full nâng cấp'; const tg = document.querySelector('#menu .tag'); if (tg) tg.textContent = 'BẢN FULL NÂNG CẤP · CHƠI ĐƠN'; }
$('logoImg').src = typeof MENU_ART !== 'undefined' ? MENU_ART : ASSETS.intro_logo_big; $('briefBanner').src = ASSETS.menu_pict;
{ const E = $('embers'); for (let i = 0; i < 26; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + 'vw'; e.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); e.style.animationDuration = (6 + Math.random() * 8) + 's'; e.style.animationDelay = (-Math.random() * 14) + 's'; E.appendChild(e); } }
loadAssets().then(() => { goMenu(); requestAnimationFrame(frame); });
window.__game = { get G() { return G; }, get state() { return state; }, update, render, newGame, startLevel, openBrief, save: () => save };
