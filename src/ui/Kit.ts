import Phaser from 'phaser';
import { C, FONT, FONT_DISP, FONT_MONO, FS, R } from '../core/tokens';
import { createIcon, type IconKind } from './IconFactory';
import { ensureGrunge, tape, wobLine } from './Grunge';
import { sfx } from '../audio/Sfx';

/**
 * KIT v2 — «Бункер».rexUI roundRectangle остаётся базовым кирпичом (его ждут сцены),
 * но кнопки/чипы/тексты переодеваются: Oswald-капс, скошенные углы, лайм = активное.
 */
export function rr(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number = R.md,
  fill: number = C.panel,
  alpha = 1,
  stroke?: number,
  strokeWidth = 1.5,
): any {
  const r = scene.rexUI.add.roundRectangle(x, y, w, h, radius);
  r.setFillStyle(fill, alpha);
  if (stroke !== undefined) r.setStrokeStyle(strokeWidth, stroke, 1);
  return r;
}

/** Скошенный «технический» прямоугольник на Graphics — фирменная форма Бункера. */
export function cutRect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  fill: number,
  alpha = 1,
  stroke?: number,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const pts = [
    new Phaser.Geom.Point(x - w / 2 + cut, y - h / 2),
    new Phaser.Geom.Point(x + w / 2, y - h / 2),
    new Phaser.Geom.Point(x + w / 2, y + h / 2 - cut),
    new Phaser.Geom.Point(x + w / 2 - cut, y + h / 2),
    new Phaser.Geom.Point(x - w / 2, y + h / 2),
    new Phaser.Geom.Point(x - w / 2, y - h / 2 + cut),
  ];
  g.fillStyle(fill, alpha);
  g.fillPoints(pts, true, true);
  if (stroke !== undefined) {
    g.lineStyle(1.3, stroke, 1);
    g.strokePoints(pts, true, true);
  }
  return g;
}

export interface ButtonOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  fill?: number;
  stroke?: number;
  textColor?: string;
  fontSize?: number;
  radius?: number;
  icon?: IconKind;
  iconColor?: number;
  align?: 'left' | 'center';
  onClick: () => void;
  disabledColor?: number;
  /**primary — залитый лаймовый CTA; ghost — без фона; danger — красный штамп */
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  mono?: boolean;
}

/** Кнопка-«пульт»: капс Oswald, лёгкое «вдавливание», при наведении — лаймовый кант. */
export function makeButton(scene: Phaser.Scene, o: ButtonOpts): Phaser.GameObjects.Container {
  const c = scene.add.container(o.x, o.y);
  const variant = o.variant ?? 'default';
  const fill =
    o.fill ??
    (variant === 'primary' ? C.accent : variant === 'danger' ? C.red : variant === 'ghost' ? C.panel : C.panel3);
  const stroke = o.stroke ?? (variant === 'primary' || variant === 'ghost' ? C.borderSoft : C.border);
  const textColor =
    o.textColor ??
    (variant === 'primary' ? '#12160a' : variant === 'danger' ? '#ffe9e4' : variant === 'ghost' ? C.textDim : C.textBright);

  const bg =
    variant === 'primary' || variant === 'danger'
      ? cutRect(scene, 0, 0, o.w, o.h, 10, fill, 1, stroke)
      : rr(scene, 0, 0, o.w, o.h, o.radius ?? R.md, fill, variant === 'ghost' ? 0.6 : 1, stroke);
  c.add(bg);

  const fx = o.align === 'left' ? -o.w / 2 + 16 : 0;
  let textX = fx;
  if (o.icon) {
    const ic = createIcon(scene, o.icon, o.h * 0.42, o.iconColor ?? (variant === 'primary' ? 0x15171a : C.accent));
    ic.setPosition(-o.w / 2 + 22, 0);
    c.add(ic);
    textX = -o.w / 2 + 42;
  }

  const label = scene.add
    .text(textX, 0, o.label, {
      fontFamily: o.mono ? FONT_MONO : FONT_DISP,
      fontSize: `${o.fontSize ?? FS.base}px`,
      color: textColor,
      fontStyle: '600',
      letterSpacing: 1.4,
    })
    .setOrigin(0.5);
  if (o.align === 'left' && o.icon) label.setOrigin(0, 0.5);
  c.add(label);

  // интерактив
  const zone = scene.add.zone(0, 0, o.w, Math.max(44, o.h)).setInteractive({ useHandCursor: true });
  c.add(zone);
  zone.on('pointerover', () => {
    if (c.getData('enabled') === false || variant === 'primary') return;
    scene.tweens.add({ targets: c, scaleX: 1.015, scaleY: 1.015, duration: 80 });
  });
  zone.on('pointerout', () => {
    scene.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 80 });
  });
  zone.on('pointerdown', () => {
    scene.tweens.add({ targets: c, y: o.y + 1, scaleX: 0.985, scaleY: 0.985, duration: 50 });
  });
  zone.on('pointerup', () => {
    scene.tweens.add({ targets: c, y: o.y, scaleX: 1, scaleY: 1, duration: 90, ease: 'Back.easeOut' });
    if (c.getData('enabled') !== false) {
      sfx.click();
      o.onClick();
    }
  });

  c.setData('enabled', true);
  c.setData('bg', bg);
  c.setData('label', label);
  return c;
}

export interface ChipOpts {
  x: number;
  y: number;
  label: string;
  icon?: IconKind;
  fill?: number;
  stroke?: number;
  textColor?: string;
  fontSize?: number;
  paddingX?: number;
  radius?: number;
  iconColor?: number;
  onClick?: () => void;
}

export function makeChip(scene: Phaser.Scene, o: ChipOpts): Phaser.GameObjects.Container {
  const c = scene.add.container(o.x, o.y);
  const fontSize = o.fontSize ?? FS.small;
  const padX = o.paddingX ?? 8;
  const t = scene.add
    .text(0, 0, o.label, {
      fontFamily: FONT_DISP,
      fontSize: `${fontSize}px`,
      color: o.textColor ?? C.textBright,
      fontStyle: '600',
      letterSpacing: 1,
    })
    .setOrigin(0.5);

  const iconW = o.icon ? fontSize + 6 : 0;
  const w = t.width + padX * 2 + iconW;
  const h = fontSize + 12;
  const bg = rr(scene, 0, 0, w, h, o.radius ?? R.sm, o.fill ?? C.panel2, 1, o.stroke ?? C.borderSoft);
  c.add(bg);
  let tx = iconW > 0 ? padX / 2 : 0;
  if (o.icon) {
    const ic = createIcon(scene, o.icon, fontSize * 0.85, o.iconColor ?? C.accent);
    ic.setPosition(-w / 2 + padX, 0);
    c.add(ic);
    tx = padX;
  }
  t.setPosition(tx, 0);
  c.add(t);
  // «Бункер» V9: правый край экрана — автокламп, чтобы чипы не свешивались (лечит все сцены разом)
  if (o.x > 270 && o.x + w / 2 > 534) c.x = 534 - w / 2;
  c.setData('w', w);
  c.setData('h', h);
  if (o.onClick) {
    c.setSize(w, Math.max(40, h));
    c.setInteractive({ useHandCursor: true });
    c.on('pointerup', o.onClick);
  }
  return c;
}

/** Базовый текст (UI). */
export function txt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number = FS.base,
  color: string = C.textBright,
  style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    ...style,
  });
}

/** Трафаретный заголовок (Oswald, капс). */
export function txtDisp(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number = FS.h,
  color: string = C.textBright,
  style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text.toUpperCase(), {
    fontFamily: FONT_DISP,
    fontSize: `${size}px`,
    color,
    fontStyle: '600',
    letterSpacing: 2,
    ...style,
  });
}

/** Моно-текст для цифр и адресной строки. */
export function txtMono(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number = FS.small,
  color: string = C.textBright,
  style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: FONT_MONO,
    fontSize: `${size}px`,
    color,
    ...style,
  });
}

/** Тонкая линия-шов. */
export function hline(scene: Phaser.Scene, x: number, y: number, w: number, color: number = C.borderSoft, alpha = 1): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.lineStyle(1, color, alpha);
  g.lineBetween(x, y, x + w, y);
  return g;
}

/** «Рукав» секции: липкая лента сверху карточки — маркер того, что документ приклеен к стене. */
export function pinnedByTape(scene: Phaser.Scene, x: number, y: number, angle = -6): void {
  ensureGrunge(scene);
  tape(scene, x, y, angle);
}

/** Индустриальный разделитель: тире-штрихкод. */
export function ruleDash(scene: Phaser.Scene, x: number, y: number, w: number, color: number = 0x2a2e33): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.lineStyle(1, color, 0.9);
  wobLine(g, x, y, x + w, y, 0.6);
  return g;
}

export function countTo(scene: Phaser.Scene, target: Phaser.GameObjects.Text, from: number, to: number, duration: number, format: (v: number) => string): void {
  scene.tweens.addCounter({
    from,
    to,
    duration,
    ease: 'Cubic.easeOut',
    onUpdate: (tw) => target.setText(format(Math.round((tw.getValue() ?? 0) as number))),
  });
}
