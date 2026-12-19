/* Slither Party — Edição de Natal (offline, contra bots)
   Renderização otimizada: tudo que é caro (gradientes, sombras, brilhos)
   é pré-desenhado uma única vez em sprites e depois só copiado com drawImage. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const WORLD_R = 4600;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const angDiff = (a, b) => {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };

  /* ═════════════ QUALIDADE ═════════════ */
  const QUALITY = {
    low: {
      label: 'Baixo', dpr: 1, food: 2200, bots: 16, snow: 0,
      shade: 0, shadows: false, glow: false, lights: false, vignette: false, sparks: false, dyn: false, taper: false, wave: false, squash: false,
    },
    medium: {
      label: 'Médio', dpr: 1.5, food: 3200, bots: 22, snow: 40,
      shade: 1, shadows: false, glow: true, lights: true, vignette: true, sparks: false, dyn: true, taper: true, wave: false, squash: false,
    },
    high: {
      label: 'Alto', dpr: 2, food: 4200, bots: 28, snow: 110,
      shade: 2, shadows: true, glow: true, lights: true, vignette: true, sparks: true, dyn: true, taper: true, wave: true, squash: true,
    },
  };

  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.documentElement.classList.add('touch');

  const store = {
    get(k, d) { try { const v = localStorage.getItem('sp_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('sp_' + k, JSON.stringify(v)); } catch { /* sem storage */ } },
  };

  const defaultQuality = (navigator.hardwareConcurrency || 4) <= 2 ? 'medium' : 'high';
  const settings = {
    quality: QUALITY[store.get('quality', defaultQuality)] ? store.get('quality', defaultQuality) : defaultQuality,
    fps: store.get('fps', false),
    fpsCap: store.get('fpsCap', 0),
    dyn: store.get('dyn', true),
    snow: store.get('snow', true),
    names: store.get('names', true),
  };
  let Q = QUALITY[settings.quality];

  /* ═════════════ CORES / SKINS ═════════════ */
  const SKINS = [
    ['#ff3b4e', '#ffffff'],
    ['#6dff3a', '#25c24a'],
    ['#3bc8ff', '#1f6bff'],
    ['#ffd23b', '#ff8a1f'],
    ['#c46bff', '#ff6bd6'],
    ['#e2382d', '#2fa84f', '#ffffff'],
    ['#5effd8', '#2bb3a0'],
    ['#ff64cc', '#ffd1ec'],
    ['#ffffff', '#9fe8ff'],
    ['#ff7a2e', '#ffe066'],
    ['#ff3b4e', '#ff9a2e', '#ffe047', '#6dff3a', '#3bc8ff', '#5b4bff', '#c46bff'],
    ['#1f1f2e', '#ffd23b'],
    ['#2fa84f', '#e2382d'],
    ['#9fe8ff', '#3bc8ff', '#ffffff'],
    ['#ffe066', '#ffffff', '#ffe066', '#e2382d'],
    ['#6b3a1e', '#c98a4b'],
    ['#ff9fd0', '#c46bff', '#6bd6ff'],
    ['#14532d', '#e2382d', '#ffe047'],
    ['#ffffff', '#e2382d'],
    ['#ff7a2e', '#ffe066', '#ff3b4e'],
    ['#3d2b8f', '#c46bff', '#ff64cc'],
    ['#b8ff3a', '#1b5e20'],
    ['#ffd700', '#fff4a8', '#c98a00'],
    ['#00f0ff', '#ff00d4'],
  ];
  const SKIN_NAMES = ['Papai Noel', 'Pinheiro', 'Gelo', 'Dourada', 'Aurora', 'Natalina', 'Menta', 'Algodão-doce', 'Neve', 'Biscoito',
    'Arco-íris', 'Carvão', 'Azevinho', 'Cristal', 'Bengala', 'Chocolate', 'Fada', 'Floresta', 'Pirulito', 'Lareira',
    'Noite', 'Limão', 'Ouro', 'Neon'];
  const CUSTOM_DEFAULT = ['#ff7a2e', '#ffe066', '#3bc8ff'];
  const CUSTOM_STEP = 3;
  SKINS.push(store.get('custom', CUSTOM_DEFAULT));
  SKIN_NAMES.push('Minha cobra');
  let customStep = store.get('customStep', CUSTOM_STEP);
  const stepOf = (skin) => (skin === SKINS[SKINS.length - 1] ? customStep : 3);
  const BOT_SKINS = SKINS.length - 1;
  const FOOD_COLORS = ['#ff3b4e', '#ffe047', '#6dff3a', '#3bc8ff', '#ff64cc', '#c46bff', '#ffffff', '#ff9a2e', '#5effd8'];
  const BOT_NAMES = ['Rena Veloz', 'Papai Cobra', 'Duende', 'Biscoito', 'Floco', 'Pinheirinho', 'Estrela', 'Rabanada',
    'Panetone', 'Sininho', 'Bengala', 'Neve', 'Trenó', 'Presentinho', 'Azevinho', 'Guirlanda', 'Chocolate', 'Gemada',
    'Vovó Noel', 'Mingau', 'Cometa', 'Pipoca', 'Lelê', 'Ratinho', 'Jujuba', 'Tchê', 'Gato Preto', 'Cacau',
    'Zé Cobrinha', 'Mel', 'Trovão', 'Bolinha', 'Kiko', 'Dudu', 'Pudim', 'Faísca', 'Nuvem', 'Tapioca', 'Fumaça', 'Caramelo'];

  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(h, amt) { // amt > 0 clareia, < 0 escurece
    const [r, g, b] = hexToRgb(h);
    const t = amt > 0 ? 255 : 0, a = Math.abs(amt);
    return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(b + (t - b) * a)})`;
  }
  function rgba(h, a) { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; }

  /* ═════════════ SPRITES (pré-renderizados) ═════════════ */
  const SPR = 64;             // raio interno dos sprites
  const PAD = 4;
  let spriteCache = new Map();
  let caches = { seg: new Map(), glow: new Map(), food: new Map() };

  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function segSprite(color) {
    let c = caches.seg.get(color);
    if (c) return c;
    const size = SPR * 2 + PAD * 2, cx = size / 2;
    c = mkCanvas(size, size);
    const g = c.getContext('2d');
    g.beginPath(); g.arc(cx, cx, SPR, 0, TAU);
    if (Q.shade === 0) {
      g.fillStyle = color; g.fill();
      g.lineWidth = 7; g.strokeStyle = mix(color, -0.35); g.stroke();
    } else {
      const gr = g.createRadialGradient(cx - SPR * 0.32, cx - SPR * 0.38, SPR * 0.05, cx, cx, SPR);
      gr.addColorStop(0, mix(color, 0.55));
      gr.addColorStop(0.42, color);
      gr.addColorStop(0.85, mix(color, -0.38));
      gr.addColorStop(1, mix(color, -0.62));
      g.fillStyle = gr; g.fill();
      if (Q.shade === 2) {
        // reflexo especular (luz de cima-esquerda)
        const sp = g.createRadialGradient(cx - SPR * 0.36, cx - SPR * 0.42, 0, cx - SPR * 0.36, cx - SPR * 0.42, SPR * 0.42);
        sp.addColorStop(0, 'rgba(255,255,255,0.75)');
        sp.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sp; g.beginPath(); g.arc(cx, cx, SPR, 0, TAU); g.fill();
        // luz de contorno (rim light) embaixo-direita
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.beginPath(); g.arc(cx, cx, SPR - 4, 0.1 * Math.PI, 0.6 * Math.PI); g.stroke();
        // borda escura fina para separar as escamas
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.28)';
        g.beginPath(); g.arc(cx, cx, SPR - 1.5, 0, TAU); g.stroke();
      }
    }
    caches.seg.set(color, c);
    return c;
  }

  function glowSprite(color) {
    let c = caches.glow.get(color);
    if (c) return c;
    const size = 128, cx = 64;
    c = mkCanvas(size, size);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
    gr.addColorStop(0, rgba(color, 0.85));
    gr.addColorStop(0.25, rgba(color, 0.42));
    gr.addColorStop(0.6, rgba(color, 0.12));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    caches.glow.set(color, c);
    return c;
  }

  function foodSprite(color) {
    let c = caches.food.get(color);
    if (c) return c;
    const size = 64, cx = 32, r = 30;
    c = mkCanvas(size, size);
    const g = c.getContext('2d');
    g.beginPath(); g.arc(cx, cx, r, 0, TAU);
    if (Q.shade === 0) {
      g.fillStyle = color; g.fill();
    } else {
      const gr = g.createRadialGradient(cx - 9, cx - 10, 2, cx, cx, r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.3, mix(color, 0.35));
      gr.addColorStop(1, mix(color, -0.3));
      g.fillStyle = gr; g.fill();
    }
    caches.food.set(color, c);
    return c;
  }

  function shadowSprite() {
    let c = spriteCache.get('shadow');
    if (c) return c;
    c = mkCanvas(64, 64);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.3)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    spriteCache.set('shadow', c);
    return c;
  }

  function snowSprite() {
    let c = spriteCache.get('snow');
    if (c) return c;
    c = mkCanvas(16, 16);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    spriteCache.set('snow', c);
    return c;
  }

  const COSMETICS = [
    { id: 'none', name: 'Nenhum' },
    { id: 'hat', name: 'Gorro de Papai Noel', exclusive: true },
    { id: 'antlers', name: 'Chifres de rena' },
  ];
  let selectedCos = store.get('cos', 'hat');
  if (!COSMETICS.some((c) => c.id === selectedCos)) selectedCos = 'hat';

  function antlerSprite() {
    let c = spriteCache.get('antl' + Q.shade);
    if (c) return c;
    c = mkCanvas(128, 128);
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const sx of [-1, 1]) {
      g.save(); g.translate(32, 54); g.scale(sx, 1);
      g.strokeStyle = '#5a3418'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(14, -18, 20, -34); g.stroke();
      g.beginPath(); g.moveTo(13, -14); g.lineTo(24, -18); g.stroke();
      g.beginPath(); g.moveTo(17, -26); g.lineTo(9, -34); g.stroke();
      if (Q.shade) { g.strokeStyle = '#a86a36'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(14, -18, 20, -34); g.stroke(); }
      g.restore();
    }
    spriteCache.set('antl' + Q.shade, c);
    return c;
  }

  // Gorro de Natal desenhado uma vez (aponta para "cima")
  function hatSprite() {
    let c = spriteCache.get('hat' + Q.shade);
    if (c) return c;
    c = mkCanvas(128, 128);
    const g = c.getContext('2d');
    g.scale(2, 2);
    const red = g.createLinearGradient(0, 0, 64, 64);
    red.addColorStop(0, '#ff6a5c'); red.addColorStop(0.55, '#e3172b'); red.addColorStop(1, '#8f0618');
    g.fillStyle = Q.shade ? red : '#e3172b';
    g.beginPath();
    g.moveTo(9, 47);
    g.bezierCurveTo(11, 30, 22, 12, 41, 9);
    g.bezierCurveTo(52, 7, 59, 15, 57, 31);
    g.bezierCurveTo(53, 25, 47, 22, 43, 24);
    g.bezierCurveTo(48, 31, 51, 39, 53, 47);
    g.closePath(); g.fill();
    g.fillStyle = '#f4fbff';
    roundRect(g, 5, 43, 52, 13, 6.5); g.fill();
    g.beginPath(); g.arc(56, 32, 7.5, 0, TAU); g.fill();
    spriteCache.set('hat' + Q.shade, c);
    return c;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  const BACKGROUNDS = [
    { name: 'Floresta', base: '#0b2a1f', a: '#1d5a43', b: '#0f3427', flat: '#123b2c', line: 'rgba(126,247,200,0.07)', rim: '#d91a2e' },
    { name: 'Gelo', base: '#0a1c33', a: '#2f6fb5', b: '#173d6b', flat: '#1c4a80', line: 'rgba(190,230,255,0.10)', rim: '#3bc8ff' },
    { name: 'Noite', base: '#120a24', a: '#4a2f8c', b: '#241447', flat: '#2c1a58', line: 'rgba(210,180,255,0.08)', rim: '#c46bff' },
    { name: 'Chocolate', base: '#24110a', a: '#7a4a2b', b: '#3e2214', flat: '#4d2b19', line: 'rgba(255,220,180,0.08)', rim: '#ffe047' },
  ];
  let bgIndex = clamp(store.get('bg', 0), 0, BACKGROUNDS.length - 1);

  // Piso hexagonal (padrão repetido, desenhado em 2x para ficar nítido)
  let floorPattern = null;
  function makeFloorTile(pal, shade) {
    const R = 44, S = 2;
    const w = Math.sqrt(3) * R, h = 3 * R;
    const c = mkCanvas(Math.round(w * S), Math.round(h * S));
    const g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    g.fillStyle = pal.base; g.fillRect(0, 0, w, h);
    const centers = [[0, 0], [w, 0], [w / 2, 1.5 * R], [0, 3 * R], [w, 3 * R]];
    for (const [x, y] of centers) {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        const px = x + Math.cos(a) * (R - 2.5), py = y + Math.sin(a) * (R - 2.5);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      if (shade) {
        const gr = g.createRadialGradient(x - R * 0.25, y - R * 0.3, 2, x, y, R);
        gr.addColorStop(0, pal.a); gr.addColorStop(1, pal.b);
        g.fillStyle = gr;
      } else g.fillStyle = pal.flat;
      g.fill();
      if (shade === 2) { g.strokeStyle = pal.line; g.lineWidth = 1.5; g.stroke(); }
    }
    return { c, w, h };
  }
  function buildFloor(ctx) {
    const { c, w, h } = makeFloorTile(BACKGROUNDS[bgIndex], Q.shade);
    floorPattern = ctx.createPattern(c, 'repeat');
    if (floorPattern.setTransform && typeof DOMMatrix !== 'undefined') {
      floorPattern.setTransform(new DOMMatrix().scale(w / c.width, h / c.height));
    }
  }
  /* ═════════════ GRADE ESPACIAL ═════════════ */
  class Grid {
    constructor(size) { this.size = size; this.cells = new Map(); this.used = []; }
    clear() { for (const c of this.used) c.length = 0; this.used.length = 0; }
    key(cx, cy) { return (cx + 4096) * 8192 + (cy + 4096); }
    insert(x, y, item) {
      const k = this.key(Math.floor(x / this.size), Math.floor(y / this.size));
      let c = this.cells.get(k);
      if (!c) { c = []; this.cells.set(k, c); }
      if (c.length === 0) this.used.push(c);
      c.push(item);
    }
    query(x, y, r, fn) {
      const s = this.size;
      const x0 = Math.floor((x - r) / s), x1 = Math.floor((x + r) / s);
      const y0 = Math.floor((y - r) / s), y1 = Math.floor((y + r) / s);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const c = this.cells.get(this.key(cx, cy));
          if (!c || !c.length) continue;
          for (let i = 0; i < c.length; i++) if (fn(c[i]) === true) return true;
        }
      }
      return false;
    }
  }

  /* ═════════════ ESTADO ═════════════ */
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const mini = $('minimap');
  const mctx = mini.getContext('2d');

  let W = 0, H = 0, scale = 1, dynScale = 1;
  let snakes = [], foods = [], particles = [], snow = [];
  let player = null;
  let gen = 0;
  let running = false, dead = false, deathTimer = 0, bestRank = 99;
  const cam = { x: 0, y: 0, zoom: 1 };
  const foodGrid = new Grid(110);
  const segGrid = new Grid(120);
  let vignette = null;
  let selectedSkin = store.get('skin', 1) % SKINS.length;

  /* ═════════════ COMIDA ═════════════ */
  function spawnFood(x, y, v, color) {
    if (x === undefined) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (WORLD_R - 60);
      x = Math.cos(a) * r; y = Math.sin(a) * r;
    }
    v = v || rand(1, 2.6);
    foods.push({
      x, y, v,
      r: 4.5 + v * 2,
      c: color || FOOD_COLORS[(Math.random() * FOOD_COLORS.length) | 0],
      p: Math.random() * TAU,
      dead: false,
    });
  }

  /* ═════════════ COBRA ═════════════ */
  let uid = 0;
  class Snake {
    constructor(name, skin, x, y, isPlayer, score) {
      this.id = ++uid;
      this.name = name;
      this.skin = skin;
      this.isPlayer = isPlayer;
      this.angle = Math.random() * TAU;
      this.target = this.angle;
      this.score = isPlayer ? 20 : (score || rand(15, 120));
      this.alive = true;
      this.boost = false;
      this.boostAcc = 0;
      this.acc = isPlayer ? selectedCos : (Math.random() < 0.4 ? 'hat' : (Math.random() < 0.15 ? 'antlers' : 'none'));
      this.pulse = 0;
      this.think = rand(0, 0.2);
      this.skill = rand(0.55, 1);
      this.hunter = Math.random() < 0.55;
      this.wander = 0;
      this.segs = [];
      // corpo já nasce curvado (um "C"), para cobras grandes não saírem retas do mapa
      const n = this.targetLen(), sp = this.spacing();
      const bend = (Math.random() < 0.5 ? -1 : 1) * 2.4 / Math.max(n, 20);
      let px = x, py = y, ph = this.angle;
      for (let i = 0; i < n; i++) {
        this.segs.push({ x: px, y: py, o: this });
        ph += bend; px -= Math.cos(ph) * sp; py -= Math.sin(ph) * sp;
      }
    }
    get radius() { return 16 + Math.min(26, Math.sqrt(Math.max(0, this.score)) * 0.85); }
    spacing() { return this.radius * 0.46; }
    targetLen() { return Math.min(520, Math.floor(16 + this.score / 2.6)); }

    update(dt) {
      const r = this.radius;
      const maxTurn = (5.2 - Math.min(2.6, r * 0.06)) * dt;
      this.angle += clamp(angDiff(this.target, this.angle), -maxTurn, maxTurn);

      const canBoost = this.boost && this.score > 14;
      const speed = (canBoost ? 360 : 190) * dt;
      const head = this.segs[0];
      head.x += Math.cos(this.angle) * speed;
      head.y += Math.sin(this.angle) * speed;

      const sp = this.spacing();
      const segs = this.segs;
      for (let i = 1; i < segs.length; i++) {
        const a = segs[i - 1], b = segs[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d > sp) { b.x = a.x + (dx / d) * sp; b.y = a.y + (dy / d) * sp; }
      }

      const tl = this.targetLen();
      if (segs.length < tl) {
        const t = segs[segs.length - 1], q = segs[segs.length - 2] || segs[0];
        let dx = t.x - q.x, dy = t.y - q.y; const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0.001) { dx /= d; dy /= d; } else { dx = -Math.cos(this.angle); dy = -Math.sin(this.angle); }
        segs.push({ x: t.x + dx * sp, y: t.y + dy * sp, o: this });
      }
      else if (segs.length > tl + 1) segs.pop();

      if (canBoost) {
        this.boostAcc += dt;
        while (this.boostAcc > 0.11) {
          this.boostAcc -= 0.11;
          this.score -= 1.1;
          const t = segs[segs.length - 1];
          spawnFood(t.x + rand(-4, 4), t.y + rand(-4, 4), 0.9, this.skin[0]);
        }
      } else this.boostAcc = 0;

      if (head.x * head.x + head.y * head.y > (WORLD_R - r * 0.6) ** 2) this.kill();
    }

    kill() {
      if (!this.alive) return;
      this.alive = false;
      const n = this.segs.length;
      const per = Math.max(1, (this.score * 0.7) / Math.max(1, n / 2));
      for (let i = 0; i < n; i += 2) {
        const s = this.segs[i];
        if (s.x * s.x + s.y * s.y > (WORLD_R - 30) ** 2) continue;
        spawnFood(s.x + rand(-8, 8), s.y + rand(-8, 8), Math.min(6, per), this.skin[(i / 3 | 0) % this.skin.length]);
      }
      if (Q.sparks) burst(this.segs[0].x, this.segs[0].y, this.skin[0], 26);
      if (this.isPlayer) onPlayerDeath();
    }

    // distância livre à frente (anda de 30 em 30 px até bater em parede ou outra cobra)
    clearance(angle, maxD) {
      const h = this.segs[0], R = this.radius, lim = (WORLD_R - 60) ** 2;
      for (let d = 30; d <= maxD; d += 30) {
        const px = h.x + Math.cos(angle) * d, py = h.y + Math.sin(angle) * d;
        if (px * px + py * py > lim) return d;
        const hit = segGrid.query(px, py, R + 40, (s) => {
          const o = s.o;
          if (o === this || !o.alive) return false;
          const dx = s.x - px, dy = s.y - py, rr = (R + o.radius) * 0.8 + 6;
          return dx * dx + dy * dy < rr * rr;
        });
        if (hit) return d;
      }
      return maxD;
    }

    bestOf(angles, look) {
      let best = angles[0], bs = -1e9;
      for (const a of angles) {
        const sc = this.clearance(a, look) - Math.abs(angDiff(a, this.angle)) * 14;
        if (sc > bs) { bs = sc; best = a; }
      }
      return best;
    }

    ai(dt) {
      this.think -= dt;
      if (this.think > 0) return;
      this.think = rand(0.08, 0.18) * (1.5 - this.skill);
      const h = this.segs[0], R = this.radius;
      const look = 150 + R * 4;
      const dC = Math.hypot(h.x, h.y);
      this.boost = false;

      // quem está perto: ameaça (maior e vindo pra cima de mim) ou presa (menor)
      let threat = null, td = 1e9, prey = null, pd = 1e9;
      for (const o of snakes) {
        if (o === this || !o.alive) continue;
        const oh = o.segs[0], dx = oh.x - h.x, dy = oh.y - h.y, d = Math.hypot(dx, dy);
        if (o.score > this.score * 1.1) {
          if (d < 380 + o.radius * 2 && Math.abs(angDiff(o.angle, Math.atan2(-dy, -dx))) < 1.1 && d < td) { td = d; threat = o; }
        } else if (this.hunter && o.score < this.score * 0.85 && d < 650 && d < pd) { pd = d; prey = o; }
      }

      let want = this.angle, set = false;
      if (threat) {
        const th = threat.segs[0], away = Math.atan2(h.y - th.y, h.x - th.x);
        want = this.bestOf([0, 0.5, -0.5, 1, -1, 1.6, -1.6].map((o) => away + o), look);
        this.boost = td < 280 && this.score > 40;
        set = true;
      } else if (prey && dC < WORLD_R - 700) {
        // corta a frente da presa para ela bater no meu corpo
        const ph = prey.segs[0], lead = clamp(pd * 0.75, 90, 420);
        const a = Math.atan2(ph.y + Math.sin(prey.angle) * lead - h.y, ph.x + Math.cos(prey.angle) * lead - h.x);
        const probeD = Math.min(pd, look * 1.4);
        if (this.clearance(a, probeD) >= probeD * 0.8) {
          want = a; set = true;
          this.boost = this.score > 60 && pd < 500 && Math.abs(angDiff(a, this.angle)) < 0.5;
        }
      }

      if (!set) {
        let best = null, bestS = 0;
        foodGrid.query(h.x, h.y, 520, (f) => {
          if (f.dead) return false;
          const dx = f.x - h.x, dy = f.y - h.y;
          const d = Math.sqrt(dx * dx + dy * dy) + 20;
          const turn = Math.abs(angDiff(Math.atan2(dy, dx), this.angle));
          const sc = (Math.pow(f.v, 1.3) * 40) / (d * (1 + turn * 0.8));
          if (sc > bestS) { bestS = sc; best = f; }
          return false;
        });
        if (best) {
          want = Math.atan2(best.y - h.y, best.x - h.x);
          this.boost = best.v > 3 && this.score > 60 && Math.random() < 0.3;
        } else {
          this.wander = clamp(this.wander + rand(-0.35, 0.35), -1, 1);
          want = this.angle + this.wander * 0.6;
        }
      }

      if (dC > WORLD_R - 500) { want = Math.atan2(-h.y, -h.x) + rand(-0.4, 0.4); this.boost = false; }

      // segurança final: se o caminho está bloqueado, escolhe a melhor saída
      if (this.clearance(want, look) < look * 0.7) {
        want = this.bestOf([want, this.angle + 0.5, this.angle - 0.5, this.angle + 1.1, this.angle - 1.1, this.angle + 1.8, this.angle - 1.8, this.angle + Math.PI], look);
        if (this.score > 60 && Math.random() < 0.2) this.boost = true;
      }
      this.target = want;
    }
  }

  /* ═════════════ PARTÍCULAS ═════════════ */
  function burst(x, y, color, n) {
    for (let i = 0; i < n && particles.length < 260; i++) {
      const a = Math.random() * TAU, s = rand(40, 220);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), max: 0.9, r: rand(3, 7), c: color });
    }
  }

  /* ═════════════ MUNDO ═════════════ */
  function spawnBot(score) {
    let x, y, tries = 0, ok;
    do {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (WORLD_R - 800);
      x = Math.cos(a) * r; y = Math.sin(a) * r; tries++;
      ok = !(player && player.alive && Math.hypot(x - player.segs[0].x, y - player.segs[0].y) < 900);
      if (ok) for (const o of snakes) { if (o.alive && Math.hypot(x - o.segs[0].x, y - o.segs[0].y) < 450) { ok = false; break; } }
    } while (!ok && tries < 30);
    const used = new Set(snakes.map((s) => s.name));
    const free = BOT_NAMES.filter((n) => !used.has(n));
    const name = free.length ? free[(Math.random() * free.length) | 0] : 'Bot ' + uid;
    snakes.push(new Snake(name, SKINS[(Math.random() * BOT_SKINS) | 0], x, y, false, score === undefined ? rand(80, 450) : score));
  }

  function initWorld() {
    gen++;
    snakes = []; foods = []; particles = [];
    const nick = ($('nickInput').value || '').trim() || 'Você';
    player = new Snake(nick, SKINS[selectedSkin], rand(-300, 300), rand(-300, 300), true);
    snakes.push(player);
    for (let i = 0; i < Q.bots; i++) spawnBot(120 + Math.pow(Math.random(), 1.8) * 600);
    for (let i = 0; i < Q.food; i++) spawnFood();
    cam.x = player.segs[0].x; cam.y = player.segs[0].y;
    cam.zoom = baseZoom();
    bestRank = 99;
    dead = false; deathTimer = 0;
    initSnow();
  }

  function initSnow() {
    snow = [];
    for (let i = 0; i < Q.snow; i++) {
      snow.push({ x: Math.random(), y: Math.random(), z: rand(0.35, 1), s: rand(0, TAU) });
    }
  }

  /* ═════════════ TAMANHO / RESOLUÇÃO ═════════════ */
  function baseZoom() { return clamp(Math.min(W, H) / 470, 0.8, 1.3); }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    scale = Math.min(window.devicePixelRatio || 1, Q.dpr) * dynScale;
    canvas.width = Math.max(1, Math.round(W * scale));
    canvas.height = Math.max(1, Math.round(H * scale));
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = Q.shade === 2 ? 'high' : 'low';
    buildFloor(ctx);
    buildVignette();
    sizeMenuCanvases();
    if (skinOn) sizeSkinCanvases();
  }

  function buildVignette() {
    vignette = null;
    if (!Q.vignette) return;
    const w = Math.max(64, Math.round(W / 4)), h = Math.max(64, Math.round(H / 4));
    const c = mkCanvas(w, h), g = c.getContext('2d');
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, Q.shade === 2 ? 'rgba(0,6,4,0.62)' : 'rgba(0,6,4,0.45)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    vignette = c;
  }

  // Resolução dinâmica: se o FPS cair, reduz a resolução interna um pouco;
  // quando sobrar folga, volta a subir. Mantém o jogo liso sem perder o visual.
  const perf = { ema: 16.7, t: 0 };
  function adaptResolution(dtMs) {
    perf.ema += (dtMs - perf.ema) * 0.05;
    perf.t += dtMs;
    if (!Q.dyn || !settings.dyn || perf.t < 1500) return;
    if (perf.ema > 21 && dynScale > 0.6) { dynScale = Math.max(0.6, dynScale - 0.1); perf.t = 0; resize(); }
    else if (perf.ema < 15.5 && dynScale < 1 && perf.t > 4000) { dynScale = Math.min(1, dynScale + 0.1); perf.t = 0; resize(); }
  }

  /* ═════════════ ENTRADA ═════════════ */
  const input = { x: 0, y: 0, has: false, boostKey: false, boostMouse: false, boostTouch: false, steerId: null };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { input.boostMouse = e.button === 0; }
    else if (input.steerId === null) input.steerId = e.pointerId;
    input.x = e.clientX; input.y = e.clientY; input.has = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerId !== input.steerId) return;
    input.x = e.clientX; input.y = e.clientY; input.has = true;
  });
  const endPtr = (e) => {
    if (e.pointerType === 'mouse') input.boostMouse = false;
    if (e.pointerId === input.steerId) input.steerId = null;
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const boostBtn = $('boostBtn');
  boostBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.boostTouch = true; boostBtn.classList.add('on'); });
  const boostOff = () => { input.boostTouch = false; boostBtn.classList.remove('on'); };
  boostBtn.addEventListener('pointerup', boostOff);
  boostBtn.addEventListener('pointercancel', boostOff);
  boostBtn.addEventListener('pointerleave', boostOff);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && running) { input.boostKey = true; e.preventDefault(); }
    if (e.code === 'Enter' && e.target.tagName !== 'INPUT' && $('menuScreen').classList.contains('active') && !document.querySelector('.modal.show')) startGame();
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') input.boostKey = false; });

  /* ═════════════ ATUALIZAÇÃO ═════════════ */
  let lbTimer = 0, miniTimer = 0;

  function update(dt) {
    // grades espaciais deste quadro
    segGrid.clear();
    for (const s of snakes) {
      if (!s.alive) continue;
      const segs = s.segs;
      for (let i = 0; i < segs.length; i += 2) segGrid.insert(segs[i].x, segs[i].y, segs[i]);
    }
    foodGrid.clear();
    for (const f of foods) foodGrid.insert(f.x, f.y, f);

    // controle do jogador
    if (player.alive) {
      if (input.has) {
        const hx = (player.segs[0].x - cam.x) * cam.zoom + W / 2;
        const hy = (player.segs[0].y - cam.y) * cam.zoom + H / 2;
        const dx = input.x - hx, dy = input.y - hy;
        if (dx * dx + dy * dy > 64) player.target = Math.atan2(dy, dx);
      }
      player.boost = input.boostKey || input.boostMouse || input.boostTouch;
    }

    for (const s of snakes) {
      if (!s.alive) continue;
      if (!s.isPlayer) s.ai(dt);
      s.update(dt);
    }

    // comer + atração magnética
    for (const s of snakes) {
      if (!s.alive) continue;
      const h = s.segs[0], r = s.radius, reach = r + 34;
      foodGrid.query(h.x, h.y, reach, (f) => {
        if (f.dead) return false;
        const dx = h.x - f.x, dy = h.y - f.y, d2 = dx * dx + dy * dy;
        if (d2 < (r + f.r) * (r + f.r)) {
          f.dead = true; s.score += f.v; s.pulse = 1;
          if (Q.sparks && s.isPlayer && Math.random() < 0.5) burst(f.x, f.y, f.c, 3);
        } else if (d2 < reach * reach) {
          const d = Math.sqrt(d2) || 1, pull = Math.min(d, 260 * dt);
          f.x += (dx / d) * pull; f.y += (dy / d) * pull;
        }
        return false;
      });
    }

    // colisões cabeça × corpo
    for (const s of snakes) {
      if (!s.alive) continue;
      const h = s.segs[0], r = s.radius;
      const hit = segGrid.query(h.x, h.y, r + 56, (seg) => {
        const o = seg.o;
        if (o === s || !o.alive) return false;
        const dx = seg.x - h.x, dy = seg.y - h.y, rr = (r + o.radius) * 0.82;
        return dx * dx + dy * dy < rr * rr;
      });
      if (hit) s.kill();
    }

    // limpar mortos / repor
    let j = 0;
    for (let i = 0; i < foods.length; i++) if (!foods[i].dead) foods[j++] = foods[i];
    foods.length = j;
    const target = Q.food;
    for (let k = 0; k < 6 && foods.length < target; k++) spawnFood();
    if (foods.length > target * 2.2) foods.splice(0, foods.length - target * 2.2);

    const before = snakes.length;
    snakes = snakes.filter((s) => s.alive || s === player);
    for (let k = snakes.length; k < before; k++) { const g = gen; setTimeout(() => { if (running && g === gen) spawnBot(rand(80, 450)); }, rand(800, 2500)); }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles[i] = particles[particles.length - 1]; particles.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
    }

    // câmera
    if (player.alive) {
      const h = player.segs[0];
      const k = 1 - Math.pow(0.0006, dt);
      cam.x += (h.x - cam.x) * k; cam.y += (h.y - cam.y) * k;
    }
    const zTarget = baseZoom() * clamp(1.08 - (player.radius - 18) * 0.0105, 0.55, 1.05);
    cam.zoom += (zTarget - cam.zoom) * Math.min(1, dt * 1.5);

    lbTimer -= dt;
    if (lbTimer <= 0) { lbTimer = 0.4; updateHud(); }
    miniTimer -= dt;
    if (miniTimer <= 0) { miniTimer = 0.2; drawMinimap(); }

    if (dead) {
      deathTimer += dt;
      if (deathTimer > 1.1 && !$('deathOverlay').classList.contains('show')) showDeath();
    }
  }

  /* ═════════════ DESENHO ═════════════ */
  function render(time) {
    const z = cam.zoom * scale;
    const vw = W / cam.zoom / 2, vh = H / cam.zoom / 2;
    const L = cam.x - vw, R = cam.x + vw, T = cam.y - vh, B = cam.y + vh;
    const inView = (x, y, m) => x > L - m && x < R + m && y > T - m && y < B + m;

    // fundo fora da arena
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a0609';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(z, 0, 0, z, canvas.width / 2 - cam.x * z, canvas.height / 2 - cam.y * z);

    // arena
    ctx.beginPath(); ctx.arc(0, 0, WORLD_R, 0, TAU);
    ctx.fillStyle = floorPattern || '#0f3427';
    ctx.fill();

    // borda bastão-doce
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#d91a2e';
    ctx.stroke();
    ctx.setLineDash([44, 44]);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.setLineDash([]);

    // luzes de Natal na borda
    if (Q.lights) {
      ctx.globalCompositeOperation = 'lighter';
      const n = 520, sz = Q.shade === 2 ? 70 : 50;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const x = Math.cos(a) * (WORLD_R + 18), y = Math.sin(a) * (WORLD_R + 18);
        if (!inView(x, y, sz)) continue;
        const col = FOOD_COLORS[i % 5];
        const tw = 0.55 + 0.45 * Math.sin(time * 0.004 + i * 1.7);
        ctx.globalAlpha = tw;
        ctx.drawImage(glowSprite(col), x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // comida
    if (Q.glow) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of foods) {
        if (!inView(f.x, f.y, 30)) continue;
        const pulse = Q.shade === 2 ? 0.8 + 0.2 * Math.sin(time * 0.005 + f.p) : 0.9;
        const gs = f.r * 6 * pulse;
        ctx.globalAlpha = 0.55;
        ctx.drawImage(glowSprite(f.c), f.x - gs / 2, f.y - gs / 2, gs, gs);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const f of foods) {
      if (!inView(f.x, f.y, 12)) continue;
      const fs = f.r * 2;
      ctx.drawImage(foodSprite(f.c), f.x - f.r, f.y - f.r, fs, fs);
    }

    // sombras (passo separado para ficarem embaixo de todas as cobras)
    const visible = [];
    for (const s of snakes) {
      if (!s.alive) continue;
      const segs = s.segs;
      let any = false;
      for (let i = 0; i < segs.length; i += 4) { if (inView(segs[i].x, segs[i].y, s.radius * 2)) { any = true; break; } }
      if (any) visible.push(s);
    }
    visible.sort((a, b) => (a === player) - (b === player));

    if (Q.shadows) {
      const sh = shadowSprite();
      for (const s of visible) {
        const r = s.radius, d = r * 2.6, off = r * 0.35;
        const segs = s.segs;
        for (let i = segs.length - 1; i >= 0; i -= 2) {
          const g = segs[i];
          if (!inView(g.x, g.y, d)) continue;
          ctx.drawImage(sh, g.x + off - d / 2, g.y + off * 1.4 - d / 2, d, d);
        }
      }
    }

    for (const s of visible) drawSnake(s, inView, time);

    // partículas
    if (particles.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        const a = p.life / p.max, sz = p.r * 4;
        ctx.globalAlpha = a;
        ctx.drawImage(glowSprite(p.c), p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // ─── espaço da tela ───
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (snow.length && settings.snow) {
      const sp = snowSprite();
      for (const f of snow) {
        f.y += 0.0009 * f.z * 16;
        f.s += 0.02;
        if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); }
        let x = ((f.x * W - cam.x * cam.zoom * f.z * 0.25) % W + W) % W;
        x += Math.sin(f.s) * 6 * f.z;
        const y = ((f.y * H - cam.y * cam.zoom * f.z * 0.25) % H + H) % H;
        const sz = 3 + f.z * 6;
        ctx.globalAlpha = 0.35 + f.z * 0.5;
        ctx.drawImage(sp, x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    if (vignette) ctx.drawImage(vignette, 0, 0, W, H);
  }

  function drawSnake(s, inView, time) {
    const segs = s.segs, r = s.radius, d = r * 2;
    const k = d / (SPR * 2), full = (SPR * 2 + PAD * 2) * k, half = full / 2;
    const skin = s.skin;
    const sprites = skin.map(segSprite);
    const step = stepOf(skin);
    const boosting = s.boost && s.score > 14;
    if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - 0.06);

    // brilho ao acelerar
    if (boosting && Q.glow) {
      ctx.globalCompositeOperation = 'lighter';
      const gl = glowSprite(skin[0]), gs = r * 5;
      ctx.globalAlpha = 0.45 + 0.15 * Math.sin(time * 0.02);
      for (let i = segs.length - 1; i >= 0; i -= 3) {
        const g = segs[i];
        if (!inView(g.x, g.y, gs)) continue;
        ctx.drawImage(gl, g.x - gs / 2, g.y - gs / 2, gs, gs);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    for (let i = segs.length - 1; i >= 0; i--) {
      const g = segs[i];
      if (!inView(g.x, g.y, d)) continue;
      const n = segs.length;
      let px0 = g.x, py0 = g.y;
      if (Q.wave && i > 0 && i < n - 1) {
        const a = segs[i - 1], b = segs[i + 1];
        let nx = a.y - b.y, ny = b.x - a.x;
        const nl = Math.sqrt(nx * nx + ny * ny) || 1;
        const amp = r * 0.16 * Math.min(1, i / 8) * (boosting ? 1.5 : 1);
        const w = Math.sin(time * 0.006 * (boosting ? 1.8 : 1) - i * 0.55) * amp;
        px0 += (nx / nl) * w; py0 += (ny / nl) * w;
      }
      const u = i / n, tp = u < 0.55 ? 1 : 1 - 0.5 * Math.pow((u - 0.55) / 0.45, 1.3);
      const sq = i < 6 && s.pulse > 0 ? 1 + s.pulse * 0.16 * (1 - i / 6) : 1;
      const fs = full * tp * sq, hf = fs / 2;
      ctx.drawImage(sprites[((i / step) | 0) % sprites.length], px0 - hf, py0 - hf, fs, fs);
    }

    const h = segs[0];
    if (!inView(h.x, h.y, r * 4)) return;
    const ca = Math.cos(s.angle), sa = Math.sin(s.angle);
    const px = -sa, py = ca;

    // olhos
    const er = r * 0.38, fwd = r * 0.32, side = r * 0.46;
    const look = s.isPlayer ? s.target : s.angle;
    const lx = Math.cos(look) * er * 0.4, ly = Math.sin(look) * er * 0.4;
    for (let e = -1; e <= 1; e += 2) {
      const ex = h.x + ca * fwd + px * side * e, ey = h.y + sa * fwd + py * side * e;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0b0f14';
      ctx.beginPath(); ctx.arc(ex + lx, ey + ly, er * 0.55, 0, TAU); ctx.fill();
      if (Q.shade) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(ex + lx - er * 0.2, ey + ly - er * 0.22, er * 0.18, 0, TAU); ctx.fill();
      }
    }

    // gorro de Natal (ponta para trás)
    if (s.acc === 'hat' || s.acc === 'antlers') {
      const hs = r * 1.9;
      ctx.save();
      ctx.translate(h.x - ca * r * 0.3, h.y - sa * r * 0.3);
      ctx.rotate(s.angle - Math.PI / 2);
      if (s.acc === 'hat') ctx.drawImage(hatSprite(), -hs / 2, -hs * 0.85, hs, hs);
      else ctx.drawImage(antlerSprite(), -hs * 0.62, -hs * 0.95, hs * 1.24, hs * 1.24);
      ctx.restore();
    }

    // nome em cima da cabeça
    if (s.isPlayer || settings.names) {
      const fz = 13 / cam.zoom + r * 0.12;
      ctx.font = `${fz}px 'Lilita One', 'Trebuchet MS', sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
      const ny = h.y - r * (s.acc === 'none' ? 1.15 : 2.05) - 6 / cam.zoom;
      ctx.lineWidth = 3 / cam.zoom; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(s.name, h.x, ny);
      ctx.fillStyle = s.isPlayer ? '#ffe047' : '#ffffff';
      ctx.fillText(s.name, h.x, ny);
    }
  }

  function drawMinimap() {
    const w = mini.width, c = w / 2, k = (w / 2 - 4) / WORLD_R;
    mctx.clearRect(0, 0, w, w);
    mctx.fillStyle = 'rgba(126,247,200,0.08)';
    mctx.beginPath(); mctx.arc(c, c, w / 2 - 3, 0, TAU); mctx.fill();
    for (const s of snakes) {
      if (!s.alive) continue;
      const h = s.segs[0];
      mctx.fillStyle = s.isPlayer ? '#ffe047' : 'rgba(255,255,255,0.45)';
      const r = s.isPlayer ? 4 : 1.5 + Math.min(3, s.radius / 10);
      mctx.beginPath(); mctx.arc(c + h.x * k, c + h.y * k, r, 0, TAU); mctx.fill();
    }
  }

  const lbEl = $('leaderboard');
  function updateHud() {
    const sorted = snakes.filter((s) => s.alive).sort((a, b) => b.score - a.score);
    const rank = sorted.indexOf(player) + 1;
    if (player.alive) {
      $('hudScore').textContent = Math.floor(player.score * 10);
      $('hudRank').textContent = `${rank} de ${sorted.length}`;
      if (rank > 0) bestRank = Math.min(bestRank, rank);
    }
    const top = sorted.slice(0, 8);
    let html = '';
    top.forEach((s, i) => {
      html += `<li class="${s === player ? 'me' : ''}"><span>${i + 1}. ${escapeHtml(s.name)}</span><span>${Math.floor(s.score * 10)}</span></li>`;
    });
    if (player.alive && rank > 8) html += `<li class="me"><span>${rank}. ${escapeHtml(player.name)}</span><span>${Math.floor(player.score * 10)}</span></li>`;
    lbEl.innerHTML = html;
  }
  function escapeHtml(t) { return t.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  /* ═════════════ LOOP ═════════════ */
  let last = 0, fpsAcc = 0, fpsN = 0, rafId = 0;
  const fpsEl = $('fps');

  function frame(t) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    if (settings.fpsCap && last && t - last < 1000 / settings.fpsCap - 2) return;
    const dtMs = last ? t - last : 16.7;
    last = t;
    const dt = Math.min(0.05, dtMs / 1000);
    update(dt);
    render(t);
    adaptResolution(dtMs);
    fpsAcc += dtMs; fpsN++;
    if (fpsAcc > 500) {
      if (settings.fps) fpsEl.textContent = `${Math.round(1000 / (fpsAcc / fpsN))} FPS · ${Math.round(scale * 100)}% res`;
      fpsAcc = 0; fpsN = 0;
    }
  }

  function startGame() {
    const nick = ($('nickInput').value || '').trim();
    store.set('nick', nick);
    $('menuScreen').classList.remove('active');
    $('gameScreen').classList.add('active');
    $('deathOverlay').classList.remove('show');
    stopMenu();
    dynScale = 1;
    resize();
    initWorld();
    input.has = false;
    running = true;
    last = 0;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
  }

  function onPlayerDeath() {
    dead = true;
    deathTimer = 0;
    input.boostKey = input.boostMouse = input.boostTouch = false;
    boostBtn.classList.remove('on');
  }

  function showDeath() {
    const sc = Math.floor(Math.max(0, player.score) * 10);
    const best = Math.max(store.get('best', 0), sc);
    store.set('best', best);
    $('deathScore').textContent = sc;
    $('deathRank').textContent = '#' + (bestRank === 99 ? '-' : bestRank);
    $('deathBest').textContent = best;
    $('deathOverlay').classList.add('show');
  }

  function toMenu() {
    running = false;
    cancelAnimationFrame(rafId);
    $('gameScreen').classList.remove('active');
    $('deathOverlay').classList.remove('show');
    $('menuScreen').classList.add('active');
    refreshMenuInfo();
    startMenu();
  }

  /* ═════════════ MENU: neve + botão de skin ═════════════ */
  const mbg = $('menuBgCanvas'), mbgCtx = mbg.getContext('2d');
  const skinBtnC = $('skinBtnCanvas'), skinBtnCtx = skinBtnC.getContext('2d');
  let menuRaf = 0, menuSnow = [], menuOn = false;

  function sizeMenuCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    mbg.width = Math.round(W * dpr); mbg.height = Math.round(H * dpr);
    mbgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!menuSnow.length) {
      for (let i = 0; i < 70; i++) menuSnow.push({ x: Math.random(), y: Math.random(), z: rand(0.3, 1), s: rand(0, TAU) });
    }
  }

  // Desenha uma cobra horizontal gordinha (mesmas proporções da partida)
  function drawSnakeStrip(g, w, h, skin, t, opts) {
    const o = opts || {};
    const rad = o.rad || clamp(h * 0.13, 8, 24);
    const sp = rad * 0.46;
    const n = Math.max(14, Math.round(Math.min(w * 0.72, o.maxLen || 560) / sp));
    const step = stepOf(skin), sprites = skin.map(segSprite);
    const amp = rad * (o.amp === undefined ? 0.9 : o.amp);
    const x0 = w / 2 - ((n - 1) * sp) / 2;
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([x0 + i * sp, h * 0.5 + Math.sin(t * 0.003 - i * 0.12) * amp]);
    const k = (rad * 2) / (SPR * 2), full = (SPR * 2 + PAD * 2) * k;
    const sh = shadowSprite();
    for (let i = 0; i < n; i += 2) g.drawImage(sh, pts[i][0] - rad * 1.3 + 3, pts[i][1] - rad * 1.3 + 7, rad * 2.6, rad * 2.6);
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], u = (n - 1 - i) / n;
      const tp = u < 0.55 ? 1 : 1 - 0.5 * Math.pow((u - 0.55) / 0.45, 1.3);
      const fs = full * tp;
      g.drawImage(sprites[(((n - 1 - i) / step) | 0) % sprites.length], x - fs / 2, y - fs / 2, fs, fs);
    }
    const [hx, hy] = pts[n - 1], [bx, by] = pts[n - 4];
    const a = Math.atan2(hy - by, hx - bx), ca = Math.cos(a), sa = Math.sin(a);
    const er = rad * 0.38;
    for (let e = -1; e <= 1; e += 2) {
      const ex = hx + ca * rad * 0.32 - sa * rad * 0.46 * e, ey = hy + sa * rad * 0.32 + ca * rad * 0.46 * e;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill();
      g.fillStyle = '#0b0f14'; g.beginPath(); g.arc(ex + ca * er * 0.4, ey + sa * er * 0.4, er * 0.55, 0, TAU); g.fill();
    }
    const acc = o.acc === undefined ? selectedCos : o.acc;
    if (acc === 'hat' || acc === 'antlers') {
      const hs = rad * 1.9;
      g.save();
      g.translate(hx - ca * rad * 0.3, hy - sa * rad * 0.3);
      g.rotate(a - Math.PI / 2);
      if (acc === 'hat') g.drawImage(hatSprite(), -hs / 2, -hs * 0.85, hs, hs);
      else g.drawImage(antlerSprite(), -hs * 0.62, -hs * 0.95, hs * 1.24, hs * 1.24);
      g.restore();
    }
  }

  function drawSkinIcon() {
    const w = skinBtnC.width, h = skinBtnC.height;
    skinBtnCtx.clearRect(0, 0, w, h);
    // mini cobra enrolada (S) usando os mesmos sprites
    const skin = SKINS[selectedSkin], sprites = skin.map(segSprite), step = stepOf(skin);
    const n = 20, rad = 12, k = (rad * 2) / (SPR * 2), full = (SPR * 2 + PAD * 2) * k;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      pts.push([w * 0.5 + Math.sin(u * Math.PI * 2) * w * 0.26, h * 0.12 + u * h * 0.72 + rad]);
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], tp = 0.6 + 0.4 * (i / n);
      skinBtnCtx.drawImage(sprites[((n - 1 - i) / step | 0) % sprites.length], x - full * tp / 2, y - full * tp / 2, full * tp, full * tp);
    }
    const [hx, hy] = pts[n - 1];
    skinBtnCtx.fillStyle = '#fff';
    skinBtnCtx.beginPath(); skinBtnCtx.arc(hx - 5, hy - 2, 4, 0, TAU); skinBtnCtx.arc(hx + 5, hy - 2, 4, 0, TAU); skinBtnCtx.fill();
    skinBtnCtx.fillStyle = '#0b0f14';
    skinBtnCtx.beginPath(); skinBtnCtx.arc(hx - 5, hy - 1, 2, 0, TAU); skinBtnCtx.arc(hx + 5, hy - 1, 2, 0, TAU); skinBtnCtx.fill();
    if (selectedCos === 'hat') {
      skinBtnCtx.save(); skinBtnCtx.translate(hx, hy - 8); skinBtnCtx.rotate(-0.25);
      skinBtnCtx.drawImage(hatSprite(), -16, -26, 32, 32); skinBtnCtx.restore();
    }
  }

  function menuFrame(t) {
    if (!menuOn) return;
    menuRaf = requestAnimationFrame(menuFrame);
    mbgCtx.clearRect(0, 0, W, H);
    if (settings.snow) {
      const sp = snowSprite();
      for (const f of menuSnow) {
        f.y += 0.0007 * f.z; f.s += 0.015;
        if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
        const sz = 3 + f.z * 7;
        mbgCtx.globalAlpha = 0.25 + f.z * 0.55;
        mbgCtx.drawImage(sp, f.x * W + Math.sin(f.s) * 8 - sz / 2, f.y * H - sz / 2, sz, sz);
      }
      mbgCtx.globalAlpha = 1;
    }
  }

  function startMenu() {
    if (menuOn) return;
    menuOn = true;
    sizeMenuCanvases();
    drawSkinIcon();
    menuRaf = requestAnimationFrame(menuFrame);
  }
  function stopMenu() { menuOn = false; cancelAnimationFrame(menuRaf); }

  /* ═════════════ TELA DE SKINS ═════════════ */
  const skinScr = $('skinScreen'), sBg = $('skinBgCanvas'), sBgCtx = sBg.getContext('2d');
  const sStage = $('skinStage'), sStageCtx = sStage.getContext('2d');
  let skinRaf = 0, skinOn = false, skinSlide = 0, skinSlideDir = 0, skinPrevIdx = 0;

  function sizeSkinCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [sBg, sStage]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    sBgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sStageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { c, w, h } = makeFloorTile(BACKGROUNDS[bgIndex], Q.shade);
    const p = sBgCtx.createPattern(c, 'repeat');
    if (p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix().scale(w / c.width * 1.5, h / c.height * 1.5));
    sBgCtx.fillStyle = p; sBgCtx.fillRect(0, 0, W, H);
    const gr = sBgCtx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.6)');
    sBgCtx.fillStyle = gr; sBgCtx.fillRect(0, 0, W, H);
  }

  function skinFrame(t) {
    if (!skinOn) return;
    skinRaf = requestAnimationFrame(skinFrame);
    sStageCtx.clearRect(0, 0, W, H);
    const bw = Math.min(W * 0.8, 640), bh = Math.min(H * 0.6, 260);
    const cx = W / 2, cy = H * 0.5;
    if (skinSlideDir) {
      skinSlide += 0.09;
      if (skinSlide >= 1) { skinSlide = 0; skinSlideDir = 0; }
    }
    const e = skinSlideDir ? skinSlide * skinSlide * (3 - 2 * skinSlide) : 0;
    const draw = (idx, off, alpha) => {
      sStageCtx.save();
      sStageCtx.globalAlpha = alpha;
      sStageCtx.translate(cx - bw / 2 + off, cy - bh / 2);
      drawSnakeStrip(sStageCtx, bw, bh, SKINS[idx], t, { rad: clamp(bh * 0.14, 10, 24), maxLen: 560 });
      sStageCtx.restore();
    };
    if (skinSlideDir) {
      draw(skinPrevIdx, -skinSlideDir * e * W * 0.5, 1 - e);
      draw(selectedSkin, skinSlideDir * (1 - e) * W * 0.5, e);
    } else draw(selectedSkin, 0, 1);
  }

  function updateSkinLabels() {
    $('skinName').textContent = SKIN_NAMES[selectedSkin];
    const dots = $('skinDots');
    if (dots.children.length !== SKINS.length) dots.innerHTML = SKINS.map(() => '<i></i>').join('');
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === selectedSkin));
  }
  function changeSkin(dir) {
    skinPrevIdx = selectedSkin; skinSlideDir = dir; skinSlide = 0;
    selectedSkin = (selectedSkin + dir + SKINS.length) % SKINS.length;
    store.set('skin', selectedSkin);
    updateSkinLabels();
  }
  function openSkins() {
    stopMenu();
    $('menuScreen').classList.remove('active');
    skinScr.classList.add('active');
    sizeSkinCanvases(); drawBgThumb(); updateSkinLabels();
    skinOn = true; skinRaf = requestAnimationFrame(skinFrame);
  }
  function closeSkins() {
    skinOn = false; cancelAnimationFrame(skinRaf);
    skinScr.classList.remove('active');
    $('menuScreen').classList.add('active');
    startMenu();
  }
  function drawBgThumb() {
    const c = $('bgThumb'), g = c.getContext('2d');
    const { c: tile } = makeFloorTile(BACKGROUNDS[bgIndex], 1);
    const p = g.createPattern(tile, 'repeat');
    if (p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix().scale(0.3, 0.3));
    g.fillStyle = p; g.fillRect(0, 0, c.width, c.height);
  }

  $('openSkins').addEventListener('click', openSkins);
  $('skinOk').addEventListener('click', closeSkins);
  $('skinPrev').addEventListener('click', () => changeSkin(-1));
  $('skinNext').addEventListener('click', () => changeSkin(1));
  window.addEventListener('keydown', (e) => {
    if (!skinOn || document.querySelector('.modal.show')) return;
    if (e.key === 'ArrowLeft') changeSkin(-1);
    else if (e.key === 'ArrowRight') changeSkin(1);
    else if (e.key === 'Enter' || e.key === 'Escape') closeSkins();
  });

  // trocar por arrastar o dedo
  let dragX = null;
  skinScr.addEventListener('pointerdown', (e) => { if (e.target === sBg || e.target === sStage) dragX = e.clientX; });
  skinScr.addEventListener('pointerup', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX; dragX = null;
    if (Math.abs(dx) > 50) changeSkin(dx < 0 ? 1 : -1);
  });

  /* ═════════════ Fundo / Acessórios / Montar cobra ═════════════ */
  const openModal = (id) => $(id).classList.add('show');
  const closeModal = (id) => $(id).classList.remove('show');
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
  document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('show'); }));

  function renderBgGrid() {
    const grid = $('bgGrid'); grid.innerHTML = '';
    BACKGROUNDS.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip' + (i === bgIndex ? ' sel' : '');
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), { c: tile } = makeFloorTile(b, 1);
      const bp = g.createPattern(tile, 'repeat');
      if (bp.setTransform && typeof DOMMatrix !== 'undefined') bp.setTransform(new DOMMatrix().scale(0.35, 0.35));
      g.fillStyle = bp; g.fillRect(0, 0, 128, 128);
      btn.append(c, document.createTextNode(b.name));
      btn.onclick = () => {
        bgIndex = i; store.set('bg', i);
        buildFloor(ctx); sizeSkinCanvases(); drawBgThumb(); renderBgGrid();
      };
      grid.append(btn);
    });
  }
  $('bgBtn').addEventListener('click', () => { renderBgGrid(); openModal('bgModal'); });

  function renderCosGrid() {
    const grid = $('cosGrid'); grid.innerHTML = '';
    for (const co of COSMETICS) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip' + (co.id === selectedCos ? ' sel' : '');
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 128, 128);
      if (co.id === 'hat') g.drawImage(hatSprite(), 8, 8, 112, 112);
      else if (co.id === 'antlers') g.drawImage(antlerSprite(), 8, 8, 112, 112);
      else { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 30, 0, TAU); g.moveTo(43, 85); g.lineTo(85, 43); g.stroke(); }
      btn.append(c, document.createTextNode(co.name));
      if (co.exclusive) { const bd = document.createElement('span'); bd.className = 'badge'; bd.textContent = 'EXCLUSIVO'; btn.append(bd); }
      btn.onclick = () => { selectedCos = co.id; store.set('cos', co.id); renderCosGrid(); drawSkinIcon(); };
      grid.append(btn);
    }
  }
  $('cosBtn').addEventListener('click', () => { renderCosGrid(); openModal('cosModal'); });

  const bPrev = $('buildPreview');
  function drawBuildPreview() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), r = bPrev.getBoundingClientRect();
    bPrev.width = Math.max(1, Math.round(r.width * dpr)); bPrev.height = Math.max(1, Math.round(r.height * dpr));
    const g = bPrev.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    drawSnakeStrip(g, r.width, r.height, [$('bc0').value, $('bc1').value, $('bc2').value], 0, { rad: 10, maxLen: 300, amp: 0.5, acc: 'none' });
  }
  $('buildBtn').addEventListener('click', () => {
    const cu = SKINS[SKINS.length - 1];
    ['bc0', 'bc1', 'bc2'].forEach((id, i) => { $(id).value = cu[i]; });
    $('bpat').value = String(customStep);
    openModal('buildModal'); requestAnimationFrame(drawBuildPreview);
  });
  ['bc0', 'bc1', 'bc2', 'bpat'].forEach((id) => $(id).addEventListener('input', drawBuildPreview));
  $('buildSave').addEventListener('click', () => {
    const cols = ['bc0', 'bc1', 'bc2'].map((id) => $(id).value);
    customStep = +$('bpat').value;
    SKINS[SKINS.length - 1] = cols;
    store.set('custom', cols); store.set('customStep', customStep);
    skinPrevIdx = selectedSkin; selectedSkin = SKINS.length - 1; store.set('skin', selectedSkin);
    updateSkinLabels(); drawSkinIcon(); closeModal('buildModal');
  });

  /* ═════════════ CONFIGURAÇÕES ═════════════ */
  const modal = $('settingsModal');
  function refreshMenuInfo() {
    $('bestScore').textContent = store.get('best', 0);
    $('qualityLabel').textContent = Q.label;
    document.querySelectorAll('.q-opt').forEach((b) => b.classList.toggle('sel', b.dataset.q === settings.quality));
    $('fpsToggle').checked = settings.fps;
    $('dynToggle').checked = settings.dyn;
    $('snowToggle').checked = settings.snow;
    $('namesToggle').checked = settings.names;
    $('fpsCap').value = String(settings.fpsCap);
    fpsEl.classList.toggle('on', settings.fps);
    drawSkinIcon();
  }
  function setQuality(q) {
    settings.quality = q; Q = QUALITY[q]; store.set('quality', q);
    spriteCache = new Map();
    caches = { seg: new Map(), glow: new Map(), food: new Map() };
    dynScale = 1;
    resize();
    refreshMenuInfo();
  }
  $('openSettings').addEventListener('click', () => { refreshMenuInfo(); modal.classList.add('show'); });
  $('closeSettings').addEventListener('click', () => modal.classList.remove('show'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
  document.querySelectorAll('.q-opt').forEach((b) => b.addEventListener('click', () => setQuality(b.dataset.q)));
  $('fpsToggle').addEventListener('change', (e) => { settings.fps = e.target.checked; store.set('fps', settings.fps); refreshMenuInfo(); });
  $('dynToggle').addEventListener('change', (e) => { settings.dyn = e.target.checked; store.set('dyn', settings.dyn); if (!settings.dyn && dynScale !== 1) { dynScale = 1; resize(); } });
  $('snowToggle').addEventListener('change', (e) => { settings.snow = e.target.checked; store.set('snow', settings.snow); });
  $('namesToggle').addEventListener('change', (e) => { settings.names = e.target.checked; store.set('names', settings.names); });
  $('fpsCap').addEventListener('change', (e) => { settings.fpsCap = +e.target.value; store.set('fpsCap', settings.fpsCap); });

  $('playBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('menuBtn').addEventListener('click', toMenu);
  $('nickInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); startGame(); } });

  if (isTouch) $('menuHint').textContent = 'Arraste para guiar · Botão ⚡ para acelerar';
  $('nickInput').value = store.get('nick', '');

  let resizeT = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => { last = 0; });

  /* ═════════════ Luzes de Natal, cronômetro e fonte ═════════════ */
  function buildLights() {
    const el = $('lights'), NS = 'http://www.w3.org/2000/svg', segN = 8;
    let d = 'M0 2';
    for (let k = 0; k < segN; k++) { const x0 = (k * 100) / segN, x1 = ((k + 1) * 100) / segN; d += ` Q ${(x0 + x1) / 2} 8 ${x1} 2`; }
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 10'); svg.setAttribute('preserveAspectRatio', 'none');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); el.append(svg);
    const cols = ['#ff4d5e', '#ffd23b', '#5ee06a', '#4db8ff', '#ff7ad0'];
    let c = 0;
    for (let k = 0; k < segN; k++) {
      for (const t of [0.25, 0.5, 0.75]) {
        const y = 2 * (1 - t) * (1 - t) + 16 * t * (1 - t) + 2 * t * t, col = cols[c % 5];
        const b = document.createElement('i');
        b.style.left = ((k + t) * 100) / segN + '%';
        b.style.top = y * 3.4 - 1 + 'px';
        b.style.background = col; b.style.boxShadow = `0 0 8px ${col}`;
        b.style.animationDelay = -((c * 0.37) % 1.9) + 's';
        el.append(b); c++;
      }
    }
  }
  buildLights();

  // Cronômetro real: usa a hora do aparelho, termina domingo 20/12/2026 às 12:00 (horário de Brasília)
  const TIMER_END = Date.parse('2026-12-20T12:00:00-03:00');
  const pad2 = (n) => String(n).padStart(2, '0');
  function tickTimer() {
    const ms = Math.max(0, TIMER_END - Date.now());
    const sec = Math.floor(ms / 1000), d = Math.floor(sec / 86400);
    $('timerVal').textContent = (d > 0 ? d + 'd ' : '') + pad2(Math.floor((sec % 86400) / 3600)) + ':' + pad2(Math.floor((sec % 3600) / 60)) + ':' + pad2(sec % 60);
    const done = ms === 0;
    $('timer').classList.toggle('done', done);
    $('timerLbl').textContent = done ? 'Encerrado' : 'Termina em';
  }
  tickTimer();
  setInterval(tickTimer, 250);

  if (document.fonts && document.fonts.load) document.fonts.load("16px 'Lilita One'");

  resize();
  refreshMenuInfo();
  startMenu();

  // gancho para testes automatizados
  window.__sp = { get player() { return player; }, get snakes() { return snakes; }, get scale() { return scale; }, setQuality, SKINS };
})();
