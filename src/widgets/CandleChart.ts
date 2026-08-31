import Phaser from 'phaser';
import { C, CN, FONT, FS } from '../core/tokens';
import { renderIndices } from '../data/chartPerf';
import { formatPrice, priceRange } from '../data/scenario';
import type { Candle, ZoneSpec } from '../data/types';

/**
 * Кастомный график свечей на Graphics — часть игрового кадра.
 * Правила дока 21 §6: свечи различимы формой, не только цветом
 * (у «вниз» — штриховка тела; у «вверх» — светлый штрих у закрытия).
 */

const AXIS_W = 46; // правая ось цен
const AXIS_H = 18; // нижняя ось времени
const VOL_H = 0.2; // доля высоты под объёмы

export class CandleChart extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private overlayG: Phaser.GameObjects.Graphics;
  private tipBg: any;
  private tipText: Phaser.GameObjects.Text;

  private series: Candle[] = [];
  private zones: ZoneSpec[] = [];
  private shown = 0;
  private hoverIdx: number | null = null;
  private candFrom: number | null = null;
  private candTo: number | null = null;
  /** A57: зум (видимый диапазон) и горизонтальный пан. */
  private zoomFrom = 0;
  private zoomTo = 1; // доли массива [0..1]
  private dragX: number | null = null;
  private dragPointerId: number | null = null; // E424: второй палец не перехватывает драг
  private dragStartFrom = 0;
  private plot = { x: 0, y: 0, w: 0, h: 0 };
  private min = 0;
  private max = 1;
  private axisPrice: Phaser.GameObjects.Text[] = [];
  private axisTime: Phaser.GameObjects.Text[] = [];
  private zoneLabels: Phaser.GameObjects.Text[] = [];
  /** экран 4.6: легенда и линия текущей цены */
  private legend: Phaser.GameObjects.Text;
  private legendBg: any;
  private priceTag: Phaser.GameObjects.Text;
  private priceTagBg: any;
  /** A58: линия индикатора поверх графика */
  private indLine: Phaser.GameObjects.Graphics | null = null;
  private indLabel: Phaser.GameObjects.Text | null = null;
  private indName = '';
  private indValue: number | null = null;
  /** A80: компакт-режим — без объёмов, редкая сетка (L5) */
  private compact = false;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number) {
    super(scene, x, y);
    scene.add.existing(this);

    this.g = scene.add.graphics();
    this.overlayG = scene.add.graphics();
    this.add(this.g);
    this.add(this.overlayG);

    for (let i = 0; i < 5; i++) {
      const p = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.micro}px`, color: C.textDim }).setOrigin(0, 0.5);
      this.axisPrice.push(p);
      this.add(p);
    }
    for (let i = 0; i < 5; i++) {
      const t = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.micro}px`, color: C.textFaint }).setOrigin(0.5, 0);
      this.axisTime.push(t);
      this.add(t);
    }

    this.legendBg = scene.rexUI.add.roundRectangle(0, 0, 10, 10, 6);
    this.legendBg.setFillStyle(C.panel3, 0.92);
    this.legendBg.setStrokeStyle(1, C.borderSoft, 1);
    this.legendBg.setVisible(true);
    this.add(this.legendBg);
    this.legend = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.micro}px`, color: C.textDim, lineSpacing: 2 });
    this.add(this.legend);
    this.priceTagBg = scene.rexUI.add.roundRectangle(0, 0, 10, 10, 6);
    this.priceTagBg.setFillStyle(C.panel3, 0.95);
    this.priceTagBg.setStrokeStyle(1, C.green, 1);
    this.add(this.priceTagBg);
    this.priceTag = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.micro}px`, color: C.greenSoft, fontStyle: '700' }).setOrigin(0, 0.5);
    this.add(this.priceTag);

    this.tipBg = scene.rexUI.add.roundRectangle(0, 0, 10, 10, 6);
    this.tipBg.setFillStyle(C.panel3, 0.95);
    this.tipBg.setStrokeStyle(1, C.border, 1);
    this.tipBg.setVisible(false);
    this.add(this.tipBg);

    this.tipText = scene.add.text(0, 0, '', {
      fontFamily: FONT,
      fontSize: `${FS.micro}px`,
      color: C.textBright,
      align: 'left',
      lineSpacing: 2,
    });
    this.tipText.setVisible(false);
    this.add(this.tipText);

    this.setSize(w, h);
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    this.on('pointermove', this.onMove, this);
    this.on('pointerout', () => this.setHover(null));
    // A57: зум колесом (десктоп) и пан перетаскиванием (мобильный)
    this.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const step = dy > 0 ? 0.12 : -0.12;
      const span = this.zoomTo - this.zoomFrom;
      let lo: number;
      let hi: number;
      if (dy > 0) { lo = Math.max(0, this.zoomFrom + step * span); hi = this.zoomTo - step * span; if (hi - lo < 0.15) return; }
      else { lo = Math.max(0, this.zoomFrom - step * span); hi = Math.min(1, this.zoomTo + step * span); }
      this.zoomFrom = lo; this.zoomTo = hi;
      this.redraw();
    });
    this.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.dragPointerId !== null) return; // E424: драг ведёт первый палец
      this.dragPointerId = p.id;
      this.dragX = p.x;
      this.dragStartFrom = this.zoomFrom;
    });
    this.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.dragPointerId) return; // E424: отпускание чужого пальца не рвёт драг
      this.dragX = null;
      this.dragPointerId = null;
    });
  }

  setSeries(candles: Candle[], zones: ZoneSpec[] = []): void {
    this.series = candles;
    this.zones = zones;
    const { min, max } = priceRange(candles);
    this.min = min;
    this.max = max;
    this.shown = candles.length;
    this.zoomFrom = 0;
    this.zoomTo = 1;
    this.redraw();

    for (const l of this.zoneLabels) l.destroy();
    this.zoneLabels = [];
    for (const z of zones) {
      const label = this.scene.add
        .text(0, 0, z.label, {
          fontFamily: FONT,
          fontSize: `${FS.micro}px`,
          color: z.kind === 'resistance' ? C.redSoft : C.greenSoft,
          fontStyle: '700',
        })
        .setOrigin(1, 1);
      this.zoneLabels.push(label);
      this.add(label);
    }
  }

  /** A80: переключение компакт-режима (объёмы скрыты, сетка реже). */
  setCompact(v: boolean): void {
    this.compact = v;
    this.redraw();
  }

  /** A58: наложение индикатора: пунктирная линия на уровне значения + метка. */
  setIndicator(name: string, value: number): void {
    this.indName = name;
    this.indValue = value;
    if (!this.indLine) {
      this.indLine = this.scene.add.graphics();
      this.add(this.indLine);
    }
    if (!this.indLabel) {
      this.indLabel = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.micro}px`, color: C.amberSoft, fontStyle: '700' }).setOrigin(0, 0.5);
      this.add(this.indLabel);
    }
    this.redraw();
  }

  /** Анимация: свечи «прилетают» по одной. */
  playReveal(duration = 2400): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.addCounter({
        from: 1,
        to: this.series.length,
        duration,
        ease: 'Linear',
        onUpdate: (tw) => {
          this.shown = Math.round(tw.getValue() ?? 1);
          this.redraw();
        },
        onComplete: () => {
          this.shown = this.series.length;
          this.redraw();
          resolve();
        },
      });
    });
  }

  replay(): void {
    this.shown = 0;
    this.redraw();
    void this.playReveal(1200);
  }

  setHover(idx: number | null): void {
    this.hoverIdx = idx;
    this.redraw();
  }

  /** Индекс свечи по x (мировая координата pointer). */
  pickAt(pointerX: number): number | null {
    const relX = pointerX - this.x;
    if (relX < this.plot.x || relX > this.plot.x + this.plot.w || this.series.length === 0) return null;
    const [vFrom, vTo] = this.visibleRange();
    const vCount = Math.max(1, vTo - vFrom);
    const slot = this.plot.w / vCount;
    return Math.min(vTo - 1, Math.max(vFrom, Math.floor((relX - this.plot.x) / slot) + vFrom));
  }

  /** Подсветка выбранного диапазона свечей (формат «область»). */
  visibleRangeOf(): [number, number] { return this.visibleRange(); }

  setCandidate(from: number | null, to: number | null): void {
    this.candFrom = from;
    this.candTo = to;
    this.redraw();
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.dragPointerId) {
      // E424: движение второго пальца не двигает график (но может наводить кроссхейр)
      if (this.dragX !== null) return;
    }
    if (this.dragX !== null && this.zoomTo - this.zoomFrom < 0.999) {
      const shiftPx = pointer.x - this.dragX;
      const shift = (shiftPx / Math.max(1, this.plot.w)) * (this.zoomTo - this.zoomFrom);
      const span = this.zoomTo - this.zoomFrom;
      let lo = this.dragStartFrom - shift;
      if (lo < 0) lo = 0;
      if (lo + span > 1) lo = 1 - span;
      this.zoomFrom = lo;
      this.zoomTo = lo + span;
      this.redraw();
      return;
    }
    const relX = pointer.x - this.x;
    const relY = pointer.y - this.y;
    if (relX < this.plot.x || relX > this.plot.x + this.plot.w || relY < this.plot.y || relY > this.plot.y + this.plot.h) {
      this.setHover(null);
      return;
    }
    const [vFrom, vTo] = this.visibleRange();
    const slot = this.plot.w / Math.max(1, vTo - vFrom);
    const idx = Math.min(vTo - 1, Math.max(vFrom, Math.floor((relX - this.plot.x) / slot)));
    this.hoverIdx = idx;
    this.redraw();
    this.updateTip(idx);
  }

  private updateTip(idx: number): void {
    const c = this.series[idx];
    if (!c) return;
    this.tipText.setText(
      `O ${formatPrice(c.o)}   H ${formatPrice(c.h)}\nL ${formatPrice(c.l)}   C ${formatPrice(c.c)}\nVOL ${Math.round(c.v)}`,
    );
    const w = this.tipText.width + 14;
    const h = this.tipText.height + 12;
    this.tipBg.setSize(w, h).setPosition(this.plot.x + 6 + w / 2, this.plot.y + 8 + h / 2);
    this.tipText.setPosition(this.plot.x + 13, this.plot.y + 14);
    this.tipBg.setVisible(true);
    this.tipText.setVisible(true);
  }

  private px(i: number): number {
    const visible = this.visibleRange();
    const n = Math.max(1, visible[1] - visible[0]);
    const slot = this.plot.w / n;
    return this.plot.x + slot * (i - visible[0] + 0.5);
  }

  /** Индексы свечей в видимом диапазоне (A57). */
  private visibleRange(): [number, number] {
    if (this.series.length === 0) return [0, 1];
    const a = Math.floor(this.zoomFrom * this.series.length);
    const b = Math.ceil(this.zoomTo * this.series.length);
    return [Math.max(0, a), Math.min(this.series.length, Math.max(a + 2, b))];
  }

  private py(price: number): number {
    const t = (price - this.min) / (this.max - this.min || 1);
    const volH = this.plot.h * VOL_H;
    const priceH = this.plot.h - volH;
    return this.plot.y + priceH - t * priceH;
  }

  private redraw(): void {
    const w = this.width;
    const h = this.height;
    this.plot = { x: 4, y: 6, w: w - AXIS_W - 8, h: h - AXIS_H - 14 };
    const [zFrom, zTo] = this.visibleRange();
    const vis = this.series.slice(zFrom, Math.min(zTo, this.shown));
    if (vis.length) {
      const { min, max } = priceRange(vis);
      this.min = min; this.max = max;
    }

    const g = this.g;
    g.clear();
    // A80: доля объёмов (0 в компакте)
    const volH = this.compact ? 0 : VOL_H;

    // фон области
    g.fillStyle(C.panel, 0.6);
    g.fillRect(this.plot.x, this.plot.y, this.plot.w, this.plot.h);

    // сетка
    g.lineStyle(1, C.borderSoft, 0.7);
    const rows = 4;
    for (let i = 0; i <= rows; i++) {
      const gy = this.plot.y + (this.plot.h * (1 - volH) * i) / (this.compact ? Math.max(1, rows - 1) : rows);
      g.lineBetween(this.plot.x, gy, this.plot.x + this.plot.w, gy);
    }

    const [vFrom, vTo] = this.visibleRange();
    const end = Math.min(vTo, this.shown);
    // A56: авто-даунсэмплинг — максимум 120 отрисованных свечей
    const drawIdx = renderIndices(Math.max(0, end - vFrom)).map((k) => vFrom + k);
    const vCount = Math.max(1, drawIdx.length);
    const slot = this.plot.w / vCount;
    const bodyW = Math.max(2, slot * 0.6);
    const volBottom = this.plot.y + this.plot.h;
    const volTop = this.plot.y + this.plot.h * (1 - volH);
    const maxV = Math.max(...drawIdx.map((i) => this.series[i].v), 1);

    // объёмы (только отрисованные; в компакте скрыты — A80)
    for (const i of drawIdx) {
      const c = this.series[i];
      const up = c.c >= c.o;
      const vh = (c.v / maxV) * (volBottom - volTop - 2);
      g.fillStyle(up ? C.green : C.red, 0.35);
      g.fillRect(this.px(i) - bodyW / 2, volBottom - vh, bodyW, vh);
    }

    // свечи (только отрисованные)
    for (const i of drawIdx) {
      const c = this.series[i];
      const x = this.px(i);
      const up = c.c >= c.o;
      const color = up ? C.green : C.red;
      const yO = this.py(c.o);
      const yC = this.py(c.c);
      const top = Math.min(yO, yC);
      const bh = Math.max(2, Math.abs(yC - yO));

      g.lineStyle(1.2, color, 1);
      g.lineBetween(x, this.py(c.h), x, this.py(c.l));

      g.fillStyle(color, 1);
      g.fillRect(x - bodyW / 2, top, bodyW, bh);

      if (!up) {
        // дальтоники: у «вниз» — штриховка тела
        g.lineStyle(1, CN.textBright, 0.45);
        const steps = Math.max(2, Math.min(4, Math.floor(bh / 4)));
        for (let s = 1; s < steps; s++) {
          const yy = top + (bh * s) / steps;
          g.lineBetween(x - bodyW / 2 + 1, yy, x + bodyW / 2 - 1, yy);
        }
      } else {
        // у «вверх» — светлый штрих у закрытия
        g.lineStyle(1, CN.textBright, 0.55);
        g.lineBetween(x + bodyW / 2 - 2, yC, x + bodyW / 2, yC);
      }
    }

    // легенда (4.6): форма свечей + объёмы + зоны
    this.legend.setText('■ рост  ■ падение  ▨ объём');
    const lw = Math.min(this.plot.w - 8, 170);
    this.legendBg.setPosition(this.plot.x + this.plot.w - lw / 2 - 50, this.plot.y + 8);
    this.legendBg.setSize(lw, 18);
    this.legend.setPosition(this.plot.x + this.plot.w - 56, this.plot.y + 8).setOrigin(1, 0.5);
    this.legend.setDepth(1);

    // A58: линия индикатора (горизонталь на уровне значения)
    if (this.indValue !== null && this.indLine) {
      const ly = this.py(this.indValue);
      this.indLine.clear();
      this.indLine.lineStyle(1.2, C.amber, 0.55);
      const dash = 6;
      for (let dx = this.plot.x; dx < this.plot.x + this.plot.w; dx += dash * 2) {
        this.indLine.lineBetween(dx, ly, Math.min(dx + dash, this.plot.x + this.plot.w), ly);
      }
      if (this.indLabel) {
        this.indLabel.setText(`${this.indName} ${this.indValue}`);
        this.indLabel.setColor(C.amberSoft);
        this.indLabel.setPosition(this.plot.x + this.plot.w - this.indLabel.width - 6, ly - 22);
        this.indLabel.setVisible(true);
      }
    } else if (this.indLine) {
      this.indLine.clear();
      this.indLabel?.setVisible(false);
    }

    // текущая цена: линия по закрытию последней видимой свечи + метка
    const lastVis = this.series[Math.min(this.shown, Math.max(0, vTo - 1))];
    if (lastVis) {
      const ly = this.py(lastVis.c);
      const up = lastVis.c >= lastVis.o;
      g.lineStyle(1, up ? C.green : C.red, 0.5);
      g.lineBetween(this.plot.x, ly, this.plot.x + this.plot.w, ly);
      this.priceTag.setText(`C ${formatPrice(lastVis.c)}`);
      this.priceTag.setColor(up ? '#c9ff5e' : C.redSoft);
      // метка — над осью справа, в пределах панели (раньше свешивалась за край)
      const tagW = Math.min(this.priceTag.width + 12, this.plot.w / 2);
      this.priceTagBg.setSize(tagW, 16);
      this.priceTagBg.setFillStyle(0x111316, 0.96);
      this.priceTagBg.setStrokeStyle(1, up ? C.green : C.red, 1);
      const tagX = this.plot.x + this.plot.w - tagW / 2 - 2;
      const above = ly - this.plot.y > 24;
      const tagY = above ? ly - this.priceTagBg.height / 2 - 3 : ly + this.priceTagBg.height / 2 + 3;
      this.priceTagBg.setPosition(tagX, tagY);
      this.priceTag.setPosition(tagX - tagW / 2 + 6, tagY).setOrigin(0, 0.5);
      this.priceTag.setVisible(true);
      this.priceTagBg.setVisible(true);
    } else {
      this.priceTag.setVisible(false);
      this.priceTagBg.setVisible(false);
    }

    // ось цены
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const gy = this.plot.y + this.plot.h * (1 - volH) * t;
      const price = this.max - t * (this.max - this.min);
      this.axisPrice[i].setText(formatPrice(price)).setPosition(this.plot.x + this.plot.w + 4, gy);
    }

    // ось времени
    const tCount = Math.min(5, vTo - vFrom);
    for (let i = 0; i < tCount; i++) {
      const idx = Math.round((i / Math.max(1, tCount - 1)) * (vTo - vFrom - 1)) + vFrom;
      this.axisTime[i].setText(this.timeLabel(idx)).setPosition(this.px(idx), this.plot.y + this.plot.h + 4).setVisible(true);
    }
    for (let i = tCount; i < 5; i++) this.axisTime[i].setVisible(false);

    if (this.hoverIdx === null) {
      this.tipBg.setVisible(false);
      this.tipText.setVisible(false);
    }
    this.drawOverlay();
  }

  private drawOverlay(): void {
    const g = this.overlayG;
    g.clear();

    // зоны уровней
    this.zones.forEach((z, zi) => {
      const y = this.py(this.min + z.frac * (this.max - this.min));
      const color = z.kind === 'resistance' ? C.red : C.green;
      g.lineStyle(1.6, color, 0.9);
      g.lineBetween(this.plot.x, y, this.plot.x + this.plot.w, y);
      g.fillStyle(color, 0.08);
      g.fillRect(this.plot.x, y - 5, this.plot.w, 10);
      const label = this.zoneLabels[zi];
      if (label) {
        const nearTop = y - this.plot.y < 26;
        label.setPosition(this.plot.x + 8, nearTop ? y + 13 : y - 13).setOrigin(0, 0.5);
      }
    });

    // выбранный диапазон (формат «область»)
    if (this.candFrom !== null && this.candTo !== null) {
      const a = Math.min(this.candFrom, this.candTo);
      const b = Math.max(this.candFrom, this.candTo);
      const x0 = this.px(a) - (this.plot.w / this.series.length) / 2;
      const x1 = this.px(b) + (this.plot.w / this.series.length) / 2;
      g.fillStyle(C.accent, 0.14);
      g.fillRect(x0, this.plot.y, x1 - x0, this.plot.h * (1 - VOL_H));
      g.lineStyle(2, C.accent, 0.9);
      g.lineBetween(x0, this.plot.y, x0, this.plot.y + this.plot.h * (1 - VOL_H));
      g.lineBetween(x1, this.plot.y, x1, this.plot.y + this.plot.h * (1 - VOL_H));
    }

    // кроссхейр
    if (this.hoverIdx !== null && this.series[this.hoverIdx]) {
      const x = this.px(this.hoverIdx);
      g.lineStyle(1, C.accent, 0.5);
      g.lineBetween(x, this.plot.y, x, this.plot.y + this.plot.h);
    }
  }

  private timeLabel(idx: number): string {
    const h = (9 + idx * 4) % 24;
    return `${String(h).padStart(2, '0')}:00`;
  }
}
