/**
 * GRUNGE — процедурный «грязный» слой стиля «ГРАФИТ И СВЕЧИ».
 * Один раз генерирует текстуры (зерно, туман, виньетка, свет свечи, скотч,
 * печать-кольцо, бумага) и даёт сценам примитивы: дрожащая линия, штриховка,
 * оттиск штампа, каракульная стрелка, проверка «AP».
 * Все шумы детерминированы (hash по координатам) — скриншоты стабильны.
 */
import Phaser from 'phaser';
import { C, CN, FONT_DISP, FONT_MONO, FS, GRUNGE } from '../core/tokens';

// ─────────────────────────────── детерминированный шум ───────────────────────────────
/** Стабильный «шум» 0..1 по двум осям — одинаковый на всех кадрах и скриншотах. */
export function hash01(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function jit(x: number, y: number, amp = 1): number {
  return (hash01(x, y) * 2 - 1) * amp;
}

// ─────────────────────────────── генерация текстур ───────────────────────────────
let ready = false;
export function ensureGrunge(scene: Phaser.Scene): void {
  if (ready && scene.textures.exists('sa-grain')) return;
  const gen = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (ctx) paint(ctx);
    scene.textures.addCanvas(key, cv);
  };

  // зерно бумаги
  gen('sa-grain', 128, 128, (ctx) => {
    const img = ctx.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const v = hash01(i % 128, Math.floor(i / 128));
      const n = (v * 2 - 1) * 90;
      const c = 128 + n;
      img.data[i * 4] = c;
      img.data[i * 4 + 1] = c;
      img.data[i * 4 + 2] = c;
      img.data[i * 4 + 3] = 26 + v * 26;
    }
    ctx.putImageData(img, 0, 0);
  });

  // туманная прядь (эллипс с мягкими краями + просветы)
  gen('sa-fog', 512, 192, (ctx) => {
    for (let k = 0; k < 9; k++) {
      const cx = 60 + hash01(k, 7.3) * 392;
      const cy = 40 + hash01(k, 2.1) * 112;
      const rx = 60 + hash01(k, 5.5) * 150;
      const ry = 26 + hash01(k, 9.9) * 40;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      g.addColorStop(0, 'rgba(230,225,205,0.5)');
      g.addColorStop(1, 'rgba(230,225,205,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  // виньетка (полноэкранная)
  gen('sa-vignette', 540, 1170, (ctx) => {
    const g = ctx.createRadialGradient(270, 560, 300, 270, 560, 760);
    g.addColorStop(0, 'rgba(6,5,3,0)');
    g.addColorStop(1, `rgba(4,3,2,${GRUNGE.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 540, 1170);
    // тёплый свет сверху-слева (свеча)
    const g2 = ctx.createRadialGradient(14, 8, 4, 14, 8, 240);
    g2.addColorStop(0, 'rgba(242,200,121,0.10)');
    g2.addColorStop(1, 'rgba(242,200,121,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 540, 420);
  });

  // ореол свечи
  gen('sa-glow', 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    g.addColorStop(0, 'rgba(244,206,128,0.85)');
    g.addColorStop(0.4, 'rgba(232,150,66,0.25)');
    g.addColorStop(1, 'rgba(232,150,66,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  // малярный скотч
  gen('sa-tape', 96, 26, (ctx) => {
    ctx.fillStyle = GRUNGE.tape;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 4 + jit(1, 2, 2));
    for (let x = 0; x <= 96; x += 6) ctx.lineTo(x, 2 + jit(x, 3, 2.2));
    for (let x = 96; x >= 0; x -= 6) ctx.lineTo(x, 24 + jit(x, 9, 2.2));
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.12;
    for (let x = 2; x < 94; x += 3) {
      ctx.fillStyle = '#6b5c3c';
      ctx.fillRect(x, 4 + hash01(x, 4) * 16, 1.4, 1);
    }
  });

  // кольцо печати (неровный круг для обводки «LIVE»)
  gen('sa-stampring', 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 4.2;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI * 2;
        const r = 44 + jit(a * 7 + pass * 13, pass * 3, 3.6) + (pass === 1 ? 2 : 0);
        const x = 64 + Math.cos(t) * r;
        const y = 64 + Math.sin(t) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.globalAlpha = pass === 0 ? 0.95 : 0.5;
      ctx.stroke();
    }
  });

  // тёмный картон для врезок (белого не используем — см. ТЗ «Бункер»)
  gen('sa-paper', 256, 256, (ctx) => {
    ctx.fillStyle = '#2b2d31';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256 * 256; i += 3) {
      const x = i % 256;
      const y = Math.floor(i / 256);
      const v = hash01(x * 0.37, y * 0.71);
      if (v > 0.86) {
        ctx.fillStyle = `rgba(96,80,52,${(v - 0.86) * 1.4})`;
        ctx.fillRect(x, y, 1.6, 1.6);
      } else if (v < 0.08) {
        ctx.fillStyle = 'rgba(240,232,208,0.5)';
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }
    // волокна
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = '#5a4c2e';
    for (let k = 0; k < 40; k++) {
      const x = hash01(k, 1.1) * 256;
      const y = hash01(k, 2.2) * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10 + hash01(k, 3.3) * 30, y + jit(k, 4.4, 3));
      ctx.stroke();
    }
  });

  // патч-пятно (кофейное/восковое) — для «грязи» на панелях
  gen('sa-splotch', 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(70,58,36,0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 40, 0.4, Math.PI * 2.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,16,8,0.16)';
    ctx.beginPath();
    ctx.ellipse(70, 70, 26, 18, 0.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ready = true;
}

// ─────────────────────────────── рисовальные примитивы ───────────────────────────────
/** Дрожащая линия (как пером). */
export function wobLine(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, amp = 1.3): void {
  const steps = Math.max(3, Math.floor(Phaser.Math.Distance.Between(x0, y0, x1, y1) / 16));
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const xa = x0 + (x1 - x0) * t0 + jit(xa0(x0, x1, t0), y0 + i, amp);
    const ya = y0 + (y1 - y0) * t0 + jit(x0 + i * 1.7, yb0(y0, y1, t0), amp);
    const xb = x0 + (x1 - x0) * t1 + jit(xa0(x0, x1, t1) + 11, y0 - i, amp);
    const yb = y0 + (y1 - y0) * t1 + jit(x0 - i, yb0(y0, y1, t1) + 7, amp);
    g.lineBetween(xa, ya, xb, yb);
  }
}
function xa0(x0: number, x1: number, t: number): number {
  return x0 * 0.13 + x1 * 0.07 + t * 57;
}
function yb0(y0: number, y1: number, t: number): number {
  return y0 * 0.11 + y1 * 0.19 + t * 31;
}

/** Двойная «нарисованная от руки» рамка вокруг прямоугольника; углы слегка перехлёстнуты. */
export function sketchRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number = CN.ink,
  alpha = 1,
  lw = 1.4,
  o = 3,
): void {
  g.lineStyle(lw, color, alpha);
  wobLine(g, x - o, y - o, x + w + o, y - o);
  wobLine(g, x + w + o, y - o, x + w + o, y + h + o);
  wobLine(g, x + w + o, y + h + o, x - o, y + h + o);
  wobLine(g, x - o, y + h + o, x - o, y - o);
  g.lineStyle(lw * 0.7, color, alpha * 0.35);
  wobLine(g, x + 1.5, y + 1.5, x + w - 0.5, y + 1.5);
  wobLine(g, x + w - 1.5, y + 2, x + w - 1.5, y + h - 1);
  wobLine(g, x + w - 1, y + h - 1.5, x + 2, y + h - 1.5);
  wobLine(g, x + 1.5, y + h - 2, x + 1.5, y + 2);
}

/** Неровный овал-обводка (для «живой» обводки выбранного). */
export function sketchEllipse(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number = CN.ink,
  alpha = 1,
  lw = 1.3,
): void {
  g.lineStyle(lw, color, alpha);
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    const x = cx + Math.cos(t) * (rx + jit(i * 3, cx + cy, 2));
    const y = cy + Math.sin(t) * (ry + jit(cx, i * 5 + cy, 2));
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();
}

/** Диагональная штриховка внутри прямоугольника (тени, «синие» объёмы, приманки). */
export function hatch(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  alpha = 0.4,
  step = 5,
): void {
  g.lineStyle(1, color, alpha);
  for (let px = -h; px < w; px += step) {
    g.lineBetween(x + Math.max(0, px), y + Math.max(0, -px), x + Math.min(w, px + h), y + Math.min(h, w - px));
  }
}

/** Стрелка-каракули (как на концепте: «RESISTANCE ↖»). */
export function doodleArrow(
  scene: Phaser.Scene,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: number = CN.ink,
  alpha = 0.9,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  g.lineStyle(1.6, color, alpha);
  g.beginPath();
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const bow = Math.sin(t * Math.PI) * len * 0.06;
    const x = x0 + dx * t + nx * (bow + jit(i, x0, 1.2));
    const y = y0 + dy * t + ny * (bow + jit(y0, i, 1.2));
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();
  // наконечник
  const ux = dx / len;
  const uy = dy / len;
  g.lineBetween(x1, y1, x1 - ux * 8 + uy * 5, y1 - uy * 8 - ux * 5);
  g.lineBetween(x1, y1, x1 - ux * 8 - uy * 5, y1 - uy * 8 + ux * 5);
  return g;
}

// ─────────────────────────────── композиционные хелперы ───────────────────────────────
/** Фон сцены: тёмный бетон с разводами + трафарет-граффити «SIGNAL IS NOISE» (едва заметно). */
export function graphiteBackdrop(scene: Phaser.Scene, w: number, h: number): void {
  const g = scene.add.graphics();
  g.fillStyle(C.bgTop, 1);
  g.fillRect(0, 0, w, h);
  g.fillStyle(C.bgBottom, 0.8);
  g.fillRect(0, h * 0.55, w, h * 0.45);
  // «бетонные» пятна и потёки
  for (let i = 0; i < 10; i++) {
    const px = hash01(i, 1.7) * w;
    const py = hash01(i, 8.3) * h;
    const rr = 60 + hash01(i, 4.1) * 170;
    const a = 0.028 + hash01(i, 2.9) * 0.03;
    g.fillStyle(hash01(i, 6.6) > 0.5 ? 0x1b1e22 : 0x0a0b0d, a);
    g.fillCircle(px, py, rr);
  }
  for (let i = 0; i < 7; i++) {
    const px = hash01(i, 12.3) * w;
    const yy0 = hash01(i, 13.7) * (h * 0.7);
    g.lineStyle(2 + hash01(i, 14.9) * 3, 0x000000, 0.05);
    wobLine(g, px, yy0, px + jit(i, 3, 22), yy0 + 40 + hash01(i, 15.1) * 130, 2);
  }
  // горизонтальный «шов опалубки»
  g.lineStyle(1, 0x2a2e33, 0.5);
  wobLine(g, 0, h * 0.38, w, h * 0.38, 1.6);
  g.lineStyle(1, 0x000000, 0.35);
  wobLine(g, 0, h * 0.615, w, h * 0.615, 1.8);
  // трафаретный тег (пасхалка-граффити, на всех экранах, едва заметно)
  const t = scene.add
    .text(w - 16, h * 0.19, 'SIGNAL\nIS NOISE', {
      fontFamily: FONT_DISP,
      fontSize: '34px',
      color: '#b9f22c',
      align: 'right',
      letterSpacing: 4,
      fontStyle: '700',
    })
    .setOrigin(1, 0)
    .setAlpha(GRUNGE.stencilAlpha * 1.6)
    .setAngle(-2);
  t.setBlendMode(Phaser.BlendModes.OVERLAY);
  void t;
}

/** Поверх всего: зерно + виньетка (не перехватывает ввод). */
export function grungeOverlays(scene: Phaser.Scene, w: number, h: number): void {
  ensureGrunge(scene);
  const grain = scene.add.tileSprite(w / 2, h / 2, w, h, 'sa-grain');
  grain.setTileScale(2).setBlendMode(Phaser.BlendModes.OVERLAY).setAlpha(GRUNGE.grainAlpha).setDepth(9000);
  const vig = scene.add.image(w / 2, h / 2, 'sa-vignette').setDepth(9001).setAlpha(1);
  if (scene.tweens) {
    scene.tweens.add({ targets: vig, alpha: 0.82, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}

/** Дрейфующие пряди тумана; лёгкие, альфа ≤ 0.06 — не мешают чтению. */
export function fogBand(
  scene: Phaser.Scene,
  y: number,
  opts: { w?: number; count?: number; alpha?: number; speed?: number; depth?: number; scale?: number; tint?: number } = {},
): void {
  ensureGrunge(scene);
  const { w = 540, count = 3, alpha = GRUNGE.fogAlpha, speed = 26, depth = 900, scale = 1.6, tint = 0xcfd3c5 } = opts;
  for (let i = 0; i < count; i++) {
    const f = scene.add
      .image(-w + hash01(i, y) * 2 * w, y + jit(i, y, 22), 'sa-fog')
      .setDepth(depth + i)
      .setAlpha(alpha * (0.7 + hash01(i, 3.3) * 0.6))
      .setTint(tint)
      .setScale(scale * (0.8 + hash01(i, 9.1) * 0.7));
    scene.tweens.add({
      targets: f,
      x: { from: f.x - w * 0.35, to: f.x + w * 0.35 },
      duration: (speed * 900) / Math.max(1, f.scaleX) / 10,
      flipX: false,
      loop: -1,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
  }
}

/** Ореол свечи в углу поля (статичный + мерцание). */
export function candleGlow(scene: Phaser.Scene, x: number, y: number, scale = 1.4, depth = 890): void {
  ensureGrunge(scene);
  const g = scene.add.image(x, y, 'sa-glow').setDepth(depth).setAlpha(0.5).setScale(scale).setBlendMode(Phaser.BlendModes.SCREEN);
  scene.tweens.add({ targets: g, alpha: { from: 0.38, to: 0.58 }, scaleX: scale * 0.96, scaleY: scale * 1.03, duration: 700 + hash01(x, y) * 500, yoyo: true, repeat: -1 });
}

/** Резиновый штамп: текст + неровное кольцо, «припечатан» с поворотом. */
export function stamp(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  opts: { color?: number; size?: number; angle?: number; ring?: boolean; box?: boolean; w?: number; h?: number; alpha?: number } = {},
): Phaser.GameObjects.Container {
  const color = opts.color ?? C.red;
  const c = scene.add.container(x, y).setAngle(opts.angle ?? -7);
  const t = scene.add
    .text(0, 0, label, {
      fontFamily: FONT_DISP,
      fontSize: `${opts.size ?? FS.mid}px`,
      color: hexStr(color),
      fontStyle: '400',
      letterSpacing: 1.5,
    })
    .setOrigin(0.5);
  if (opts.box !== false) {
    const bw = opts.w ?? Math.max(58, t.width + 18);
    const bh = opts.h ?? Math.max(24, t.height + 10);
    const g = scene.add.graphics();
    g.lineStyle(2, color, opts.alpha ?? 0.9);
    wobLine(g, -bw / 2, -bh / 2, bw / 2, -bh / 2);
    wobLine(g, bw / 2, -bh / 2, bw / 2, bh / 2);
    wobLine(g, bw / 2, bh / 2, -bw / 2, bh / 2);
    wobLine(g, -bw / 2, bh / 2, -bw / 2, -bh / 2);
    g.lineStyle(1, color, (opts.alpha ?? 0.9) * 0.5);
    wobLine(g, -bw / 2 + 3, -bh / 2 + 3, bw / 2 - 3, -bh / 2 + 3);
    wobLine(g, -bw / 2 + 3, bh / 2 - 3, bw / 2 - 3, bh / 2 - 3);
    c.add(g);
  }
  t.setAlpha(0.94);
  c.add(t);
  return c;
}

/** Полосатый скотч поверх угла панели. */
export function tape(scene: Phaser.Scene, x: number, y: number, angle = -8, width = 64): Phaser.GameObjects.Image {
  ensureGrunge(scene);
  return scene.add.image(x, y, 'sa-tape').setRotation(Phaser.Math.DegToRad(angle)).setScale(width / 96, 1);
}

/** Квадратики-отметки (AP /9 в топ-баре, прогресс, чек-боксы). */
export function checkGrid(
  scene: Phaser.Scene,
  x: number,
  y: number,
  total: number,
  filled: number,
  opts: { cell?: number; gap?: number; color?: number; fill?: number } = {},
): Phaser.GameObjects.Graphics {
  const cell = opts.cell ?? 9;
  const gap = opts.gap ?? 3.4;
  const g = scene.add.graphics();
  const cols = total;
  const w0 = -(cols * (cell + gap) - gap) / 2;
  for (let i = 0; i < cols; i++) {
    const cx = x + w0 + i * (cell + gap);
    if (i < Math.floor(filled)) {
      g.fillStyle(opts.fill ?? C.red, 0.9);
      g.fillRect(cx, y - cell / 2, cell, cell);
      g.fillStyle(0xffffff, 0.1);
      g.fillRect(cx + 1.5, y - cell / 2 + 1.5, cell - 3, 2);
    } else if (i - Math.floor(filled) < 1 && filled % 1 > 0) {
      g.fillStyle(opts.fill ?? C.red, 0.9);
      g.fillRect(cx, y - cell / 2 + cell * (1 - (filled % 1)), cell, cell * (filled % 1));
    }
    g.lineStyle(1.2, opts.color ?? C.accent, 0.85);
    wobLine(g, cx - 0.6, y - cell / 2 - 0.6, cx + cell + 0.6, y - cell / 2 - 0.6, 0.8);
    wobLine(g, cx + cell, y - cell / 2 - 0.4, cx + cell, y + cell / 2 + 0.6, 0.8);
    wobLine(g, cx + cell + 0.4, y + cell / 2, cx - 0.6, y + cell / 2 + 0.4, 0.8);
    wobLine(g, cx - 0.4, y + cell / 2 + 0.4, cx - 0.4, y - cell / 2 - 0.6, 0.8);
  }
  return g;
}

/** Восковая печать (круг с обтёкшим краем) — для «СДАНО», статусов, наград. */
export function waxSeal(scene: Phaser.Scene, x: number, y: number, r: number, label: string, color = GRUNGE.wax): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(color, 1);
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    const rr = r + jit(i * 13, x + y, r * 0.09);
    const px = Math.cos(t) * rr;
    const py = Math.sin(t) * rr;
    if (i === 0) g.beginPath();
    g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  g.lineStyle(1, 0x000000, 0.25);
  g.strokePath();
  g.fillStyle(0xffffff, 0.1);
  g.fillCircle(-r * 0.28, -r * 0.3, r * 0.3);
  c.add(g);
  const t = scene.add
    .text(0, 0, label, { fontFamily: FONT_DISP, fontSize: `${Math.max(9, r * 0.52)}px`, color: '#f0e6c8' })
    .setOrigin(0.5)
    .setAlpha(0.95);
  c.add(t);
  return c;
}

/** Тёмная «крафтовая» панель с кремовой обводкой — базовый прямоугольник UI. */
export function craftPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: number; stroke?: number; alpha?: number; shadow?: boolean; splotch?: boolean } = {},
): { g: Phaser.GameObjects.Graphics; frame: Phaser.GameObjects.Graphics } {
  const g = scene.add.graphics();
  const fill = opts.fill ?? C.panel;
  g.fillStyle(fill, opts.alpha ?? 1);
  g.fillRect(x - w / 2, y - h / 2, w, h);
  if (opts.splotch) {
    ensureGrunge(scene);
    const sp = scene.add.image(x + w * 0.3, y + h * 0.25, 'sa-splotch').setAlpha(0.12).setScale(w / 190).setBlendMode(Phaser.BlendModes.MULTIPLY);
    void sp;
  }
  const frame = scene.add.graphics();
  sketchRect(frame, x - w / 2, y - h / 2, w, h, opts.stroke ?? C.border, 1, 1.4);
  return { g, frame };
}

export function hexStr(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

export { FONT_MONO };
