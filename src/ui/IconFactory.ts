/**
 * ICONFACTORY v2 — «крем-чернильница».
 * Один язык иконок: дрожащая линия, двойной обвод, штриховка вместо заливок.
 * Tier 0 — линия (хром), tier 1 — с полутенью/штриховкой (карточки),
 * tier 2 — «медальон»: кружок-плашка + арт, если он есть в Atlas (детализация).
 * Публичный API прежний: createIcon(scene, kind, size, color) — сцены не ломались.
 */
import Phaser from 'phaser';
import { C, CN } from '../core/tokens';
import { ensureGrunge, hatch, jit, wobLine } from './Grunge';
import { medalArtKey, tx } from './Atlas';

export type IconKind =
  | 'home'
  | 'book'
  | 'arena'
  | 'bazaar'
  | 'profile'
  | 'coin'
  | 'sig'
  | 'bell'
  | 'gear'
  | 'bolt'
  | 'terminal'
  | 'table'
  | 'news'
  | 'dossier'
  | 'indicator'
  | 'fire'
  | 'x'
  | 'check'
  | 'flag'
  | 'star'
  | 'target'
  | 'warn'
  | 'shield'
  | 'skull'
  | 'arrow-up'
  | 'arrow-down'
  | 'chart'
  | 'lock'
  | 'eye'
  | 'gift'
  | 'card'
  | 'dice';

export interface IconOpts {
  tier?: 0 | 1 | 2;
  /** медальонный key из Atlas для tier 2 (по умолчанию выводится из kind) */
  medal?: string;
  alpha?: number;
}

const KIND_MEDAL: Partial<Record<IconKind, string>> = {
  chart: 'signal-call',
  indicator: 'indicator-read',
  target: 'risk-architect',
  dossier: 'scam-hunter',
  news: 'news-impact',
  card: 'trading-plan',
  dice: 'estimate',
  table: 'portfolio-doctor',
  terminal: 'signal-call',
  arena: 'risk-architect',
  gear: 'backtest',
  book: 'exam',
};


/** Аппроксимация квадратичной кривой: от (x0,y0) через контроль (cx,cy) в (x1,y1), 6 сегментов. */
function qcurve(g: Phaser.GameObjects.Graphics, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const cc = t * t;
    g.lineTo(x0 * a + cx * b + x1 * cc, y0 * a + cy * b + y1 * cc);
  }
}

export function createIcon(
  scene: Phaser.Scene,
  kind: IconKind,
  size: number = 24,
  color: number = C.accent,
  opts: IconOpts = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  const g = scene.add.graphics();
  c.add(g);
  drawIcon(g, kind, size, color, opts.tier ?? 0, opts.alpha ?? 1);
  return c;
}

/** «Плоский» вариант: только Graphics (для внутренних вставок без контейнера). */
export function drawIcon(
  g: Phaser.GameObjects.Graphics,
  kind: IconKind,
  s: number,
  color: number,
  tier: 0 | 1 | 2 = 0,
  alpha = 1,
): void {
  const lw = Math.max(1.35, s * 0.075);
  const dim = color === C.accent || color === C.ink || color === CN.ink ? CN.inkDim : color;
  const ink = (a = alpha) => {
    g.lineStyle(lw, color, a);
  };
  const fillInk = (a = alpha) => {
    g.fillStyle(color, a);
  };
  const s2 = s / 2;

  switch (kind) {
    case 'home': {
      // хижина-хаб: крыша + двери, как на вывеске
      ink();
      wobLine(g, -s2 * 0.92, -s * 0.02, 0, -s2 * 0.95);
      wobLine(g, 0, -s2 * 0.95, s2 * 0.92, -s * 0.02);
      wobLine(g, -s2 * 0.7, -s * 0.06, -s2 * 0.7, s2 * 0.85);
      wobLine(g, -s2 * 0.7, s2 * 0.85, s2 * 0.7, s2 * 0.85);
      wobLine(g, s2 * 0.7, s2 * 0.85, s2 * 0.7, -s * 0.06);
      // сеть узлов (хаб)
      fillInk(0.95);
      g.fillCircle(0, -s * 0.28, s * 0.055);
      g.fillCircle(-s * 0.3, s * 0.35, s * 0.055);
      g.fillCircle(s * 0.3, s * 0.35, s * 0.055);
      if (tier > 0) {
        ink(alpha * 0.5);
        wobLine(g, 0, -s * 0.28, -s * 0.3, s * 0.35, 0.7);
        wobLine(g, 0, -s * 0.28, s * 0.3, s * 0.35, 0.7);
        hatch(g, -s2 * 0.7, s * 0.1, s * 0.3, s * 0.4, CN.ink, 0.16, 3.4);
      }
      break;
    }
    case 'book': {
      ink();
      g.beginPath();
      g.moveTo(-s2 * 0.82, -s * 0.55);
      g.lineTo(0, -s * 0.38);
      g.lineTo(s2 * 0.82, -s * 0.55);
      g.lineTo(s2 * 0.82, s * 0.5);
      g.lineTo(0, s * 0.66);
      g.lineTo(-s2 * 0.82, s * 0.5);
      g.closePath();
      g.strokePath();
      wobLine(g, 0, -s * 0.38, 0, s * 0.66, 0.8);
      if (tier > 0) {
        ink(alpha * 0.55);
        for (let i = 0; i < 3; i++) {
          const yy = -s * 0.18 + i * s * 0.2;
          wobLine(g, -s * 0.32, yy, -s * 0.08, yy + s * 0.03, 0.5);
          wobLine(g, s * 0.08, yy + s * 0.03, s * 0.32, yy, 0.5);
        }
      }
      break;
    }
    case 'arena': {
      // скрещённые тесаки + искра
      ink();
      wobLine(g, -s * 0.4, -s * 0.44, s * 0.36, s * 0.4, 1);
      wobLine(g, s * 0.4, -s * 0.44, -s * 0.36, s * 0.4, 1);
      ink(alpha * 0.9);
      g.strokeCircle(-s * 0.44, s * 0.46, s * 0.05);
      g.strokeCircle(s * 0.44, s * 0.46, s * 0.05);
      if (tier > 0) {
        fillInk(alpha * 0.85);
        g.fillCircle(0, 0, s * 0.035);
        ink(alpha * 0.5);
        wobLine(g, -s * 0.1, -s * 0.06, s * 0.1, -s * 0.06, 0.6);
        hatch(g, -s2, -s2, s, s, color, 0.12, 4.5);
      }
      break;
    }
    case 'bazaar': {
      // маркиза + прилавок
      ink();
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = -s * 0.44 + (i * s * 0.88) / 4;
        const y = -s * 0.16 + (i % 2 === 0 ? -s * 0.12 : s * 0.04);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
      wobLine(g, -s * 0.44, -s * 0.16, -s * 0.44, -s * 0.34, 0.8);
      wobLine(g, s * 0.44, -s * 0.12, s * 0.44, -s * 0.34, 0.8);
      wobLine(g, -s * 0.44, -s * 0.16, s * 0.44, -s * 0.12, 1);
      wobLine(g, -s * 0.36, s * 0.2, s * 0.36, s * 0.2, 1);
      wobLine(g, -s * 0.36, s * 0.2, -s * 0.36, s * 0.5, 0.7);
      wobLine(g, s * 0.36, s * 0.2, s * 0.36, s * 0.5, 0.7);
      if (tier > 0) {
        ink(alpha * 0.5);
        for (let i = 0; i < 3; i++) wobLine(g, -s * 0.3 + i * s * 0.28, -s * 0.3, -s * 0.3 + i * s * 0.28, -s * 0.05, 0.6);
      }
      break;
    }
    case 'profile': {
      ink();
      g.strokeCircle(0, -s * 0.2, s * 0.2);
      g.beginPath();
      g.arc(0, s * 0.62, s * 0.42, Math.PI * 1.15, Math.PI * 1.85, false);
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.18);
        g.fillCircle(0, -s * 0.2, s * 0.2);
        hatch(g, -s * 0.42, s * 0.18, s * 0.84, s * 0.3, color, 0.2, 3.6);
      }
      break;
    }
    case 'coin': {
      ink();
      g.strokeCircle(0, 0, s * 0.4);
      if (tier > 0) g.strokeCircle(0, s * 0.06, s * 0.4);
      // монета: блик
      fillInk(alpha);
      g.fillCircle(0, 0, s * 0.1);
      if (tier > 0) {
        ink(alpha * 0.55);
        g.beginPath();
        g.arc(0, s * 0.07, s * 0.4, 0.35, Math.PI - 0.35);
        g.strokePath();
      }
      break;
    }
    case 'sig': {
      // $SIG: ромб с S
      ink();
      g.beginPath();
      g.moveTo(0, -s * 0.44);
      g.lineTo(s * 0.36, 0);
      g.lineTo(0, s * 0.44);
      g.lineTo(-s * 0.36, 0);
      g.closePath();
      g.strokePath();
      ink(alpha * 0.95);
      wobLine(g, s * 0.14, -s * 0.14, -s * 0.1, -s * 0.14, 0.5);
      wobLine(g, -s * 0.1, -s * 0.14, -s * 0.12, 0, 0.5);
      wobLine(g, -s * 0.12, 0, s * 0.12, 0.04, 0.5);
      wobLine(g, s * 0.12, 0.04, s * 0.1, s * 0.18, 0.5);
      wobLine(g, s * 0.1, s * 0.18, -s * 0.14, s * 0.18, 0.5);
      if (tier > 0) hatch(g, -s * 0.3, -s * 0.3, s * 0.6, s * 0.6, color, 0.15, 4);
      break;
    }
    case 'bell': {
      ink();
      g.beginPath();
      g.moveTo(-s * 0.3, s * 0.18);
      qcurve(g, -s * 0.3, s * 0.18, -s * 0.28, -s * 0.36, 0, -s * 0.42);
      qcurve(g, 0, -s * 0.42, s * 0.28, -s * 0.36, s * 0.3, s * 0.18);
      g.strokePath();
      wobLine(g, -s * 0.4, s * 0.2, s * 0.4, s * 0.2, 0.8);
      g.strokeCircle(0, s * 0.32, s * 0.07);
      fillInk(alpha);
      g.fillCircle(0, -s * 0.46, s * 0.05);
      if (tier > 0) hatch(g, -s * 0.26, -s * 0.1, s * 0.24, s * 0.26, color, 0.18, 3.6);
      break;
    }
    case 'gear': {
      ink();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.lineBetween(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3, Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46);
      }
      g.strokeCircle(0, 0, s * 0.32);
      g.strokeCircle(0, 0, s * 0.12);
      if (tier > 0) {
        fillInk(alpha * 0.14);
        g.fillCircle(0, 0, s * 0.32);
      }
      break;
    }
    case 'bolt': {
      ink();
      g.beginPath();
      g.moveTo(s * 0.06, -s * 0.46);
      g.lineTo(-s * 0.22, s * 0.04);
      g.lineTo(-s * 0.02, s * 0.04);
      g.lineTo(-s * 0.1, s * 0.46);
      g.lineTo(s * 0.24, -s * 0.08);
      g.lineTo(s * 0.02, -s * 0.08);
      g.closePath();
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.2);
        g.fillPoints(
          [
            new Phaser.Geom.Point(s * 0.06, -s * 0.46),
            new Phaser.Geom.Point(-s * 0.22, s * 0.04),
            new Phaser.Geom.Point(-s * 0.1, s * 0.46),
            new Phaser.Geom.Point(s * 0.24, -s * 0.08),
          ],
          true,
          true,
        );
      }
      break;
    }
    case 'terminal': {
      // свечной график = якорь терминала
      const up = C.green;
      const dn = C.red;
      const bars: [number, number, number, boolean][] = [
        [-s * 0.3, -s * 0.24, s * 0.14, false],
        [-s * 0.05, -s * 0.4, s * 0.02, true],
        [s * 0.2, -s * 0.1, s * 0.3, false],
      ];
      for (const [x, y0, y1, isUp] of bars) {
        ink(alpha);
        g.lineBetween(x, y0 - s * 0.08, x, y1 + s * 0.08);
        if (isUp) {
          g.strokeRect(x - s * 0.07, y0, s * 0.14, y1 - y0);
        } else {
          g.fillStyle(dn, alpha);
          g.fillRect(x - s * 0.07, y0, s * 0.14, y1 - y0);
        }
      }
      if (tier > 0) {
        ink(alpha * 0.4);
        wobLine(g, -s * 0.46, -s * 0.44, s * 0.46, -s * 0.44, 0.7);
        wobLine(g, s * 0.46, -s * 0.44, s * 0.46, s * 0.44, 0.7);
        wobLine(g, s * 0.46, s * 0.44, -s * 0.46, s * 0.44, 0.7);
        wobLine(g, -s * 0.46, s * 0.44, -s * 0.46, -s * 0.44, 0.7);
      }
      break;
    }
    case 'table': {
      ink();
      wobLine(g, -s * 0.42, -s * 0.3, s * 0.42, -s * 0.3, 0.8);
      wobLine(g, -s * 0.42, s * 0.36, s * 0.42, s * 0.36, 0.8);
      for (const yy of [-s * 0.02, s * 0.17]) {
        ink(alpha * 0.65);
        wobLine(g, -s * 0.42, yy, s * 0.42, yy, 0.7);
      }
      ink(alpha);
      wobLine(g, -s * 0.08, -s * 0.3, -s * 0.08, s * 0.36, 0.7);
      wobLine(g, s * 0.2, -s * 0.3, s * 0.2, s * 0.36, 0.7);
      if (tier > 0) {
        hatch(g, s * 0.02, -s * 0.28, s * 0.16, s * 0.2, color, 0.2, 3.2);
      }
      break;
    }
    case 'news': {
      ink();
      g.strokeRect(-s * 0.42, -s * 0.34, s * 0.84, s * 0.7);
      ink(alpha * 0.8);
      for (let i = 0; i < 3; i++) wobLine(g, -s * 0.3, -s * 0.16 + i * s * 0.16, s * 0.08, -s * 0.16 + i * s * 0.16, 0.5);
      if (tier > 0) {
        g.strokeRect(s * 0.16, -s * 0.2, s * 0.18, s * 0.26);
        fillInk(alpha * 0.25);
        g.fillRect(s * 0.16, -s * 0.2, s * 0.18, s * 0.26);
      }
      break;
    }
    case 'dossier': {
      ink();
      wobLine(g, -s * 0.36, -s * 0.4, s * 0.3, -s * 0.4, 0.8);
      wobLine(g, -s * 0.36, -s * 0.4, -s * 0.36, s * 0.42, 0.8);
      wobLine(g, s * 0.3, -s * 0.4, s * 0.3, s * 0.42, 0.8);
      wobLine(g, -s * 0.36, s * 0.42, s * 0.3, s * 0.42, 0.8);
      g.strokeCircle(-s * 0.06, -s * 0.06, s * 0.12);
      ink(alpha * 0.6);
      wobLine(g, 0.03, 0.05, 0.16, 0.18, 0.4);
      if (tier > 0) {
        ink(alpha * 0.8);
        fillInk(alpha);
        g.fillTriangle(s * 0.3, -s * 0.4, s * 0.42, -s * 0.28, s * 0.3, -s * 0.28);
        g.strokeTriangle(s * 0.3, -s * 0.4, s * 0.42, -s * 0.28, s * 0.3, -s * 0.28);
      }
      break;
    }
    case 'indicator': {
      // осциллятор: рамка + кривая + нулевая
      ink(alpha * 0.7);
      wobLine(g, -s * 0.4, 0, s * 0.4, 0, 0.6);
      ink(alpha);
      g.beginPath();
      for (let i = 0; i <= 12; i++) {
        const x = -s * 0.4 + (i / 12) * s * 0.8;
        const y = Math.sin(i * 0.9 + 1) * s * 0.24;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
      if (tier > 0) {
        ink(alpha * 0.5);
        g.strokeRect(-s * 0.42, -s * 0.34, s * 0.84, s * 0.68);
      }
      break;
    }
    case 'fire': {
      ink();
      g.beginPath();
      g.moveTo(0, -s * 0.44);
      qcurve(g, 0, -s * 0.44, s * 0.3, -s * 0.05, s * 0.16, s * 0.26);
      qcurve(g, s * 0.16, s * 0.26, 0, s * 0.44, -s * 0.16, s * 0.26);
      qcurve(g, -s * 0.16, s * 0.26, -s * 0.3, -s * 0.05, 0, -s * 0.44);
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.9);
        g.fillStyle(C.amber, 0.8);
        g.beginPath();
        g.moveTo(0, -s * 0.1);
        qcurve(g, 0, -s * 0.1, s * 0.12, s * 0.06, 0, s * 0.24);
        qcurve(g, 0, s * 0.24, -s * 0.12, s * 0.06, 0, -s * 0.1);
        g.fillPath();
      }
      break;
    }
    case 'x': {
      ink();
      wobLine(g, -s * 0.3, -s * 0.3, s * 0.3, s * 0.3, 0.9);
      wobLine(g, s * 0.3, -s * 0.3, -s * 0.3, s * 0.3, 0.9);
      break;
    }
    case 'check': {
      ink();
      wobLine(g, -s * 0.34, s * 0.02, -s * 0.08, s * 0.26, 0.9);
      wobLine(g, -s * 0.08, s * 0.26, s * 0.36, -s * 0.26, 0.9);
      if (tier > 0) {
        ink(alpha * 0.35);
        wobLine(g, -s * 0.4, 0.04, -s * 0.12, s * 0.3, 0.9);
      }
      break;
    }
    case 'flag': {
      ink();
      wobLine(g, -s * 0.28, -s * 0.44, -s * 0.28, s * 0.44, 0.8);
      g.beginPath();
      g.moveTo(-s * 0.28, -s * 0.4);
      qcurve(g, -s * 0.28, -s * 0.4, 0, -s * 0.22, s * 0.02, -s * 0.3);
      qcurve(g, s * 0.02, -s * 0.3, s * 0.3, -s * 0.4, s * 0.28, -s * 0.14);
      qcurve(g, s * 0.28, -s * 0.14, s * 0.26, 0, s * 0, -s * 0.08);
      qcurve(g, s * 0, -s * 0.08, -s * 0.1, -s * 0.05, -s * 0.28, -s * 0.04);
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.2);
        hatch(g, -s * 0.24, -s * 0.36, s * 0.46, s * 0.3, color, 0.22, 3.4);
      }
      break;
    }
    case 'star': {
      ink();
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? s * 0.44 : s * 0.19;
        const x = Math.cos(a) * (r + jit(i, s, 0.6));
        const y = Math.sin(a) * (r + jit(s, i, 0.6));
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.18);
        g.fillPath();
      }
      break;
    }
    case 'target': {
      ink();
      g.strokeCircle(0, 0, s * 0.4);
      g.strokeCircle(0, 0, s * 0.2);
      fillInk(alpha);
      g.fillCircle(0, 0, s * 0.06);
      ink(alpha * 0.6);
      g.lineBetween(-s * 0.5, 0, s * 0.5, 0);
      break;
    }
    case 'warn': {
      ink();
      g.beginPath();
      g.moveTo(0, -s * 0.42);
      g.lineTo(s * 0.42, s * 0.36);
      g.lineTo(-s * 0.42, s * 0.36);
      g.closePath();
      g.strokePath();
      fillInk(alpha);
      g.fillRect(-s * 0.03, -s * 0.1, s * 0.06, s * 0.24);
      g.fillCircle(0, s * 0.24, s * 0.04);
      if (tier > 0) hatch(g, -s * 0.3, -s * 0.06, s * 0.6, s * 0.36, color, 0.12, 4.2);
      break;
    }
    case 'shield': {
      ink();
      g.beginPath();
      g.moveTo(-s * 0.34, -s * 0.34);
      g.lineTo(s * 0.34, -s * 0.34);
      g.lineTo(s * 0.34, s * 0.04);
      qcurve(g, s * 0.34, s * 0.04, s * 0.3, s * 0.34, 0, s * 0.46);
      qcurve(g, 0, s * 0.46, -s * 0.3, s * 0.34, -s * 0.34, s * 0.04);
      g.closePath();
      g.strokePath();
      if (tier > 0) {
        ink(alpha * 0.65);
        wobLine(g, 0, -s * 0.3, 0, s * 0.4, 0.6);
      }
      break;
    }
    case 'skull': {
      ink();
      g.beginPath();
      g.arc(0, -s * 0.08, s * 0.32, Math.PI * 0.95, Math.PI * 0.05);
      qcurve(g, s * 0.3 * 0 + Math.cos(Math.PI * 0.05) * s * 0.32, Math.sin(Math.PI * 0.05) * s * 0.32 - s * 0.08, s * 0.3, s * 0.2, s * 0.14, s * 0.3);
      g.lineTo(-s * 0.14, s * 0.3);
      qcurve(g, -s * 0.14, s * 0.3, -s * 0.3, s * 0.2, -Math.cos(Math.PI * 0.05) * s * 0.32, Math.sin(Math.PI * 0.05) * s * 0.32 - s * 0.08);
      g.strokePath();
      fillInk(alpha);
      g.fillCircle(-s * 0.12, -s * 0.08, s * 0.07);
      g.fillCircle(s * 0.12, -s * 0.08, s * 0.07);
      ink(alpha * 0.8);
      wobLine(g, -s * 0.1, s * 0.42, -s * 0.1, s * 0.3, 0.4);
      wobLine(g, s * 0.1, s * 0.42, s * 0.1, s * 0.3, 0.4);
      break;
    }
    case 'arrow-up': {
      ink();
      wobLine(g, 0, s * 0.42, 0, -s * 0.3, 0.8);
      g.lineBetween(-s * 0.2, -s * 0.1, 0, -s * 0.42);
      g.lineBetween(s * 0.2, -s * 0.1, 0, -s * 0.42);
      break;
    }
    case 'arrow-down': {
      ink();
      wobLine(g, 0, -s * 0.42, 0, s * 0.3, 0.8);
      g.lineBetween(-s * 0.2, s * 0.1, 0, s * 0.42);
      g.lineBetween(s * 0.2, s * 0.1, 0, s * 0.42);
      break;
    }
    case 'chart': {
      ink(alpha * 0.7);
      wobLine(g, -s * 0.42, s * 0.4, -s * 0.42, -s * 0.42, 0.7);
      wobLine(g, -s * 0.42, s * 0.4, s * 0.44, s * 0.4, 0.7);
      ink(alpha);
      g.beginPath();
      const pts: [number, number][] = [
        [-s * 0.38, s * 0.22],
        [-s * 0.18, -s * 0.02],
        [0, s * 0.12],
        [s * 0.18, -s * 0.26],
        [s * 0.4, -s * 0.12],
      ];
      pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.strokePath();
      if (tier > 0) {
        fillInk(alpha * 0.9);
        for (const [x, y] of pts) g.fillCircle(x, y, s * 0.035);
      }
      break;
    }
    case 'lock': {
      ink();
      g.strokeRect(-s * 0.3, -s * 0.04, s * 0.6, s * 0.44);
      g.beginPath();
      g.arc(0, -s * 0.06, s * 0.17, Math.PI, 0, false);
      g.strokePath();
      fillInk(alpha);
      g.fillCircle(0, s * 0.16, s * 0.06);
      g.fillRect(-s * 0.02, s * 0.16, s * 0.04, s * 0.14);
      if (tier > 0) hatch(g, -s * 0.3, -s * 0.04, s * 0.6, s * 0.44, color, 0.14, 4);
      break;
    }
    case 'eye': {
      ink();
      g.beginPath();
      g.moveTo(-s * 0.42, 0);
      qcurve(g, -s * 0.42, 0, 0, -s * 0.34, s * 0.42, 0);
      qcurve(g, s * 0.42, 0, 0, s * 0.34, -s * 0.42, 0);
      g.strokePath();
      fillInk(alpha);
      g.fillCircle(0, 0, s * 0.1);
      if (tier > 0) {
        ink(alpha * 0.5);
        g.strokeCircle(0, 0, s * 0.19);
      }
      break;
    }
    case 'gift': {
      ink();
      g.strokeRect(-s * 0.36, -s * 0.14, s * 0.72, s * 0.5);
      wobLine(g, -s * 0.36, -s * 0.14, s * 0.36, -s * 0.14, 0.6);
      g.strokeRect(-s * 0.4, -s * 0.3, s * 0.8, s * 0.16);
      wobLine(g, 0, -s * 0.3, 0, s * 0.36, 0.6);
      if (tier > 0) {
        g.beginPath();
        g.arc(-s * 0.12, -s * 0.36, s * 0.1, Math.PI * 0.2, Math.PI * 1.9);
        g.strokePath();
        g.beginPath();
        g.arc(s * 0.12, -s * 0.36, s * 0.1, Math.PI * 1.1, Math.PI * 2.8);
        g.strokePath();
      }
      break;
    }
    case 'card': {
      ink();
      g.strokeRect(-s * 0.36, -s * 0.42, s * 0.58, s * 0.76);
      if (tier > 0) {
        ink(alpha * 0.6);
        g.strokeRect(-s * 0.24, -s * 0.3, s * 0.58, s * 0.76);
        ink(alpha * 0.9);
      } else {
        ink(alpha * 0.6);
        g.strokeRect(-s * 0.24, -s * 0.3, s * 0.46, s * 0.6);
        ink(alpha * 0.9);
      }
      fillInk(alpha * 0.9);
      g.fillTriangle(-s * 0.02, -s * 0.08, s * 0.08, 0.02, -s * 0.02, s * 0.12);
      break;
    }
    case 'dice': {
      ink();
      g.strokeRoundedRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8, s * 0.14);
      fillInk(alpha);
      const d = s * 0.055;
      for (const [dx, dy] of [
        [-s * 0.18, -s * 0.18],
        [0, 0],
        [s * 0.18, s * 0.18],
      ] as const) {
        g.fillCircle(dx, dy, d);
      }
      if (tier > 0) {
        ink(alpha * 0.35);
        g.strokeRoundedRect(-s * 0.36, -s * 0.36, s * 0.72, s * 0.72, s * 0.12);
      }
      break;
    }
  }
}

/** Иконка «тир-2»: линия поверх текстуры медальона (если арт есть), иначе тир-1. */
export function createIconMedallion(scene: Phaser.Scene, kind: IconKind, size: number, color: number = C.accent): Phaser.GameObjects.Container {
  ensureGrunge(scene);
  const c = scene.add.container(0, 0);
  const key = tx(scene, `medal-${KIND_MEDAL[kind] ?? ''}`) ?? tx(scene, medalArtKey(kind));
  const g = scene.add.graphics();
  g.fillStyle(C.panel2, 1);
  g.fillCircle(0, 0, size * 0.6);
  g.lineStyle(1.4, C.border, 0.95);
  g.strokeCircle(0, 0, size * 0.6);
  g.lineStyle(1, C.accent, 0.5);
  g.strokeCircle(1, -1, size * 0.58);
  c.add(g);
  if (key) {
    const img = scene.add.image(0, 0, key).setDisplaySize(size * 1.05, size * 1.05);
    const maskG = scene.make.graphics();
    maskG.fillCircle(img.x, img.y, size * 0.5);
    img.setMask(maskG.createGeometryMask());
    c.add(img);
  }
  const gi = scene.add.graphics();
  drawIcon(gi, kind, size * 0.5, color, key ? 0 : 1, key ? 0.0 : 1);
  c.add(gi);
  return c;
}

export { KIND_MEDAL };
