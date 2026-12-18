/* Slither Party — Edição de Natal (offline, contra bots)
   Renderização otimizada: tudo que é caro (gradientes, sombras, brilhos)
   é pré-desenhado uma única vez em sprites e depois só copiado com drawImage. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const WORLD_R = 2100;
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
      label: 'Baixo', dpr: 1, food: 650, bots: 12, snow: 0,
      shade: 0, shadows: false, glow: false, lights: false, vignette: false, sparks: false, dyn: false,
    },
    medium: {
      label: 'Médio', dpr: 1.5, food: 900, bots: 14, snow: 40,
      shade: 1, shadows: false, glow: true, lights: true, vignette: true, sparks: false, dyn: true,
    },
    high: {
      label: 'Alto', dpr: 2, food: 1150, bots: 16, snow: 110,
      shade: 2, shadows: true, glow: true, lights: true, vignette: true, sparks: true, dyn: true,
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
  ];
  const FOOD_COLORS = ['#ff3b4e', '#ffe047', '#6dff3a', '#3bc8ff', '#ff64cc', '#c46bff', '#ffffff', '#ff9a2e', '#5effd8'];
  const BOT_NAMES = ['Rena Veloz', 'Papai Cobra', 'Duende', 'Biscoito', 'Floco', 'Pinheirinho', 'Estrela', 'Rabanada',
    'Panetone', 'Sininho', 'Bengala', 'Neve', 'Trenó', 'Presentinho', 'Azevinho', 'Guirlanda', 'Chocolate', 'Gemada'];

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

  // Piso hexagonal (padrão repetido, desenhado em 2x para ficar nítido)
  let floorPattern = null;
  function buildFloor(ctx) {
    const R = 44, S = 2;                       // raio do hex em unidades do mundo, escala do tile
    const w = Math.sqrt(3) * R, h = 3 * R;
    const c = mkCanvas(Math.round(w * S), Math.round(h * S));
    const g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    g.fillStyle = '#0b2a1f'; g.fillRect(0, 0, w, h);
    const centers = [[0, 0], [w, 0], [w / 2, 1.5 * R], [0, 3 * R], [w, 3 * R]];
    for (const [x, y] of centers) {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        const px = x + Math.cos(a) * (R - 2.5), py = y + Math.sin(a) * (R - 2.5);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      if (Q.shade) {
        const gr = g.createRadialGradient(x - R * 0.25, y - R * 0.3, 2, x, y, R);
        gr.addColorStop(0, Q.shade === 2 ? '#1d5a43' : '#174a37');
        gr.addColorStop(1, '#0f3427');
        g.fillStyle = gr;
      } else {
        g.fillStyle = '#123b2c';
      }
      g.fill();
      if (Q.shade === 2) {
        g.strokeStyle = 'rgba(126,247,200,0.07)'; g.lineWidth = 1.5; g.stroke();
      }
    }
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
  const segGrid = new Grid(90);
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
    constructor(name, skin, x, y, isPlayer) {
      this.id = ++uid;
      this.name = name;
      this.skin = skin;
      this.isPlayer = isPlayer;
      this.angle = Math.random() * TAU;
      this.target = this.angle;
      this.score = isPlayer ? 20 : rand(15, 120);
      this.alive = true;
      this.boost = false;
      this.boostAcc = 0;
      this.hat = isPlayer || Math.random() < 0.4;
      this.think = 0;
      this.segs = [];
      const n = this.targetLen(), sp = this.spacing();
      for (let i = 0; i < n; i++) {
        this.segs.push({ x: x - Math.cos(this.angle) * i * sp, y: y - Math.sin(this.angle) * i * sp, o: this });
      }
    }
    get radius() { return 12 + Math.min(24, Math.sqrt(this.score) * 0.7); }
    spacing() { return this.radius * 0.46; }
    targetLen() { return Math.min(420, Math.floor(16 + this.score / 2.6)); }

    update(dt) {
      const r = this.radius;
      const maxTurn = (5.2 - Math.min(2.6, r * 0.075)) * dt;
      this.angle += clamp(angDiff(this.target, this.angle), -maxTurn, maxTurn);

      const canBoost = this.boost && this.score > 14;
      const speed = (canBoost ? 340 : 170) * dt;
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
        // novo segmento já nasce no lugar certo, atrás da cauda (sem empilhar)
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

    probe(angle, dist) {
      const h = this.segs[0];
      for (let k = 0.45; k <= 1.01; k += 0.55) {
        const px = h.x + Math.cos(angle) * dist * k, py = h.y + Math.sin(angle) * dist * k;
        if (px * px + py * py > (WORLD_R - 70) ** 2) return true;
        const hit = segGrid.query(px, py, this.radius + 26, (s) => {
          if (s.o === this || !s.o.alive) return false;
          const dx = s.x - px, dy = s.y - py, rr = this.radius + s.o.radius + 6;
          return dx * dx + dy * dy < rr * rr;
        });
        if (hit) return true;
      }
      return false;
    }

    ai(dt) {
      this.think -= dt;
      if (this.think > 0) return;
      this.think = rand(0.12, 0.26);
      const h = this.segs[0];
      const look = 80 + this.radius * 3.4;

      if (this.probe(this.angle, look)) {
        const opts = [0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI];
        const start = Math.random() < 0.5 ? 0 : 1;
        const flip = start ? -1 : 1;
        for (let i = 0; i < opts.length; i++) {
          const o = opts[i] * flip;
          if (!this.probe(this.angle + o, look)) { this.target = this.angle + o; break; }
        }
        this.boost = this.score > 60 && Math.random() < 0.25;
        return;
      }

      const dC = Math.hypot(h.x, h.y);
      if (dC > WORLD_R - 320) {
        this.target = Math.atan2(-h.y, -h.x) + rand(-0.5, 0.5);
        this.boost = false;
        return;
      }

      // caçar o jogador às vezes, se for maior
      if (player && player.alive && this.score > player.score * 1.3 && Math.random() < 0.18) {
        const ph = player.segs[0];
        const dx = ph.x - h.x, dy = ph.y - h.y;
        if (dx * dx + dy * dy < 420 * 420) {
          const ax = ph.x + Math.cos(player.angle) * 120, ay = ph.y + Math.sin(player.angle) * 120;
          this.target = Math.atan2(ay - h.y, ax - h.x);
          this.boost = this.score > 50 && Math.random() < 0.5;
          return;
        }
      }

      let best = null, bestS = 0;
      foodGrid.query(h.x, h.y, 360, (f) => {
        if (f.dead) return false;
        const dx = f.x - h.x, dy = f.y - h.y;
        const d = Math.sqrt(dx * dx + dy * dy) + 20;
        const turn = Math.abs(angDiff(Math.atan2(dy, dx), this.angle));
        const s = (f.v * 40) / (d * (1 + turn * 0.8));
        if (s > bestS) { bestS = s; best = f; }
        return false;
      });
      if (best) this.target = Math.atan2(best.y - h.y, best.x - h.x);
      else this.target = this.angle + rand(-0.6, 0.6);
      this.boost = best && best.v > 3 && this.score > 40 && Math.random() < 0.3;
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
  function spawnBot() {
    let x, y, tries = 0;
    do {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (WORLD_R - 400);
      x = Math.cos(a) * r; y = Math.sin(a) * r; tries++;
    } while (player && player.alive && Math.hypot(x - player.segs[0].x, y - player.segs[0].y) < 700 && tries < 20);
    const used = new Set(snakes.map((s) => s.name));
    const free = BOT_NAMES.filter((n) => !used.has(n));
    const name = free.length ? free[(Math.random() * free.length) | 0] : 'Bot ' + uid;
    snakes.push(new Snake(name, SKINS[(Math.random() * SKINS.length) | 0], x, y, false));
  }

  function initWorld() {
    gen++;
    snakes = []; foods = []; particles = [];
    const nick = ($('nickInput').value || '').trim() || 'Você';
    player = new Snake(nick, SKINS[selectedSkin], rand(-300, 300), rand(-300, 300), true);
    snakes.push(player);
    for (let i = 0; i < Q.bots; i++) spawnBot();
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
  function baseZoom() { return clamp(Math.min(W, H) / 720, 0.66, 1.2); }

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
    if (!Q.dyn || perf.t < 1500) return;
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
    if (e.code === 'Enter' && e.target.tagName !== 'INPUT' && $('menuScreen').classList.contains('active') && !$('settingsModal').classList.contains('show')) startGame();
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
      for (let i = 0; i < segs.length; i++) segGrid.insert(segs[i].x, segs[i].y, segs[i]);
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
          f.dead = true; s.score += f.v;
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
      const hit = segGrid.query(h.x, h.y, r + 32, (seg) => {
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
    for (let k = snakes.length; k < before; k++) { const g = gen; setTimeout(() => { if (running && g === gen) spawnBot(); }, rand(800, 2500)); }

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
    const zTarget = baseZoom() * clamp(1.2 - player.radius * 0.014, 0.6, 1);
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
      const n = 240, sz = Q.shade === 2 ? 70 : 50;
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
    if (snow.length) {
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
    const boosting = s.boost && s.score > 14;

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
      ctx.drawImage(sprites[((i / 3) | 0) % sprites.length], g.x - half, g.y - half, full, full);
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
    if (s.hat) {
      const hs = r * 1.9;
      ctx.save();
      ctx.translate(h.x - ca * r * 0.3, h.y - sa * r * 0.3);
      ctx.rotate(s.angle - Math.PI / 2);
      ctx.drawImage(hatSprite(), -hs / 2, -hs * 0.85, hs, hs);
      ctx.restore();
    }

    // nome
    if (!s.isPlayer && Q.shade) {
      ctx.font = `800 ${Math.round(12 / cam.zoom)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(s.name, h.x, h.y - r - 14 / cam.zoom);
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
      $('hudRank').textContent = `#${rank} de ${sorted.length}`;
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

  /* ═════════════ MENU: neve + mascote ═════════════ */
  const mbg = $('menuBgCanvas'), mbgCtx = mbg.getContext('2d');
  const mas = $('mascotCanvas'), masCtx = mas.getContext('2d');
  let menuRaf = 0, menuSnow = [], menuOn = false;
  const masSize = { w: 0, h: 0 };

  function sizeMenuCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    mbg.width = Math.round(W * dpr); mbg.height = Math.round(H * dpr);
    mbgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = mas.getBoundingClientRect();
    masSize.w = r.width; masSize.h = r.height;
    mas.width = Math.max(1, Math.round(r.width * dpr)); mas.height = Math.max(1, Math.round(r.height * dpr));
    masCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!menuSnow.length) {
      for (let i = 0; i < 70; i++) menuSnow.push({ x: Math.random(), y: Math.random(), z: rand(0.3, 1), s: rand(0, TAU) });
    }
  }

  function menuFrame(t) {
    if (!menuOn) return;
    menuRaf = requestAnimationFrame(menuFrame);
    mbgCtx.clearRect(0, 0, W, H);
    const sp = snowSprite();
    for (const f of menuSnow) {
      f.y += 0.0007 * f.z; f.s += 0.015;
      if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
      const sz = 3 + f.z * 7;
      mbgCtx.globalAlpha = 0.25 + f.z * 0.55;
      mbgCtx.drawImage(sp, f.x * W + Math.sin(f.s) * 8 - sz / 2, f.y * H - sz / 2, sz, sz);
    }
    mbgCtx.globalAlpha = 1;
    drawMascot(t);
  }

  function drawMascot(t) {
    const w = masSize.w, h = masSize.h;
    if (!w || !h) return;
    masCtx.clearRect(0, 0, w, h);
    const skin = SKINS[selectedSkin];
    const sprites = skin.map(segSprite);
    const n = 22;
    // Preview menor e responsivo: mantém a cobra inteira visível no menu,
    // inclusive em telas estreitas de celular.
    const rad = Math.min(11, h * 0.13, Math.max(6, (w - 24) / 21.95));
    const sp = rad * 0.95;
    const total = (n - 1) * sp, x0 = w / 2 - total / 2;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + i * sp;
      const y = h * 0.56 + Math.sin(t * 0.004 - i * 0.45) * h * 0.16;
      pts.push([x, y]);
    }
    const sh = shadowSprite();
    for (const [x, y] of pts) masCtx.drawImage(sh, x - rad * 1.2 + 3, y - rad * 1.2 + 6, rad * 2.4, rad * 2.4);
    const k = (rad * 2) / (SPR * 2), full = (SPR * 2 + PAD * 2) * k;
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i];
      masCtx.drawImage(sprites[((n - 1 - i) / 3 | 0) % sprites.length], x - full / 2, y - full / 2, full, full);
    }
    // cabeça à direita
    const [hx, hy] = pts[n - 1], [bx, by] = pts[n - 2];
    const a = Math.atan2(hy - by, hx - bx), ca = Math.cos(a), sa = Math.sin(a);
    const er = rad * 0.4;
    for (let e = -1; e <= 1; e += 2) {
      const ex = hx + ca * rad * 0.3 - sa * rad * 0.48 * e, ey = hy + sa * rad * 0.3 + ca * rad * 0.48 * e;
      masCtx.fillStyle = '#fff'; masCtx.beginPath(); masCtx.arc(ex, ey, er, 0, TAU); masCtx.fill();
      masCtx.fillStyle = '#0b0f14'; masCtx.beginPath(); masCtx.arc(ex + ca * er * 0.35, ey + sa * er * 0.35, er * 0.55, 0, TAU); masCtx.fill();
    }
    const hs = rad * 2.2;
    masCtx.save();
    masCtx.translate(hx - ca * rad * 0.3, hy - sa * rad * 0.3);
    masCtx.rotate(a - Math.PI / 2);
    masCtx.drawImage(hatSprite(), -hs / 2, -hs * 0.85, hs, hs);
    masCtx.restore();
  }

  function startMenu() {
    if (menuOn) return;
    menuOn = true;
    sizeMenuCanvases();
    menuRaf = requestAnimationFrame(menuFrame);
  }
  function stopMenu() { menuOn = false; cancelAnimationFrame(menuRaf); }

  mas.addEventListener('click', () => {
    selectedSkin = (selectedSkin + 1) % SKINS.length;
    store.set('skin', selectedSkin);
  });

  /* ═════════════ CONFIGURAÇÕES ═════════════ */
  const modal = $('settingsModal');
  function refreshMenuInfo() {
    $('bestScore').textContent = store.get('best', 0);
    $('qualityLabel').textContent = Q.label;
    document.querySelectorAll('.q-opt').forEach((b) => b.classList.toggle('sel', b.dataset.q === settings.quality));
    $('fpsToggle').checked = settings.fps;
    fpsEl.classList.toggle('on', settings.fps);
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

  $('playBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('menuBtn').addEventListener('click', toMenu);
  $('nickInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); startGame(); } });

  if (isTouch) $('menuHint').textContent = 'Arraste para guiar · Botão ⚡ para acelerar';
  $('nickInput').value = store.get('nick', '');

  let resizeT = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => { last = 0; });

  resize();
  refreshMenuInfo();
  startMenu();

  // gancho para testes automatizados
  window.__sp = { get player() { return player; }, get snakes() { return snakes; }, get scale() { return scale; }, setQuality };
})();
