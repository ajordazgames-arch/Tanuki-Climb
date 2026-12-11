// ===================== AJUSTES =====================
const T = 30;
const C = {
  W: 540, H: 960, GRAV: 2400,
  RUN: 231, ACC_G: 3200, ACC_A: 2300, DEC_G: 4800, DEC_A: 1600,
  JUMP_V: 919, JUMP_CUT: 0.45, APEX_BAND: 140, APEX_GRAV: 0.5, FALL_GRAV: 1.7, MAX_FALL: 1150,
  COYOTE: 110, BUFFER: 140,
  // inflado: impulsos sin límite; el terreno es lo que impide cruzar el nivel volando
  FLAP_TAP: 430, FLAP_HOLD: 330, PUFF_GRAV: 750, PUFF_TAP_MIN: 90, PUFF_HOLD_EVERY: 200,
  PUFF_FALL: 190, PUFF_RUN: 0.85, PUFF_SCALE: 1.24, DEFLATE_AFTER: 170,
  SHOOT_RANGE: 300, SEE_DELAY: 900, SHOOT_EVERY: 110, STILL_DELAY: 60, BULLET_V: 1050,
  BREAK_TIME: 650, BREAK_RESPAWN: 3000, DOOR_TIME: 420,
  MAGNET: 105, RESPAWN_DELAY: 420, INVULN: 1300, HEARTS: 5, HURT_INV: 1200,
  MON_SPEED: 70, MON_CATCHUP: 230, MON_MERCY: 48, MON_START: 520,
  SPRING_V: 1380, HOP_EVERY: 1500, HOP_H: 70, HOP_T: 520, FIRST_SEE: 300
};
const W = C.W;
// ---- vista: en vertical se ve la columna de 540x960 como siempre; en horizontal se acerca (720 de alto visible)
// y el resto del ancho muestra los gabinetes a los lados. El HUD se ancla a las esquinas de lo que se ve.
const VIEW = { w: 540, h: 960, land: false };
function viewFor(sw, sh, portraitOnly) {
  if (portraitOnly || sw <= sh) return { w: 540, h: 960, land: false };
  const h = 720; return { w: Math.max(540, Math.round(h * sw / sh)), h, land: true };
}
const COLORS = [0xff5c8a, 0xffcf3a, 0x39c2ff, 0x7ee36b];
const INK = 0x1d1b26;
const BLOCK = '#SHGbJ';         // tiles que bloquean
const STAND = '#=bSHGJ';        // tiles donde se puede parar

let seed = 11;
function rng() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);

// ===================== SONIDO (provisional) =====================
const Sfx = (() => {
  let ctx = null, master = null;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
  }
  function tone(f, d, type = 'sine', v = 0.3, f2 = null, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.03);
  }
  const YO = [293.66, 329.63, 392.0, 440.0, 493.88];
  return {
    init,
    jump() { tone(300, 0.14, 'square', 0.09, 720); },
    flap(n) { tone(620 - n * 60, 0.08, 'triangle', 0.08, 420 - n * 40); },
    puff() { tone(380, 0.12, 'sine', 0.12, 760); },
    deflate() { tone(520, 0.12, 'sine', 0.08, 220); },
    land() { tone(140, 0.07, 'sine', 0.12, 80); },
    shoot() { tone(880 + Math.random() * 220, 0.05, 'square', 0.035, 520); },
    hit() { tone(240, 0.05, 'square', 0.06, 140); },
    kill() { tone(520, 0.08, 'square', 0.08, 1040); tone(260, 0.18, 'sawtooth', 0.07, 70, 0.02); },
    coin(n) { const f = YO[n % 5] * Math.pow(2, 1 + Math.min(Math.floor(n / 5), 2)); tone(f, 0.16, 'triangle', 0.15); tone(f * 2, 0.1, 'sine', 0.05, null, 0.03); },
    die() { tone(420, 0.3, 'sawtooth', 0.12, 60); },
    brk() { tone(160, 0.2, 'square', 0.09, 60); },
    click() { tone(900, 0.06, 'square', 0.1, 1400); tone(450, 0.25, 'triangle', 0.1, 900, 0.05); },
    door() { tone(330, 0.2, 'triangle', 0.1, 660); },
    hurt() { tone(500, 0.12, 'square', 0.12, 180); tone(160, 0.2, 'sawtooth', 0.08, 90, 0.05); },
    rumble() { tone(55, 0.5, 'sawtooth', 0.09, 40); },
    crate() { tone(200, 0.12, 'square', 0.1, 90); },
    star() { [0, 2, 4, 5, 7].forEach((k, i) => tone([293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 783.99][k] * 2, 0.22, 'triangle', 0.13, null, i * 0.05)); },
    whoosh() { tone(200, 0.8, 'sawtooth', 0.05, 900); },
    appear() { tone(660, 0.12, 'triangle', 0.12, 1320); tone(990, 0.2, 'sine', 0.08, null, 0.08); },
    open() { [0, 2, 4, 2, 4].forEach((k, i) => tone(YO[k] * 2, 0.18, 'triangle', 0.12, null, i * 0.07)); },
    roar() { tone(110, 0.5, 'sawtooth', 0.15, 70); tone(160, 0.4, 'square', 0.06, 90, 0.05); },
    boom() { tone(90, 0.6, 'sawtooth', 0.2, 40); [0, 2, 4].forEach((k, i) => tone(YO[k] * 2, 0.25, 'triangle', 0.12, null, 0.15 + i * 0.08)); },
    win() { YO.forEach((f, i) => tone(f * 2, 0.3, 'triangle', 0.15, null, i * 0.09)); },
    boing() { tone(180, 0.28, 'sine', 0.18, 760); tone(360, 0.18, 'triangle', 0.06, 900, 0.04); },
    hop() { tone(260, 0.1, 'sine', 0.05, 420); }
  };
})();

// ===================== ESCENA =====================
// ===================== DATOS DEL NIVEL (editables) =====================
// ---- paleta "dentro del bambú": la sala es el hueco del tallo; la pared es el bambú, con nudos entre salas ----
// ---- cocina: la pared son los gabinetes, el hueco es la pared de azulejos, entre salas va una encimera ----
const PAL = { surface: 0x6cc4a8, node: 0x4a9c84, nodeHi: 0xfff6e0, hole: 0xe7f6ec, holeBot: 0xd3ecdc, grout: 0xbfe0cc, edge: 0x3e8a73, rim: 0xffffff, knob: 0xfff6e0, oneway: [0xc98a50, 0xeab47c] };
// cada zona con su paleta (las tres que Anibal había visto para la cocina): zona 1 menta, zona 2 azul, zona 3 roja
const PALS = [PAL,
  Object.assign({}, PAL, { surface: 0x4f86c6, node: 0x3a68a0, nodeHi: 0xf4f7fb, hole: 0xe6f0fa, holeBot: 0xd2e1f1, grout: 0xc2d7ee, edge: 0x2f5a8c, knob: 0xf4f7fb }),
  Object.assign({}, PAL, { surface: 0xe0574a, node: 0xb8443a, nodeHi: 0xfff4e4, hole: 0xfceedf, holeBot: 0xf5dfce, grout: 0xf3dccb, edge: 0x9e3a31, knob: 0xfff4e4 })];
const lerpColor = (a, b, k) => { const ar = a >> 16, ag = a >> 8 & 255, ab = a & 255, br = b >> 16, bgc = b >> 8 & 255, bb = b & 255; return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bgc - ag) * k) << 8) | Math.round(ab + (bb - ab) * k); };
const LEVEL_KEY = 'tanuki_level_v4'; // v4: 3 zonas (v1–v3, el mundo de 9 salas, quedan guardados aparte por si hay que recuperarlos)
function defaultLevel() { const a = assembleLevel(); return { grid: a.grid.slice(), areas: a.areas.map(x => Object.assign({}, x)), secRanges: a.secRanges.map(x => Object.assign({}, x)) }; }
// versión de Poki: sin editor ni atajos de prueba, y con el nivel final incluido en el build
const POKI_BUILD = typeof window !== 'undefined' && !!window.TANUKI_LEVEL;
function loadLevel() {
  if (POKI_BUILD) return JSON.parse(JSON.stringify(window.TANUKI_LEVEL));
  try { const t = localStorage.getItem(LEVEL_KEY); if (t) { const d = JSON.parse(t); if (d && d.grid && d.areas && d.secRanges) return d; } } catch (e) {}
  return defaultLevel();
}
function saveLevel() { try { localStorage.setItem(LEVEL_KEY, JSON.stringify(LEVEL)); } catch (e) {} cloudSave(); }
let LEVEL = loadLevel();
// ---- nivel en la nube: lo que se edita queda guardado en el juego publicado (no solo en este navegador) ----
// 'levels/zonas' es el nivel de 3 zonas; 'levels/world1' (el mundo de 9 salas) queda en la nube como respaldo
const Cloud = { db: null, state: 'off', timer: null, writing: false, pending: false, again: false, path: 'levels/zonas' };
const levelKey = d => JSON.stringify([d.grid, d.areas, d.secRanges]);
const validLevel = d => d && Array.isArray(d.grid) && Array.isArray(d.areas) && Array.isArray(d.secRanges) && d.grid.length > 10 && d.grid.every(r => typeof r === 'string' && r.length === 18);
function cloudSave() { if (!Cloud.db) return; Cloud.pending = true; Cloud.state = 'saving'; clearTimeout(Cloud.timer); Cloud.timer = setTimeout(cloudFlush, 700); }
async function cloudFlush() {
  if (!Cloud.db) return;
  if (Cloud.writing) { Cloud.again = true; return; }
  Cloud.writing = true; Cloud.pending = false;
  try { await Cloud.db.doc(Cloud.path).set(JSON.parse(JSON.stringify({ grid: LEVEL.grid, areas: LEVEL.areas, secRanges: LEVEL.secRanges, savedAt: Date.now() }))); Cloud.state = Cloud.pending ? 'saving' : 'ok'; }
  catch (e) { Cloud.state = 'err'; }
  Cloud.writing = false;
  if (Cloud.again) { Cloud.again = false; cloudFlush(); }
}
function applyCloudLevel(d) {
  if (Cloud.pending || Cloud.writing || levelKey(d) === levelKey(LEVEL)) return;
  LEVEL = JSON.parse(JSON.stringify({ grid: d.grid, areas: d.areas, secRanges: d.secRanges }));
  try { localStorage.setItem(LEVEL_KEY, JSON.stringify(LEVEL)); } catch (e) {}
  let game; try { game = GAME; } catch (e) { return; }
  const ed = game.scene.getScene('ed'), g = game.scene.getScene('g');
  if (ed && ed.sys.isActive()) ed.scene.restart({ scroll: ed.scroll }); else if (g && g.sys.isActive()) g.scene.restart({});
}
async function cloudInit() {
  try {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    const db = await window.claude.use('db'); if (!db) return;
    Cloud.db = db; Cloud.state = 'sync';
    db.doc(Cloud.path).onSnapshot(snap => {
      if (snap.exists) { const d = snap.data(); if (validLevel(d)) applyCloudLevel(d); if (!Cloud.pending && !Cloud.writing) Cloud.state = 'ok'; return; }
      if (snap.metadata && snap.metadata.fromCache) return; // sin respuesta del servidor todavía: no asumir que está vacío
      // la nube está vacía: si en este navegador hay un nivel editado, se sube; si no, queda el nivel por defecto
      if (levelKey(LEVEL) !== levelKey(defaultLevel())) cloudSave(); else Cloud.state = 'ok';
    }, () => { Cloud.state = 'err'; });
  } catch (e) { Cloud.state = 'err'; }
}
if (!POKI_BUILD) cloudInit();
// ---- Poki SDK (sin anuncios): carga, inicio/fin de partida y eventos de progreso ----
const Poki = {
  sdk: () => (typeof window !== 'undefined' && window.PokiSDK) || null, playing: false, loadedSent: false,
  ready: null,
  init() { const s = this.sdk(); this.ready = s ? s.init().catch(() => {}) : Promise.resolve(); return this.ready; },
  loaded() { if (this.loadedSent) return; this.loadedSent = true; this.ready.then(() => { try { const s = this.sdk(); if (s) s.gameLoadingFinished(); } catch (e) {} }); },
  // todo pasa en orden detrás de init (primero gameLoadingFinished, luego lo demás)
  call(fn) { this.ready.then(() => { try { const s = this.sdk(); if (s) fn(s); } catch (e) {} }); },
  start() { if (this.playing) return; this.playing = true; this.call(s => s.gameplayStart()); },
  stop() { if (!this.playing) return; this.playing = false; this.call(s => s.gameplayStop()); },
  measure(cat, what, action) { this.call(s => { if (s.measure) s.measure(cat, String(what), action); }); },
};
Poki.init();

class Game extends Phaser.Scene {
  constructor() { super('g'); }

  create(data) {
    seed = 11;
    data = data || {};
    this.worldDone = false; this.hint = null; this.tut = null; this.pointer = null; this.players = []; this.coinCount = 0; this.chain = 0; this.lastCoinT = -9999; this.won = false; this.hsUntil = 0;
    this.areaIdx = 0; this.transit = false; this.bosses = []; this.measured = new Set(); this.zoneMeasured = -1;
    applyView(this);
    this.gfx = this.make.graphics({ x: 0, y: 0, add: false });
    this.makeTextures();
    this.makeFx();
    this.buildLevel();
    this.physics.world.setBounds(0, 0, W, this.LH);
    this.bgZone = null;
    if (!this.spawn && this.landings.length) { const l = this.landings.filter(l => l.area === 0).sort((a, b) => b.y - a.y)[0]; if (l) this.spawn = { x: l.x, y: l.y }; }
    if (!this.spawn) { const a = this.areas[0]; outer: for (let r = a.r1 - 2; r > a.r0; r--) for (let c = 1; c < 17; c++) if (this.ch(c, r) === '.' && this.ch(c, r - 1) === '.' && STAND.includes(this.ch(c, r + 1))) { this.spawn = { x: c * T + T / 2, y: (r + 1) * T - 29 }; break outer; } }
    this.areaIdx = Math.max(0, this.areas.findIndex(a => this.spawn.y >= a.y0 && this.spawn.y < a.y1));
    this.rooms = []; for (let a = this.areaIdx; a != null && a >= 0 && !this.rooms.includes(a); a = this.areas[a].next) this.rooms.push(a);
    this.addPlayer(0, this.spawn.x, this.spawn.y);
    this.setupInput();
    this.setupUI();
    this.cameras.main.scrollY = this.camTarget(this.players[0].s.y, false);
    if (data.start) this.teleport(data.start.x, data.start.y, data.start.area, false);
    // botón para volver al editor
    if (!POKI_BUILD) {
      const eb = this.add.image(0, 0, 'ed_edit').setScrollFactor(0).setDepth(120).setInteractive({ useHandCursor: true });
      eb.on('pointerdown', (ptr, lx, ly, ev) => { if (ev) ev.stopPropagation(); Poki.stop(); this.scene.start('ed', { scroll: this.cameras.main.scrollY }); });
      this.editBtn = eb;
    }
    // botón para reiniciar el juego desde el principio
    const rb = this.add.image(0, 0, 'ed_restart').setScrollFactor(0).setDepth(120).setInteractive({ useHandCursor: true });
    rb.on('pointerdown', (ptr, lx, ly, ev) => { if (ev) ev.stopPropagation(); this.scene.restart({}); });
    this.restartBtn = rb;
    this.layoutUI();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    // Poki: la carga terminó; la zona y la sala 1 empiezan
    Poki.loaded();
    this.measureRoom();
  }
  onResize() {
    if (!this.sys.isActive()) return;
    applyView(this); this.layoutUI(); this.placeHint();
    this.cameras.main.scrollY = this.camTarget(this.players[0].s.y, false);
    this.updateTerrain(true);
  }
  // HUD anclado a lo que se ve: corazones arriba a la izquierda, monedas y botones arriba a la derecha (en horizontal, en las esquinas)
  layoutUI() {
    const VW = VIEW.w, VH = VIEW.h, land = VIEW.land, bs = land ? 1.25 : 1;
    this.hearts.forEach(row => row.forEach((h, i) => h.setPosition(34 + i * 36, 46 + this.hearts.indexOf(row) * 40)));
    if (land) {
      this.restartBtn.setPosition(VW - 40, 42).setScale(bs);
      if (this.editBtn) this.editBtn.setPosition(VW - 40 - 64, 42).setScale(bs);
      const right = (this.editBtn ? VW - 40 - 128 : VW - 40 - 64) - 20;
      this.coinText.setOrigin(1, 0.5).setPosition(right, 46); this.placeCoinIcon();
    } else {
      this.restartBtn.setPosition(POKI_BUILD ? W / 2 : W / 2 + 54, 46).setScale(1);
      if (this.editBtn) this.editBtn.setPosition(W / 2, 46).setScale(1);
      this.coinText.setOrigin(0, 0.5).setPosition(W - 122, 46); this.coinIcon.setPosition(W - 150, 46);
    }
    // slider táctil abajo a la izquierda; en el teléfono horizontal es más grande para que se pueda agarrar
    // tamaño mínimo de 44 px reales para la perilla (64 px de diseño) también en teléfonos chicos
    const px = this.scale.displayScale ? 1 / this.scale.displayScale.y : 1, ss = Math.max(1, 46 / (64 * px));
    this.slider.sc = ss; this.slider.range = 70 * ss;
    this.slider.x = land ? 20 + 105 * ss : 150; this.slider.y = land ? VH - 30 - 35 * ss : 820;
    this.sliderTrack.setPosition(this.slider.x, this.slider.y).setScale(ss); this.sliderKnob.setPosition(this.slider.x + this.slider.dx, this.slider.y).setScale(ss);
  }
  // fuera del nivel (y en el build de Poki, las franjas de la página) se ve el color de los gabinetes de la zona actual
  applyZoneColor() {
    const z = this.zoneOfRow ? this.zoneOfRow(Math.floor((this.cameras.main.scrollY + VIEW.h / 2) / T)) : 0;
    if (z === this.bgZone) return; this.bgZone = z;
    this.cameras.main.setBackgroundColor(PALS[z].surface);
    if (POKI_BUILD) try { document.body.style.background = '#' + PALS[z].surface.toString(16).padStart(6, '0'); } catch (e) {}
  }
  placeCoinIcon() { if (VIEW.land) this.coinIcon.setPosition(this.coinText.x - this.coinText.width - 30, 46); }
  zoneOf(ai) { const a = this.areas[ai]; return a && a.zone != null ? a.zone : 0; }
  // eventos de progreso: cada sala es un nivel (1, 2, 3… seguido entre zonas); cada zona es un 'world'
  measureRoom() {
    if (this.mRoom === this.areaIdx) return;
    this.mRoom = this.areaIdx;
    const pos = this.rooms.indexOf(this.areaIdx);
    if (pos < 0 || this.measured.has(pos)) return; // las salas de reto no cuentan, y volver de una no repite el evento
    this.measured.add(pos);
    const z = this.zoneOf(this.areaIdx);
    if (z > this.zoneMeasured) { this.zoneMeasured = z; Poki.measure('world', z + 1, 'start'); }
    Poki.measure('level', pos + 1, 'start');
  }

  // ---------- texturas provisionales ----------
  tex(key, w, h, draw) { const g = this.gfx; g.clear(); draw(g); g.generateTexture(key, w, h); }
  makeTextures() {
    if (this.textures.exists('p1')) return;
    // banana (el gorro es una capa aparte, para poder cambiarlo en la tienda)
    const V2 = (x, y) => new Phaser.Math.Vector2(x, y);
    // media luna: el centro se curva hacia atrás y la punta de arriba se va hacia adelante
    const bananaPts = (dx, top, bot, maxW, bend) => {
      const L = [], Rr = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28, y = bot + (top - bot) * t, x = 30 + dx - bend * Math.sin(Math.PI * t) + 5 * t * t, w = Math.max(1.8, maxW * Math.pow(Math.sin(Math.PI * (0.03 + t * 0.94)), 0.7));
        L.push(V2(x - w, y)); Rr.push(V2(x + w, y));
      }
      return L.concat(Rr.reverse());
    };
    const banana = (key, peel, shade, tip) => this.tex(key, 60, 60, g => {
      g.lineStyle(3, 0x5a3b22, 1); g.lineBetween(23, 46, 22, 55); g.lineBetween(33, 48, 34, 55);
      g.fillStyle(0x5a3b22); g.fillEllipse(21, 56, 11, 7); g.fillEllipse(35, 56, 11, 7);
      const pts = bananaPts(9, 4, 53, 12.5, 15);
      g.fillStyle(INK); g.fillPoints(bananaPts(9, 2.4, 54.6, 14.3, 15), true); // contorno como relleno (sin cortes en las uniones)
      g.fillStyle(shade); g.fillPoints(pts, true);
      g.fillStyle(peel); g.fillPoints(bananaPts(6, 6, 51, 9.5, 15), true);
      g.fillStyle(0xffffff, 0.45); g.fillPoints(bananaPts(0, 15, 43, 1.6, 13), true);
      g.fillStyle(tip); g.fillRoundedRect(40, 0, 7, 8, 2); g.fillCircle(39.5, 52, 2.6);
      g.fillStyle(0xffffff); g.fillCircle(21, 26, 4.8); g.fillCircle(32, 26, 4.8);
      g.fillStyle(INK); g.fillCircle(22.2, 26.6, 2.8); g.fillCircle(33.2, 26.6, 2.8);
      g.fillStyle(0xffffff); g.fillCircle(21.2, 25.2, 1.2); g.fillCircle(32.2, 25.2, 1.2);
      g.fillStyle(0xff9f8a, 0.8); g.fillCircle(16, 33, 3.4); g.fillCircle(36, 33, 3.4);
      g.lineStyle(2, INK, 1); g.beginPath(); g.arc(26.5, 32, 3, 0.2, Math.PI - 0.2, false); g.strokePath();
    });
    // inflado: la banana se pone redonda y se le abre la cáscara arriba, como hélice
    const bananaPuff = (key, peel, shade, tip) => this.tex(key, 60, 60, g => {
      g.fillStyle(peel); g.lineStyle(2, INK, 1);
      [[-1, 11, 12], [1, 49, 12]].forEach(([d, x, y]) => { const f = [V2(30 + d * 3, 15), V2(x, y - 7), V2(x + d * 5, y + 1), V2(30 + d * 10, 19)]; g.fillPoints(f, true); g.strokePoints(f, true); });
      g.fillStyle(0xf7f0d2); g.fillEllipse(30, 14, 14, 10); g.lineStyle(2, INK, 1); g.strokeEllipse(30, 14, 14, 10);
      g.fillStyle(shade); g.fillEllipse(30, 35, 46, 44);
      g.fillStyle(peel); g.fillEllipse(27, 34, 38, 40);
      g.lineStyle(2, INK, 1); g.strokeEllipse(30, 35, 46, 44);
      g.fillStyle(tip); g.fillRoundedRect(27, 5, 6, 7, 2);
      g.lineStyle(2, INK, 1); g.lineBetween(18, 30, 24, 30); g.lineBetween(34, 30, 40, 30);
      g.fillStyle(0xff9f8a, 0.85); g.fillCircle(14, 38, 5); g.fillCircle(44, 38, 5);
      g.fillStyle(0x5a3b22); g.fillEllipse(21, 57, 10, 6); g.fillEllipse(39, 57, 10, 6);
    });
    banana('p1', 0xffd84a, 0xf0b52a, 0x6b4a2a); bananaPuff('p1f', 0xffd84a, 0xf0b52a, 0x6b4a2a);
    banana('p2', 0xb8e05a, 0x8cc63f, 0x4d6b2a); bananaPuff('p2f', 0xb8e05a, 0x8cc63f, 0x4d6b2a);
    // gorro de chef (capa aparte; mismas claves que el sombrero anterior)
    const chef = (key, band) => this.tex(key, 66, 28, g => {
      g.fillStyle(0xffffff); g.lineStyle(2, INK, 1);
      [[25, 11, 8], [41, 11, 8], [33, 8, 9.5]].forEach(([x, y, r]) => { g.fillCircle(x, y, r); g.strokeCircle(x, y, r); });
      g.fillStyle(0xffffff); g.fillRect(22, 10, 22, 12); g.fillCircle(25, 11, 6.5); g.fillCircle(41, 11, 6.5); g.fillCircle(33, 8, 8);
      g.fillStyle(band); g.fillRoundedRect(21, 18, 24, 8, 2); g.lineStyle(2, INK, 1); g.strokeRoundedRect(21, 18, 24, 8, 2);
      g.lineStyle(2, INK, 1); g.lineBetween(22, 12, 22, 18); g.lineBetween(44, 12, 44, 18);
    });
    chef('hat_chef', 0xffffff); chef('hat_chef2', 0xffe08a);
    this.tex('kasa', 4, 4, () => {}); this.tex('kasa2', 4, 4, () => {});
    this.tex('gun', 30, 14, g => { g.fillStyle(0xff8a3d); g.fillRoundedRect(0, 2, 22, 9, 3); g.fillStyle(0x39c2ff); g.fillRect(20, 4, 9, 5); g.fillStyle(0xffcf3a); g.fillRect(4, 9, 6, 5); });
    COLORS.forEach((c, i) => this.tex('b' + i, 24, 24, g => { g.fillStyle(c); g.fillCircle(12, 12, 11); g.fillStyle(0xffffff, 0.85); g.fillCircle(8, 8, 3.5); }));
    this.tex('dot', 10, 10, g => { g.fillStyle(0xffffff); g.fillCircle(5, 5, 5); });
    this.tex('ring', 40, 40, g => { g.lineStyle(4, 0xffffff); g.strokeCircle(20, 20, 17); });
    this.tex('coin', 42, 42, g => { g.fillStyle(0xe8962a); g.fillCircle(21, 21, 20); g.fillStyle(0xffcc3d); g.fillCircle(21, 20, 17); g.lineStyle(3, 0xe8962a); g.strokeCircle(21, 20, 10); g.fillStyle(0xfff3b0); g.fillEllipse(14, 13, 6, 9); });
    // ---- enemigos insecto (miran a la izquierda; se voltean al caminar) ----
    const mouse = (key, step, fur = 0x9c96ad, furD = 0x7d7790) => this.tex(key, 46, 38, g => {
      const belly = 0xe6e1ee, pink = 0xff9fb2;
      g.lineStyle(2.5, INK, 1); g.beginPath(); g.moveTo(40, 24); g.lineTo(44, 18); g.lineTo(43, 10); g.lineTo(40, 6); g.strokePath();
      g.fillStyle(furD); [[16, 33], [33, 33]].forEach(([x, y], i) => g.fillEllipse(x + (i ? -step : step), y, 9, 6));
      g.fillStyle(fur); g.fillEllipse(27, 23, 30, 22); g.lineStyle(2.5, INK, 1); g.strokeEllipse(27, 23, 30, 22);
      g.fillStyle(belly); g.fillEllipse(23, 28, 16, 10);
      g.fillStyle(fur); g.fillCircle(18, 9, 6.5); g.lineStyle(2, INK, 1); g.strokeCircle(18, 9, 6.5); g.fillStyle(pink); g.fillCircle(18, 9, 3.6);
      g.fillStyle(fur); g.fillEllipse(12, 21, 22, 18); g.lineStyle(2.5, INK, 1); g.strokeEllipse(12, 21, 22, 18);
      g.fillStyle(fur); g.fillCircle(8, 9, 7.5); g.lineStyle(2, INK, 1); g.strokeCircle(8, 9, 7.5); g.fillStyle(pink); g.fillCircle(8, 9.5, 4.4);
      g.fillStyle(0xffffff); g.fillCircle(6, 19, 3.8); g.fillCircle(13, 19, 3.8);
      g.fillStyle(INK); g.fillCircle(5.3, 19.6, 2); g.fillCircle(12.3, 19.6, 2);
      g.fillStyle(pink); g.fillCircle(2, 25, 3); g.lineStyle(1.5, INK, 0.8); g.strokeCircle(2, 25, 3);
      g.lineStyle(1.5, INK, 0.6); g.lineBetween(5, 27, 0, 30); g.lineBetween(7, 27, 3, 32);
    });
    mouse('walker', 2); mouse('walker2', -2);
    mouse('hopper', 2, 0xc9925e, 0x9e6c3e); mouse('hopper2', -2, 0xc9925e, 0x9e6c3e);
    // ratón colgado de un globo (volador)
    const balloon = (key, sw) => this.tex(key, 56, 78, g => {
      const fur = 0x9c96ad, furD = 0x7d7790, pink = 0xff9fb2;
      g.lineStyle(2, INK, 0.9); g.beginPath(); g.moveTo(28, 38); g.lineTo(28 + sw, 46); g.lineTo(28, 54); g.strokePath();
      g.fillStyle(0xff5c5c); g.fillEllipse(28, 20, 36, 38); g.lineStyle(2.5, INK, 1); g.strokeEllipse(28, 20, 36, 38);
      g.fillStyle(0xff5c5c); g.fillTriangle(24, 41, 32, 41, 28, 36); g.lineStyle(2, INK, 1); g.strokeTriangle(24, 42, 32, 42, 28, 37);
      g.fillStyle(0xffffff, 0.75); g.fillEllipse(20, 12, 7, 11);
      // patitas colgando y bracitos agarrando el hilo
      g.fillStyle(furD); g.fillEllipse(22 - sw * 0.5, 76, 7, 5); g.fillEllipse(34 + sw * 0.5, 76, 7, 5);
      g.fillStyle(fur); g.fillEllipse(28, 66, 22, 18); g.lineStyle(2.5, INK, 1); g.strokeEllipse(28, 66, 22, 18);
      g.fillStyle(fur); g.fillCircle(19, 53, 5.5); g.fillCircle(37, 53, 5.5); g.lineStyle(2, INK, 1); g.strokeCircle(19, 53, 5.5); g.strokeCircle(37, 53, 5.5);
      g.fillStyle(pink); g.fillCircle(19, 53, 3); g.fillCircle(37, 53, 3);
      g.fillStyle(fur); g.fillEllipse(28, 60, 20, 16); g.lineStyle(2.5, INK, 1); g.strokeEllipse(28, 60, 20, 16);
      g.fillStyle(0xffffff); g.fillCircle(24, 59, 3.4); g.fillCircle(32, 59, 3.4);
      g.fillStyle(INK); g.fillCircle(24, 59.6, 1.9); g.fillCircle(32, 59.6, 1.9);
      g.fillStyle(pink); g.fillCircle(28, 64, 2.4);
      g.fillStyle(fur); g.fillCircle(28 + sw * 0.3, 48, 3.2); g.lineStyle(1.5, INK, 1); g.strokeCircle(28 + sw * 0.3, 48, 3.2);
    });
    balloon('flyer', 2); balloon('flyer2', -2);
    // mini-jefe: rata gorda de frente, metida en un bowl de cereal con leche, cuchara en mano
    this.tex('boss', 120, 96, g => {
      const fur = 0x8f88a3, furD = 0x6f6885, belly = 0xe6e1ee, pink = 0xff9fb2, bowl = 0xff6b5e, bowlD = 0xd9483d, milk = 0xfdfaf2;
      const arc = (cx, cy, rx, ry, a0, a1, n) => { const v = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; v.push(new Phaser.Math.Vector2(cx + rx * Math.cos(a), cy + ry * Math.sin(a))); } return v; };
      // borde trasero del bowl
      g.fillStyle(bowlD); g.fillEllipse(60, 60, 112, 24);
      // cuerpo y cabeza de frente
      g.fillStyle(fur); g.fillEllipse(60, 58, 70, 40); g.lineStyle(3, INK, 1); g.strokeEllipse(60, 58, 70, 40);
      g.fillStyle(belly); g.fillEllipse(60, 62, 40, 24);
      [[-1, 31], [1, 89]].forEach(([d, x]) => { g.fillStyle(fur); g.fillCircle(x, 14, 14); g.lineStyle(3, INK, 1); g.strokeCircle(x, 14, 14); g.fillStyle(pink); g.fillCircle(x, 15, 8); });
      g.fillStyle(fur); g.fillEllipse(60, 31, 56, 46); g.lineStyle(3, INK, 1); g.strokeEllipse(60, 31, 56, 46);
      g.fillStyle(belly); g.fillEllipse(60, 40, 30, 20);
      g.fillStyle(0xffffff); g.fillCircle(49, 28, 8); g.fillCircle(71, 28, 8);
      g.fillStyle(INK); g.fillCircle(50, 30, 4.2); g.fillCircle(70, 30, 4.2);
      g.fillStyle(0xffffff); g.fillCircle(48.5, 28.5, 1.5); g.fillCircle(68.5, 28.5, 1.5);
      g.lineStyle(3.5, INK, 1); g.lineBetween(39, 17, 54, 22); g.lineBetween(81, 17, 66, 22);
      g.fillStyle(pink); g.fillEllipse(60, 38, 11, 8); g.lineStyle(2, INK, 1); g.strokeEllipse(60, 38, 11, 8);
      g.fillStyle(0xffffff); g.fillRect(55, 44, 5, 7); g.fillRect(60, 44, 5, 7); g.lineStyle(1.5, INK, 1); g.strokeRect(55, 44, 5, 7); g.strokeRect(60, 44, 5, 7);
      g.lineStyle(1.5, INK, 0.7); g.lineBetween(46, 40, 30, 37); g.lineBetween(46, 43, 31, 45); g.lineBetween(74, 40, 90, 37); g.lineBetween(74, 43, 89, 45);
      // leche con cereal (le tapa la barriga)
      g.fillStyle(milk); g.fillEllipse(60, 60, 104, 20);
      [[22, 58, 0xffb43d], [37, 55, 0xff8fb0], [50, 57, 0x9fd8ff], [70, 57, 0xffb43d], [83, 55, 0xb7e36b], [98, 58, 0xff8fb0]].forEach(([x, y, c]) => { g.lineStyle(4, c, 1); g.strokeCircle(x, y, 4.5); });
      // frente del bowl
      const front = arc(60, 60, 54, 10, Math.PI, 0, 16).reverse().concat(arc(60, 60, 54, 34, 0, Math.PI, 20));
      g.fillStyle(bowl); g.fillPoints(front, true);
      g.fillStyle(0xffffff, 0.9); g.fillPoints(arc(60, 74, 48, 6, 0, Math.PI, 14).concat(arc(60, 79, 46, 5, Math.PI, 0, 14)), true);
      g.fillStyle(0xffffff, 0.4); g.fillEllipse(30, 80, 8, 12);
      g.fillStyle(bowlD); g.fillRoundedRect(40, 90, 40, 6, 3);
      g.lineStyle(3, INK, 1); g.strokePoints(front, true); g.strokeEllipse(60, 60, 108, 21);
      // patas en el borde y cuchara
      g.lineStyle(4, 0xb9c4cc, 1); g.lineBetween(96, 58, 106, 24);
      g.fillStyle(0xd5dde4); g.fillEllipse(107, 19, 12, 16); g.lineStyle(2, INK, 1); g.strokeEllipse(107, 19, 12, 16);
      [[24, 60], [96, 58]].forEach(([x, y]) => { g.fillStyle(fur); g.fillEllipse(x, y, 16, 11); g.lineStyle(2.5, INK, 1); g.strokeEllipse(x, y, 16, 11); });
    });
    // jefe 2: rata gorda en patineta (gorra al revés, brazos abiertos para el equilibrio); skater/skater2 = giro de las ruedas
    const skater = (key, spin) => this.tex(key, 120, 104, g => {
      const fur = 0x8f88a3, furD = 0x6f6885, belly = 0xe6e1ee, pink = 0xff9fb2;
      // ruedas y tabla
      [30, 90].forEach(x => { g.fillStyle(0x3d3a4a); g.fillCircle(x, 94, 8); g.fillStyle(0xd5dde4); g.fillCircle(x, 94, 3.5); g.lineStyle(2, 0xd5dde4, 1); const a = spin; g.lineBetween(x + Math.cos(a) * 4, 94 + Math.sin(a) * 4, x + Math.cos(a) * 7, 94 + Math.sin(a) * 7); });
      g.fillStyle(0xff8a3d); g.fillRoundedRect(12, 78, 96, 10, 5); g.fillTriangle(6, 72, 16, 78, 16, 88); g.fillTriangle(114, 72, 104, 78, 104, 88);
      g.fillStyle(0xffc15e); g.fillRect(20, 79, 80, 3);
      g.lineStyle(2.5, INK, 1); g.strokeRoundedRect(12, 78, 96, 10, 5);
      // patas sobre la tabla
      [[44, 74], [76, 74]].forEach(([x, y]) => { g.fillStyle(furD); g.fillEllipse(x, y, 18, 10); g.lineStyle(2, INK, 1); g.strokeEllipse(x, y, 18, 10); });
      // brazos abiertos
      [[-1, 22, 50], [1, 98, 46]].forEach(([d, x, y]) => { g.fillStyle(fur); g.fillEllipse(x, y, 22, 12); g.lineStyle(2.5, INK, 1); g.strokeEllipse(x, y, 22, 12); g.fillStyle(pink); g.fillCircle(x + d * 10, y, 4); });
      // cuerpo y cabeza de frente
      g.fillStyle(fur); g.fillEllipse(60, 58, 58, 34); g.lineStyle(3, INK, 1); g.strokeEllipse(60, 58, 58, 34);
      g.fillStyle(belly); g.fillEllipse(60, 62, 34, 20);
      [[-1, 33], [1, 87]].forEach(([d, x]) => { g.fillStyle(fur); g.fillCircle(x, 17, 12); g.lineStyle(3, INK, 1); g.strokeCircle(x, 17, 12); g.fillStyle(pink); g.fillCircle(x, 18, 7); });
      g.fillStyle(fur); g.fillEllipse(60, 33, 52, 42); g.lineStyle(3, INK, 1); g.strokeEllipse(60, 33, 52, 42);
      // gorra al revés
      g.fillStyle(0xff4f6a); g.fillEllipse(60, 15, 40, 16); g.fillRoundedRect(57, 5, 30, 8, 4); g.lineStyle(2.5, INK, 1); g.strokeEllipse(60, 15, 40, 16);
      g.fillStyle(belly); g.fillEllipse(60, 42, 28, 18);
      g.fillStyle(0xffffff); g.fillCircle(50, 31, 7); g.fillCircle(70, 31, 7);
      g.fillStyle(INK); g.fillCircle(51, 32.5, 3.8); g.fillCircle(69, 32.5, 3.8);
      g.fillStyle(0xffffff); g.fillCircle(49.8, 31, 1.4); g.fillCircle(67.8, 31, 1.4);
      g.lineStyle(3, INK, 1); g.lineBetween(41, 22, 55, 27); g.lineBetween(79, 22, 65, 27);
      g.fillStyle(pink); g.fillEllipse(60, 40, 10, 7); g.lineStyle(2, INK, 1); g.strokeEllipse(60, 40, 10, 7);
      g.fillStyle(0xffffff); g.fillRect(55, 45, 5, 6); g.fillRect(60, 45, 5, 6); g.lineStyle(1.5, INK, 1); g.strokeRect(55, 45, 5, 6); g.strokeRect(60, 45, 5, 6);
      g.lineStyle(1.5, INK, 0.7); g.lineBetween(46, 41, 32, 38); g.lineBetween(46, 44, 33, 46); g.lineBetween(74, 41, 88, 38); g.lineBetween(74, 44, 87, 46);
    });
    skater('skater', 0); skater('skater2', Math.PI / 2);
    this.tex('spike', 30, 22, g => { g.fillStyle(0xd23c3c); g.fillTriangle(0, 22, 7, 2, 15, 22); g.fillTriangle(15, 22, 22, 2, 30, 22); g.fillStyle(0xff8a8a); g.fillTriangle(5, 22, 7, 8, 9, 22); g.fillTriangle(20, 22, 22, 8, 24, 22); });
    this.tex('goal', 100, 100, g => {
      const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 46, a = -Math.PI / 2 + i * Math.PI / 5; pts.push(new Phaser.Math.Vector2(50 + Math.cos(a) * r, 52 + Math.sin(a) * r)); }
      g.fillStyle(0xe8962a); g.fillPoints(pts, true); g.fillStyle(0xffcc3d); g.fillPoints(pts.map(p => new Phaser.Math.Vector2(50 + (p.x - 50) * 0.8, 50 + (p.y - 52) * 0.8)), true);
    });
    // tostadora voladora con alitas (reemplaza al UFO; ufo/ufo2 son los dos aleteos). La banana va metida en la ranura.
    const ufo = (key, up) => this.tex(key, 100, 50, g => {
      // alas de plumas (tres plumas redondas) a los lados
      [-1, 1].forEach(d => {
        const x = 50 + d * 20, f = up ? [[22, 6, 5.5], [16, 13, 7.5], [8, 22, 9.5]] : [[22, 42, 5.5], [16, 36, 7.5], [8, 28, 9.5]];
        f.forEach(([ox, y, r]) => { g.fillStyle(0xffffff); g.fillCircle(x + d * ox, y, r); g.lineStyle(2, INK, 1); g.strokeCircle(x + d * ox, y, r); });
      });
      // cuerpo con palanca y patitas
      g.fillStyle(0x6e6a7d); g.fillRoundedRect(31, 45, 8, 5, 2); g.fillRoundedRect(61, 45, 8, 5, 2);
      g.fillStyle(0xb9c4cc); g.fillRoundedRect(27, 10, 46, 37, 11);
      g.fillStyle(0xe9eff3); g.fillRoundedRect(27, 10, 46, 33, 11);
      g.fillStyle(0xff6b5e); g.fillRect(27, 30, 46, 6);
      g.fillStyle(0xffffff, 0.85); g.fillRoundedRect(32, 14, 5, 12, 2);
      g.lineStyle(2.5, INK, 1); g.strokeRoundedRect(27, 10, 46, 37, 11);
      g.fillStyle(0x2d2b38); g.fillRoundedRect(70, 18, 7, 6, 2);
    });
    ufo('ufo', true); ufo('ufo2', false);
    this.tex('dome', 4, 4, () => {}); // el UFO tenía cúpula; la tostadora no
    this.tex('beam', 120, 200, g => { for (let i = 0; i < 20; i++) { const w = 40 + i * 4; g.fillStyle(0xffe9c2, 0.05 + 0.012 * i); g.fillRect(60 - w / 2, i * 10, w, 10); } });
    this.tex('gem', 56, 56, g => {
      g.fillStyle(0x1e8fd6); g.fillPoints([{ x: 28, y: 2 }, { x: 54, y: 22 }, { x: 28, y: 54 }, { x: 2, y: 22 }].map(p => new Phaser.Math.Vector2(p.x, p.y)), true);
      g.fillStyle(0x7fd2ff); g.fillPoints([{ x: 28, y: 6 }, { x: 46, y: 22 }, { x: 28, y: 22 }, { x: 10, y: 22 }].map(p => new Phaser.Math.Vector2(p.x, p.y)), true);
      g.fillStyle(0xffffff, 0.9); g.fillEllipse(20, 15, 6, 4);
    });
    this.tex('cage', 96, 96, g => {
      g.lineStyle(5, 0x8a6418); g.strokeRoundedRect(4, 4, 88, 88, 14);
      g.fillStyle(0xc99a2e); for (let x = 16; x < 90; x += 16) g.fillRect(x - 2, 6, 5, 84);
      g.fillStyle(0xc99a2e); g.fillRect(4, 44, 88, 6);
    });
    this.tex('door', 48, 66, g => {
      g.fillStyle(0x8a6418); g.fillRoundedRect(0, 0, 48, 66, { tl: 24, tr: 24, bl: 0, br: 0 });
      g.fillStyle(INK); g.fillRoundedRect(7, 8, 34, 58, { tl: 17, tr: 17, bl: 0, br: 0 });
      g.fillStyle(0xffcf3a); g.fillCircle(24, 30, 6);
    });
    this.tex('doorDone', 48, 66, g => {
      g.fillStyle(0x8a6418); g.fillRoundedRect(0, 0, 48, 66, { tl: 24, tr: 24, bl: 0, br: 0 });
      g.fillStyle(0x4d4763); g.fillRoundedRect(7, 8, 34, 58, { tl: 17, tr: 17, bl: 0, br: 0 });
      g.fillStyle(0x7fd2ff); g.fillCircle(24, 30, 7);
    });
    this.tex('crate', 30, 30, g => { g.fillStyle(0xb5793e); g.fillRoundedRect(0, 0, 30, 30, 4); g.lineStyle(3, 0x7a4c22); g.strokeRoundedRect(2, 2, 26, 26, 3); g.lineBetween(4, 4, 26, 26); g.lineBetween(26, 4, 4, 26); });
    const jar = (key, h, open) => this.tex(key, 64, h, g => {
      const o = h - 56;
      if (open) { g.fillStyle(0xff6b5e); g.fillRoundedRect(8, 0, 48, 12, 6); g.lineStyle(2, INK, 0.9); g.strokeRoundedRect(8, 0, 48, 12, 6); }
      g.fillStyle(0xcfeaf3, 0.95); g.fillRoundedRect(6, 14 + o, 52, 40, 12);
      g.fillStyle(0xd9a14f); g.fillCircle(20, 40 + o, 9); g.fillCircle(38, 42 + o, 10); g.fillCircle(29, 30 + o, 9); g.fillCircle(46, 32 + o, 8);
      g.fillStyle(0x6b3f22); [[18, 38], [23, 43], [36, 40], [41, 45], [27, 28], [31, 33], [45, 30]].forEach(([x, y]) => g.fillCircle(x, y + o, 1.8));
      g.fillStyle(0xffffff, 0.7); g.fillRoundedRect(11, 19 + o, 5, 22, 2);
      g.lineStyle(2.5, INK, 0.9); g.strokeRoundedRect(6, 14 + o, 52, 40, 12);
      g.fillStyle(0xe9eff3); g.fillRoundedRect(12, 8 + o, 40, 8, 3); g.lineStyle(2, INK, 0.9); g.strokeRoundedRect(12, 8 + o, 40, 8, 3);
      if (!open) { g.fillStyle(0xff6b5e); g.fillRoundedRect(8, 2, 48, 10, 5); g.fillStyle(0xff9a8f); g.fillCircle(32, 2, 5); g.lineStyle(2, INK, 0.9); g.strokeRoundedRect(8, 2, 48, 10, 5); }
    });
    jar('chest', 56, false); jar('chestOpen', 64, true);
    this.tex('hand', 60, 76, g => {
      g.fillStyle(0xffffff); g.lineStyle(3, INK, 1);
      g.fillRoundedRect(16, 2, 16, 44, 8); g.strokeRoundedRect(16, 2, 16, 44, 8);
      g.fillRoundedRect(8, 34, 46, 38, 14); g.strokeRoundedRect(8, 34, 46, 38, 14);
      g.fillStyle(0xffffff); g.fillRoundedRect(18, 30, 12, 14, 4);
      g.lineStyle(2, INK, 0.5); g.lineBetween(32, 42, 32, 52); g.lineBetween(42, 42, 42, 52);
      g.fillStyle(0xffffff); g.lineStyle(3, INK, 1); g.fillEllipse(6, 52, 12, 22); g.strokeEllipse(6, 52, 12, 22); g.fillStyle(0xffffff); g.fillRect(9, 42, 8, 22);
    });
    const key = (k, draw) => this.tex(k, 64, 62, g => {
      g.fillStyle(0x8a8799); g.fillRoundedRect(2, 6, 60, 54, 12);
      g.fillStyle(0xffffff); g.fillRoundedRect(2, 0, 60, 52, 12); g.lineStyle(3, INK, 1); g.strokeRoundedRect(2, 0, 60, 54, 12);
      g.fillStyle(INK); draw(g);
    });
    this.tex('kcap', 48, 48, g => { g.fillStyle(0x8a8799); g.fillRoundedRect(0, 4, 48, 44, 9); g.fillStyle(0xffffff); g.fillRoundedRect(0, 0, 48, 42, 9); });
    this.tex('gU', 24, 24, g => { g.fillStyle(INK); g.fillTriangle(12, 2, 2, 13, 22, 13); g.fillRect(8, 12, 8, 10); });
    this.tex('gL', 24, 24, g => { g.fillStyle(INK); g.fillTriangle(2, 12, 13, 2, 13, 22); g.fillRect(12, 8, 10, 8); });
    this.tex('gR', 24, 24, g => { g.fillStyle(INK); g.fillTriangle(22, 12, 11, 2, 11, 22); g.fillRect(2, 8, 10, 8); });
    key('keyR', g => { g.fillTriangle(48, 26, 32, 12, 32, 40); g.fillRect(14, 21, 20, 10); });
    key('keyL', g => { g.fillTriangle(16, 26, 32, 12, 32, 40); g.fillRect(30, 21, 20, 10); });
    key('keyU', g => { g.fillTriangle(32, 8, 17, 26, 47, 26); g.fillRect(27, 24, 10, 20); });
    this.tex('heart', 32, 30, g => { g.fillStyle(0xff4f79); g.fillCircle(9, 10, 8); g.fillCircle(23, 10, 8); g.fillTriangle(2, 13, 30, 13, 16, 28); g.fillStyle(0xffffff, 0.8); g.fillCircle(8, 8, 3); });
    this.tex('heartE', 32, 30, g => { g.fillStyle(INK, 0.35); g.fillCircle(9, 10, 8); g.fillCircle(23, 10, 8); g.fillTriangle(2, 13, 30, 13, 16, 28); });
    this.tex('doorBtn', 84, 84, g => { g.fillStyle(0xffffff, 0.92); g.fillCircle(42, 42, 36); g.lineStyle(4, INK, 0.9); g.strokeCircle(42, 42, 36); g.fillStyle(INK); g.fillTriangle(42, 20, 24, 44, 60, 44); g.fillRect(34, 44, 16, 18); });
    this.tex('doorF', 48, 66, g => {
      g.fillStyle(0x7a2f6b); g.fillRoundedRect(0, 0, 48, 66, { tl: 24, tr: 24, bl: 0, br: 0 });
      g.fillStyle(INK); g.fillRoundedRect(7, 8, 34, 58, { tl: 17, tr: 17, bl: 0, br: 0 });
      g.fillStyle(0xff5c8a); g.fillCircle(17, 28, 4); g.fillCircle(31, 28, 4);
    });
    // licuadora: borde del vaso, jugo con olas y burbujas (sube desde abajo); las aspas giran aparte
    this.tex('monster', 540, 200, g => {
      g.fillStyle(0xe0466e); g.fillRect(0, 60, 540, 140);
      g.fillStyle(0xff6b8a); for (let x = -30; x <= 570; x += 60) g.fillCircle(x, 66, 34);
      g.fillStyle(0xff6b8a); g.fillRect(0, 66, 540, 40);
      g.fillStyle(0xffffff, 0.5); [[60, 120, 9], [130, 150, 6], [300, 130, 11], [420, 160, 7], [480, 112, 5], [220, 172, 5]].forEach(([x, y, r]) => g.fillCircle(x, y, r));
      g.fillStyle(0xb7c3cc); g.fillRect(0, 34, 540, 16); g.fillStyle(0xe3eaef); g.fillRect(0, 34, 540, 6); g.lineStyle(3, INK, 1); g.lineBetween(0, 50, 540, 50);
      g.fillStyle(0xffffff, 0.35); g.fillRect(24, 56, 16, 140); g.fillRect(504, 56, 10, 140);
    });
    this.tex('blade', 220, 40, g => { g.fillStyle(0xd5dde4); g.fillEllipse(55, 20, 110, 22); g.fillEllipse(165, 20, 110, 22); g.lineStyle(3, INK, 1); g.strokeEllipse(55, 20, 110, 22); g.strokeEllipse(165, 20, 110, 22); g.fillStyle(0x6e6a7d); g.fillCircle(110, 20, 13); g.lineStyle(3, INK, 1); g.strokeCircle(110, 20, 13); });
    this.tex('eye', 76, 76, g => { g.fillStyle(0xffffff); g.fillCircle(38, 38, 34); g.lineStyle(4, 0x2a1d40); g.strokeCircle(38, 38, 34); });
    this.tex('pupil', 30, 30, g => { g.fillStyle(INK); g.fillCircle(15, 15, 14); g.fillStyle(0xffffff); g.fillCircle(10, 10, 4); });
    this.tex('switch', 30, 30, g => { g.fillStyle(0xc99a2e); g.fillRoundedRect(0, 0, 30, 30, 6); g.fillStyle(0xf0c75a); g.fillRoundedRect(3, 3, 24, 18, 5); g.fillStyle(0x8a6418); g.fillTriangle(15, 6, 8, 17, 22, 17); });
    this.tex('switchOff', 30, 30, g => { g.fillStyle(0x6b5a3a); g.fillRoundedRect(0, 0, 30, 30, 6); g.fillStyle(0x8f7b55); g.fillRoundedRect(3, 3, 24, 18, 5); });
    this.tex('bubble', 84, 84, g => { g.fillStyle(0xffffff, 0.18); g.fillCircle(42, 42, 39); g.lineStyle(3, 0xffffff, 0.95); g.strokeCircle(42, 42, 39); g.fillStyle(0xffffff, 0.9); g.fillEllipse(28, 26, 10, 16); });
    // ---- texturas del editor ----
    const ico = (key, draw) => this.tex(key, 44, 44, g => { g.fillStyle(0xffffff, 0.95); g.fillRoundedRect(1, 1, 42, 42, 9); g.lineStyle(2, INK, 0.8); g.strokeRoundedRect(1, 1, 42, 42, 9); g.fillStyle(INK); g.lineStyle(3, INK, 1); draw(g); });
    ico('ed_edit', g => { g.fillStyle(0xffcf3a); g.fillTriangle(12, 32, 28, 10, 34, 16); g.fillTriangle(12, 32, 34, 16, 18, 36); g.fillStyle(INK); g.fillTriangle(10, 36, 12, 30, 16, 34); });
    ico('ed_restart', g => { g.beginPath(); g.arc(22, 23, 10, Math.PI * 1.6, Math.PI * 3.1, false); g.strokePath(); g.fillTriangle(17, 8, 27, 13, 17, 19); });
    this.tex('ed_cloud', 44, 30, g => { g.fillStyle(0xffffff); g.fillCircle(14, 18, 9); g.fillCircle(24, 12, 11); g.fillCircle(33, 18, 9); g.fillRoundedRect(6, 16, 34, 12, 6); });
    ico('ed_play', g => { g.fillStyle(0x3fae5a); g.fillTriangle(15, 11, 15, 33, 33, 22); });
    ico('ed_playStart', g => { g.fillStyle(0x3fae5a); g.fillRect(11, 11, 4, 22); g.fillTriangle(18, 11, 18, 33, 34, 22); });
    ico('ed_undo', g => { g.beginPath(); g.arc(23, 24, 10, Math.PI * 1.1, Math.PI * 2.4, false); g.strokePath(); g.fillTriangle(8, 20, 16, 13, 17, 24); });
    ico('ed_addRows', g => { for (let i = 0; i < 3; i++) g.fillRect(8, 9 + i * 6, 16, 3); g.fillRect(29, 12, 4, 20); g.fillRect(21, 20, 20, 4); });
    ico('ed_delRows', g => { for (let i = 0; i < 3; i++) g.fillRect(8, 9 + i * 6, 16, 3); g.fillRect(21, 28, 20, 4); });
    ico('ed_export', g => { g.fillRect(10, 30, 24, 4); g.fillRect(20, 10, 4, 16); g.fillTriangle(14, 16, 30, 16, 22, 7); });
    ico('ed_import', g => { g.fillRect(10, 30, 24, 4); g.fillRect(20, 8, 4, 14); g.fillTriangle(14, 20, 30, 20, 22, 28); });
    ico('ed_reset', g => { g.fillStyle(0xd23c3c); g.fillRect(14, 14, 16, 20); g.fillRect(11, 11, 22, 3); g.fillRect(18, 8, 8, 3); });
    this.tex('ed_rock', 30, 30, g => { g.fillStyle(0x2b2838); g.fillRect(0, 0, 30, 30); g.fillStyle(0x4d4763); g.fillRect(0, 0, 30, 4); });
    this.tex('ed_one', 30, 30, g => { g.fillStyle(0x4d4763); g.fillRoundedRect(0, 0, 30, 12, 5); g.fillStyle(0x7a7394); g.fillRect(3, 0, 24, 3); });
    this.tex('ed_brk', 30, 30, g => { g.fillStyle(0x9b6b4a); g.fillRoundedRect(0, 0, 30, 30, 5); g.lineStyle(2, 0x5e3c26); g.lineBetween(10, 3, 16, 15); g.lineBetween(16, 15, 11, 28); });
    this.tex('ed_mov', 30, 30, g => { g.fillStyle(0x2f5f9e); g.fillRoundedRect(0, 0, 30, 20, 5); g.fillStyle(0xffffff); g.fillTriangle(4, 10, 10, 5, 10, 15); g.fillTriangle(26, 10, 20, 5, 20, 15); });
    this.tex('ed_gateH', 30, 30, g => { g.fillStyle(0xc99a2e); g.fillRect(0, 0, 30, 30); g.fillStyle(0x8a6418); for (let x = 4; x < 30; x += 8) g.fillRect(x, 2, 3, 26); g.fillStyle(0xfff3b0); g.fillCircle(15, 15, 5); });
    this.tex('ed_gateG', 30, 30, g => { g.fillStyle(0xb2397f); g.fillRect(0, 0, 30, 30); g.fillStyle(0x7a2f6b); for (let x = 4; x < 30; x += 8) g.fillRect(x, 2, 3, 26); });
    this.tex('ed_spring', 30, 30, g => { g.fillStyle(0xff5c8a); g.fillRoundedRect(0, 0, 30, 30, 7); g.fillStyle(0xffffff, 0.75); g.fillRoundedRect(5, 5, 5, 16, 3); });
    this.tex('ed_flag', 30, 30, g => { g.fillStyle(INK); g.fillRect(6, 3, 3, 26); g.fillStyle(0x3fae5a); g.fillTriangle(9, 4, 26, 10, 9, 16); });
    this.tex('ed_erase', 30, 30, g => { g.lineStyle(4, 0xd23c3c); g.lineBetween(6, 6, 24, 24); g.lineBetween(24, 6, 6, 24); });
    this.tex('ed_land', 30, 30, g => { g.fillStyle(0x3fae5a); g.fillRect(4, 25, 22, 4); g.fillTriangle(15, 22, 7, 12, 23, 12); g.fillRect(12, 2, 6, 11); });
    this.tex('ed_hand', 30, 30, g => { g.fillStyle(INK); g.fillTriangle(15, 1, 9, 8, 21, 8); g.fillTriangle(15, 29, 9, 22, 21, 22); g.fillTriangle(1, 15, 8, 9, 8, 21); g.fillTriangle(29, 15, 22, 9, 22, 21); g.fillRect(13, 8, 4, 14); g.fillRect(8, 13, 14, 4); });
    // control táctil: slider horizontal abajo a la izquierda
    this.tex('sliderTrack', 210, 70, g => {
      g.fillStyle(INK, 0.35); g.fillRoundedRect(0, 0, 210, 70, 35); g.lineStyle(3, 0xffffff, 0.7); g.strokeRoundedRect(2, 2, 206, 66, 33);
      g.fillStyle(0xffffff, 0.8); g.fillTriangle(16, 35, 30, 24, 30, 46); g.fillTriangle(194, 35, 180, 24, 180, 46);
    });
    this.tex('sliderKnob', 64, 64, g => { g.fillStyle(0xffffff, 0.95); g.fillCircle(32, 32, 30); g.lineStyle(3, INK, 0.8); g.strokeCircle(32, 32, 29); g.fillStyle(INK, 0.25); g.fillRect(24, 20, 3, 24); g.fillRect(31, 20, 3, 24); g.fillRect(38, 20, 3, 24); });
  }
  platTex(kind, w, h) {
    const key = `pl_${kind}_${w}_${h}`;
    if (this.textures.exists(key)) return key;
    const col = { oneway: PAL.oneway, cloud: [0xffffff, 0xd9efff], break: [0xd9a14f, 0xf2c27a], moving: [0x2f5f9e, 0x6a9ad6], gate: [0xc99a2e, 0xf0c75a], spring: [0xff5c8a, 0xff9ab5] }[kind];
    this.tex(key, w, h, g => {
      g.fillStyle(col[0]); g.fillRoundedRect(0, 0, w, h, Math.min(8, h / 2));
      g.fillStyle(col[1]); g.fillRect(4, 0, w - 8, 4);
      if (kind === 'cloud') { g.lineStyle(2, 0x9fcdf0); g.strokeRoundedRect(1, 1, w - 2, h - 2, 7); }
      if (kind === 'oneway') { g.fillStyle(0x000000, 0.18); g.fillRect(4, h - 4, w - 8, 4); g.fillStyle(0x000000, 0.1); for (let x = 40; x < w - 10; x += 60) g.fillRect(x, 6, 2, h - 12); }
      if (kind === 'break') { g.fillStyle(0x6b3f22); for (let x = 12; x < w - 6; x += 22) { g.fillCircle(x, 12 + (x % 3) * 3, 3); g.fillCircle(x + 9, 20 - (x % 2) * 6, 2.4); } g.lineStyle(2, 0xb07a34, 1); g.strokeRoundedRect(1, 1, w - 2, h - 2, Math.min(8, h / 2)); }
      if (kind === 'gate') { g.fillStyle(0x8a6418); for (let x = 9; x < w - 4; x += 15) g.fillRect(x, 4, 5, h - 8); }
      if (kind === 'spring') { g.fillStyle(0xd9396b); g.fillRect(3, h - 7, w - 6, 5); g.fillStyle(0xffffff, 0.75); g.fillRoundedRect(7, 7, 8, h - 16, 4); for (let x = 24; x < w - 8; x += 26) g.fillCircle(x, 11, 3); g.lineStyle(2.5, INK, 1); g.strokeRoundedRect(1, 1, w - 2, h - 2, Math.min(8, h / 2)); }
    });
    return key;
  }

  makeFx() {
    const mk = (tint, extra = {}) => this.add.particles(0, 0, 'dot', Object.assign({ speed: { min: 70, max: 260 }, lifespan: { min: 250, max: 460 }, scale: { start: 0.9, end: 0 }, tint, emitting: false }, extra)).setDepth(12);
    this.fx = COLORS.map(c => mk(c));
    this.fxWhite = mk(0xffffff);
    this.fxInk = mk(INK);
    this.fxGold = mk(0xffcc3d, { speed: { min: 40, max: 170 }, scale: { start: 0.7, end: 0 } });
    this.fxDust = mk(0xb3a291, { speed: { min: 30, max: 110 }, angle: { min: 180, max: 360 }, lifespan: 340, scale: { start: 1, end: 0 }, alpha: { start: 0.8, end: 0 } });
    this.fxPuff = mk(0xffffff, { speed: { min: 40, max: 120 }, angle: { min: 60, max: 120 }, lifespan: 300, scale: { start: 1.1, end: 0 }, alpha: { start: 0.9, end: 0 } });
    this.fxChunk = mk(0x9b6b4a, { speed: { min: 60, max: 220 }, gravityY: 900, scale: { start: 1.1, end: 0.4 } });
    this.fxGate = mk(0xc99a2e, { speed: { min: 80, max: 280 }, gravityY: 800, scale: { start: 1.3, end: 0.4 } });
  }
  ring(x, y, color = 0xffffff, to = 1.8) {
    const r = this.add.image(x, y, 'ring').setDepth(12).setTint(color).setScale(0.3);
    this.tweens.add({ targets: r, scale: to, alpha: 0, duration: 260, ease: 'Cubic.out', onComplete: () => r.destroy() });
  }

  // ---------- nivel desde la grilla ----------
  ch(c, r) { return (r < 0 || r >= this.rows || c < 0 || c >= 18) ? '#' : this.grid[r][c]; }
  // el cuerpo del tanuki (34 px) es más ancho que una casilla (30 px): junto a una pared se corre para no quedar encimado
  fitX(c, r) {
    const b = k => BLOCK.includes(this.ch(k, r)) || BLOCK.includes(this.ch(k, r - 1));
    return c * T + T / 2 + (b(c - 1) ? 4 : 0) - (b(c + 1) ? 4 : 0);
  }
  blockAt(x, y) { return BLOCK.includes(this.ch(Math.floor(x / T), Math.floor(y / T))); }
  buildLevel() {
    const { grid, areas, secRanges } = LEVEL;
    this.grid = grid.map(r => r.split(''));
    this.rows = grid.length; this.LH = this.rows * T;
    this.areas = areas.map(a => Object.assign({}, a, { y0: a.r0 * T, y1: a.r1 * T }));
    this.secRanges = secRanges;
    this.plats = this.physics.add.staticGroup();
    this.movers = this.physics.add.group({ allowGravity: false, immovable: true });
    this.spikes = this.physics.add.staticGroup();
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.bullets = this.physics.add.group({ allowGravity: false });
    this.coinBodies = this.physics.add.group({ bounceX: 0.45, bounceY: 0.55, collideWorldBounds: true, dragX: 220 });
    // atravesables: solo sostienen a lo que viene cayendo desde arriba
    const oneWayOk = (o, seg) => seg.body.enable && (seg.kind !== 'oneway' || (o.body.velocity.y >= 0 && o.body.prev.y + o.body.height <= seg.body.top + 6));
    this.physics.add.collider(this.coinBodies, this.plats, null, oneWayOk);
    this.physics.add.collider(this.coinBodies, this.movers);
    this.coins = []; this.breakers = []; this.moverList = []; this.gates = { G: [], H: [] }; this.doors = []; this.exits = []; this.rewards = []; this.crates = []; this.finalDoor = null; this.oneways = []; this.stars = []; this.landings = [];

    // fondos
    const areaOf = r => this.areas.findIndex(a => r >= a.r0 && r < a.r1);
    secRanges.forEach(s => {
      const h = (s.r1 - s.r0) * T;
      this.add.rectangle(W / 2, s.r0 * T + h / 2, W, h, s.bg).setDepth(0);
      for (let i = 0; i < 4; i++) this.add.circle(30 + rng() * 480, s.r0 * T + rng() * h, 40 + rng() * 80, 0xffffff, 0.22).setDepth(0);
    });
    this.chaseIdx = this.areas.findIndex(a => a.kind === 'chase');
    const secOf = r => secRanges.find(s => r >= s.r0 && r < s.r1);

    // roca: cuerpos fusionados en rectángulos
    const used = this.grid.map(r => r.map(() => false));
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < 18; c++) {
      if (this.grid[r][c] !== '#' || used[r][c]) continue;
      let c1 = c; while (c1 + 1 < 18 && this.grid[r][c1 + 1] === '#' && !used[r][c1 + 1]) c1++;
      let r1 = r; outer: while (r1 + 1 < this.rows) { for (let k = c; k <= c1; k++) if (this.grid[r1 + 1][k] !== '#' || used[r1 + 1][k]) break outer; r1++; }
      for (let rr = r; rr <= r1; rr++) for (let k = c; k <= c1; k++) used[rr][k] = true;
      const z = this.add.zone((c + c1 + 1) * T / 2, (r + r1 + 1) * T / 2, (c1 - c + 1) * T, (r1 - r + 1) * T);
      this.physics.add.existing(z, true); this.plats.add(z); z.kind = 'solid';
    }
    this.drawTerrain();

    // resto de tiles
    for (let r = 0; r < this.rows; r++) {
      let c = 0;
      while (c < 18) {
        const t = this.grid[r][c];
        const run = ch => { let e = c; while (e + 1 < 18 && this.grid[r][e + 1] === ch) e++; return e; };
        const x = c * T, y = r * T, cx = x + T / 2, cy = y + T / 2;
        if (t === '=') {
          const e = run('='), w = (e - c + 1) * T, sec = secOf(r);
          const s = this.plats.create(x + w / 2, y + 7, this.platTex(sec && sec.cloud ? 'cloud' : 'oneway', w, 14)).setDepth(5);
          // cuerpo más grueso que el dibujo (48 px) para que no se atraviese cayendo rápido
          s.body.setSize(w, 48, false); s.body.setOffset(0, 0);
          s.kind = 'oneway'; Object.assign(s.body.checkCollision, { down: false, left: false, right: false });
          this.oneways.push(s);
          c = e + 1; continue;
        }
        if (t === 'b') {
          const e = run('b'), w = (e - c + 1) * T;
          const s = this.plats.create(x + w / 2, y + T / 2, this.platTex('break', w, T)).setDepth(5);
          s.refreshBody(); Object.assign(s, { kind: 'break', homeX: s.x, homeY: s.y, stand: 0, broken: false, stoodNow: false, c0: c, c1: e, r });
          this.breakers.push(s); c = e + 1; continue;
        }
        if (t === 'J') {
          const e = run('J'), w = (e - c + 1) * T;
          const s = this.plats.create(x + w / 2, y + T / 2, this.platTex('spring', w, T)).setDepth(5);
          s.refreshBody(); Object.assign(s, { kind: 'spring', c0: c, c1: e, r, homeY: s.y });
          c = e + 1; continue;
        }
        if (t === 'G' || t === 'H') {
          const e = run(t), w = (e - c + 1) * T;
          const s = this.plats.create(x + w / 2, y + T / 2, this.platTex('gate', w, T)).setDepth(5);
          s.refreshBody(); Object.assign(s, { kind: 'gate', c0: c, c1: e, r });
          this.gates[t].push(s); c = e + 1; continue;
        }
        if (t === 'M') {
          const e = run('M'), w = (e - c + 1) * T;
          let L = c; while (!BLOCK.includes(this.ch(L - 1, r))) L--;
          let R = e; while (!BLOCK.includes(this.ch(R + 1, r))) R++;
          this.addMover(L * T + w / 2, (R + 1) * T - w / 2, y, w, 90);
          for (let k = c; k <= e; k++) this.grid[r][k] = '.';
          c = e + 1; continue;
        }
        if (t === 'X') { const s = this.plats.create(cx, cy, 'crate').setDepth(5); s.refreshBody(); Object.assign(s, { kind: 'crate', hp: 2, c: c, r }); this.crates.push(s); this.grid[r][c] = '.'; c++; continue; }
        if (t === 'Q') { this.chaseStart = { x: cx, y: y + T, area: areaOf(r) }; this.grid[r][c] = '.'; c++; continue; }
        if (t === 'C') { this.chaseCP = { x: cx + 40, y: y + T - 29 }; this.grid[r][c] = '.'; c++; continue; }
        if (t === 'F') {
          const img = this.add.image(cx, y + T, 'doorF').setOrigin(0.5, 1).setDepth(4);
          this.finalDoor = { x: cx, y: y + T, img, t: 0, ring: this.add.graphics().setDepth(13), area: areaOf(r), final: true };
          this.grid[r][c] = '.'; c++; continue;
        }
        if (t === 'S') { const s = this.plats.create(cx, cy, 'switch').setDepth(5); s.refreshBody(); s.kind = 'switch'; s.used = false; }
        else if (t === '^') { const sp = this.spikes.create(cx, y + T - 11, 'spike').setDepth(6); sp.body.setSize(24, 12).setOffset(3, 10); }
        else if (t === 'v') { const sp = this.spikes.create(cx, y + 11, 'spike').setDepth(6).setFlipY(true); sp.body.setSize(24, 12).setOffset(3, 0); }
        else if (t === 'o') { this.addCoin(cx, cy); this.grid[r][c] = '.'; }
        else if (t === 'w' || t === 'h') { this.addWalker(c, r, areaOf(r), t === 'h'); this.grid[r][c] = '.'; }
        else if (t === 'f') { this.addFlyer(c, r, areaOf(r)); this.grid[r][c] = '.'; }
        else if (t === 'K') { this.addBoss(c, r, areaOf(r)); this.grid[r][c] = '.'; }
        else if (t === 'P') { this.spawn = { x: this.fitX(c, r), y: y + T - 29 }; this.grid[r][c] = '.'; }
        else if (t === '*' || t === '+') {
          const img = this.add.image(cx, cy, 'ufo').setDepth(11);
          const dome = this.add.image(cx, cy - 22, 'dome').setDepth(11.5);
          const st = { img, dome, x: cx, y: cy, r, area: areaOf(r), hidden: t === '+', taken: false, bob: 0 };
          if (st.hidden) { img.setVisible(false); dome.setVisible(false); }
          this.stars.push(st); this.grid[r][c] = '.';
        }
        else if (t === 'W') { this.landings.push({ x: this.fitX(c, r), y: y + T - 29, r, area: areaOf(r) }); this.grid[r][c] = '.'; }
        else if (t === 'D' || t === 'E') {
          const img = this.add.image(cx, y + T, 'door').setOrigin(0.5, 1).setDepth(4);
          const d = { x: cx, y: y + T, img, t: 0, ring: this.add.graphics().setDepth(13), area: areaOf(r) };
          (t === 'D' ? this.doors : this.exits).push(d); this.grid[r][c] = '.';
        }
        else if (t === 'R') {
          const gem = this.add.image(cx, cy, 'gem').setDepth(7);
          const cage = this.add.image(cx, cy, 'cage').setDepth(8);
          this.rewards.push({ x: cx, y: cy, gem, cage, area: areaOf(r), open: false, taken: false }); this.grid[r][c] = '.';
        }
        c++;
      }
    }
    // puertas: la más baja lleva al reto 1
    this.doors.sort((a, b) => b.y - a.y);
    this.doors.forEach((d, i) => { const ex = this.exits.find(e => this.areas[e.area].idx === i); d.target = ex; d.chIdx = i; if (ex) ex.target = d; });
    this.mainArea = this.areas[0];
    // cada estrella lleva al punto de llegada más cercano por encima, en la misma área; si no hay, es la estrella final
    this.stars.forEach(st => {
      const up = this.landings.filter(l => l.area === st.area && l.y < st.y).sort((a, b) => b.y - a.y);
      const nx = this.areas[st.area] && this.areas[st.area].next;
      st.target = up[0] || (nx != null ? this.landings.filter(l => l.area === nx).sort((a, b) => b.y - a.y)[0] : null) || null;
      const sec = this.areas[st.area] && this.areas[st.area].kind === 'main' ? this.secRanges.find(sr => st.r >= sr.r0 && st.r < sr.r1) : this.areas[st.area];
      st.sec = sec ? [sec.r0, sec.r1] : null;
    });
    if (this.finalDoor) this.finalDoor.target = this.chaseStart;
    // botón grande sobre cada puerta (también se puede tocar)
    this.doors.concat(this.exits, this.finalDoor ? [this.finalDoor] : []).forEach(d => {
      d.btn = this.add.image(d.x, d.y - 112, 'doorBtn').setDepth(14).setVisible(false).setInteractive({ useHandCursor: true });
      d.btn.on('pointerdown', () => { if (d.btn.visible) d.t = C.DOOR_TIME; });
    });
    // monstruo de la persecución
    const mon = this.add.tileSprite(W / 2, 0, W * 5, 200, 'monster').setOrigin(0.5, 0).setDepth(15).setVisible(false).setTilePosition(-W * 2, 0);
    const monBody = this.add.rectangle(W / 2, 0, W * 5, 1400, 0xe0466e).setOrigin(0.5, 0).setDepth(15).setVisible(false);
    this.blades = [140, 400].map(x => this.add.image(x, 0, 'blade').setDepth(15.5).setVisible(false));
    const eyes = [150, 390].map(x => ({ e: this.add.image(x, 0, 'eye').setDepth(16).setVisible(false), p: this.add.image(x, 0, 'pupil').setDepth(17).setVisible(false), x }));
    this.chase = { on: false, y: 0, img: mon, body: monBody, eyes, cp: null, wake: 0, lastRumble: 0 };
  }
  // el terreno se dibuja por partes (32 filas) solo cerca de la cámara: el nivel completo es muy alto para tenerlo entero en la GPU
  drawTerrain() {
    const R = this.rows, air = (c, r) => r >= 0 && r < R && c >= 0 && c < 18 && this.grid[r][c] !== '#';
    // la pared es la roca conectada a los bordes; lo demás son repisas sueltas
    const comp = this.grid.map(r => r.map(() => 0)), q = [[0, 0]]; comp[0][0] = 1;
    while (q.length) { const [r, c] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < R && cc >= 0 && cc < 18 && !comp[rr][cc] && this.grid[rr][cc] === '#') { comp[rr][cc] = 1; q.push([rr, cc]); } }); }
    const wall = (c, r) => r < 0 || r >= R || c < 0 || c >= 18 || comp[r][c] === 1;
    const loose = (c, r) => !air(c, r) && !wall(c, r);
    // zona de cada área (las salas de reto toman la zona de la sala donde está su puerta) y zona de cada fila (tramos hasta la mitad del relleno)
    const doorRows = []; this.grid.forEach((row, r) => row.forEach(ch => { if (ch === 'D') doorRows.push(r); })); doorRows.sort((a, b) => b - a);
    const areaRow = r => this.areas.findIndex(a => r >= a.r0 && r < a.r1);
    const zoneA = this.areas.map(a => a.zone != null ? a.zone : a.kind === 'challenge' && doorRows[a.idx] != null ? (this.areas[areaRow(doorRows[a.idx])] || {}).zone || 0 : 0);
    const sorted = this.areas.map((a, i) => i).sort((a, b) => this.areas[a].r0 - this.areas[b].r0), rowZone = new Array(R).fill(0);
    sorted.forEach((ai, k) => {
      const a = this.areas[ai], top = k ? Math.ceil((this.areas[sorted[k - 1]].r1 + a.r0) / 2) : 0, bot = k + 1 < sorted.length ? Math.ceil((a.r1 + this.areas[sorted[k + 1]].r0) / 2) : R;
      for (let r = top; r < bot; r++) rowZone[r] = zoneA[ai];
    });
    this.zoneOfRow = r => rowZone[Phaser.Math.Clamp(r, 0, R - 1)];
    this.terrain = { wall, loose, air, chunks: new Map(), CH: 32 };
    const bg = this.add.graphics().setDepth(1); // encimeras entre salas, encima de los gabinetes
    // puertas de gabinete: una textura por paleta que se repite (barato de dibujar); sigue a los lados en horizontal
    PALS.forEach((th, i) => { if (!this.textures.exists('cabTile' + i)) this.tex('cabTile' + i, 180, 120, g => {
      g.fillStyle(th.surface); g.fillRect(0, 0, 180, 120);
      g.lineStyle(3, th.node, 0.55); g.strokeRoundedRect(6, 6, 78, 108, 8); g.strokeRoundedRect(96, 6, 78, 108, 8);
      g.fillStyle(th.knob); g.fillCircle(74, 60, 4); g.fillCircle(106, 60, 4);
    }); });
    for (let r = 0; r < R;) { let e = r; while (e + 1 < R && rowZone[e + 1] === rowZone[r]) e++; this.add.tileSprite(-1800, r * T, W + 3600, (e - r + 1) * T, 'cabTile' + rowZone[r]).setOrigin(0, 0).setDepth(0).setTilePosition(-1800, r * T); r = e + 1; }
    for (let k = 0; k + 1 < sorted.length; k++) {
      const a = this.areas[sorted[k]], b = this.areas[sorted[k + 1]], y = (a.r1 * T + b.r0 * T) / 2, th = PALS[zoneA[sorted[k + 1]]];
      bg.fillStyle(th.node); bg.fillRect(-1800, y - 4, W + 3600, 20);
      bg.fillStyle(th.nodeHi); bg.fillRoundedRect(-1806, y - 16, W + 3612, 14, 5);
    }
    this.updateTerrain(true);
  }
  updateTerrain(force) {
    const tr = this.terrain; if (!tr) return;
    const cam = this.cameras.main, CHp = tr.CH * T, sy = cam.scrollY;
    if (!force && tr.lastY != null && Math.abs(sy - tr.lastY) < 120) return;
    tr.lastY = sy;
    const i0 = Math.max(0, Math.floor((sy - 600) / CHp)), i1 = Math.min(Math.ceil(this.rows / tr.CH) - 1, Math.floor((sy + VIEW.h + 600) / CHp));
    tr.chunks.forEach((rt, i) => { if (i < i0 - 1 || i > i1 + 1) { rt.destroy(); tr.chunks.delete(i); } });
    for (let i = i0; i <= i1; i++) if (!tr.chunks.has(i)) tr.chunks.set(i, this.drawChunk(i));
  }
  drawChunk(i) {
    const tr = this.terrain, { wall, loose } = tr, R = this.rows, r0 = i * tr.CH, rN = Math.min(R, r0 + tr.CH), pal = r => PALS[this.zoneOfRow(r)];
    const g = this.make.graphics({ x: 0, y: 0, add: false }), Y = r => (r - r0) * T;
    // borde claro siguiendo el contorno de la pared, un poco separado del hueco
    for (let r = r0; r < rN; r++) for (let c = 0, th = pal(r); c < 18; c++) {
      if (!wall(c, r)) continue;
      g.fillStyle(th.rim);
      if (!wall(c, r + 1) && wall(c, r - 1)) g.fillRect(c * T - 10, Y(r) + T - 11, T + 20, 5);
      if (!wall(c, r - 1) && wall(c, r + 1)) g.fillRect(c * T - 10, Y(r) + 6, T + 20, 5);
      if (!wall(c + 1, r) && wall(c - 1, r)) g.fillRect(c * T + T - 11, Y(r) - 10, 5, T + 20);
      if (!wall(c - 1, r) && wall(c + 1, r)) g.fillRect(c * T + 6, Y(r) - 10, 5, T + 20);
    }
    // hueco con degradado y azulejos de 60 px
    for (let r = r0; r < rN; r++) for (let c = 0, th = pal(r); c < 18; c++) {
      if (wall(c, r)) continue;
      const a = this.areas.find(a => r >= a.r0 && r < a.r1), k = a ? (r - a.r0) / Math.max(1, a.r1 - a.r0) : 0;
      g.fillStyle(lerpColor(th.hole, th.holeBot, k)); g.fillRect(c * T, Y(r), T, T);
      g.fillStyle(th.grout); if (r % 2 === 0) g.fillRect(c * T, Y(r), T, 2); if (c % 2 === 0) g.fillRect(c * T, Y(r), 2, T);
    }
    for (let r = r0; r < rN; r++) for (let c = 0, th = pal(r); c < 18; c++) {
      if (wall(c, r)) continue;
      [[0.26, 0], [0.15, 5], [0.07, 10]].forEach(([al, o]) => {
        g.fillStyle(th.edge, al);
        if (wall(c, r - 1)) g.fillRect(c * T, Y(r) + o, T, 5);
        if (wall(c, r + 1)) g.fillRect(c * T, Y(r) + T - o - 5, T, 5);
        if (wall(c - 1, r)) g.fillRect(c * T + o, Y(r), 5, T);
        if (wall(c + 1, r)) g.fillRect(c * T + T - o - 5, Y(r), 5, T);
      });
    }
    // repisas sueltas con tope de encimera y sombra debajo
    for (let r = r0; r < rN; r++) for (let c = 0, th = pal(r); c < 18; c++) {
      if (!loose(c, r)) continue;
      const up = loose(c, r - 1), dn = loose(c, r + 1), lf = loose(c - 1, r), rt = loose(c + 1, r);
      const Rr = 9, rad = { tl: !up && !lf ? Rr : 0, tr: !up && !rt ? Rr : 0, bl: !dn && !lf ? Rr : 0, br: !dn && !rt ? Rr : 0 };
      const x = c * T, y = Y(r);
      if (!dn) { g.fillStyle(th.edge, 0.18); g.fillRoundedRect(x + 2, y + 6, T - 4, T, { tl: 0, tr: 0, bl: rad.bl, br: rad.br }); }
      g.fillStyle(th.surface); g.fillRoundedRect(x, y, T, T, rad);
      if (!up) { g.fillStyle(th.nodeHi); g.fillRoundedRect(x, y, T, 9, { tl: rad.tl, tr: rad.tr, bl: 0, br: 0 }); }
      if (!dn) { g.fillStyle(th.node); g.fillRoundedRect(x, y + T - 5, T, 5, { tl: 0, tr: 0, bl: rad.bl, br: rad.br }); }
    }
    const rt = this.add.renderTexture(0, r0 * T, W, (rN - r0) * T).setOrigin(0, 0).setDepth(2);
    rt.draw(g, 0, 0); g.destroy();
    return rt;
  }
  addMover(min, max, y, w, spd) {
    const m = this.movers.create((min + max) / 2, y + 12, this.platTex('moving', w, 24)).setDepth(5);
    m.body.setAllowGravity(false); m.setImmovable(true); m.body.friction.x = 1;
    Object.assign(m, { minX: min, maxX: max, kind: 'moving', spd });
    m.setVelocityX(spd);
    this.moverList.push(m);
  }
  addWalker(c, r, area, hopper) {
    const ok = k => !BLOCK.includes(this.ch(k, r)) && STAND.includes(this.ch(k, r + 1)) && this.ch(k, r) !== '^';
    let L = c; while (ok(L - 1)) L--;
    let R = c; while (ok(R + 1)) R++;
    const e = this.enemies.create(c * T + T / 2, (r + 1) * T - 18, hopper ? 'hopper' : 'walker').setDepth(8);
    e.body.moves = false; e.body.setSize(36, 28).setOffset(5, 6);
    Object.assign(e, { kind: 'walker', hopper: !!hopper, hp: 2, minX: L * T + 22, maxX: (R + 1) * T - 22, dir: this.areas[area] && (this.areas[area].kind === 'room' || this.areas[area].kind === 'intro') ? -1 : rng() < 0.5 ? -1 : 1, speed: hopper ? 70 : 55, kx: 0, area, bx: c * T + T / 2, by: e.y, row: r, hopT: -rng() * C.HOP_EVERY });
  }
  addFlyer(c, r, area) {
    let L = c; while (!BLOCK.includes(this.ch(L - 1, r))) L--;
    let R = c; while (!BLOCK.includes(this.ch(R + 1, r))) R++;
    const x = c * T + T / 2, amp = Math.max(0, Math.min(80, x - L * T - 30, (R + 1) * T - x - 30));
    const e = this.enemies.create(x, r * T + T / 2, 'flyer').setDepth(8);
    e.body.moves = false; e.body.setSize(36, 66).setOffset(10, 6);
    Object.assign(e, { kind: 'flyer', hp: 2, bx: x, by: e.y, amp, ph: rng() * 6.28, kx: 0, area, row: r });
  }
  addBoss(c, r, area) {
    let rf = r; while (!BLOCK.includes(this.ch(c, rf + 1))) rf++;
    let rc = r; while (!BLOCK.includes(this.ch(c, rc - 1))) rc--;
    const x = c * T + T / 2, y = r * T + T / 2;
    // zona 1: rata del cereal (flota en su bowl y se lanza en picada); zona 2 en adelante: rata en patineta (patina por el piso)
    const skate = this.zoneOf(area) >= 1;
    const e = this.enemies.create(x, y, skate ? 'skater' : 'boss').setDepth(8);
    if (skate) e.body.setSize(84, 74).setOffset(18, 22); else e.body.setSize(90, 62).setOffset(15, 22);
    e.body.moves = false;
    const hp = skate ? 60 : 24; // la patinadora está al nivel del piso y recibe disparos más seguido: necesita más vida para que la pelea dure
    Object.assign(e, { kind: 'boss', hp, maxHp: hp, hx: x, hy: y, floorY: (rf + 1) * T, ceilY: rc * T, active2: false, state: 'idle', timer: 0, vx: 120, kx: 0, area, row: r, skate });
    if (skate) {
      // recorre todo el piso de pared a pared
      let L = c; while (!BLOCK.includes(this.ch(L - 1, rf))) L--;
      let R = c; while (!BLOCK.includes(this.ch(R + 1, rf))) R++;
      Object.assign(e, { minX: L * T + 56, maxX: (R + 1) * T - 56, jy: 0, jvy: 0, dir: 1, spd: 0, passes: 0, trail: 0 });
      e.y = e.floorY - 52;
    }
    e.bar = this.add.graphics().setDepth(13);
    this.bosses.push(e);
  }
  addCoin(x, y) {
    const c = this.add.image(x, y, 'coin').setDepth(4);
    c.by = y; c.ph = rng() * 6.28; c.alive = true; c.mag = null; c.tw = false;
    this.coins.push(c);
    return c;
  }

  // ---------- jugadores ----------
  addPlayer(idx, x, y) {
    const s = this.physics.add.sprite(x, y, 'p1').setVisible(false);
    s.body.setSize(34, 44).setOffset(13, 14);
    s.setCollideWorldBounds(true);
    const v = this.add.image(x, y, idx ? 'p2' : 'p1').setOrigin(0.5, 1).setDepth(10);
    const gun = this.add.image(x, y, 'gun').setDepth(11).setOrigin(0.15, 0.5);
    const hat = this.add.image(x, y, idx ? 'kasa2' : 'kasa').setOrigin(0.5, 0.8).setDepth(10.5);
    const p = { idx, s, v, gun, hat, coy: 0, buf: 0, prevHeld: false, cut: false, lastFlap: -9999, lastPress: -9999, flaps: 0, still: 0, shootT: 0, retarget: 0,
      dead: false, inv: 0, face: 1, safe: { x, y }, ground: null, target: null, bubble: null, wasG: true, airVy: 0, ci: 0, doorCD: 0,
      puff: false, ps: 1, sx: 1, sy: 1, svx: 0, svy: 0, runPh: 0, kick: 0, hp: C.HEARTS, knock: 0 };
    this.physics.add.collider(s, this.plats, (ps, seg) => {
      const b = ps.body;
      if ((b.blocked.down || b.touching.down) && b.bottom <= seg.body.top + 6) { p.ground = seg; if (seg.kind === 'break') seg.stoodNow = true; if (seg.kind === 'spring') p.spring = seg; }
      if (seg.kind === 'switch' && !seg.used && (b.blocked.up || b.touching.up) && b.top >= seg.body.bottom - 8) this.hitSwitch(seg);
    }, (ps, seg) => {
      if (!seg.body.enable) return false;
      const b = ps.body;
      // atravesable: solo te sostiene si en el paso anterior tus pies estaban por encima (con 10 px de tolerancia)
      if (seg.kind === 'oneway') return b.velocity.y >= 0 && b.prev.y + b.height <= seg.body.top + 10;
      // corrección de esquina: si rozas un borde subiendo, te desliza hacia la abertura
      if (b.velocity.y < 0 && b.top > seg.body.bottom - 14) {
        const dr = b.right - seg.body.left, dl = seg.body.right - b.left;
        if (dr > 0 && dr < 14 && !this.blockAt(seg.body.left - 2, seg.body.bottom - 4)) { ps.x -= dr + 1; b.x -= dr + 1; return false; }
        if (dl > 0 && dl < 14 && !this.blockAt(seg.body.right + 2, seg.body.bottom - 4)) { ps.x += dl + 1; b.x += dl + 1; return false; }
      }
      return true;
    });
    this.physics.add.collider(s, this.movers, (ps, m) => { if (ps.body.touching.down) p.ground = m; });
    this.physics.add.overlap(s, this.enemies, (ps, e) => this.hurtPlayer(p, e.x, e.y));
    this.physics.add.overlap(s, this.spikes, (ps, sp) => this.hurtPlayer(p, ps.x, sp.flipY ? sp.y - 40 : sp.y + 40));
    this.players.push(p);
    if (idx === 0) {
      // las bolitas no se destruyen: golpean, rebotan, caen y se desvanecen
      this.physics.add.overlap(this.bullets, this.enemies, (bl, en) => {
        if (bl.spent) return;
        const d = Math.sign(bl.body.velocity.x) || 1; this.splat(bl.x, bl.y, bl.ci, 4); this.hurt(en, d);
        this.spendBullet(bl, (Math.sign(bl.x - en.x) || -d) * Phaser.Math.Between(140, 300), -Phaser.Math.Between(260, 480));
      });
      this.physics.add.collider(this.bullets, this.plats, (bl, seg) => {
        if (bl.spent) return;
        this.splat(bl.x, bl.y, bl.ci, 3); if (seg.kind === 'crate') this.hitCrate(seg);
        this.spendBullet(bl);
      }, (bl, seg) => seg.body.enable && (seg.kind !== 'oneway' || (bl.spent && bl.body.velocity.y >= 0 && bl.body.prev.y + bl.body.height <= seg.body.top + 6)));
      this.physics.add.collider(this.bullets, this.movers, bl => { if (!bl.spent) { this.splat(bl.x, bl.y, bl.ci, 3); this.spendBullet(bl); } });
    }
    return p;
  }

  setupInput() {
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,SPACE,Z,W,A,D,R,C,ONE,TWO,THREE,FOUR,FIVE,SIX,SEVEN,EIGHT,NINE,ZERO');
    this.input.addPointer(2);
    const d = this.sys.game.device;
    this.isTouch = d.input.touch && !d.os.desktop;
    this.input.on('pointerdown', ptr => {
      Sfx.init(); if (!this.won && !this.riding) Poki.start(); if (ptr.wasTouch && !this.isTouch) { this.isTouch = true; this.showButtons(true); }
      // un dedo que empieza en la zona del slider lo controla hasta que se levante
      const sl = this.slider;
      if (this.isTouch && sl.id === null && Math.abs(ptr.x - sl.x) < 160 * sl.sc && ptr.y > sl.y - 90 * sl.sc) sl.id = ptr.id;
    });
    this.input.on('pointerup', ptr => { if (ptr.id === this.slider.id) this.slider.id = null; });
    this.input.keyboard.on('keydown', () => { Sfx.init(); if (!this.won && !this.riding) Poki.start(); });
    this.touch = { left: false, right: false, jump: false };
  }
  readTouch() {
    const t = this.touch; t.left = t.right = t.jump = false;
    if (!this.isTouch) return;
    const sl = this.slider; let dx = 0, held = false;
    for (const ptr of this.input.manager.pointers) {
      if (!ptr.isDown) continue;
      if (ptr.id === sl.id) { held = true; dx = Phaser.Math.Clamp(ptr.x - sl.x, -sl.range, sl.range); }
      else if (ptr.y > 100) t.jump = true; // cualquier otra parte de la pantalla (menos la barra de arriba)
    }
    if (sl.id !== null && !held) sl.id = null;
    if (dx < -14) t.left = true; else if (dx > 14) t.right = true;
    sl.dx += (dx - sl.dx) * (held ? 0.6 : 0.35);
    this.sliderKnob.setX(sl.x + sl.dx).setAlpha(held ? 1 : 0.75); this.sliderTrack.setAlpha(held ? 1 : 0.7);
  }
  readInput(p) {
    const k = this.keys, t = this.touch;
    if (p.idx === 1) return { left: k.A.isDown, right: k.D.isDown, jump: k.W.isDown };
    return { left: k.LEFT.isDown || t.left, right: k.RIGHT.isDown || t.right, jump: k.UP.isDown || k.SPACE.isDown || k.Z.isDown || t.jump };
  }

  // ---------- UI ----------
  setupUI() {
    this.coinIcon = this.add.image(W - 150, 46, 'coin').setScrollFactor(0).setDepth(205).setScale(0.95);
    this.coinText = this.add.text(W - 122, 46, '0', { fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '36px', fontStyle: '900', color: '#ffffff', stroke: '#1d1b26', strokeThickness: 7 }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(205);
    this.prog = this.add.graphics().setScrollFactor(0).setDepth(100);
    this.barChest = this.add.image(0, 0, 'chest').setScrollFactor(0).setDepth(101).setScale(0.55);
    this.hearts = [0, 1].map(row => Array.from({ length: C.HEARTS }, (_, i) => this.add.image(34 + i * 36, 46 + row * 40, 'heart').setScrollFactor(0).setDepth(100).setVisible(row === 0)));
    this.lastHp = [C.HEARTS, C.HEARTS];
    // táctil: el slider de abajo a la izquierda mueve; tocar en cualquier otra parte salta
    this.slider = { x: 150, y: 820, range: 70, id: null, dx: 0, sc: 1 };
    this.sliderTrack = this.add.image(this.slider.x, this.slider.y, 'sliderTrack').setScrollFactor(0).setDepth(100);
    this.sliderKnob = this.add.image(this.slider.x, this.slider.y, 'sliderKnob').setScrollFactor(0).setDepth(101);
    this.showButtons(this.isTouch);
  }
  drawHearts() {
    this.players.forEach(p => {
      const row = this.hearts[p.idx];
      row.forEach((h, i) => {
        h.setVisible(true).setTexture(i < p.hp ? 'heart' : 'heartE');
        if (p.idx === 1) h.setTint(0xb9b2cc);
      });
      if (p.hp < this.lastHp[p.idx]) { const h = row[p.hp]; if (h) { h.setScale(1.6); this.tweens.add({ targets: h, scale: 1, duration: 250, ease: 'Back.out' }); } }
      this.lastHp[p.idx] = p.hp;
    });
  }
  showButtons(v) { [this.sliderTrack, this.sliderKnob].forEach(b => b.setVisible(v)); }
  // barra del mundo: un punto por sala y el cofre al final
  barY() { return VIEW.land ? 46 : 112; }
  zoneRooms(z) { return this.rooms.filter(a => this.zoneOf(a) === z); }
  // en horizontal la barra se centra en el hueco entre los corazones y las monedas, y se achica si no cabe
  worldBarX(i) {
    const n = this.barN || 1; let sp = n > 12 ? 24 : 28, cx = VIEW.w / 2;
    if (VIEW.land) {
      const L = 34 + (C.HEARTS - 1) * 36 + 30, R = this.coinIcon.x - 30;
      cx = (L + R) / 2; sp = Math.min(sp, (R - L) / (n + 1.6));
    }
    return cx - ((n + 0.8) * sp) / 2 + i * sp;
  }
  drawProgress() {
    const g = this.prog; g.clear();
    // en una sala de reto se muestra la zona de la sala de donde vino
    let ai = this.areaIdx; if (this.rooms.indexOf(ai) < 0 && this.lastRoom != null) ai = this.lastRoom;
    const zr = this.zoneRooms(this.zoneOf(ai)), n = zr.length; this.barN = n;
    if (n < 2) { this.barChest.setVisible(false); return; }
    this.barChest.setVisible(true);
    const ri = this.riding ? zr.indexOf(this.riding.area) : -1;
    const cur = Math.max(0, zr.indexOf(ai)), done = this.worldDone ? n : ri >= 0 ? ri + 1 : cur, y = this.barY(), t = this.time.now;
    g.lineStyle(6, INK, 0.3); g.lineBetween(this.worldBarX(0), y, this.worldBarX(n), y);
    g.lineStyle(6, 0xffcc3d, 1); if (done > 0) g.lineBetween(this.worldBarX(0), y, this.worldBarX(Math.min(done, n)), y);
    for (let i = 0; i < n; i++) {
      const x = this.worldBarX(i);
      if (i < done) { g.fillStyle(0xffcc3d); g.fillCircle(x, y, 8); g.lineStyle(2, INK, 0.9); g.strokeCircle(x, y, 8); }
      else if (i === cur) { const r = 9 + Math.sin(t / 180) * 1.5; g.fillStyle(0xffffff); g.fillCircle(x, y, r); g.lineStyle(3, INK, 1); g.strokeCircle(x, y, r); }
      else { g.fillStyle(0xffffff, 0.55); g.fillCircle(x, y, 6); g.lineStyle(2, INK, 0.45); g.strokeCircle(x, y, 6); }
    }
    this.barChest.setPosition(this.worldBarX(n) + 6, y - 2);
  }
  // al terminar una sala: la barra grande con el porcentaje y el cofre (no detiene el juego)
  showRoomProgress(done, n, zoneEnd) {
    if (n < 2) return;
    const from = (done - 1) / n, to = done / n, y = 236, bw = 360, bx = VIEW.w / 2 - bw / 2 - 24, D = 150;
    const box = this.add.container(0, 0).setScrollFactor(0).setDepth(D).setAlpha(0);
    const g = this.add.graphics();
    const chest = this.add.image(bx + bw + 40, y - 6, 'chest').setScale(1.15);
    const txt = this.add.text(VIEW.w / 2 - 24, y - 52, Math.round(from * 100) + '%', { fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '44px', fontStyle: '900', color: '#ffffff', stroke: '#1d1b26', strokeThickness: 9 }).setOrigin(0.5);
    box.add([g, chest, txt]);
    const draw = f => {
      g.clear();
      g.fillStyle(INK, 0.75); g.fillRoundedRect(bx - 6, y - 20, bw + 12, 40, 20);
      g.fillStyle(0xffcc3d); g.fillRoundedRect(bx, y - 14, Math.max(28, bw * f), 28, 14);
      g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(bx + 8, y - 10, Math.max(12, bw * f - 16), 7, 4);
      for (let i = 1; i < n; i++) { const x = bx + bw * i / n; g.fillStyle(INK, 0.35); g.fillRect(x - 1.5, y - 14, 3, 28); }
    };
    draw(from);
    box.y = -30;
    this.tweens.add({ targets: box, alpha: 1, y: 0, duration: 220, ease: 'Back.out' });
    const st = { f: from };
    this.tweens.add({ targets: st, f: to, delay: 280, duration: 620, ease: 'Cubic.out',
      onUpdate: () => { draw(st.f); txt.setText(Math.round(st.f * 100) + '%'); },
      onComplete: () => {
        Sfx.appear(); txt.setScale(1.35); this.tweens.add({ targets: txt, scale: 1, duration: 220, ease: 'Back.out' });
        this.tweens.add({ targets: chest, angle: { from: -14, to: 0 }, scale: { from: 1.45, to: 1.15 }, duration: 320, ease: 'Back.out' });
        // fin de zona: el frasco se abre y suelta monedas que vuelan al contador (sin detener el juego)
        if (zoneEnd) this.time.delayedCall(350, () => {
          chest.setTexture('chestOpen'); Sfx.open(); Sfx.boom(); this.cameras.main.flash(160, 255, 240, 200);
          this.tweens.add({ targets: chest, scaleX: { from: 1.6, to: 1.15 }, scaleY: { from: 0.8, to: 1.15 }, duration: 380, ease: 'Back.out' });
          for (let i = 0; i < 20; i++) {
            const c = this.add.image(chest.x, chest.y, 'coin').setScrollFactor(0).setDepth(D + 1).setScale(0.8);
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, d = 70 + Math.random() * 110;
            this.tweens.add({ targets: c, x: chest.x + Math.cos(a) * d, y: chest.y + Math.sin(a) * d, duration: 320, ease: 'Cubic.out' });
            this.tweens.add({ targets: c, x: this.coinIcon.x, y: this.coinIcon.y, scale: 0.55, delay: 380 + i * 30, duration: 340, ease: 'Cubic.in',
              onComplete: () => { c.destroy(); this.coinCount++; this.coinText.setText(String(this.coinCount)); this.placeCoinIcon(); Sfx.coin(i); } });
          }
        });
      } });
    this.tweens.add({ targets: box, alpha: 0, y: -24, delay: zoneEnd ? 2900 : 2000, duration: 260, onComplete: () => box.destroy() });
  }

  // ---------- tutorial sin textos: una mano toca el botón (táctil) o la tecla aparece sobre el tanuki (teclado) ----------
  updateTutorial(time) {
    const p = this.players[0];
    if (!this.tut || this.tut.area !== this.areaIdx) this.tut = { area: this.areaIdx, at: time, jumps0: p.jumpN || 0, flaps0: p.flapN || 0 };
    const pos = this.rooms.indexOf(this.areaIdx), tut = this.tut;
    let want = null;
    if (!p.dead && !this.riding && !this.won && (pos === 0 || time - tut.at > 500)) {
      if (pos === 0) {
        // todo en blanco mientras queda el enemigo; al derrotarlo se ilumina la flecha hacia el UFO
        const st = this.stars.find(t => t.area === this.areaIdx && !t.taken);
        want = this.enemies.getChildren().some(e => e.active && e.area === this.areaIdx) ? 'idle' : (st && st.x < p.s.x ? 'left' : 'right');
      } else if (pos === 1) {
        if ((p.jumpN || 0) === tut.jumps0) want = 'jump';
        else if ((p.flapN || 0) - tut.flaps0 < 2) want = 'jump2';
      }
    }
    this.setHint(want);
    this.placeHint();
    // sala 1: un dedo apunta al UFO desde arriba cuando termina de aparecer
    const ufo = pos === 0 && !this.riding && !this.won ? this.stars.find(t => t.area === this.areaIdx && !t.taken && !t.hidden && !t.popping && t.shownAt) : null;
    if (ufo && !this.pointer) {
      this.pointer = this.add.image(ufo.img.x, ufo.img.y - 50, 'hand').setFlipY(true).setOrigin(0.4, 1).setDepth(60).setAlpha(0);
      this.tweens.add({ targets: this.pointer, alpha: 1, duration: 200 });
    } else if (!ufo && this.pointer) { const pt = this.pointer; this.pointer = null; this.tweens.add({ targets: pt, alpha: 0, duration: 120, onComplete: () => pt.destroy() }); }
    if (ufo && this.pointer) {
      // saltitos rítmicos: sube y cae en arco, se apoya un instante con un leve aplastón
      const ph = (time % 440) / 440, u = Math.min(ph / 0.72, 1), hop = ph < 0.72 ? 4 * u * (1 - u) : 0;
      const sq = ph >= 0.72 ? Math.sin((ph - 0.72) / 0.28 * Math.PI) * 0.12 : 0;
      this.pointer.setPosition(ufo.img.x, ufo.img.y - 50 - hop * 14).setScale(1 + sq * 0.5, 1 - sq);
    }
  }
  // panel de controles en el espacio vacío arriba o abajo de la sala: teclado (flechas y WASD) o controles táctiles
  setHint(kind) {
    const cur = this.hint ? this.hint.kind : null;
    if (cur === kind) return;
    if (this.hint) { const old = this.hint; this.tweens.killTweensOf(old.keys); this.tweens.add({ targets: old.box, alpha: 0, duration: 150, onComplete: () => old.box.destroy() }); this.hint = null; }
    if (!kind) return;
    const fast = kind === 'jump2', period = fast ? 170 : 620, acts = kind === 'idle' ? [] : kind === 'move' ? ['L', 'R'] : [kind === 'right' ? 'R' : kind === 'left' ? 'L' : 'U'];
    const box = this.add.container(VIEW.w / 2, 0).setScrollFactor(0).setDepth(130).setAlpha(0), keys = [];
    let pw, ph;
    if (this.isTouch) {
      pw = 280; ph = 92;
      box.add(this.add.rectangle(0, 0, pw, ph, INK, 0.6).setStrokeStyle(2, 0xffffff, 0.25));
      for (let i = -2; i <= 2; i++) box.add(this.add.circle(36, i * 14, 2.5, 0xffffff, 0.5));
      // slider: la perilla se desliza hacia el lado que toca
      const tr = this.add.image(-58, 4, 'sliderTrack').setScale(0.6), kn = this.add.image(-58, 4, 'sliderKnob').setScale(0.6);
      box.add([tr, kn]);
      const dir = acts.includes('R') && !acts.includes('L') ? 1 : acts.includes('L') && !acts.includes('R') ? -1 : 0;
      if (dir) { kn.setTint(0xffcf3a); this.tweens.add({ targets: kn, x: -58 + dir * 40, duration: 260, ease: 'Quad.out', yoyo: true, hold: 300, repeat: -1, repeatDelay: 200 }); }
      // tocar en cualquier parte: un dedo que toca un punto
      const tapOn = acts.includes('U'), spot = this.add.circle(96, 18, 15, tapOn ? 0xffcf3a : 0xffffff, tapOn ? 1 : 0.85);
      const hand = this.add.image(102, 14, 'hand').setFlipY(true).setOrigin(0.4, 1).setScale(0.55);
      box.add([spot, hand]);
      if (tapOn) {
        this.tweens.add({ targets: hand, y: 2, duration: fast ? 60 : 140, yoyo: true, repeat: -1, repeatDelay: period - (fast ? 120 : 280), ease: 'Quad.in' });
        this.tweens.add({ targets: spot, scale: 1.25, duration: fast ? 60 : 140, yoyo: true, repeat: -1, repeatDelay: period - (fast ? 120 : 280) });
      }
    } else {
      pw = 360; ph = 122;
      box.add(this.add.rectangle(0, 0, pw, ph, INK, 0.6).setStrokeStyle(2, 0xffffff, 0.25));
      for (let i = -2; i <= 2; i++) box.add(this.add.circle(0, i * 16, 2.5, 0xffffff, 0.5));
      const cap = (x, y, glyph, id) => {
        const c = this.add.container(x, y);
        const k = this.add.image(0, 0, 'kcap'); c.add(k);
        if (glyph.length === 1) c.add(this.add.text(0, -3, glyph, { fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '24px', fontStyle: '900', color: '#1d1b26' }).setOrigin(0.5));
        else c.add(this.add.image(0, -3, glyph));
        box.add(c);
        if (acts.includes(id)) { k.setTint(0xffcf3a); keys.push(c); c.baseY = y; c.baseS = 1; c.ph = acts.indexOf(id); }
      };
      const L = -92, Rr = 92, dx = 52, top = -27, bot = 27;
      cap(L, top, 'gU', 'U'); cap(L - dx, bot, 'gL', 'L'); cap(L + dx, bot, 'gR', 'R');
      cap(Rr, top, 'W', 'U'); cap(Rr - dx, bot, 'A', 'L'); cap(Rr + dx, bot, 'D', 'R');
    }
    keys.forEach(k => this.tweens.add({ targets: k, y: k.baseY + 4, scaleY: k.baseS * 0.86, scaleX: k.baseS * 1.04, duration: fast ? 60 : 120, yoyo: true, repeat: -1, repeatDelay: period - (fast ? 120 : 240), delay: (k.ph || 0) * period / 2 }));
    this.tweens.add({ targets: box, alpha: 1, duration: 200 });
    this.hint = { kind, box, keys, pw, ph };
    this.placeHint();
  }
  // el panel va en el hueco más grande entre el marcador de arriba, la sala y el borde de abajo (o los botones táctiles)
  placeHint() {
    const h = this.hint; if (!h) return;
    const a = this.areas[this.areaIdx], cam = this.cameras.main;
    const top = a.y0 - cam.scrollY, bot = a.y1 - cam.scrollY;
    const lowEnd = this.isTouch && !VIEW.land ? this.slider.y - 50 : VIEW.h - 10;
    const gaps = [[VIEW.land ? 80 : 136, top - 8], [bot + 8, lowEnd]].map(([g0, g1]) => ({ g0, g1, h: g1 - g0 })).sort((x, y) => y.h - x.h);
    const g = gaps[0], sc = Phaser.Math.Clamp((g.h - 8) / h.ph, 0.55, 1);
    h.box.setPosition(VIEW.w / 2, (g.g0 + g.g1) / 2).setScale(sc);
  }

  // ---------- update ----------
  hitstop(ms) { this.hsUntil = Math.max(this.hsUntil, this.time.now + ms); this.physics.world.pause(); }
  update(time, delta) {
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.R)) { this.scene.restart(); return; }
    if (this.won) {
      if (time > this.wonAt + 900 && (k.SPACE.isDown || k.UP.isDown || this.input.activePointer.isDown)) this.scene.restart();
      return;
    }
    this.updateTerrain(false);
    if (time < this.hsUntil || this.transit) return;
    if (this.riding) { this.updateRide(time); this.drawProgress(); return; }
    if (this.rooms.indexOf(this.areaIdx) >= 0) this.lastRoom = this.areaIdx;
    this.applyZoneColor();
    if (this.physics.world.isPaused) this.physics.world.resume();
    const dt = Math.min(delta, 50) / 1000, ms = dt * 1000;

    if (!POKI_BUILD) this.debugKeys();
    this.measureRoom();
    if (this.players.length === 1 && (k.A.isDown || k.D.isDown || k.W.isDown)) {
      const p1 = this.players[0], p2 = this.addPlayer(1, p1.s.x, p1.s.y - 10);
      p2.inv = C.INVULN; this.showBubble(p2);
    }
    this.readTouch();
    this.players.forEach(p => this.updatePlayer(p, dt, time));
    this.updateDoors(ms);
    this.updateBreakers(ms);
    this.moverList.forEach(m => { if (m.x <= m.minX && m.body.velocity.x < 0) m.setVelocityX(m.spd); else if (m.x >= m.maxX && m.body.velocity.x > 0) m.setVelocityX(-m.spd); });
    this.updateEnemies(dt, time);
    this.updateBullets(ms);
    this.updateCoins(dt, time);
    this.updateRewards(time);
    this.updateChase(dt, time);
    this.updateCamera(dt);
    this.drawHearts();
    this.drawProgress();
    this.placeCoinIcon();
    this.updateTutorial(time);
    this.players.forEach(p => { p.ground = null; });
    this.stars.forEach(st => {
      if (st.taken || st.hidden || st.area !== this.areaIdx) return;
      if (!st.popping) { const by = st.y + Math.sin(time / 320) * 6; st.img.setPosition(st.x, by).setRotation(Math.sin(time / 520) * 0.05); st.dome.setPosition(st.x, by - 22).setRotation(st.img.rotation); }
      st.img.setTexture(Math.floor(time / 220) % 2 ? 'ufo2' : 'ufo');
      if (!st.popping && this.players.some(p => !p.dead && Math.abs(p.s.x - st.x) < 40 && p.s.y > st.y - 30 && p.s.y - st.y < 95 && !this.blocked(st.x, st.y + 18, p.s.x, p.s.y))) this.startRide(st);
    });
  }
  debugKeys() {
    const k = this.keys, keys = [k.ONE, k.TWO, k.THREE, k.FOUR, k.FIVE, k.SIX, k.SEVEN, k.EIGHT, k.NINE, k.ZERO];
    keys.forEach((key, n) => {
      if (!Phaser.Input.Keyboard.JustDown(key) || this.rooms[n] == null) return;
      const ai = this.rooms[n], l = this.landings.filter(l => l.area === ai).sort((a, b) => b.y - a.y)[0] || (ai === this.rooms[0] ? this.spawn : null);
      if (l) this.teleport(l.x, l.y, ai, false);
    });
    if (Phaser.Input.Keyboard.JustDown(k.C) && this.chaseStart) { const q = this.chaseStart; this.teleport(q.x + 50, q.y - 29, q.area, false); }
  }

  updatePlayer(p, dt, time) {
    if (p.dead) return;
    const s = p.s, b = s.body, inp = this.readInput(p), ms = dt * 1000;
    // red de seguridad: si en un cuadro largo los pies cruzaron una plataforma atravesable, aterrizar en ella
    if (p.lastBottom != null && b.bottom > p.lastBottom && b.bottom - p.lastBottom < 120) {
      for (const ow of this.oneways) {
        const top = ow.body.top;
        if (ow.body.enable && b.right > ow.body.left + 2 && b.left < ow.body.right - 2 && p.lastBottom <= top + 10 && b.bottom > top + 10) {
          b.reset(s.x, top - 28); b.blocked.down = true; p.ground = ow; break;
        }
      }
    }
    const grounded = b.blocked.down || b.touching.down;
    const jp = inp.jump && !p.prevHeld; p.prevHeld = inp.jump;
    if (inp.jump) p.lastPress = time;
    if (jp) p.buf = C.BUFFER;
    if (grounded) { p.coy = C.COYOTE; p.flaps = 0; } else p.coy -= ms;
    let vx = b.velocity.x, vy = b.velocity.y;

    // aterrizaje
    if (grounded && !p.wasG) {
      const impact = Phaser.Math.Clamp(p.airVy / 900, 0.25, 1);
      p.svx += 9 * impact; p.svy -= 9 * impact;
      this.fxDust.explode(Math.round(4 + impact * 6), s.x, b.bottom - 2);
      if (p.puff) { p.puff = false; this.fxPuff.explode(6, s.x + p.face * 20, s.y); Sfx.deflate(); }
      if (impact > 0.4) Sfx.land();
      p.airVy = 0;
    }
    if (!grounded) p.airVy = Math.max(p.airVy, vy);

    p.knock -= ms;
    const dir = p.knock > 0 ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const maxRun = p.puff ? C.RUN * C.PUFF_RUN : C.RUN;
    if (dir) {
      const a = grounded ? C.ACC_G : C.ACC_A;
      vx = approach(vx, dir * maxRun, (Math.sign(vx) === -dir ? a * 2.2 : a) * dt);
      p.face = dir;
    } else if (p.knock <= 0) vx = approach(vx, 0, (grounded ? C.DEC_G : C.DEC_A) * dt);

    // gelatina: al pisarla te lanza muy alto (no depende de tocar saltar)
    if (p.spring && grounded) {
      const sp = p.spring; p.spring = null;
      vy = -C.SPRING_V; p.coy = 0; p.buf = 0; p.cut = false; p.puff = false; p.svx -= 10; p.svy += 14; p.jumpN = (p.jumpN || 0) + 1;
      Sfx.boing(); this.fxPuff.explode(8, s.x, b.bottom); this.ring(s.x, b.bottom, 0xff9ab5, 1.6);
      this.tweens.killTweensOf(sp); sp.setScale(1.12, 0.7); sp.y = sp.homeY + 5;
      this.tweens.add({ targets: sp, scaleX: 1, scaleY: 1, y: sp.homeY, duration: 380, ease: 'Elastic.out' });
    } else p.spring = null;
    // salto e inflado (máx. 3 impulsos en el aire, cada uno más corto)
    if (p.buf > 0 && p.coy > 0 && vy > -C.SPRING_V + 50) {
      vy = -C.JUMP_V; p.buf = 0; p.coy = 0; p.cut = true; p.puff = false;
      p.svx -= 7; p.svy += 9;
      Sfx.jump(); this.fxDust.explode(6, s.x, b.bottom - 2); p.jumpN = (p.jumpN || 0) + 1;
    } else if (!grounded && p.coy <= 0) {
      const tap = jp && time - p.lastFlap > C.PUFF_TAP_MIN;
      const hold = inp.jump && vy > -150 && time - p.lastFlap > C.PUFF_HOLD_EVERY;
      if (tap || hold) {
        if (!p.puff) { p.puff = true; Sfx.puff(); p.svx += 6; p.svy += 6; } else Sfx.flap(1);
        vy = Math.min(vy, tap ? -C.FLAP_TAP : -C.FLAP_HOLD); p.flaps++; p.flapN = (p.flapN || 0) + 1;
        p.lastFlap = time; p.cut = false; if (!tap) p.buf = 0;
        p.svx += 4; p.svy -= 4;
        this.fxPuff.explode(3, s.x, b.bottom);
      }
    }
    // al soltar, se desinfla y cae
    if (p.puff && !grounded && time - p.lastPress > C.DEFLATE_AFTER) {
      p.puff = false; Sfx.deflate(); this.fxPuff.explode(5, s.x - p.face * 18, s.y - 6); p.svx -= 5; p.svy += 5;
    }
    if (!inp.jump && p.cut && vy < 0) { vy *= C.JUMP_CUT; p.cut = false; }
    if (vy >= 0) p.cut = false;

    let g = 0;
    if (p.puff) g = C.PUFF_GRAV - C.GRAV;
    else if (inp.jump && Math.abs(vy) < C.APEX_BAND) g = C.GRAV * (C.APEX_GRAV - 1);
    else if (vy > 0 && !inp.jump) g = C.GRAV * (C.FALL_GRAV - 1);
    b.setGravityY(g);
    const maxF = p.puff ? C.PUFF_FALL : C.MAX_FALL;
    if (vy > maxF) vy = approach(vy, maxF, 3500 * dt);
    b.setVelocity(vx, vy);
    p.buf -= ms;
    p.wasG = grounded;
    p.lastBottom = b.bottom;
    p.grounded = grounded; p.dir = dir;

    // disparo: solo parado en el suelo
    const still = grounded && dir === 0;
    p.still = still ? p.still + ms : 0;
    p.shootT -= ms; p.retarget -= ms;
    if (p.still >= C.STILL_DELAY) {
      if (p.retarget <= 0 || !p.target || !p.target.active) { p.target = this.findTarget(p); p.retarget = 100; }
      if (p.target && p.shootT <= 0) { this.fire(p, p.target); p.shootT = C.SHOOT_EVERY; }
    } else p.target = null;

    let ang = p.face > 0 ? 0 : Math.PI;
    if (p.target && p.target.active) { ang = Phaser.Math.Angle.Between(s.x, s.y + 6, p.target.x, p.target.y); p.face = Math.cos(ang) >= 0 ? 1 : -1; }

    // visual: resorte de squash & stretch
    const K = 320, D = 15;
    p.svx += ((1 - p.sx) * K - p.svx * D) * dt; p.sx += p.svx * dt;
    p.svy += ((1 - p.sy) * K - p.svy * D) * dt; p.sy += p.svy * dt;
    let stretch = 1;
    if (!grounded && !p.puff) stretch = 1 + Phaser.Math.Clamp(-vy / C.JUMP_V, -0.3, 1) * 0.14;
    p.ps += ((p.puff ? C.PUFF_SCALE : 1) - p.ps) * (1 - Math.exp(-14 * dt));
    let breathe = 0, bob = 0;
    if (grounded && !dir) breathe = Math.sin(time / 260) * 0.03;
    if (grounded && dir) { p.runPh += dt * 17; bob = Math.abs(Math.sin(p.runPh)) * 5; }
    if (p.puff) bob = Math.sin(time / 120) * 2;
    p.kick = approach(p.kick, 0, 60 * dt);
    const v = p.v;
    v.setTexture((p.idx ? 'p2' : 'p1') + (p.puff ? 'f' : ''));
    v.setScale(p.ps * p.sx * (1 - breathe * 0.5) / Math.sqrt(stretch), p.ps * p.sy * (1 + breathe) * stretch);
    v.setPosition(s.x - Math.cos(ang) * p.kick, b.bottom + 3 - bob);
    v.setFlipX(p.face < 0);
    v.rotation = approach(v.rotation, p.target ? 0 : (vx / C.RUN) * (grounded ? 0.14 : 0.09), 2 * dt);
    const S = p.ps * p.sy;
    p.hat.setPosition(v.x - Math.sin(v.rotation) * 44 * v.scaleY + p.face * 1, v.y - (p.puff ? 50 : 46) * v.scaleY).setRotation(v.rotation + (p.puff ? 0 : p.face * 0.08)).setScale(0.85 + v.scaleX * 0.15, v.scaleY).setFlipX(p.face < 0).setVisible(v.visible).setAlpha(v.alpha);
    p.gun.setPosition(v.x + p.face * 12 * p.ps, v.y - (p.puff ? 12 : 20) * S).setRotation(ang).setFlipY(Math.cos(ang) < 0).setVisible(true);

    p.inv -= ms; p.doorCD -= ms;
    v.setAlpha(p.inv > 0 ? (Math.floor(time / 80) % 2 ? 0.45 : 1) : 1);
    if (p.bubble) p.bubble.setPosition(s.x, s.y + 2);
    if (grounded && p.ground && (p.ground.kind === 'solid' || p.ground.kind === 'oneway') && this.isSafe(s.x, s.y)) p.safe = { x: s.x, y: s.y - 4 };
  }

  isSafe(x, y) {
    for (const e of this.enemies.getChildren()) if (Math.abs(e.y - y) < 200 && Math.hypot(e.x - x, e.y - y) < (e.kind === 'boss' ? 400 : 150)) return false;
    for (const sp of this.spikes.getChildren()) if (Math.abs(sp.y - y) < 60 && Math.abs(sp.x - x) < 70) return false;
    return true;
  }
  findTarget(p) {
    let best = null, bd = C.SHOOT_RANGE;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || (e.kind === 'boss' && !e.active2) || Math.abs(e.y - p.s.y) > C.SHOOT_RANGE) continue;
      const see = this.rooms.indexOf(e.area) === 0 ? C.FIRST_SEE : C.SEE_DELAY;
      if (!e.seenAt || this.time.now - e.seenAt < see) continue; // primero se ve al enemigo, luego se le dispara
      const d = Phaser.Math.Distance.Between(p.s.x, p.s.y, e.x, e.y);
      if (d < bd && !this.blocked(p.s.x, p.s.y + 6, e.x, e.y)) { bd = d; best = e; }
    }
    if (best) return best;
    for (const cr of this.crates) {
      if (!cr.active || !cr.body.enable) continue;
      const d = Phaser.Math.Distance.Between(p.s.x, p.s.y, cr.x, cr.y);
      if (d < bd && !this.blocked(p.s.x, p.s.y + 6, cr.x, cr.y)) { bd = d; best = cr; }
    }
    return best;
  }
  blocked(x1, y1, x2, y2) {
    const n = Math.ceil(Phaser.Math.Distance.Between(x1, y1, x2, y2) / 10);
    for (let i = 2; i < n - 1; i++) if (this.blockAt(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return true;
    return false;
  }
  fire(p, t) {
    const a = Phaser.Math.Angle.Between(p.s.x, p.s.y + 6, t.x, t.y), ci = p.ci++ % COLORS.length;
    const bl = this.bullets.create(p.s.x + Math.cos(a) * 26, p.s.y + 6 + Math.sin(a) * 26, 'b' + ci).setDepth(9);
    bl.body.setAllowGravity(false); bl.body.setSize(18, 18).setOffset(3, 3); bl.setBounce(0.6);
    bl.setVelocity(Math.cos(a) * C.BULLET_V, Math.sin(a) * C.BULLET_V);
    bl.life = 700; bl.ci = ci; bl.spent = false;
    p.kick = 4; p.svx -= 1.5; p.svy += 1.5;
    this.fx[ci].explode(2, bl.x, bl.y);
    Sfx.shoot();
    this.cameras.main.shake(90, 0.0045, true); // cada disparo sacude la cámara: mientras disparas, retumba seguido
  }
  spendBullet(bl, vx, vy) {
    bl.spent = true; bl.life = 1300;
    bl.body.setAllowGravity(true); bl.body.setGravityY(1200 - C.GRAV); bl.setBounce(0.6); bl.setDrag(90, 0);
    if (vx !== undefined) bl.setVelocity(vx, vy);
    bl.setScale(0.85);
  }
  updateBullets(ms) {
    this.bullets.getChildren().slice().forEach(bl => {
      bl.life -= ms;
      if (!bl.spent && bl.life <= 0) { this.spendBullet(bl); bl.life = 500; }
      if (bl.spent) { bl.rotation += bl.body.velocity.x * 0.0004 * ms; if (bl.life < 350) bl.setAlpha(Math.max(0, bl.life / 350)); }
      if (bl.life <= 0) bl.destroy();
    });
  }
  splat(x, y, ci, n) { this.fx[ci].explode(n, x, y); }
  hurt(en, d) {
    if (!en.active || (en.kind === 'boss' && !en.active2)) return;
    en.hp--; en.setTintFill(0xffffff);
    this.time.delayedCall(55, () => { if (en.active) en.clearTint(); });
    en.kx = d * (en.kind === 'boss' ? 3 : 7);
    this.tweens.killTweensOf(en); en.setScale(1.22, 0.82);
    this.tweens.add({ targets: en, scaleX: 1, scaleY: 1, duration: 160, ease: 'Back.out' });
    if (en.hp > 0) { Sfx.hit(); return; }
    if (en.kind === 'boss') { this.killBoss(en); return; }
    const x = en.x, y = en.y, area = en.area;
    const ghost = this.add.image(x, y, en.texture.key).setDepth(12).setTintFill(0xffffff);
    this.tweens.add({ targets: ghost, scale: 1.6, alpha: 0, duration: 140, onComplete: () => ghost.destroy() });
    this.fx.forEach(f => f.explode(5, x, y)); this.fxInk.explode(3, x, y); this.ring(x, y);
    Sfx.kill(); this.cameras.main.shake(80, 0.005); this.hitstop(45);
    en.destroy();
    this.dropCoins(x, y, 3);
    if (area > 0 && !this.enemies.getChildren().some(e => e.area === area)) this.openCage(area);
    this.checkHiddenStars();
  }
  // monedas que salen disparadas, caen y rebotan por todos lados
  dropCoins(x, y, n, power = 1) {
    for (let k = 0; k < n; k++) {
      const c = this.coinBodies.create(x, y, 'coin').setDepth(4);
      c.body.setSize(30, 30).setOffset(6, 6); c.body.setGravityY(1150 - C.GRAV);
      c.setVelocity(Phaser.Math.Between(-260, 260) * power, -Phaser.Math.Between(320, 580) * power);
      Object.assign(c, { phys: true, alive: true, mag: null, tw: false, ph: rng() * 6.28, born: this.time.now });
      this.coins.push(c);
    }
  }
  killBoss(e) {
    const x = e.x, y = e.y;
    e.bar.destroy(); e.destroy(); this.bosses = this.bosses.filter(b => b !== e);
    this.hitstop(160);
    this.time.delayedCall(170, () => {
      this.cameras.main.shake(350, 0.012); Sfx.boom();
      for (let i = 0; i < 4; i++) this.time.delayedCall(i * 90, () => { this.ring(x + (rng() - 0.5) * 80, y + (rng() - 0.5) * 60, COLORS[i], 3); this.fx.forEach(f => f.explode(8, x, y)); });
      this.fxWhite.explode(30, x, y);
      this.dropCoins(x, y, 9, 1.2);
      this.openGates('G');
      this.checkHiddenStars();
    });
  }
  openGates(letter) {
    this.gates[letter].forEach(gs => {
      gs.body.enable = false;
      for (let k = gs.c0; k <= gs.c1; k++) this.grid[gs.r][k] = '.';
      this.fxGate.explode(20, gs.x, gs.y); this.ring(gs.x, gs.y, 0xffcf3a, 2.5);
      this.tweens.add({ targets: gs, alpha: 0, y: gs.y - 20, duration: 300, onComplete: () => gs.setVisible(false) });
    });
    Sfx.open();
  }
  hitSwitch(sw) {
    sw.used = true; sw.setTexture('switchOff');
    this.tweens.add({ targets: sw, y: sw.y - 8, duration: 70, yoyo: true });
    this.fxGold.explode(12, sw.x, sw.y); this.ring(sw.x, sw.y, 0xffcf3a, 2.2);
    Sfx.click(); this.cameras.main.shake(120, 0.006); this.hitstop(60);
    this.time.delayedCall(250, () => this.openGates('H'));
  }

  // ---------- puertas y retos ----------
  updateDoors(ms) {
    const lead = this.players.find(p => !p.dead);
    const all = this.doors.concat(this.exits, this.finalDoor ? [this.finalDoor] : []);
    all.forEach(d => {
      const close = lead && d.area === this.areaIdx && lead.doorCD <= 0 && Math.abs(lead.s.x - d.x) < 70 && Math.abs(lead.s.body.bottom - d.y) < 50;
      const still = close && lead.grounded && !lead.dir && Math.abs(lead.s.x - d.x) < 30;
      if (still) d.t += ms; else if (d.t < C.DOOR_TIME) d.t = Math.max(0, d.t - ms * 3);
      d.btn.setVisible(!!close);
      if (close) d.btn.setScale(1 + Math.sin(this.time.now / 160) * 0.05 + Math.min(1, d.t / C.DOOR_TIME) * 0.15);
      const g = d.ring; g.clear();
      if (close && d.t > 0) { g.lineStyle(9, 0xffcf3a, 1); g.beginPath(); g.arc(d.x, d.y - 112, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, d.t / C.DOOR_TIME)); g.strokePath(); }
      if (d.t >= C.DOOR_TIME && d.target) {
        d.t = 0; g.clear(); d.btn.setVisible(false); Sfx.door(); const to = d.target;
        if (d.final) { const pos = this.rooms.indexOf(this.areaIdx); if (pos >= 0) Poki.measure('level', pos + 1, 'complete'); }
        this.teleport(to.x + (to.x < W / 2 ? 50 : -50), to.y - 24, to.area, true);
      }
    });
  }
  teleport(x, y, areaIdx, fade) {
    const go = () => {
      this.areaIdx = areaIdx;
      this.players.forEach((p, i) => {
        if (p.dead) return;
        p.s.body.reset(x + i * 30, y); p.safe = { x: x + i * 30, y }; p.doorCD = 800; p.puff = false; p.flaps = 0; p.lastBottom = null;
      });
      this.cameras.main.scrollY = this.camTarget(y, false);
      if (areaIdx === this.chaseIdx) this.startChase(); else this.stopChase();
    };
    if (!fade) { go(); return; }
    this.transit = true;
    this.cameras.main.fadeOut(140, 29, 27, 38);
    this.cameras.main.once('camerafadeoutcomplete', () => { go(); this.transit = false; this.cameras.main.fadeIn(200, 29, 27, 38); });
  }
  openCage(area) {
    const rw = this.rewards.find(r => r.area === area);
    if (!rw || rw.open) return;
    rw.open = true;
    this.time.delayedCall(300, () => {
      Sfx.open(); this.cameras.main.shake(200, 0.008);
      this.fxGate.explode(26, rw.x, rw.y); this.ring(rw.x, rw.y, 0xffcf3a, 3);
      this.tweens.add({ targets: rw.cage, scaleY: 0, alpha: 0, duration: 260, ease: 'Back.in' });
    });
  }
  updateRewards(time) {
    this.rewards.forEach(rw => {
      if (rw.taken) return;
      rw.gem.y = rw.y + Math.sin(time / 300) * 5; rw.gem.rotation = Math.sin(time / 500) * 0.15;
      if (!rw.open) return;
      const p = this.players.find(q => !q.dead && Phaser.Math.Distance.Between(q.s.x, q.s.y, rw.gem.x, rw.gem.y) < 44);
      if (!p) return;
      rw.taken = true;
      this.hitstop(90); Sfx.win(); this.cameras.main.shake(200, 0.008);
      this.ring(rw.gem.x, rw.gem.y, 0x7fd2ff, 3.5); this.fx.forEach(f => f.explode(10, rw.gem.x, rw.gem.y));
      this.tweens.add({ targets: rw.gem, scale: 2.2, alpha: 0, duration: 220, onComplete: () => rw.gem.destroy() });
      this.dropCoins(rw.gem.x, rw.gem.y, 20, 1.15);
      const door = this.doors[this.areas[rw.area].idx]; if (door) door.img.setTexture('doorDone');
    });
  }

  updateEnemies(dt, time) {
    const t = time / 1000;
    const view = this.cameras.main.worldView;
    this.enemies.getChildren().forEach(e => {
      if (!e.seenAt && !this.riding && e.area === this.areaIdx && view.contains(e.x, e.y)) e.seenAt = this.time.now;
      if (e.area !== this.areaIdx) return; // los enemigos de otras salas esperan quietos hasta que llegues
      e.kx = approach(e.kx, 0, 60 * dt);
      if (e.kind === 'walker') {
        // el saltarín camina y cada tanto da un salto alto (se agacha antes para avisar); en el aire avanza más rápido
        let air = 0;
        if (e.hopper) {
          e.hopT += dt * 1000;
          const k = (e.hopT - (C.HOP_EVERY - C.HOP_T)) / C.HOP_T;
          if (k >= 1) { e.hopT = 0; e.setScale(1.25, 0.8); this.tweens.add({ targets: e, scaleX: 1, scaleY: 1, duration: 160, ease: 'Back.out' }); this.fxDust.explode(4, e.x, e.by + 16); }
          else if (k > 0) { if (!e.hopped) { e.hopped = true; Sfx.hop(); e.setScale(0.85, 1.2); } air = 4 * k * (1 - k); }
          else { e.hopped = false; if (!this.tweens.isTweening(e)) e.setScale(k > -0.58 ? 1.12 : 1, k > -0.58 ? 0.86 : 1); } // se agacha antes de saltar
        }
        e.bx += e.dir * e.speed * (air > 0 ? 1.6 : e.hopper && e.hopT > C.HOP_EVERY - C.HOP_T - 300 ? 0 : 1) * dt; // quieto mientras se agacha
        if (e.bx < e.minX) { e.bx = e.minX; e.dir = 1; } else if (e.bx > e.maxX) { e.bx = e.maxX; e.dir = -1; }
        e.x = e.bx + e.kx; if (e.hopper) e.y = e.by - air * C.HOP_H;
        e.setFlipX(e.dir > 0); e.rotation = air > 0 ? -e.dir * 0.25 * (1 - air) : Math.sin(t * 10 + e.minX) * 0.07;
        const tk = e.hopper ? 'hopper' : 'walker';
        if (!e.isTinted) e.setTexture(Math.floor(t * 8 + e.minX) % 2 ? tk + '2' : tk);
      } else if (e.kind === 'flyer') {
        const nx = e.bx + Math.sin(t * 1.4 + e.ph) * e.amp;
        e.setFlipX(nx > e.x - e.kx); e.x = nx + e.kx; e.y = e.by + Math.sin(t * 3 + e.ph) * 8;
        e.setTexture(Math.floor(t * 18 + e.ph * 3) % 2 ? 'flyer2' : 'flyer');
      } else if (e.kind === 'boss') this.updateBoss(e, dt, t);
    });
  }
  updateBoss(e, dt, t) {
    if (e.skate) { this.updateSkater(e, dt, t); return; }
    const ms = dt * 1000, floorY = e.floorY;
    if (!e.active2) {
      e.y = e.hy + Math.sin(t * 2) * 6;
      if (this.areaIdx === e.area && !this.riding && this.players.some(p => !p.dead && p.s.y < floorY - 10 && p.s.y > e.ceilY)) {
        e.active2 = true; e.state = 'hover'; e.timer = 1600; Sfx.roar(); this.cameras.main.shake(300, 0.008);
        this.tweens.add({ targets: e, scaleX: 1.25, scaleY: 0.85, duration: 120, yoyo: true, repeat: 1 });
      }
      return;
    }
    if (e.state === 'hover') {
      const sp = Math.abs(e.vx);
      e.hx += e.vx * dt; if (e.hx < 100) { e.hx = 100; e.vx = sp; } else if (e.hx > W - 100) { e.hx = W - 100; e.vx = -sp; }
      e.x = e.hx + e.kx; e.y = e.hy + Math.sin(t * 3) * 10;
      e.timer -= ms; if (e.timer <= 0) { e.state = 'warn'; e.timer = 550; }
    } else if (e.state === 'warn') {
      e.x = e.hx + (Math.random() - 0.5) * 8; e.timer -= ms;
      e.setTint(Math.floor(t * 20) % 2 ? 0xff6666 : 0xffffff);
      if (e.timer <= 0) {
        e.clearTint();
        const tgt = this.players.filter(p => !p.dead).sort((a, b) => Math.abs(a.s.x - e.x) - Math.abs(b.s.x - e.x))[0];
        const tx = tgt ? tgt.s.x : e.x, ty = floorY - 50;
        const a = Math.atan2(ty - e.y, tx - e.x); e.dvx = Math.cos(a) * 560; e.dvy = Math.sin(a) * 560; e.state = 'dive';
      }
    } else if (e.state === 'dive') {
      e.x += e.dvx * dt; e.y += e.dvy * dt;
      if (e.y >= floorY - 50 || e.x < 80 || e.x > W - 80) {
        e.y = Math.min(e.y, floorY - 50); e.x = Phaser.Math.Clamp(e.x, 80, W - 80);
        e.state = 'land'; e.timer = 350; this.cameras.main.shake(180, 0.01); this.fxDust.explode(16, e.x, floorY - 4); Sfx.land();
        this.tweens.add({ targets: e, scaleX: 1.3, scaleY: 0.75, duration: 90, yoyo: true });
      }
    } else if (e.state === 'land') {
      e.timer -= ms; if (e.timer <= 0) e.state = 'back';
    } else if (e.state === 'back') {
      e.hx = e.x; e.y = approach(e.y, e.hy, 260 * dt);
      if (Math.abs(e.y - e.hy) < 2) { e.state = 'hover'; e.timer = 2400; }
    }
    this.drawBossBar(e);
  }
  drawBossBar(e) {
    const g = e.bar; g.clear();
    g.fillStyle(INK, 0.8); g.fillRoundedRect(e.x - 50, e.y - 66, 100, 12, 5);
    g.fillStyle(0xff5c8a); g.fillRoundedRect(e.x - 48, e.y - 64, 96 * e.hp / e.maxHp, 8, 4);
  }
  // rata en patineta: frena (ahí se le pega más fácil), avisa, patina de pared a pared varias pasadas y derrapa.
  // Desde la mitad de la vida va más rápido, da una pasada más y salta (ollie) cuando pasa bajo alguien que está en las tablas.
  updateSkater(e, dt, t) {
    const ms = dt * 1000, base = e.floorY - 52, half = e.hp <= e.maxHp / 2;
    const alive = this.players.filter(p => !p.dead);
    if (!e.active2) {
      e.x = e.hx; e.y = base; e.rotation = Math.sin(t * 2) * 0.03;
      if (this.areaIdx === e.area && !this.riding && alive.some(p => p.s.y < e.floorY - 10 && p.s.y > e.ceilY)) {
        e.active2 = true; e.state = 'brake'; e.timer = 1300; Sfx.roar(); this.cameras.main.shake(300, 0.008);
        this.tweens.add({ targets: e, scaleX: 1.2, scaleY: 0.85, duration: 120, yoyo: true, repeat: 1 });
      }
      return;
    }
    // ollie: salto con su propia gravedad
    if (e.jy < 0 || e.jvy < 0) {
      e.jvy += 2000 * dt; e.jy += e.jvy * dt;
      if (e.jy >= 0) { e.jy = 0; e.jvy = 0; this.fxDust.explode(12, e.x, e.floorY - 4); this.cameras.main.shake(140, 0.008); Sfx.land(); e.setScale(1.2, 0.85); this.tweens.add({ targets: e, scaleX: 1, scaleY: 1, duration: 160, ease: 'Back.out' }); }
    }
    const wheels = sp => { if (!e.isTinted) e.setTexture(Math.floor(t * sp) % 2 ? 'skater2' : 'skater'); };
    if (e.state === 'brake') {
      e.timer -= ms; e.rotation = Math.sin(t * 5) * 0.06; wheels(0);
      if (e.timer <= 0) { e.state = 'warn'; e.timer = 600; }
    } else if (e.state === 'warn') {
      e.timer -= ms; e.x = e.hx + (Math.random() - 0.5) * 8;
      e.setTint(Math.floor(t * 20) % 2 ? 0xff6666 : 0xffffff);
      if (e.timer <= 0) {
        e.clearTint();
        const tgt = alive.sort((a, b) => Math.abs(a.s.x - e.x) - Math.abs(b.s.x - e.x))[0];
        e.dir = tgt && tgt.s.x < e.hx ? -1 : 1; e.spd = half ? 340 : 270; e.passes = half ? 3 : 2; e.jumped = false;
        e.state = 'roll'; Sfx.whoosh();
      }
    } else if (e.state === 'roll') {
      e.hx += e.dir * e.spd * dt; e.rotation = e.dir * 0.08; wheels(22);
      if (t * 1000 - e.trail > 60) { e.trail = t * 1000; this.fxDust.explode(2, e.x - e.dir * 30, e.floorY - 4); }
      // ollie: solo desde la mitad, cuando va a pasar por debajo de alguien parado en una tabla
      if (half && !e.jumped && e.jy === 0 && alive.some(p => p.s.y < e.floorY - 110 && p.s.y > e.floorY - 260 && Math.sign(p.s.x - e.x) === e.dir && Math.abs(p.s.x - e.x) < 200)) {
        e.jumped = true; e.jvy = -760; Sfx.boing(); e.setScale(0.85, 1.2); this.tweens.add({ targets: e, scaleX: 1, scaleY: 1, duration: 200 });
      }
      if (e.hx <= e.minX || e.hx >= e.maxX) {
        e.hx = Phaser.Math.Clamp(e.hx, e.minX, e.maxX); e.dir = -e.dir; e.passes--; e.jumped = false;
        this.cameras.main.shake(120, 0.007); this.fxDust.explode(10, e.dir > 0 ? e.minX - 40 : e.maxX + 40, e.floorY - 30); Sfx.land();
        e.setScale(0.8, 1.15); this.tweens.add({ targets: e, scaleX: 1, scaleY: 1, duration: 180, ease: 'Back.out' });
        if (e.passes <= 0) { e.state = 'skid'; e.vroll = e.dir * e.spd * 0.8; }
      }
    } else if (e.state === 'skid') {
      e.vroll = approach(e.vroll, 0, 700 * dt); e.hx = Phaser.Math.Clamp(e.hx + e.vroll * dt, e.minX, e.maxX);
      e.rotation = -Math.sign(e.vroll) * 0.16; wheels(10);
      if (t * 1000 - e.trail > 40) { e.trail = t * 1000; this.fxDust.explode(3, e.x + Math.sign(e.vroll) * 30, e.floorY - 4); }
      if (Math.abs(e.vroll) < 5) { e.state = 'brake'; e.timer = 1800; e.rotation = 0; }
    }
    e.x = e.hx + e.kx; e.y = base + e.jy;
    this.drawBossBar(e);
  }

  updateBreakers(ms) {
    for (const s of this.breakers) {
      if (s.broken) continue;
      if (s.stoodNow) { s.stand += ms; s.x = s.homeX + (Math.random() - 0.5) * 6 * (s.stand / C.BREAK_TIME); }
      else { s.stand = Math.max(0, s.stand - ms * 2); s.x = s.homeX; }
      s.stoodNow = false;
      if (s.stand >= C.BREAK_TIME) this.breakSeg(s);
    }
  }
  breakSeg(s) {
    s.broken = true; s.body.enable = false; s.x = s.homeX; s.stand = 0;
    for (let k = s.c0; k <= s.c1; k++) this.grid[s.r][k] = '.';
    this.fxChunk.explode(16, s.x, s.y);
    Sfx.brk();
    this.tweens.add({ targets: s, alpha: 0, y: s.homeY + 30, duration: 220 });
    this.time.delayedCall(C.BREAK_RESPAWN, () => {
      s.y = s.homeY; s.x = s.homeX; s.setScale(0.6, 1);
      this.tweens.add({ targets: s, alpha: 1, scaleX: 1, duration: 260, ease: 'Back.out' });
      s.body.enable = true; s.broken = false;
      for (let k = s.c0; k <= s.c1; k++) this.grid[s.r][k] = 'b';
    });
  }

  updateCoins(dt, time) {
    const cam = this.cameras.main, top = cam.scrollY - 120, bot = cam.scrollY + VIEW.h + 120;
    const alive = this.players.filter(p => !p.dead);
    for (const c of this.coins) {
      if (!c.alive || c.y < top || c.y > bot) continue;
      if (c.mag && c.mag.dead) c.mag = null;
      if (!c.mag && !c.tw && !(c.phys && time - c.born < 350)) for (const p of alive) if (Phaser.Math.Distance.Between(p.s.x, p.s.y, c.x, c.y) < C.MAGNET) { c.mag = p; c.spd = 260; if (c.phys) c.body.enable = false; break; }
      if (c.mag) {
        const p = c.mag, d = Phaser.Math.Distance.Between(p.s.x, p.s.y, c.x, c.y);
        c.spd += 2600 * dt;
        const step = Math.min(d, c.spd * dt);
        c.x += (p.s.x - c.x) / (d || 1) * step; c.y += (p.s.y - c.y) / (d || 1) * step;
        if (d < 30) this.collect(c, time);
      } else if (c.phys) { c.scaleX = 0.6 + Math.abs(Math.cos(time / 120 + c.ph)) * 0.4; }
      else if (!c.tw) { c.y = c.by + Math.sin(time / 300 + c.ph) * 4; c.scaleX = 0.85 + Math.abs(Math.cos(time / 500 + c.ph)) * 0.15; }
    }
    if (time - (this.lastPurge || 0) > 2000) { this.lastPurge = time; this.coins = this.coins.filter(c => c.alive); }
  }
  collect(c, time) {
    c.alive = false;
    this.tweens.add({ targets: c, scale: 1.7, alpha: 0, duration: 120, onComplete: () => c.destroy() });
    this.fxGold.explode(5, c.x, c.y);
    this.chain = time - this.lastCoinT < 600 ? this.chain + 1 : 0; this.lastCoinT = time;
    Sfx.coin(this.chain);
    this.coinCount++; this.coinText.setText(String(this.coinCount)); this.placeCoinIcon();
    this.tweens.killTweensOf([this.coinText, this.coinIcon]); this.coinText.setScale(1.3); this.coinIcon.setScale(1.2);
    this.tweens.add({ targets: this.coinText, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: this.coinIcon, scale: 0.95, duration: 160, ease: 'Back.out' });
  }

  camTarget(y, rising, ai = this.areaIdx) {
    const a = this.areas[ai], h = a.y1 - a.y0, VH = VIEW.h, b = this.roomBand();
    if (h <= b.bot - b.top) return a.y0 + h / 2 - (b.top + b.bot) / 2;
    if (h <= VH - 40 && !b.over) return a.y0 + h / 2 - VH / 2;
    return Phaser.Math.Clamp(y - VH * (rising ? 0.64 : 0.58), a.y0 - 150 * VH / 960, a.y1 + 240 * VH / 960 - VH);
  }
  // franja libre para la sala: debajo del HUD de arriba y, en táctil, encima del slider si el slider tapa el interior de la columna
  roomBand() {
    const sl = this.slider, sc = sl ? sl.sc : 1;
    const over = !!(this.isTouch && sl && sl.x + 105 * sc > -this.cameras.main.scrollX + T);
    return { top: VIEW.land ? 80 : 130, bot: over ? sl.y - 35 * sc - 12 : VIEW.h - 10, over };
  }
  roomFits() { const a = this.areas[this.areaIdx], b = this.roomBand(); return a.y1 - a.y0 <= b.bot - b.top; }
  updateCamera(dt) {
    const cam = this.cameras.main, alive = this.players.filter(p => !p.dead);
    if (!alive.length) return;
    const lead = alive.reduce((a, b) => (b.s.y < a.s.y ? b : a));
    const target = this.camTarget(lead.s.y, lead.s.body.velocity.y < -200);
    cam.scrollY += (target - cam.scrollY) * (1 - Math.exp(-6 * dt));
    if (this.players.length > 1) alive.forEach(p => { if (p !== lead && p.s.y > cam.scrollY + VIEW.h + 40) { p.s.body.reset(lead.s.x, lead.s.y - 10); p.lastBottom = null; p.inv = C.INVULN; this.showBubble(p); } });
  }

  // ---------- daño con corazones ----------
  hurtPlayer(p, sx, sy) {
    if (p.dead || p.inv > 0 || this.won || this.transit) return;
    p.hp--;
    if (p.hp <= 0) { this.die(p); return; }
    const b = p.s.body, dx = Math.sign(p.s.x - sx) || -p.face;
    b.setVelocity(dx * 340, sy > p.s.y ? -620 : 200);
    p.knock = 220; p.inv = C.HURT_INV; p.puff = false; p.sx = 1.4; p.sy = 0.7;
    this.fxWhite.explode(10, p.s.x, p.s.y); this.ring(p.s.x, p.s.y, 0xff4f79, 2);
    Sfx.hurt(); this.cameras.main.shake(120, 0.008); this.hitstop(60);
  }
  hitCrate(cr) {
    if (!cr.body.enable) return;
    cr.hp--; cr.setTintFill(0xffffff); this.time.delayedCall(50, () => { if (cr.active) cr.clearTint(); });
    this.tweens.add({ targets: cr, angle: { from: -8, to: 0 }, duration: 120 });
    if (cr.hp > 0) { Sfx.hit(); return; }
    cr.body.enable = false; Sfx.crate(); this.fxChunk.explode(12, cr.x, cr.y); this.ring(cr.x, cr.y, 0xffcf3a, 1.6);
    this.cameras.main.shake(70, 0.004); this.dropCoins(cr.x, cr.y, 2, 0.8);
    this.tweens.add({ targets: cr, scale: 1.4, alpha: 0, duration: 140, onComplete: () => cr.setVisible(false) });
    this.crates = this.crates.filter(c => c !== cr);
  }

  // ---------- persecución final ----------
  startChase() {
    const ch = this.chase; ch.on = true; ch.cp = { x: this.chaseStart.x + 50, y: this.chaseStart.y - 29 };
    ch.y = this.chaseStart.y + C.MON_START; ch.wake = this.time.now + 1300; ch.roared = false;
    [ch.img, ch.body, ...this.blades].forEach(o => o.setVisible(true)); ch.eyes.forEach(e => { e.e.setVisible(true); e.p.setVisible(true); });
  }
  stopChase() {
    const ch = this.chase; ch.on = false;
    [ch.img, ch.body, ...this.blades].forEach(o => o.setVisible(false)); ch.eyes.forEach(e => { e.e.setVisible(false); e.p.setVisible(false); });
  }
  updateChase(dt, time) {
    const ch = this.chase; if (!ch.on) return;
    const alive = this.players.filter(p => !p.dead);
    if (this.chaseCP && alive.some(p => p.s.y < this.chaseCP.y + 10)) ch.cp = this.chaseCP;
    if (time > ch.wake) {
      if (!ch.roared) { ch.roared = true; Sfx.roar(); this.cameras.main.shake(400, 0.01); }
      const lead = alive.length ? alive.reduce((a, b) => (b.s.y < a.s.y ? b : a)) : null;
      const dist = lead ? ch.y - lead.s.body.bottom : 400;
      const spd = dist > 640 ? C.MON_CATCHUP : dist < 200 ? C.MON_MERCY : C.MON_SPEED;
      ch.y -= spd * dt;
      if (dist < 320 && time - ch.lastRumble > 700) { ch.lastRumble = time; Sfx.rumble(); this.cameras.main.shake(160, 0.004); }
      alive.forEach(p => { if (p.s.body.bottom > ch.y + 40) this.caught(p); });
    }
    const top = ch.y - 40;
    ch.img.y = top + Math.sin(time / 180) * 4; ch.body.y = top + 190;
    this.blades.forEach((b, i) => { b.setPosition(b.x, top + 26 + Math.sin(time / 120 + i) * 3); b.scaleY = Math.cos(time / 45 + i * 1.3); });
    const lead = alive[0];
    ch.eyes.forEach(e => {
      e.e.setPosition(e.x, top + 120); const a = lead ? Math.atan2(lead.s.y - (top + 120), lead.s.x - e.x) : -Math.PI / 2;
      e.p.setPosition(e.x + Math.cos(a) * 14, top + 120 + Math.sin(a) * 14);
    });
  }
  caught(p) {
    if (p.dead) return;
    p.hp = 0; this.die(p);
  }

  // ---------- muerte / reaparición ----------
  die(p) {
    if (p.dead || this.won) return;
    p.dead = true;
    this.fxWhite.explode(16, p.s.x, p.s.y); this.fxInk.explode(10, p.s.x, p.s.y); this.ring(p.s.x, p.s.y, 0xffffff, 2.4);
    Sfx.die(); this.cameras.main.shake(140, 0.008); this.hitstop(70);
    p.s.body.enable = false; p.v.setVisible(false); p.gun.setVisible(false); p.hat.setVisible(false);
    if (p.bubble) { p.bubble.destroy(); p.bubble = null; }
    this.time.delayedCall(C.RESPAWN_DELAY, () => this.respawn(p));
  }
  respawn(p) {
    let pos = p.safe;
    const other = this.players.find(o => o !== p && !o.dead);
    if (other) pos = { x: other.s.x, y: other.s.y - 10 };
    if (this.chase.on && !other) { pos = this.chase.cp; this.chase.y = pos.y + C.MON_START; this.chase.wake = this.time.now + 900; }
    p.hp = C.HEARTS;
    p.s.body.enable = true; p.s.body.reset(pos.x, pos.y); p.lastBottom = null;
    p.v.setVisible(true); p.v.rotation = 0; p.puff = false; p.flaps = 0; p.ps = 1; p.sx = 0.5; p.sy = 1.5; p.svx = p.svy = 0;
    p.dead = false; p.inv = C.INVULN; p.coy = 0; p.buf = 0; p.target = null;
    this.showBubble(p);
  }
  showBubble(p) {
    if (p.bubble) p.bubble.destroy();
    const bb = this.add.image(p.s.x, p.s.y, 'bubble').setDepth(11).setScale(0.6);
    p.bubble = bb;
    this.tweens.add({ targets: bb, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: bb, alpha: 0, delay: C.INVULN - 250, duration: 250, onComplete: () => { if (p.bubble === bb) p.bubble = null; bb.destroy(); this.fxWhite.explode(8, p.s.x, p.s.y); } });
  }

  // ---------- estrellas: te llevan volando a la siguiente sección ----------
  checkHiddenStars() {
    this.stars.forEach(st => {
      if (!st.hidden || !st.sec) return;
      const left = this.enemies.getChildren().some(e => e.active && e.area === st.area && e.row >= st.sec[0] && e.row < st.sec[1]);
      if (left) return;
      st.hidden = false; st.popping = true;
      this.time.delayedCall(450, () => {
        st.img.setVisible(true).setPosition(st.x, st.y - 320); st.dome.setVisible(true).setPosition(st.x, st.y - 342); st.shownAt = this.time.now; Sfx.whoosh();
        this.tweens.add({ targets: st.img, y: st.y, duration: 650, ease: 'Back.out' });
        this.tweens.add({ targets: st.dome, y: st.y - 22, duration: 650, ease: 'Back.out', onComplete: () => { st.popping = false; Sfx.appear(); this.ring(st.x, st.y + 20, 0x9ef0ff, 3); this.fxGold.explode(12, st.x, st.y + 20); } });
      });
    });
  }
  // el UFO te sube con su rayo, vuela a la siguiente sala y te baja con el rayo (el juego nunca se detiene)
  startRide(st) {
    st.taken = true; this.riding = st; this.setHint(null); Poki.stop();
    if (this.pointer) { const pt = this.pointer; this.pointer = null; this.tweens.add({ targets: pt, alpha: 0, duration: 120, onComplete: () => pt.destroy() }); }
    const riders = this.players.filter(p => !p.dead);
    riders.forEach(p => { p.s.body.enable = false; p.puff = false; p.target = null; if (p.bubble) { p.bubble.destroy(); p.bubble = null; } p.from = { x: p.v.x, y: p.v.y }; });
    this.hitstop(70); this.cameras.main.flash(180, 230, 255, 255); this.cameras.main.shake(140, 0.006);
    Sfx.star(); this.ring(st.img.x, st.img.y, 0x9ef0ff, 3); this.fx.forEach(f => f.explode(6, st.img.x, st.img.y + 20));
    const dest = st.target ? { x: Phaser.Math.Clamp(st.target.x, 80, W - 80), y: st.target.y - 130 } : { x: W / 2, y: this.areas[st.area].y0 - 700 };
    const dist = Math.abs(st.img.y - dest.y);
    st.beam = this.add.image(st.img.x, st.img.y + 22, 'beam').setOrigin(0.5, 0).setDepth(9).setAlpha(0);
    this.tweens.add({ targets: st.beam, alpha: 1, duration: 120 });
    st.ride = { phase: 'lift', p0: this.time.now, t0: 0, x0: st.img.x, y0: st.img.y, x1: dest.x, y1: dest.y, dur: Phaser.Math.Clamp(dist / 1.1, 1100, 2600), riders, lastTrail: 0, LIFT: 420, DROP: 380 };
    this.time.delayedCall(380, () => Sfx.whoosh());
    const pos = this.rooms.indexOf(st.area);
    if (pos >= 0) Poki.measure('level', pos + 1, 'complete');
    const z = this.zoneOf(st.area), zr = this.zoneRooms(z), zi = zr.indexOf(st.area), zoneEnd = zi === zr.length - 1 && st.target && this.zoneOf(st.target.area) !== z;
    if (zoneEnd) Poki.measure('world', z + 1, 'complete');
    if (st.target && st.target.area !== st.area && zi >= 0) this.time.delayedCall(400, () => this.showRoomProgress(zi + 1, zr.length, zoneEnd));
  }
  // posición del tanuki dentro de la cúpula
  seatRider(p, i, n, x, y, k, time) {
    const sc = Phaser.Math.Linear(1, 0.72, k);
    p.v.setPosition(x + (i - (n - 1) / 2) * 22 * k, y).setScale(sc * 1.03, sc * 0.97).setRotation(Math.sin(time / 90) * 0.08).setTexture(p.idx ? 'p2' : 'p1').setAlpha(1).setDepth(10.8);
    p.hat.setPosition(p.v.x, p.v.y - 44 * sc).setScale(sc).setRotation(p.v.rotation).setVisible(true).setDepth(10.9);
    p.gun.setVisible(false);
    p.s.setPosition(p.v.x, p.v.y - 28);
  }
  updateRide(time) {
    const st = this.riding, R = st.ride, n = R.riders.length, ufo = st.img, cam = this.cameras.main;
    const seatY = y => y + 8;
    st.img.setTexture(Math.floor(time / 120) % 2 ? 'ufo2' : 'ufo');
    if (R.phase === 'lift') {
      const k = Phaser.Math.Easing.Quadratic.InOut(Phaser.Math.Clamp((time - R.p0) / R.LIFT, 0, 1));
      R.riders.forEach((p, i) => this.seatRider(p, i, n, Phaser.Math.Linear(p.from.x, R.x0, k), Phaser.Math.Linear(p.from.y, seatY(R.y0), k), k, time));
      st.beam.setPosition(ufo.x, ufo.y + 22).setScale(0.8, Math.max(0.2, (R.riders[0].from.y - ufo.y) / 200 * (1 - k * 0.8)));
      if (k >= 1) { R.phase = 'fly'; R.t0 = time; this.tweens.add({ targets: st.beam, alpha: 0, duration: 120 }); }
      return;
    }
    if (R.phase === 'fly') {
      const t = Phaser.Math.Clamp((time - R.t0) / R.dur, 0, 1);
      const e = t < 0.12 ? -Math.sin(t / 0.12 * Math.PI) * 0.02 : Phaser.Math.Easing.Cubic.InOut((t - 0.12) / 0.88);
      const x = Phaser.Math.Clamp(Phaser.Math.Linear(R.x0, R.x1, Math.max(0, e)) + Math.sin(t * Math.PI * 2) * 60 * (1 - t), 80, W - 80);
      const y = Phaser.Math.Linear(R.y0, R.y1, e);
      ufo.setPosition(x, y).setRotation(Phaser.Math.Clamp((x - (R.lx || x)) * 0.02, -0.25, 0.25)); R.lx = x;
      st.dome.setPosition(x, y - 22).setRotation(ufo.rotation);
      R.riders.forEach((p, i) => this.seatRider(p, i, n, x, seatY(y), 1, time));
      if (time - R.lastTrail > 30) { R.lastTrail = time; this.fx[Math.floor(time / 30) % 4].explode(2, x, y + 26); }
      // la cámara sigue a la tostadora y al final se va acomodando sola donde quedará en la sala nueva (sin salto al llegar)
      const follow = Phaser.Math.Clamp(y - VIEW.h * 0.5, -2000, this.LH);
      const fin = st.target ? this.camTarget(st.target.y, false, st.target.area) : follow;
      const k = Phaser.Math.Clamp((t - 0.55) / 0.4, 0, 1), ks = k * k * (3 - 2 * k);
      cam.scrollY += (Phaser.Math.Linear(follow, fin, ks) - cam.scrollY) * Phaser.Math.Linear(0.18, 1, ks);
      if (t < 1) return;
      if (!st.target) { this.riding = null; ufo.setVisible(false); st.dome.setVisible(false); this.win(); return; }
      this.areaIdx = st.target.area; cam.scrollY = this.camTarget(st.target.y, false);
      R.phase = 'drop'; R.p0 = time; ufo.setRotation(0); st.dome.setRotation(0);
      st.beam.setPosition(x, y + 22).setScale(0.8, (st.target.y + 22 - (y + 22)) / 200); this.tweens.add({ targets: st.beam, alpha: 1, duration: 100 });
      Sfx.appear();
      return;
    }
    // bajada: el rayo te deja en el punto de llegada
    const k = Phaser.Math.Easing.Quadratic.Out(Phaser.Math.Clamp((time - R.p0) / R.DROP, 0, 1));
    R.riders.forEach((p, i) => this.seatRider(p, i, n, Phaser.Math.Linear(ufo.x, st.target.x + i * 30, k), Phaser.Math.Linear(seatY(ufo.y), st.target.y + 28, k), 1 - k, time));
    if (k < 1) return;
    this.riding = null; Poki.start();
    this.fx.forEach(f => f.explode(6, st.target.x, st.target.y + 20)); this.cameras.main.shake(120, 0.005); Sfx.land();
    R.riders.forEach((p, i) => {
      p.v.setDepth(10).setScale(1); p.hat.setDepth(10.5).setScale(1);
      p.s.body.enable = true; p.s.body.reset(st.target.x + i * 30, st.target.y); p.lastBottom = null;
      p.safe = { x: st.target.x + i * 30, y: st.target.y }; p.inv = 500; p.sx = 0.6; p.sy = 1.4; p.svx = p.svy = 0; p.v.rotation = 0;
    });
    // el UFO se va
    this.tweens.add({ targets: st.beam, alpha: 0, duration: 150, onComplete: () => st.beam.destroy() });
    this.tweens.add({ targets: [ufo, st.dome], y: '-=500', alpha: 0, duration: 700, ease: 'Cubic.in', onComplete: () => { ufo.setVisible(false); st.dome.setVisible(false); } });
    this.dropCoins(st.target.x + 40, st.target.y - 40, 6, 0.8);
  }

  // fin del mundo: el cofre se abre y suelta monedas; el tanuki sigue saltando; luego sigue el próximo mundo
  win() {
    if (this.won) return;
    this.won = true; this.wonAt = this.time.now; this.worldDone = true; this.setHint(null);
    if (this.chaseIdx >= 0) Poki.measure('level', this.rooms.indexOf(this.chaseIdx) + 1, 'complete');
    Poki.measure('world', this.zoneOf(this.chaseIdx >= 0 ? this.chaseIdx : this.areaIdx) + 1, 'complete'); Poki.stop();
    this.physics.pause(); Sfx.win(); this.stopChase();
    const H = VIEW.h, VW = VIEW.w, k = H / 960, D = 200, cx = VW / 2, cy = H / 2 + 20 * k;
    this.players.forEach(p => { p.v.setVisible(false); p.hat.setVisible(false); p.gun.setVisible(false); if (p.bubble) p.bubble.setVisible(false); });
    this.add.text(cx, cy - 302 * k, '100%', { fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '48px', fontStyle: '900', color: '#ffffff', stroke: '#1d1b26', strokeThickness: 9 }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    this.drawProgress();
    const dim = this.add.rectangle(VW / 2, H / 2, VW, H, INK, 1).setScrollFactor(0).setDepth(D).setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 0.6, duration: 300 });
    const g = this.add.graphics().setScrollFactor(0).setDepth(D + 1), bw = 380, bx = cx - bw / 2, by = cy - 250 * k;
    g.fillStyle(INK, 0.8); g.fillRoundedRect(bx - 6, by - 20, bw + 12, 40, 20);
    g.fillStyle(0xffcc3d); g.fillRoundedRect(bx, by - 14, bw, 28, 14); g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(bx + 8, by - 10, bw - 16, 7, 4);
    g.setAlpha(0); this.tweens.add({ targets: g, alpha: 1, duration: 250 });
    const chest = this.add.image(cx, cy, 'chest').setScrollFactor(0).setDepth(D + 2).setScale(0);
    this.tweens.add({ targets: chest, scale: 2.6 * k, duration: 420, ease: 'Back.out' });
    this.tweens.add({ targets: chest, angle: { from: -7, to: 7 }, duration: 70, yoyo: true, repeat: 5, delay: 520 });
    // el tanuki sigue animado al lado del cofre
    const tk = this.add.image(cx - 150 * k, cy + 60 * k, 'p1').setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 2).setScale(1.5 * k);
    const hat = this.add.image(tk.x, tk.y - 70 * k, 'kasa').setScrollFactor(0).setDepth(D + 3).setScale(1.5 * k);
    this.tweens.add({ targets: [tk, hat], y: '-=60', duration: 260, yoyo: true, repeat: -1, ease: 'Quad.out', repeatDelay: 60 });
    this.tweens.add({ targets: tk, scaleX: { from: 1.7 * k, to: 1.4 * k }, scaleY: { from: 1.3 * k, to: 1.6 * k }, duration: 260, yoyo: true, repeat: -1, repeatDelay: 60 });
    this.time.delayedCall(1450, () => {
      chest.setTexture('chestOpen').setAngle(0); Sfx.open(); Sfx.boom();
      this.cameras.main.flash(200, 255, 240, 200); this.cameras.main.shake(260, 0.01);
      this.tweens.add({ targets: chest, scaleX: { from: 3.2 * k, to: 2.6 * k }, scaleY: { from: 2.1 * k, to: 2.6 * k }, duration: 380, ease: 'Back.out' });
      const ring = this.add.image(cx, cy, 'ring').setScrollFactor(0).setDepth(D + 1).setTint(0xffcc3d).setScale(0.5);
      this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 520, ease: 'Cubic.out', onComplete: () => ring.destroy() });
      for (let i = 0; i < 30; i++) {
        const c = this.add.image(cx, cy - 30, 'coin').setScrollFactor(0).setDepth(D + 4).setScale(0.9);
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, d = 120 + Math.random() * 180;
        this.tweens.add({ targets: c, x: cx + Math.cos(a) * d, y: cy - 30 + Math.sin(a) * d, duration: 380, ease: 'Cubic.out' });
        this.tweens.add({ targets: c, x: this.coinIcon.x, y: this.coinIcon.y, scale: 0.6, delay: 450 + i * 28, duration: 360, ease: 'Cubic.in',
          onComplete: () => { c.destroy(); this.coinCount++; this.coinText.setText(String(this.coinCount)); this.placeCoinIcon(); Sfx.coin(i); this.coinIcon.setScale(1.25); this.tweens.add({ targets: this.coinIcon, scale: 0.95, duration: 120 }); } });
      }
    });
    // el juego no se detiene: sigue al próximo mundo (por ahora, el mismo otra vez)
    this.time.delayedCall(4300, () => { this.cameras.main.fadeOut(300, 29, 27, 38); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({})); });
  }
}


// ===================== EDITOR DE NIVELES =====================
// ícono de cada pieza: [textura, escala, tinte, girada]
const ED_ICONS = {
  '#': ['ed_rock', 1], '=': ['ed_one', 1], 'b': ['ed_brk', 1], 'X': ['crate', 1], 'M': ['ed_mov', 1], '^': ['spike', 1], 'v': ['spike', 1, null, true],
  'o': ['coin', 0.68], 'w': ['walker', 0.68], 'f': ['flyer', 0.6], 'S': ['switch', 1], 'H': ['ed_gateH', 1], 'K': ['boss', 0.28], 'G': ['ed_gateG', 1],
  'D': ['door', 0.46], 'E': ['door', 0.46, 0x8fe08f], 'R': ['gem', 0.55], 'P': ['p1', 0.52], 'F': ['doorF', 0.46], 'Q': ['p1', 0.52, 0xff8f8f],
  'C': ['ed_flag', 1], '*': ['ufo', 0.4], '+': ['ufo', 0.4, 0x9a9aa8], 'W': ['ed_land', 1], '.': ['ed_erase', 1], 'hand': ['ed_hand', 1],
  'J': ['ed_spring', 1], 'h': ['hopper', 0.68]
};
const ED_PALETTE = ['hand', '.', '#', '=', 'b', 'J', 'X', 'M', '^', 'v', 'o', 'w', 'h', 'f', 'S', 'H', 'K', 'G', 'D', 'E', 'R', 'P', 'W', '*', '+', 'F', 'Q', 'C'];
const ED_UNIQUE = 'PQF'; // el jefe (K) va uno por zona
const ED_TOP = 56, ED_BOT = 860;

class Editor extends Phaser.Scene {
  constructor() { super('ed'); }
  create(data) {
    applyView(this);
    this.gfx = this.make.graphics({ x: 0, y: 0, add: false });
    if (!this.textures.exists('ed_edit')) Game.prototype.makeTextures.call(this);
    this.cameras.main.setBackgroundColor(0x2b2838);
    this.scroll = data && data.scroll != null ? data.scroll : (LEVEL.areas[0].r1 * T - (ED_BOT - ED_TOP));
    this.tool = '#'; this.undo = []; this.dirty = true; this.painting = false; this.dragging = false;
    this.bg = this.add.graphics().setDepth(0);
    this.pool = []; this.poolUsed = 0;
    this.gridG = this.add.graphics().setDepth(2);
    this.markG = this.add.graphics().setDepth(5);
    this.slider = this.add.graphics().setDepth(20);
    // barra superior
    this.add.rectangle(W / 2, ED_TOP / 2, W, ED_TOP, 0x1d1b26).setDepth(30);
    const bar = [['ed_play', () => this.play(false)], ['ed_playStart', () => this.play(true)], ['ed_undo', () => this.doUndo()],
      ['ed_addRows', () => this.rows(+1)], ['ed_delRows', () => this.rows(-1)], ['ed_export', () => this.exportLevel()], ['ed_import', () => this.importLevel()], ['ed_reset', () => this.resetLevel()]];
    bar.forEach(([key, fn], i) => { const b = this.add.image(30 + i * 52, ED_TOP / 2, key).setDepth(31).setInteractive({ useHandCursor: true }); b.on('pointerdown', () => { this.tweens.add({ targets: b, scale: { from: 0.85, to: 1 }, duration: 120 }); fn(); }); if (key === 'ed_reset') this.resetBtn = b; });
    this.okDot = this.add.circle(W - 28, ED_TOP / 2, 13, 0x3fae5a).setDepth(31).setStrokeStyle(3, 0xffffff);
    // nube: verde = guardado en el juego publicado, amarilla = guardando, roja = no se pudo guardar, gris = solo en este navegador
    this.cloudIcon = this.add.image(W - 76, ED_TOP / 2, 'ed_cloud').setDepth(31);
    // paleta
    this.add.rectangle(W / 2, (ED_BOT + C.H) / 2, W, C.H - ED_BOT, 0x1d1b26).setDepth(30);
    this.palCells = ED_PALETTE.map((ch, i) => {
      const x = 19.3 + (i % 14) * 38.57, y = ED_BOT + 26 + Math.floor(i / 14) * 48;
      const cell = this.add.rectangle(x, y, 36, 42, 0xffffff, 0.92).setDepth(31).setStrokeStyle(3, 0xffcf3a, 0).setInteractive({ useHandCursor: true });
      const [k, sc, tint, flip] = ED_ICONS[ch];
      const im = this.add.image(x, y, k).setDepth(32).setScale(Math.min(sc, 32 / Math.max(this.textures.get(k).getSourceImage().width, 1)) * (ch === 'K' ? 1 : 1));
      if (tint) im.setTint(tint); if (flip) im.setFlipY(true);
      cell.on('pointerdown', () => { this.tool = ch; this.refreshPalette(); });
      cell.ch = ch; return cell;
    });
    this.refreshPalette();
    // entrada
    this.input.on('pointerdown', ptr => this.onDown(ptr));
    this.input.on('pointermove', ptr => this.onMove(ptr));
    this.input.on('pointerup', () => { this.painting = false; this.dragging = false; this.sliding = false; });
    this.input.on('wheel', (ptr, objs, dx, dy) => { this.scroll += dy; this.clampScroll(); });
    this.keys = this.input.keyboard.addKeys('UP,DOWN,Z');
    this.validate();
  }
  refreshPalette() { this.palCells.forEach(c => c.setStrokeStyle(4, 0xffcf3a, c.ch === this.tool ? 1 : 0)); }
  totalH() { return LEVEL.grid.length * T; }
  clampScroll() { this.scroll = Phaser.Math.Clamp(this.scroll, 0, this.totalH() - (ED_BOT - ED_TOP)); this.dirty = true; }
  tileAt(ptr) { return { c: Math.floor(ptr.x / T), r: Math.floor((ptr.y - ED_TOP + this.scroll) / T) }; }
  areaOfRow(r) { return LEVEL.areas.findIndex(a => r >= a.r0 && r < a.r1); }
  onDown(ptr) {
    if (ptr.y < ED_TOP || ptr.y > ED_BOT) return;
    if (ptr.x < 30) { this.sliding = true; this.slideTo(ptr.y); return; }
    if (this.tool === 'hand') { this.dragging = true; this.dragY = ptr.y; this.dragS = this.scroll; return; }
    this.pushUndo(); this.painting = true; this.paint(ptr);
  }
  onMove(ptr) {
    if (this.sliding) { this.slideTo(ptr.y); return; }
    if (this.dragging) { this.scroll = this.dragS - (ptr.y - this.dragY); this.clampScroll(); return; }
    if (this.painting && ptr.isDown && ptr.y >= ED_TOP && ptr.y <= ED_BOT) this.paint(ptr);
  }
  slideTo(y) { const f = Phaser.Math.Clamp((y - ED_TOP) / (ED_BOT - ED_TOP), 0, 1); this.scroll = f * (this.totalH() - (ED_BOT - ED_TOP)); this.clampScroll(); }
  setCh(r, c, ch) { const row = LEVEL.grid[r]; LEVEL.grid[r] = row.substring(0, c) + ch + row.substring(c + 1); }
  paint(ptr) {
    const { c, r } = this.tileAt(ptr);
    if (c < 1 || c > 16 || r < 0 || r >= LEVEL.grid.length || this.areaOfRow(r) < 0) return;
    if (LEVEL.grid[r][c] === this.tool) return;
    if (ED_UNIQUE.includes(this.tool)) LEVEL.grid.forEach((row, rr) => { const k = row.indexOf(this.tool); if (k >= 0) this.setCh(rr, k, '.'); });
    this.setCh(r, c, this.tool);
    this.changed();
  }
  changed() { this.dirty = true; saveLevel(); this.validate(); }
  pushUndo() { this.undo.push(JSON.stringify(LEVEL)); if (this.undo.length > 60) this.undo.shift(); }
  doUndo() { const t = this.undo.pop(); if (t) { LEVEL = JSON.parse(t); this.changed(); } }
  // agregar (+1) o quitar (-1) 3 filas en el centro de la vista
  rows(sign) {
    const r = Math.floor((this.scroll + (ED_BOT - ED_TOP) / 2) / T), ai = this.areaOfRow(r);
    if (ai < 0) return;
    const a = LEVEL.areas[ai], n = 3;
    if (r <= a.r0) return;
    this.pushUndo();
    if (sign > 0) {
      LEVEL.grid.splice(r, 0, ...Array(n).fill('#' + '.'.repeat(16) + '#'));
      [...LEVEL.areas, ...LEVEL.secRanges].forEach(x => { if (x.r0 > r) { x.r0 += n; x.r1 += n; } else if (r < x.r1) x.r1 += n; });
    } else {
      if (r + n >= a.r1 || a.r1 - a.r0 <= 12) { this.undo.pop(); return; }
      LEVEL.grid.splice(r, n);
      [...LEVEL.areas, ...LEVEL.secRanges].forEach(x => { if (x.r0 > r) { x.r0 -= n; x.r1 -= n; } else if (r < x.r1) x.r1 = Math.max(x.r0 + 1, x.r1 - n); });
    }
    this.changed();
  }
  // ¿se puede llegar a la meta con el tamaño real del personaje? (las estrellas llevan a su punto de llegada)
  reach(fromCh, toCh) {
    const g = LEVEL.grid, solid = ch => '#SbJ'.includes(ch), A = LEVEL.areas;
    const areaOf = r => A.findIndex(a => r >= a.r0 && r < a.r1);
    const ok = (r, c) => { const ai = areaOf(r); return ai >= 0 && areaOf(r + 1) === ai && c >= 0 && c + 1 < 18 && !solid(g[r][c]) && !solid(g[r][c + 1]) && !solid(g[r + 1][c]) && !solid(g[r + 1][c + 1]); };
    const all = ch => { const out = []; g.forEach((row, r) => { for (let c = 0; c < 18; c++) if (row[c] === ch) out.push([r, c]); }); return out; };
    const s = all(fromCh)[0], lands = all('W');
    const lastStar = () => [...all('*'), ...all('+')].find(x => { const a = A[areaOf(x[0])]; return a && a.next == null && a.kind === 'room'; });
    const t = s && (toCh === 'END' ? (all('F')[0] || lastStar()) : (all(toCh).find(x => areaOf(x[0]) === areaOf(s[0])) || all(toCh)[0]));
    if (!s || !t) return { ok: false, bad: null };
    const starTarget = (r) => {
      const ai = areaOf(r);
      const up = lands.filter(l => areaOf(l[0]) === ai && l[0] < r).sort((a, b) => b[0] - a[0])[0];
      if (up) return up;
      const nx = A[ai] && A[ai].next;
      return nx != null ? lands.filter(l => areaOf(l[0]) === nx).sort((a, b) => b[0] - a[0])[0] : null;
    };
    const seen = new Set(), q = [], used = new Set();
    const addStart = (r0, c0) => [[r0 - 1, c0], [r0 - 1, c0 - 1]].forEach(([r, c]) => { const k = r + ',' + c; if (ok(r, c) && !seen.has(k)) { seen.add(k); q.push([r, c]); } });
    addStart(s[0], s[1]);
    while (q.length) {
      const [r, c] = q.shift();
      for (const [rr, cc] of [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]]) {
        if ('*+'.includes(g[rr][cc]) && !used.has(rr + ',' + cc)) { used.add(rr + ',' + cc); const tg = starTarget(rr); if (tg) addStart(tg[0], tg[1]); }
      }
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nr = r + dr, nc = c + dc, k = nr + ',' + nc; if (!seen.has(k) && ok(nr, nc)) { seen.add(k); q.push([nr, nc]); } }
    }
    const okk = [[t[0] - 1, t[1]], [t[0] - 1, t[1] - 1], [t[0], t[1]], [t[0], t[1] - 1]].some(x => seen.has(x.join()));
    // fila más alta alcanzada dentro del área de la meta, para marcar dónde se tranca
    const ta = areaOf(t[0]); let top = 1e9; seen.forEach(k => { const r = +k.split(',')[0]; if (areaOf(r) === ta && r < top) top = r; });
    return { ok: okk, bad: okk ? null : (top < 1e9 ? top : null) };
  }
  validate() {
    const m = this.reach('P', 'END');
    const hasQ = LEVEL.grid.some(r => r.includes('Q'));
    const c = hasQ ? this.reach('Q', '*') : { ok: true };
    this.badRows = [m.bad, c.bad].filter(x => x != null);
    this.okDot.setFillStyle(m.ok && c.ok ? 0x3fae5a : 0xd23c3c);
    this.dirty = true;
  }
  play(fromStart) {
    if (fromStart) { this.scene.start('g', {}); return; }
    const g = LEVEL.grid, mid = Math.floor((this.scroll + (ED_BOT - ED_TOP) * 0.6) / T);
    for (let d = 0; d < 40; d++) for (const r of [mid + d, mid - d]) {
      const ai = this.areaOfRow(r); if (ai < 0) continue;
      for (const c of [8, 9, 7, 10, 6, 11, 5, 12, 4, 13, 3, 14, 2, 15, 1, 16]) {
        if (g[r] && g[r][c] === '.' && g[r - 1][c] === '.' && STAND.includes(g[r + 1][c])) { this.scene.start('g', { start: { x: c * T + T / 2, y: (r + 1) * T - 29, area: ai } }); return; }
      }
    }
    this.scene.start('g', {});
  }
  overlay(text, onOk) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(29,27,38,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:9;padding:16px';
    const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'width:min(92vw,520px);height:60vh;font:12px/1.3 monospace;border-radius:10px;padding:8px';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:16px';
    const mk = (label, bg, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `font:700 22px system-ui;width:64px;height:52px;border:0;border-radius:12px;background:${bg};color:#fff`; b.onclick = fn; row.appendChild(b); };
    const close = () => wrap.remove();
    if (onOk) mk('✓', '#3fae5a', () => { if (onOk(ta.value)) close(); });
    mk('✕', '#d23c3c', close);
    wrap.append(ta, row); document.body.appendChild(wrap);
    if (!onOk) { ta.focus(); ta.select(); }
  }
  exportLevel() {
    const text = JSON.stringify(LEVEL);
    try { navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {}); } catch (e) {}
    this.overlay(text, null);
  }
  importLevel() {
    this.overlay('', t => {
      try { const d = JSON.parse(t); if (!d.grid || !d.areas || !d.secRanges || d.grid.some(r => r.length !== 18)) return false; this.pushUndo(); LEVEL = d; this.changed(); return true; } catch (e) { return false; }
    });
  }
  resetLevel() {
    const now = this.time.now;
    if (this.resetArm && now - this.resetArm < 1500) { this.pushUndo(); LEVEL = defaultLevel(); this.resetArm = 0; this.resetBtn.clearTint(); this.changed(); return; }
    this.resetArm = now; this.resetBtn.setTint(0xff8080); this.time.delayedCall(1500, () => this.resetBtn.clearTint());
  }
  img(key, x, y) {
    let im = this.pool[this.poolUsed];
    if (!im) { im = this.add.image(0, 0, key).setDepth(3); this.pool.push(im); }
    this.poolUsed++;
    return im.setTexture(key).setPosition(x, y).setVisible(true).setScale(1).clearTint().setFlipY(false).setOrigin(0.5);
  }
  update(time, delta) {
    if (this.cloudIcon) { const st = Cloud.state; this.cloudIcon.setTint(st === 'ok' ? 0x7ee36b : st === 'saving' || st === 'sync' ? 0xffcf3a : st === 'err' ? 0xff5c5c : 0x8a8799).setAlpha(st === 'saving' ? 0.6 + Math.sin(time / 120) * 0.4 : 1); }
    if (this.keys.UP.isDown) { this.scroll -= delta * 0.8; this.clampScroll(); }
    if (this.keys.DOWN.isDown) { this.scroll += delta * 0.8; this.clampScroll(); }
    if (Phaser.Input.Keyboard.JustDown(this.keys.Z)) this.doUndo();
    if (!this.dirty) return;
    this.dirty = false;
    const g = LEVEL.grid, r0 = Math.max(0, Math.floor(this.scroll / T)), r1 = Math.min(g.length, Math.ceil((this.scroll + ED_BOT - ED_TOP) / T) + 1);
    const sy = r => ED_TOP + r * T - this.scroll;
    // fondos por sección / área
    const bg = this.bg; bg.clear(); bg.fillStyle(0x2b2838); bg.fillRect(0, ED_TOP, W, ED_BOT - ED_TOP);
    LEVEL.secRanges.forEach(s => { bg.fillStyle(s.bg); bg.fillRect(0, sy(s.r0), W, (s.r1 - s.r0) * T); });
    LEVEL.areas.forEach(a => { if (a.kind !== 'main') { bg.fillStyle(a.bg); bg.fillRect(0, sy(a.r0), W, (a.r1 - a.r0) * T); } });
    // tiles
    this.pool.forEach(p => p.setVisible(false)); this.poolUsed = 0;
    const gg = this.gridG; gg.clear();
    for (let r = r0; r < r1; r++) for (let c = 0; c < 18; c++) {
      const ch = g[r][c], x = c * T + T / 2, y = sy(r) + T / 2;
      if (ch === '.') continue;
      if (ch === '#') { gg.fillStyle(0x2b2838); gg.fillRect(c * T, sy(r), T, T); if (r > 0 && g[r - 1][c] !== '#') { gg.fillStyle(0x4d4763); gg.fillRect(c * T, sy(r), T, 4); } continue; }
      const ic = ED_ICONS[ch]; if (!ic) continue;
      const im = this.img(ic[0], x, y);
      const w = this.textures.get(ic[0]).getSourceImage().width;
      im.setScale(Math.min(ic[1], 30 / w * (ch === 'K' ? 3 : 1)));
      if (ic[2]) im.setTint(ic[2]); if (ic[3]) im.setFlipY(true);
      if (ch === '=' || ch === 'M') im.setPosition(x, y - 9);
      if ('DEFPQ'.includes(ch)) im.setOrigin(0.5, 1).setPosition(x, y + T / 2);
    }
    // cuadrícula y filas problemáticas
    gg.lineStyle(1, 0xffffff, 0.12);
    for (let c = 1; c < 18; c++) gg.lineBetween(c * T, ED_TOP, c * T, ED_BOT);
    for (let r = r0; r < r1; r++) gg.lineBetween(0, sy(r), W, sy(r));
    const mg = this.markG; mg.clear();
    (this.badRows || []).forEach(r => { mg.fillStyle(0xd23c3c, 0.35); mg.fillRect(0, sy(r) - 2, W, 4); mg.fillStyle(0xd23c3c); mg.fillTriangle(30, sy(r) - 10, 30, sy(r) + 10, 46, sy(r)); });
    // barra lateral para desplazarse
    const sl = this.slider; sl.clear();
    const H = ED_BOT - ED_TOP, tot = this.totalH();
    sl.fillStyle(0x1d1b26, 0.55); sl.fillRect(0, ED_TOP, 30, H);
    LEVEL.areas.forEach(a => { sl.fillStyle(a.kind === 'main' ? 0x8fb4e6 : a.kind === 'chase' ? 0xe68fb4 : (a.kind === 'intro' || a.kind === 'room') ? 0x8fe0c4 : 0xffd27a, 0.6); sl.fillRect(6, ED_TOP + a.r0 * T / tot * H, 18, Math.max(2, (a.r1 - a.r0) * T / tot * H)); });
    sl.lineStyle(3, 0xffffff, 1); sl.strokeRect(3, ED_TOP + this.scroll / tot * H, 24, Math.max(10, H * H / tot));
  }
}

// tamaño del juego según la pantalla (el editor siempre en vertical)
function applyView(scene) {
  const v = viewFor(window.innerWidth, window.innerHeight, scene && scene.sys.settings.key === 'ed');
  Object.assign(VIEW, v);
  const sm = scene.scale;
  if (sm.width !== v.w || sm.height !== v.h) sm.setGameSize(v.w, v.h);
  const cam = scene.cameras.main; cam.setSize(v.w, v.h); cam.scrollX = -(v.w - W) / 2;
}
Object.assign(VIEW, viewFor(window.innerWidth, window.innerHeight, false));
window.addEventListener('resize', () => {
  let game; try { game = GAME; } catch (e) { return; }
  const g = game.scene.getScene('g'), ed = game.scene.getScene('ed');
  const act = g && g.sys.isActive() ? g : ed && ed.sys.isActive() ? ed : null;
  if (!act) return;
  const v = viewFor(window.innerWidth, window.innerHeight, act === ed);
  if (v.w !== game.scale.width || v.h !== game.scale.height) game.scale.setGameSize(v.w, v.h);
  else game.scale.refresh();
});
const GAME = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', backgroundColor: '#2b2838',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.w, height: VIEW.h },
  physics: { default: 'arcade', arcade: { gravity: { y: C.GRAV }, fixedStep: false, debug: false } },
  input: { activePointers: 3 },
  fps: { min: 30, target: 60 },
  scene: [Game, Editor]
});
