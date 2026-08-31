import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FONT, FS, R, FONT_DISP , FONT_MONO } from '../core/tokens';
import { generateCandles, aggregateCandles, formatPrice } from '../data/scenario';
import { getTask } from '../data/mockTasks';
import { inversions, scoreTask, type PlayerAnswer } from '../data/scoring';
import type { CardDef, Candle, FlagDef, OptionDef, TabId, TaskDef } from '../data/types';
import { createIcon, type IconKind } from '../ui/IconFactory';
import seedrandom from 'seedrandom';
import { hline, makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { sfx } from '../audio/Sfx';
import { playerStore } from '../state/playerStore';
import { MOCK_TASKS } from '../data/mockTasks';
import { CandleChart } from '../widgets/CandleChart';
import { entityArtKey, tx } from '../ui/Atlas';
import { BaseScene } from './BaseScene';

const TAB_ICONS: Record<TabId, { icon: IconKind; color: number }> = {
  terminal: { icon: 'terminal', color: C.accent },
  table: { icon: 'table', color: C.blue },
  news: { icon: 'news', color: C.amber },
  dossier: { icon: 'dossier', color: C.purple },
  indicator: { icon: 'indicator', color: C.green },
};

interface Layout {
  headerY: number;
  browserY: number;
  browserH: number;
  qh?: number;
  tabY: number;
  tabH: number;
  contentY: number;
  contentH: number;
  /** y-координата конца панели ответа (для якоря карт навыков) */
  answerEndY: number;
}

/**
 * «Браузер заданий» — главный экран прототипа (док 21).
 * Одна оболочка для L1–L5: растут вкладки, карты, сложность вопроса.
 */
export default class TaskScene extends BaseScene {
  private task!: TaskDef;
  private layout!: Layout;

  private activeTab: TabId = 'terminal';
  private unlocked = new Set<TabId>();
  private selectedOption: string | null = null;
  private selectedFlags = new Set<string>();
  private stepOrder: string[] = [];
  private selectedCards = new Set<string>();
  private submitted = false;

  // форматы «число / слайдер / область / сборка» (Фаза 10, док 21 §4)
  private numberValue: number | null = null;
  private sliderValue: number | null = null;
  private areaFrom: number | null = null;
  private areaTo: number | null = null;
  private assemblyIds: string[] = [];
  private assemblySlots: (Phaser.GameObjects.Container | null)[] = [];
  private numText!: Phaser.GameObjects.Text;
  private sliderRect!: Phaser.GameObjects.Rectangle;
  private sliderFill!: Phaser.GameObjects.Rectangle;
  private sliderHandle!: Phaser.GameObjects.Container;
  private sliderValueText!: Phaser.GameObjects.Text;

  private chart!: CandleChart;
  private tabButtons = new Map<TabId, Phaser.GameObjects.Container>();
  private contentLayer!: Phaser.GameObjects.Container;
  private optionBgs = new Map<string, any>();
  private optionContainers = new Map<string, Phaser.GameObjects.Container>();
  private flagChecks = new Map<string, Phaser.GameObjects.Container>();
  private flagBgs = new Map<string, any>();
  private stepBtns = new Map<string, { c: Phaser.GameObjects.Container; bg: any }>();
  private chainSlots: (Phaser.GameObjects.Container | null)[] = [];
  private cardContainers = new Map<string, Phaser.GameObjects.Container>();
  private submitBtn!: Phaser.GameObjects.Container;
  private submitBg!: any;
  private submitLabel!: Phaser.GameObjects.Text;
  private headerEntity!: Phaser.GameObjects.Container;
  private resultLayer: Phaser.GameObjects.Container | null = null;
  /** последний результат (C238 — разбор можно перечитать из шапки) */
  private lastResult: {
    score: number;
    answerScore: number;
    cardDelta: number;
    coins: number;
    xp: number;
    mult: number;
    energyBack: number;
    verdict: string;
    selectedCards: string[];
    leveled: boolean;
    newLevel: number;
  } | null = null;
  private chartRevealed = false;
  /** A49: индикатор выбранных карт на графике (чип в углу терминала). */
  private deckChip: Phaser.GameObjects.Container | null = null;
  /** экран 4.1: свитчер ТФ — базовый ряд + текущий фактор агрегации (1м/5м/1ч) */
  private baseCandles: Candle[] = [];
  private tfFactor = 1;
  private tfLabel: Phaser.GameObjects.Text | null = null;

  constructor() {
    super({ key: 'TaskScene' });
  }

  private mixedQueue: string[] = [];
  private mixedIdx = 0;

  init(data: { taskId: string; mixedQueue?: string[] }): void {
    this.task = getTask(data.taskId);
    this.activeTab = 'terminal';
    this.unlocked = new Set([this.task.tabs[0].id]);
    this.selectedOption = null;
    this.selectedFlags = new Set();
    this.stepOrder = [];
    this.selectedCards = new Set();
    this.submitted = false;
    this.numberValue = null;
    this.sliderValue = null;
    this.areaFrom = null;
    this.areaTo = null;
    this.assemblyIds = [];
    this.assemblySlots = [];
    this.tabButtons.clear();
    this.optionBgs.clear();
    this.optionContainers.clear();
    this.flagChecks.clear();
    this.flagBgs.clear();
    this.stepBtns.clear();
    this.chainSlots = [];
    this.cardContainers.clear();
    this.resultLayer = null;
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('arena');

    // «Бункер» V9: высота браузера считается снизу — панель ответа, карты и «Готово» должны влезать
    const nOpt = this.task.options?.length ?? this.task.flags?.length ?? (this.task.answerFormat === 'sequence' ? 6 : 4);
    const qLines = Math.max(1, Math.ceil(this.task.question.length / 52));
    const qH = Math.max(58, 26 + qLines * 19 + 14);
    const rowH = this.task.answerFormat === 'multi' ? 46 : 50;
    const ansEst = qH + 10 + Math.max(1, nOpt) * rowH + 22 + (this.task.cards?.available.length ? 132 : 0);
    if (this.task.answerFormat === 'area') {
      var browserH = 400;
    } else {
      const avail = FIELD_BOTTOM - (FIELD_TOP + 76) - 78 - ansEst;
      var browserH = Math.max(250, Math.min(this.task.answerFormat === 'sequence' ? 330 : 404, avail));
    }
    this.layout = {
      headerY: FIELD_TOP + 8,
      browserY: FIELD_TOP + 76,
      browserH,
      tabY: 0,
      tabH: 36,
      contentY: 0,
      contentH: 0,
      answerEndY: 0,
    };

    this.buildHeader();
    this.buildBrowser();
    this.buildQuestion();
    this.buildAnswerPanel();
    this.buildCards();
    this.buildSubmit();

    // старт: энергия списывается (график «оживает» в renderContent)
    playerStore.getState().spendEnergy(this.task.energyCost);
    this.updateEnergy();

    this.scheduleArrivals();
    this.cameras.main.fadeIn(160, 7, 11, 24);
  }

  // ---------------------------------------------------------------- header

  /** C238: кнопка «Разбор» в шапке — вернуться к разбору прошлого результата. */
  private buildReviewChip(): void {
    const y = this.layout.headerY;
    const chip = makeChip(this, {
      x: 0,
      y: y + 44,
      label: 'Разбор',
      icon: 'book',
      iconColor: C.purple,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.violetSoft,
      fontSize: FS.micro,
      paddingX: 8,
      onClick: () => {
        if (this.lastResult && !this.resultLayer) this.showResult(this.lastResult, true);
        else if (this.lastResult) makeToast(this, 'Разбор уже открыт');
      },
    });
    chip.x = GAME_W - MARGIN - Number(chip.getData('w')) / 2;
    void chip;
  }

  private buildHeader(): void {
    const y = this.layout.headerY;
    const exit = this.add.container(MARGIN + 14, y + 14);
    const exitBg = rr(this, 0, 0, 30, 30, 4, C.panel2, 1, C.border);
    const exitI = createIcon(this, 'x', 14, CN.textDim);
    exit.add(exitBg);
    exit.add(exitI);
    exit.setSize(40, 40).setInteractive();
    exit.on('pointerup', () => this.showExitConfirm());

    // трафаретная шапка: киккер + капс-заголовок (реф «PRACTICE TASK / L5 BROWSER OF TASKS»)
    txt(this, MARGIN + 40, y + 1, `PRACTICE TASK · L${this.task.level}`, 9.5, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0);
    const title = txt(this, MARGIN + 40, y + 13, this.task.topic.toUpperCase(), 15, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 0.8 }).setOrigin(0, 0);
    const maxW = SCREEN_W - 40 - 90;
    if (title.width > maxW) title.setFontSize(Math.max(11, Math.floor(15 * (maxW / title.width))));

    // энергия задания — в шапке, не в баре (док 21 §1)
    const eChip = makeChip(this, { x: 0, y: 0, label: `−${this.task.energyCost} ⚡`, icon: 'bolt', iconColor: C.amber, fill: C.panel2, stroke: C.borderSoft, textColor: C.amberSoft, fontSize: FS.small });
    eChip.setPosition(GAME_W - MARGIN - Number(eChip.getData('w')) / 2, y + 13);

    // сущность-противник + серия (D311) — строка под заголовком
    this.headerEntity = this.add.container(MARGIN, y + 40);
    const entId = this.task.entity.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const entStat = playerStore.getState().entityStats[entId];
    const seriesTxt = entStat ? ` · серия ${entStat.series}/5` : '';
    const ent = makeChip(this, { x: 0, y: 0, label: `vs ${this.task.entity}${seriesTxt}`, icon: 'skull', iconColor: C.red, fill: C.panel2, stroke: C.redDeep, textColor: C.redSoft, fontSize: FS.micro, paddingX: 7 });
    const entW = Number(ent.getData('w'));
    ent.setPosition(28 + entW / 2, 0);
    this.headerEntity.add(ent);
    // фон-медальон портрета слева от чипа
    const medallion = this.add.graphics();
    medallion.fillStyle(0x141619, 1);
    medallion.fillRoundedRect(2, -14, 26, 28, 5);
    medallion.lineStyle(1.2, C.redDeep, 1);
    medallion.strokeRoundedRect(2, -14, 26, 28, 5);
    this.headerEntity.add(medallion);
    const entKey = tx(this, entityArtKey(entId));
    if (entKey) {
      const img = this.add.image(15, 0, entKey).setDisplaySize(22, 24);
      this.headerEntity.add(img);
    }

    // C260: пороги результата видны до задания — после чипа сущности, в пределах экрана
    const thr = makeChip(this, {
      x: 0,
      y: 0,
      label: '×1 ≥95 · ×0.6 80–94 · ×0.3 <80',
      icon: 'star',
      iconColor: CN.textDim,
      fill: C.panel2,
      stroke: C.borderSoft,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 7,
    });
    const thrW = Number(thr.getData('w'));
    const entRight = 28 + entW;
    let thrX = entRight + 10 + thrW / 2;
    if (thrX + thrW / 2 > GAME_W - MARGIN) thrX = Math.max(28 + entW / 2 + thrW / 2 + 10, GAME_W - MARGIN - thrW / 2);
    thr.setPosition(thrX, 0);
    // если чип шире свободного места — режем текст, но не лезем на портрет
    if (thrX - thrW / 2 < entRight + 4) {
      const availW = GAME_W - MARGIN - entRight - 10;
      if (thrW > availW) {
        thr.destroy(true);
        const thr2 = makeChip(this, { x: 0, y: 0, label: '×1 ≥95 · ×0.6 80+', icon: 'star', iconColor: CN.textDim, fill: C.panel2, stroke: C.borderSoft, textColor: C.textDim, fontSize: FS.micro, paddingX: 7 });
        const w2 = Number(thr2.getData('w'));
        thr2.setPosition(Math.min(GAME_W - MARGIN - w2 / 2, entRight + 10 + w2 / 2), 0);
        this.headerEntity.add(thr2);
        thr2.setInteractive(new Phaser.Geom.Rectangle(-w2 / 2, -thr2.getData('h') / 2, w2, thr2.getData('h') as number), Phaser.Geom.Rectangle.Contains);
        thr2.on('pointerup', () => makeToast(this, 'Множитель: ≥95 — ×1 · 80–94 — ×0.6 · <80 — ×0.3 (док 21 §5)'));
      }
    } else {
      this.headerEntity.add(thr);
      thr.setInteractive(new Phaser.Geom.Rectangle(-thrW / 2, -thr.getData('h') / 2, thrW, thr.getData('h') as number), Phaser.Geom.Rectangle.Contains);
      thr.on('pointerup', () => makeToast(this, 'Множитель: ≥95 — ×1 · 80–94 — ×0.6 · <80 — ×0.3 (док 21 §5)'));
    }

    hline(this, MARGIN, y + 66, SCREEN_W, C.borderSoft);
  }

  private updateEnergy(): void {
    const st = playerStore.getState();
    makeToast(this, `−${this.task.energyCost} энергии · осталось ${st.energy}/${st.energyMax}`, FIELD_TOP + 24);
  }

  // ---------------------------------------------------------------- browser

  private buildBrowser(): void {
    const { browserY, browserH } = this.layout;
    const x = MARGIN;
    const w = SCREEN_W;

    // окно браузера: тень + панель + скошенные углы (стиль «терминал-рама»)
    const shadow = rr(this, x + w / 2 + 3, browserY + browserH / 2 + 5, w, browserH, 2, 0x000000, 0.55);
    void shadow;
    rr(this, x + w / 2, browserY + browserH / 2, w, browserH, 2, C.panel, 1, C.border);

    // заголовок окна: «− □ ✕» справа, индикатор слева
    const titleY = browserY + 13;
    const led = this.add.graphics();
    led.fillStyle(0xb9f22c, 1);
    led.fillCircle(x + 14, titleY, 3.4);
    led.fillStyle(0xe14b3c, 0.85);
    led.fillCircle(x + 26, titleY, 3.4);
    led.fillStyle(0x3a4047, 1);
    led.fillCircle(x + 38, titleY, 3.4);
    void led;
    const plus = txt(this, x + w - 24, titleY, '+', FS.base, C.textDim).setOrigin(0.5);
    const close = txt(this, x + w - 10, titleY, '×', FS.base, C.textDim).setOrigin(0.5);
    void plus;
    void close;

    // адресная строка: signal://arena/Lx + пара + цена (реф: «arena://BTC-PERP — 15m»)
    const addrY = browserY + 30;
    rr(this, x + w / 2, addrY + 9, w - 16, 20, 3, 0x111316, 1, C.borderSoft);
    const addr = txt(this, x + w / 2, addrY + 9, `signal://arena/${this.task.id.split('-')[1].toUpperCase()} · ${this.task.symbol} · ${this.task.timeframe}`, 10.5, '#8b9198', { fontFamily: FONT_MONO }).setOrigin(0.5);
    void addr;
    this.layout.tabY = addrY + 24;
    this.layout.tabH = 34;

    // строка вкладок — «папки» как в браузере: активная срослась с панелью
    const tabY = this.layout.tabY;
    let tabX = x + 12;
    this.task.tabs.forEach((tab, i) => {
      const active = tab.id === this.activeTab;
      const tw = 46;
      const thh = this.layout.tabH;
      const c = this.add.container(tabX + tw / 2, tabY + thh / 2);
      tabX += tw + 6;
      const bg = rr(this, 0, 0, tw, thh, 4, active ? C.panel3 : C.panel2, 1, active ? C.accent : C.borderSoft);
      // «кант» активной вкладки — лаймовая полоска сверху, как на рефе
      const bar = this.add.graphics();
      if (active) {
        bar.fillStyle(C.accent, 1);
        bar.fillRect(-tw / 2 + 6, -thh / 2 + 1, tw - 12, 2.5);
      }
      const icon = createIcon(this, TAB_ICONS[tab.id].icon, 18, active ? C.accent : CN.textDim);
      const lock = createIcon(this, 'lock', 12, CN.textFaint);
      lock.setVisible(false);
      c.add(bg);
      c.add(bar);
      c.add(icon);
      c.add(lock);
      c.setData('bg', bg);
      c.setData('icon', icon);
      c.setData('bar', bar);
      c.setData('tw', tw);
      c.setData('th', thh);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.onTabClick(tab.id, c, bg));
      this.tabButtons.set(tab.id, c);
    });
    this.highlightActiveTab();

    // контент
    this.contentLayer = this.add.container(0, 0);
    this.layout.contentY = tabY + this.layout.tabH + 6;
    this.layout.contentH = browserY + browserH - this.layout.contentY - 10;
    this.renderContent();
  }

  private onTabClick(id: TabId, c: Phaser.GameObjects.Container, _bg: any): void {
    if (!this.unlocked.has(id)) {
      // вкладка ещё «в пути» — как новое письмо
      this.tweens.add({ targets: c, x: c.x + 4, duration: 40, yoyo: true, repeat: 3 });
      makeToast(this, 'Источник ещё в пути…');
      return;
    }
    this.activeTab = id;
    this.highlightActiveTab();
    this.renderContent();
  }

  /** A06: активная вкладка — рамка/иконка акцентом, остальные — приглушены. */
  private highlightActiveTab(): void {
    this.tabButtons.forEach((c, id) => {
      const bg = c.getData('bg') as any;
      const icon = c.getData('icon') as any;
      const bar = c.getData('bar') as Phaser.GameObjects.Graphics;
      const tw = Number(c.getData('tw'));
      const thh = Number(c.getData('th'));
      const active = id === this.activeTab;
      bg.setStrokeStyle(active ? 1.6 : 1, active ? C.accent : C.borderSoft, 1);
      bg.setFillStyle(active ? C.panel3 : C.panel2, 1);
      if (bar) {
        bar.clear();
        if (active) {
          bar.fillStyle(C.accent, 1);
          bar.fillRect(-tw / 2 + 6, -thh / 2 + 1, tw - 12, 2.5);
        }
      }
      if (icon?.setTint) icon.setTint(active ? 0xb9f22c : 0xffffff);
    });
  }

  private scheduleArrivals(): void {
    const delayBase = 600;
    this.task.tabs.forEach((tab, i) => {
      if (i === 0) return;
      this.time.delayedCall(delayBase + i * this.task.arrivalDelay, () => {
        this.unlocked.add(tab.id);
        const c = this.tabButtons.get(tab.id);
        if (!c) return;
        const oldIcon = c.list[1] as Phaser.GameObjects.Graphics;
        const lock = c.list[2] as Phaser.GameObjects.Graphics;
        const bg = c.list[0] as any;
        oldIcon.destroy();
        const fresh = createIcon(this, TAB_ICONS[tab.id].icon, 18, TAB_ICONS[tab.id].color);
        c.addAt(fresh, 1);
        lock.setVisible(false);
        this.tweens.add({ targets: c, scaleX: 1.18, scaleY: 1.18, duration: 140, yoyo: true, repeat: 1 });
        bg.setStrokeStyle(1.5, C.accent, 1);
        this.time.delayedCall(900, () => bg.setStrokeStyle(1, C.borderSoft, 1));
        makeToast(this, `Пришёл источник: ${tab.title}`);
      });
    });
  }

  // ---------------------------------------------------------------- content

  private renderContent(): void {
    this.contentLayer.removeAll(true);
    // E408: после сброса слоя чипы/графы уничтожаются (линейная память)
    const t = this.task.tabs.find((x) => x.id === this.activeTab)!;
    const cx = MARGIN + 10;
    const cy = this.layout.contentY;
    const cw = SCREEN_W - 20;
    const ch = this.layout.contentH;

    switch (t.id) {
      case 'terminal':
        this.renderTerminal(cx, cy, cw, ch);
        break;
      case 'table':
        this.renderTable(cx, cy, cw, ch);
        break;
      case 'news':
        this.renderNews(cx, cy, cw, ch);
        break;
      case 'dossier':
        this.renderDossier(cx, cy, cw, ch);
        break;
      case 'indicator':
        this.renderIndicator(cx, cy, cw, ch);
        break;
    }
  }

  private renderTerminal(cx: number, cy: number, cw: number, chh: number): void {
    const candles = generateCandles(this.task.chart);
    this.baseCandles = candles;
    const zones = (this.task.zones ?? []).map((z) => ({ ...z }));
    this.chart = new CandleChart(this, cx, cy, cw, chh);
    this.chart.setSeries(candles, zones);
    if (this.task.indicator) {
      // A58: индикатор накладывается на график (линия + метка), а не только в панели
      this.chart.setIndicator(this.task.indicator.name, parseFloat(this.task.indicator.value.replace(',', '.')));
    }
    this.renderTfSwitch(cx, cy, cw);
    if (this.task.level >= 5) {
      // A80: плотность снижается на L5 — компакт-режим графика
      const compactChip = makeChip(this, {
        x: cx + cw - 8,
        y: cy - 18,
        label: 'компакт',
        icon: 'chart',
        iconColor: CN.textDim,
        fill: C.panel2,
        stroke: C.borderSoft,
        textColor: C.textDim,
        fontSize: FS.micro,
        paddingX: 7,
      });
      compactChip.setInteractive(new Phaser.Geom.Rectangle(-compactChip.getData('w') / 2, -compactChip.getData('h') / 2, compactChip.getData('w'), compactChip.getData('h')), Phaser.Geom.Rectangle.Contains);
      compactChip.on('pointerup', () => {
        const next = !(this.chart as unknown as { compact?: boolean }).compact;
        (this.chart as any).setCompact?.(next);
        makeToast(this, next ? 'Компакт: объёмы скрыты' : 'Полный режим');
      });
      this.contentLayer.add(compactChip);
    }
    if (!this.chartRevealed) {
      this.chartRevealed = true;
      this.chart.playReveal(2200);
    }
    this.contentLayer.add(this.chart);
    if (this.task.answerFormat === 'area') this.attachAreaPicker();

    const sym = txt(this, cx + 34, cy + 4, `${this.task.symbol} · ${this.task.timeframe}`, FS.micro, C.textBright, { fontStyle: '800' }).setOrigin(0, 0);
    this.tfLabel = sym;
    const last = txt(this, cx + 34, cy + 20, `посл. ${formatPrice(candles[candles.length - 1].c)}`, FS.micro, C.textDim).setOrigin(0, 0);
    this.contentLayer.add(sym);
    this.contentLayer.add(last);
    this.renderDeckChip(cx, cy, cw);
  }

  /** Экран 4.1: свитчер таймфреймов (1м/5м/1ч) над графиком — агрегация из одного ряда. */
  private renderTfSwitch(cx: number, cy: number, _cw: number): void {
    const y = cy - 18;
    const defs: [string, number][] = [['1м', 1], ['5м', 5], ['1ч', 20]];
    const shade = () => {
      this.contentLayer.list.forEach((o) => {
        if (o instanceof Phaser.GameObjects.Container && o.getData('factor') !== undefined) {
          const on2 = o.getData('factor') === this.tfFactor;
          (o.getData('bg') as any)?.setFillStyle(on2 ? C.panel3 : C.panel2, 1);
          (o.getData('bg') as any)?.setStrokeStyle(1, on2 ? C.accent : C.borderSoft, 1);
          const label = (o.getData('label') as Phaser.GameObjects.Text | undefined) ?? (o.list[o.list.length - 1] as Phaser.GameObjects.Text | undefined);
          label?.setColor(on2 ? '#7de8ff' : '#94a7c8');
        }
      });
    };
    defs.forEach(([label, factor], i) => {
      const x = cx + 84 + i * 54;
      const on = this.tfFactor === factor;
      const chip = makeChip(this, {
        x,
        y,
        label,
        fill: on ? C.panel3 : C.panel2,
        stroke: on ? C.accent : C.borderSoft,
        textColor: on ? C.cyanSoft : C.textDim,
        fontSize: FS.micro,
        paddingX: 8,
      });
      chip.setData('factor', factor);
      chip.setInteractive(new Phaser.Geom.Rectangle(-chip.getData('w') / 2, -chip.getData('h') / 2, chip.getData('w'), chip.getData('h')), Phaser.Geom.Rectangle.Contains);
      chip.on('pointerup', () => {
        if (this.submitted) return;
        this.tfFactor = factor;
        this.chart?.setSeries(aggregateCandles(this.baseCandles, factor), this.task.zones ?? []);
        shade();
        this.tfLabel?.setText(`${this.task.symbol} · ${factor === 1 ? this.task.timeframe : `${label} · ${this.task.timeframe}`}`);
        makeToast(this, `ТФ: ${label}`);
      });
      this.contentLayer.add(chip);
    });
  }

  /** A49: карта навыка видна на графике — чип-счётчик выбранных карт. */
  private renderDeckChip(cx: number, cy: number, cw: number): void {
    this.deckChip?.destroy();
    const rule = this.task.cards.rule;
    const need = rule.type === 'exact' ? `${rule.count}` : `${rule.min}–${rule.max}`;
    const picked = [...this.selectedCards]
      .map((id) => this.task.cards.available.find((c) => c.id === id)?.name ?? id)
      .join(' · ');
    const label = picked ? `✓ ${picked}` : `Карты: 0/${need}`;
    const chip = makeChip(this, {
      x: 0,
      y: (this.layout.tabY ?? cy) + ((this.layout.tabH ?? 34) - 4) / 2,
      label,
      icon: picked ? 'check' : 'card',
      iconColor: picked ? C.green : C.purple,
      fill: C.panel2,
      stroke: picked ? C.green : C.border,
      textColor: picked ? C.greenSoft : C.textDim,
      fontSize: FS.micro,
      paddingX: 7,
    });
    chip.setAlpha(picked ? 1 : 0.85);
    chip.x = GAME_W - MARGIN - 16 - Number(chip.getData('w')) / 2;
    this.contentLayer.add(chip);
    this.deckChip = chip;
  }

  private renderTable(cx: number, cy: number, cw: number, chh: number): void {
    const table = this.task.table;
    if (!table) return;
    const headH = 34;
    const rowH = Math.min(56, (chh - headH - 8) / table.rows.length);
    const colW = [0.42, 0.30, 0.28];

    const head = rr(this, cx + cw / 2, cy + headH / 2, cw, headH, 8, C.panel2, 1, C.border);
    this.contentLayer.add(head);
    table.cols.forEach((col, i) => {
      const x = cx + cw * (colW.slice(0, i).reduce((a, b) => a + b, 0)) + (cw * colW[i]) / 2;
      const numericHead = /[%$€,\d]/.test(col);
      const t = txt(this, x, cy + headH / 2, col, FS.micro, C.textDim, { fontStyle: '800', fontFamily: numericHead ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : FONT }).setOrigin(0.5);
      this.contentLayer.add(t);
    });

    table.rows.forEach((row, r) => {
      const ry = cy + headH + 6 + r * (rowH + 6);
      const bg = rr(this, cx + cw / 2, ry + rowH / 2, cw, rowH, 8, C.panel3, 0.6, C.borderSoft);
      this.contentLayer.add(bg);
      row.forEach((cell, i) => {
        const x = cx + cw * (colW.slice(0, i).reduce((a, b) => a + b, 0)) + (cw * colW[i]) / 2;
        const color =
          typeof cell === 'string' && cell.startsWith('+') ? C.greenSoft : typeof cell === 'string' && cell.startsWith('−') ? C.redSoft : C.textBright;
        const numeric = typeof cell !== 'string' || /^[+−-]?[\d.,%]+$/.test(cell);
        const t = txt(this, x + (numeric ? cw * colW[i] / 2 - 4 : 0), ry + rowH / 2, String(cell), FS.micro, color, {
          fontStyle: '600',
          fontFamily: numeric ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : FONT,
          align: numeric ? 'right' : 'center',
          wordWrap: numeric ? undefined : { width: cw * colW[i] - 8 },
        }).setOrigin(numeric ? 0.5 : 0.5);
        this.contentLayer.add(t);
      });
    });
  }

  private renderNews(cx: number, cy: number, cw: number, chh: number): void {
    const n = this.task.news;
    if (!n) return;
    const badgeText = n.kind === 'tweet' ? 'ТВИТ' : n.kind === 'regulator' ? 'РЕГУЛЯТОР' : 'НОВОСТЬ';
    const badge = makeChip(this, { x: cx + 4, y: cy + 18, label: badgeText, icon: n.kind === 'tweet' ? 'eye' : 'news', iconColor: C.amber, fill: C.panel2, stroke: C.border, textColor: C.amberSoft, fontSize: FS.micro });
    this.contentLayer.add(badge);
    const title = txt(this, cx + 4, cy + 40, n.title, FS.base, C.textBright, { fontStyle: '800', wordWrap: { width: cw - 20 } });
    this.contentLayer.add(title);
    const body = txt(this, cx + 4, cy + 78, n.body, FS.small, C.textDim, { wordWrap: { width: cw - 20 }, lineSpacing: 4 });
    this.contentLayer.add(body);
    if (n.author) {
      const author = txt(this, cx + cw - 8, cy + chh - 16, n.author, FS.micro, C.textFaint).setOrigin(1, 1);
      this.contentLayer.add(author);
    }
  }

  private renderDossier(cx: number, cy: number, cw: number, chh: number): void {
    const d = this.task.dossier;
    if (!d) return;
    const head = txt(this, cx + 4, cy + 8, `ДОСЬЕ · ${d.name}`, FS.base, C.textBright, { fontStyle: '800' });
    this.contentLayer.add(head);

    d.facts.forEach((f, i) => {
      const ry = cy + 44 + i * 58;
      const bg = rr(this, cx + cw / 2, ry + 24, cw, 52, 10, C.panel3, 0.6, C.borderSoft);
      this.contentLayer.add(bg);
      const lab = txt(this, cx + 12, ry + 24, f.label, FS.micro, C.textDim).setOrigin(0, 0.5);
      this.contentLayer.add(lab);
      const val = txt(this, cx + 12, ry + 42, f.value, FS.small, C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
      this.contentLayer.add(val);
      if (f.flag) {
        const tone = f.flag === 'ok' ? C.green : C.amber;
        const toneText = f.flag === 'ok' ? C.greenSoft : C.amberSoft;
        const chip = makeChip(this, { x: cx + cw - 10, y: ry + 24, label: f.flag === 'ok' ? 'ОК' : 'ВНИМАНИЕ', icon: f.flag === 'ok' ? 'check' : 'warn', iconColor: tone, fill: C.panel2, stroke: C.border, textColor: toneText, fontSize: FS.micro, paddingX: 6 });
        this.contentLayer.add(chip);
      }
    });

    // экран 5.2: осмотр сущности — практика: лучший результат и попытки из журнала
    const rows = playerStore.getState().journal.filter((j) => j.entity === d.name);
    const best = rows.length ? Math.max(...rows.map((j) => j.score)) : null;
    const footY = cy + chh - 84;
    const foot = rr(this, cx + cw / 2, footY + 30, cw, 64, 10, C.panel2, 0.9, C.borderSoft);
    this.contentLayer.add(foot);
    txt(this, cx + 12, footY + 16, 'ПРАКТИКА ПО ЭТОЙ СУЩНОСТИ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, cx + 12, footY + 38, best === null ? 'Пока ни одной сессии — начни первым' : `лучший ${best}/100 · сессий ${rows.length} · журнал в профиле`, FS.small, best !== null && best >= 95 ? C.greenSoft : C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
    const go = makeButton(this, {
      x: cx + cw - 74,
      y: footY + 26,
      w: 128,
      h: 40,
      label: 'Ещё задание →',
      fill: C.panel3,
      stroke: C.purple,
      textColor: C.violetSoft,
      fontSize: FS.small,
      onClick: () => this.scene.restart({ taskId: this.task.id }),
    });
    this.contentLayer.add(go);
  }

  private renderIndicator(cx: number, cy: number, cw: number, chh: number): void {
    const ind = this.task.indicator;
    if (!ind) return;
    const warn = ind.state === 'warn';
    const big = txt(this, cx + cw / 2, cy + chh * 0.36, ind.value, 40, warn ? C.amberSoft : C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    this.contentLayer.add(big);
    const name = txt(this, cx + cw / 2, cy + chh * 0.36 + 34, ind.name, FS.base, C.textDim).setOrigin(0.5);
    this.contentLayer.add(name);

    const chip = makeChip(this, {
      x: cx + cw / 2,
      y: cy + chh * 0.36 + 66,
      label: warn ? 'ЗОНА ПЕРЕГРЕВА' : 'НЕЙТРАЛЬНО',
      icon: warn ? 'warn' : 'check',
      iconColor: warn ? C.amber : C.green,
      fill: C.panel2,
      stroke: warn ? C.amber : C.green,
      textColor: warn ? C.amberSoft : C.greenSoft,
      fontSize: FS.small,
    });
    this.contentLayer.add(chip);

    // мини-шкала
    const g = this.add.graphics();
    const barY = cy + chh * 0.36 + 104;
    g.fillStyle(C.panel3, 1);
    g.fillRoundedRect(cx + 8, barY, cw - 16, 10, 5);
    g.fillStyle(warn ? C.amber : C.accent, 1);
    g.fillRoundedRect(cx + 8, barY, (cw - 16) * (warn ? 0.78 : 0.42), 10, 5);
    this.contentLayer.add(g);
    txt(this, cx + 8, barY + 18, '0', FS.micro, C.textFaint).setOrigin(0, 0);
    txt(this, cx + cw - 8, barY + 18, '100', FS.micro, C.textFaint).setOrigin(1, 0);
  }

  // ---------------------------------------------------------------- question + options

  private buildQuestion(): void {
    const qy = this.layout.browserY + this.layout.browserH + 10;
    const q = txt(this, MARGIN + 14, qy + 32, this.task.question, 12.5, C.textBright, {
      fontStyle: '600',
      wordWrap: { width: SCREEN_W - 28 },
      lineSpacing: 3,
    }).setOrigin(0, 0).setDepth(1);
    const qh = Math.max(58, 26 + q.height + 10);
    const bg = rr(this, MARGIN + SCREEN_W / 2, qy + qh / 2, SCREEN_W, qh, 2, C.panel2, 1, C.border);
    void bg;
    // кап-полоска слева, как в референсе
    const cap = this.add.graphics();
    cap.fillStyle(C.accent, 1);
    cap.fillRect(MARGIN, qy + 6, 3, qh - 12);
    txt(this, MARGIN + 14, qy + 12, 'ВОПРОС', FS.micro, '#8fbf4a', { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5).setDepth(1);

    const rule = this.task.cards.rule;
    const ruleText = rule.type === 'exact' ? `карты: ${rule.count}` : `карты: ${rule.min}–${rule.max}`;
    const hint = makeChip(this, { x: 0, y: qy + 12, label: ruleText, icon: 'card', iconColor: C.purple, fill: C.panel3, stroke: C.border, textColor: C.violetSoft, fontSize: FS.micro, paddingX: 6 });
    hint.x = MARGIN + SCREEN_W - 12 - Number(hint.getData('w')) / 2;
    this.layout.qh = qh;
  }

  /** Панель вопроса/ответа: содержимое зависит от формата (док 21 §4). */
  private buildAnswerPanel(): void {
    const startY = this.layout.browserY + this.layout.browserH + 10 + (this.layout.qh ?? 84) + 10;
    let height: number;

    if (this.task.answerFormat === 'single') {
      height = this.buildSingle(startY);
    } else if (this.task.answerFormat === 'multi') {
      height = this.buildMulti(startY);
    } else if (this.task.answerFormat === 'sequence') {
      height = this.buildSequence(startY);
    } else if (this.task.answerFormat === 'number') {
      height = this.buildNumber(startY);
    } else if (this.task.answerFormat === 'slider') {
      height = this.buildSlider(startY);
    } else if (this.task.answerFormat === 'area') {
      height = this.buildArea(startY);
    } else {
      height = this.buildAssembly(startY);
    }

    this.layout.answerEndY = startY + height + 10;
  }

  // ------------------------------------------------ single (L1–L3)

  private buildSingle(startY: number): number {
    const h = 44;
    const gap = 6;
    // детерминированное перемешивание (приманка не «читается» по позиции)
    const rng = seedrandom(`${this.task.id}::opts`);
    const options = [...(this.task.options ?? [])];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    // A27: убрать паттерн «три верных/ложных подряд», если перемешивание дало его
    const weightOf = (o: OptionDef): number => (o.weight ?? 0) >= 100 ? 1 : 0;
    for (let i = 0; i + 2 < options.length; i++) {
      if (weightOf(options[i]) === weightOf(options[i + 1]) && weightOf(options[i]) === weightOf(options[i + 2])) {
        const k = (i + 3) % options.length;
        [options[i + 2], options[k]] = [options[k], options[i + 2]];
      }
    }
    options.forEach((o, i) => {
      const y = startY + i * (h + gap) + h / 2;
      const c = this.add.container(MARGIN + SCREEN_W / 2, y);
      const bg = rr(this, 0, 0, SCREEN_W, h, 10, C.panel, 1, C.borderSoft);
      const letterBg = this.add.circle(-SCREEN_W / 2 + 22, 0, 13, C.panel3, 1);
      const letter = txt(this, -SCREEN_W / 2 + 22, 0, o.letter, FS.small, C.textDim, { fontStyle: '800' }).setOrigin(0.5);
      const label = txt(this, -SCREEN_W / 2 + 44, 0, o.label, FS.small, C.textBright, {
        wordWrap: { width: SCREEN_W - 60 },
      }).setOrigin(0, 0.5);

      c.add(bg);
      c.add(letterBg);
      c.add(letter);
      c.add(label);
      this.optionBgs.set(o.id, bg);
      this.optionContainers.set(o.id, c);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => {
        if (this.selectedOption !== o.id) this.tweens.add({ targets: c, x: MARGIN + SCREEN_W / 2 + 2, duration: 80 });
      });
      bg.on('pointerout', () => this.tweens.add({ targets: c, x: MARGIN + SCREEN_W / 2, duration: 80 }));
      bg.on('pointerup', () => this.selectOption(o.id));
    });

    makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: startY + (h + gap) * (this.task.options?.length ?? 0) - (h + gap) + 2,
      label: 'снять',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 6,
      onClick: () => {
        this.selectedOption = null;
        (this.task.options ?? []).forEach((o) => {
          const bg = this.optionBgs.get(o.id);
          const c = this.optionContainers.get(o.id);
          bg.setStrokeStyle(1, C.borderSoft, 1);
          bg.setFillStyle(C.panel, 1);
          this.tweens.add({ targets: c, x: MARGIN + SCREEN_W / 2, scaleX: 1, scaleY: 1, duration: 100 });
        });
        this.refreshSubmit();
      },
    });

    return (h + gap) * (this.task.options?.length ?? 0) + 14;
  }

  private selectOption(id: string): void {
    if (this.submitted) return;
    this.selectedOption = id;
    (this.task.options ?? []).forEach((o) => {
      const bg = this.optionBgs.get(o.id);
      const c = this.optionContainers.get(o.id);
      const selected = o.id === id;
      bg.setStrokeStyle(selected ? 2 : 1, selected ? C.accent : C.borderSoft, 1);
      bg.setFillStyle(selected ? C.panel3 : C.panel, 1);
      const letter = bg.parentContainer?.list[2] as Phaser.GameObjects.Text | undefined;
      if (letter) letter.setColor(selected ? C.cyanSoft : C.textDim);
      // «подъём» выбранного варианта + возврат остальных
      if (selected) {
        this.tweens.add({ targets: c, x: MARGIN + SCREEN_W / 2 - 4, scaleX: 1.012, scaleY: 1.012, duration: 120, ease: 'Back.easeOut' });
      } else {
        this.tweens.add({ targets: c, x: MARGIN + SCREEN_W / 2, scaleX: 1, scaleY: 1, duration: 100 });
      }
    });
    this.refreshSubmit();
  }

  // ------------------------------------------------ multi/checklist (L4)

  private buildMulti(startY: number): number {
    const h = 42;
    const gap = 4;
    // детерминированное перемешивание признаков (позиция не намекает)
    const rngM = seedrandom(`${this.task.id}::flags`);
    const flags = [...(this.task.flags ?? [])];
    for (let i = flags.length - 1; i > 0; i--) {
      const j = Math.floor(rngM() * (i + 1));
      [flags[i], flags[j]] = [flags[j], flags[i]];
    }
    const wOf = (f: FlagDef): number => (f.weight ?? 0) >= 100 ? 1 : 0;
    for (let i = 0; i + 2 < flags.length; i++) {
      if (wOf(flags[i]) === wOf(flags[i + 1]) && wOf(flags[i]) === wOf(flags[i + 2])) {
        const k = (i + 3) % flags.length;
        [flags[i + 2], flags[k]] = [flags[k], flags[i + 2]];
      }
    }
    flags.forEach((f, i) => {
      const y = startY + i * (h + gap) + h / 2;
      const c = this.add.container(MARGIN + SCREEN_W / 2, y);
      const bg = rr(this, 0, 0, SCREEN_W, h, 10, C.panel, 1, C.borderSoft);

      // чек-бокс
      const cb = rr(this, -SCREEN_W / 2 + 22, 0, 22, 22, 6, C.panel3, 1, C.borderSoft);
      const check = this.add.container(-SCREEN_W / 2 + 22, 0);
      const checkI = createIcon(this, 'check', 13, 0x06131f);
      check.add(checkI);
      check.setVisible(false);

      const label = txt(this, -SCREEN_W / 2 + 44, 0, f.label, FS.small, C.textBright, {
        wordWrap: { width: SCREEN_W - 60 },
      }).setOrigin(0, 0.5);

      c.add(bg);
      c.add(cb);
      c.add(check);
      c.add(label);
      this.flagBgs.set(f.id, bg);
      this.flagChecks.set(f.id, check);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.toggleFlag(f.id, c, bg, check));
    });

    // подсказка формата — слева той же строкой, что и «снять все»
    const hline_ = makeChip(this, {
      x: MARGIN + 8,
      y: startY + (h + gap) * (this.task.flags?.length ?? 0) + 10,
      label: 'ложный флаг −15 · тап — снять',
      icon: 'check',
      iconColor: C.red,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
    });
    hline_.x = MARGIN + Number(hline_.getData('w')) / 2;

    makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: startY + (h + gap) * (this.task.flags?.length ?? 0) + 10,
      label: 'снять все',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 6,
      onClick: () => {
        this.selectedFlags.forEach((fid) => {
          const bg = this.flagBgs.get(fid);
          const check = this.flagChecks.get(fid);
          bg.setStrokeStyle(1, C.borderSoft, 1);
          bg.setFillStyle(C.panel, 1);
          check?.setVisible(false);
        });
        this.selectedFlags.clear();
        this.refreshSubmit();
      },
    });

    return (h + gap) * (this.task.flags?.length ?? 0) + 40;
  }

  private toggleFlag(id: string, c: Phaser.GameObjects.Container, bg: any, check: Phaser.GameObjects.Container): void {
    if (this.submitted) return;
    if (this.selectedFlags.has(id)) {
      this.selectedFlags.delete(id);
    } else {
      this.selectedFlags.add(id);
    }
    const active = this.selectedFlags.has(id);
    bg.setStrokeStyle(active ? 2 : 1, active ? C.accent : C.borderSoft, 1);
    bg.setFillStyle(active ? C.panel3 : C.panel, 1);
    check.setVisible(active);
    if (active) {
      check.setScale(0);
      this.tweens.add({ targets: check, scaleX: 1, scaleY: 1, duration: 130, ease: 'Back.easeOut' });
      this.tweens.add({ targets: c, scaleX: 1.012, duration: 110, yoyo: true });
    }
    this.refreshSubmit();
  }

  // ------------------------------------------------ sequence (L5)

  private buildSequence(startY: number): number {
    const steps = this.task.steps ?? [];
    const slotW = (SCREEN_W - 3 * 8 - 20) / 4;

    // «цепочка» сверху: слоты 1..N (перетаскивание тапом: слот → вернуть шаг)
    const chainY = startY + 30;
    rr(this, MARGIN + SCREEN_W / 2, chainY, SCREEN_W, 64, 12, C.panel2, 1, C.border);
    this.chainSlots = steps.map((_, i) => {
      const x = MARGIN + 10 + slotW / 2 + i * (slotW + 8);
      const slot = this.add.container(x, chainY);
      slot.setSize(slotW, 48);
      const slotBg = rr(this, 0, 0, slotW, 48, 8, 0x0b1528, 0.8, C.borderSoft);
      const num = txt(this, -slotW / 2 + 9, -48 / 2 + 9, String(i + 1), FS.micro, C.textFaint, { fontStyle: '800' }).setOrigin(0, 0);
      slot.add(slotBg);
      slot.add(num);
      slotBg.setInteractive({ useHandCursor: true });
      slotBg.on('pointerup', () => this.returnStep(i));
      return slot;
    });

    // шаги ниже
    const listY = chainY + 74;
    const h = 40;
    const gap = 5;
    steps.forEach((s, i) => {
      const c = this.add.container(MARGIN + SCREEN_W / 2, listY + i * (h + gap) + h / 2);
      const bg = rr(this, 0, 0, SCREEN_W, h, 9, C.panel, 1, C.borderSoft);
      const icon = createIcon(this, 'arrow-up', 16, CN.textDim);
      icon.setPosition(-SCREEN_W / 2 + 22, 0);
      const label = txt(this, -SCREEN_W / 2 + 42, 0, s.label, FS.micro, C.textBright, {
        wordWrap: { width: SCREEN_W - 66 },
      }).setOrigin(0, 0.5);
      c.add(bg);
      c.add(icon);
      c.add(label);
      this.stepBtns.set(s.id, { c, bg });
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.pickStep(s.id));
    });

    const reset = makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: listY + steps.length * (h + gap) + 12,
      label: 'сбросить',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 8,
    });
    reset.setInteractive(new Phaser.Geom.Rectangle(-reset.getData('w') / 2, -reset.getData('h') / 2, reset.getData('w'), reset.getData('h')), Phaser.Geom.Rectangle.Contains);
    reset.on('pointerup', () => this.resetSequence());

    const hint = makeChip(this, {
      x: MARGIN + 70,
      y: listY + steps.length * (h + gap) + 12,
      label: 'Сначала — ожидание, в конце — фиксация · перестановка −15',
      icon: 'target',
      iconColor: C.purple,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 8,
    });
    void hint;

    return chainY + 74 + steps.length * (h + gap) + 34 - startY;
  }

  private pickStep(id: string): void {
    if (this.submitted || this.stepOrder.includes(id)) return;
    const freeIdx = this.stepOrder.length;
    if (freeIdx >= this.chainSlots.length) return;

    this.stepOrder.push(id);
    const entry = this.stepBtns.get(id);
    const slot = this.chainSlots[freeIdx];
    if (!entry || !slot) return;

    // шаг «улетает» в слот
    entry.c.setAlpha(0.15);
    (entry.c.list[2] as Phaser.GameObjects.Text | undefined)?.setAlpha(0.2);
    const ghost = txt(this, entry.c.x, entry.c.y, this.task.steps!.find((s) => s.id === id)!.label, FS.micro, C.textBright, { fontStyle: '600' }).setOrigin(0.5);
    ghost.setWordWrapWidth(100);
    ghost.setPosition(entry.c.x, entry.c.y - 8);
    this.tweens.add({
      targets: ghost,
      x: slot.x,
      y: slot.y,
      scaleX: 0.62,
      scaleY: 0.62,
      duration: 220,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        ghost.destroy();
        this.fillSlot(slot, id, freeIdx);
      },
    });
    this.tweens.add({ targets: slot as Phaser.GameObjects.Container, scaleX: 1.06, scaleY: 1.06, duration: 110, yoyo: true });
    this.refreshSubmit();
  }

  private fillSlot(slot: Phaser.GameObjects.Container, id: string, idx: number): void {
    const s = this.task.steps!.find((x) => x.id === id)!;
    const lbl = txt(this, 0, -2, s.label, FS.micro, C.cyanSoft, { fontStyle: '700', align: 'center', wordWrap: { width: 98 } }).setOrigin(0.5);
    slot.add(lbl);
    slot.setData('stepId', id);
    slot.setData('labelObj', lbl);
    // подсветка чека на шаге в списке
    const entry = this.stepBtns.get(id);
    if (entry) {
      entry.bg.setStrokeStyle(1.5, C.accent, 0.9);
      entry.c.setAlpha(0.4);
    }
    void idx;
  }

  private clearSlot(slot: Phaser.GameObjects.Container): void {
    slot.removeAll(true);
    slot.setData('stepId', undefined);
    slot.setData('labelObj', null);
  }

  private slotNum(slot: Phaser.GameObjects.Container, idx: number): void {
    const num = txt(this, -slot.width / 2 + 8, -slot.height / 2 + 8, String(idx + 1), FS.micro, C.textFaint, { fontStyle: '800' }).setOrigin(0, 0);
    slot.add(num);
  }

  private returnStep(slotIdx: number): void {
    if (this.submitted) return;
    const slot = this.chainSlots[slotIdx];
    const id = slot?.getData('stepId') as string | undefined;
    if (!id) return;

    // вернуть шаг в список
    if (!slot) return;
    this.clearSlot(slot);
    this.slotNum(slot, slotIdx);
    this.stepOrder = this.stepOrder.filter((x) => x !== id);
    const entry = this.stepBtns.get(id);
    if (entry) {
      entry.bg.setStrokeStyle(1, C.borderSoft, 1);
      entry.c.setAlpha(1);
      (entry.c.list[2] as Phaser.GameObjects.Text | undefined)?.setAlpha(1);
      this.tweens.add({ targets: entry.c, scaleX: 1.05, duration: 90, yoyo: true });
    }
    this.compactChain();
    this.refreshSubmit();
  }

  /** Пересобираем слоты после возврата шага: содержимое ставится в порядок stepOrder. */
  private compactChain(): void {
    this.chainSlots.forEach((slot) => { if (slot) this.clearSlot(slot); });
    this.chainSlots.forEach((slot, i) => { if (slot) this.slotNum(slot, i); });
    this.stepOrder.forEach((id, idx) => {
      const slot = this.chainSlots[idx];
      if (!slot) return;
      const s = this.task.steps!.find((x) => x.id === id)!;
      const lbl = txt(this, 0, -2, s.label, FS.micro, C.cyanSoft, { fontStyle: '700', align: 'center', wordWrap: { width: 98 } }).setOrigin(0.5);
      slot.add(lbl);
      slot.setData('stepId', id);
      slot.setData('labelObj', lbl);
    });
  }

  private resetSequence(): void {
    if (this.submitted) return;
    this.stepOrder = [];
    this.chainSlots.forEach((slot) => {
      if (slot) this.clearSlot(slot);
    });
    this.chainSlots.forEach((slot, i) => { if (slot) this.slotNum(slot, i); });
    this.stepBtns.forEach(({ c, bg }) => {
      c.setAlpha(1);
      (c.list[2] as Phaser.GameObjects.Text | undefined)?.setAlpha(1);
      bg.setStrokeStyle(1, C.borderSoft, 1);
    });
    this.refreshSubmit();
  }

  /** true, если порядок собран полностью. */
  private sequenceOk(): boolean {
    return this.stepOrder.length === (this.task.steps?.length ?? 0);
  }

  /** Разбор 2.3: три критерия ответа (объект/контекст/действие). */
  private answerScoreLocal(): { obj: boolean; ctx: boolean; act: boolean } {
    const t = this.task;
    const ok = (v: number): boolean => v >= 80;
    switch (t.answerFormat) {
      case 'single': {
        const w = t.options?.find((o) => o.id === this.selectedOption)?.weight ?? 0;
        return { obj: w >= 100, ctx: w >= 60, act: w >= 30 };
      }
      case 'multi': {
        const picked = [...this.selectedFlags];
        const trueCount = t.flags?.filter((f) => (f.weight ?? 0) >= 100).length ?? 0;
        const obj = picked.filter((id) => (t.flags?.find((f) => f.id === id)?.weight ?? 0) >= 100).length;
        const ctx = obj >= Math.max(1, Math.ceil(trueCount / 2));
        const act = picked.every((id) => (t.flags?.find((f) => f.id === id)?.weight ?? 0) >= 100);
        return { obj: obj === trueCount, ctx, act };
      }
      case 'sequence': {
        const order = this.sequenceIds();
        const good = t.correctOrder ?? [];
        let score = 0;
        good.forEach((id, i) => { if (order[i] === id) score += 1; });
        return { obj: score >= Math.ceil(good.length / 2), ctx: score === good.length - 1, act: score === good.length };
      }
      case 'number':
        return { obj: ok(this.answerScoreLocalNumber(t.number?.target ?? 0, t.number?.tolerance ?? 0)), ctx: this.numberValue !== null, act: ok(this.answerScoreLocalNumber(t.number?.target ?? 0, t.number?.tolerance ?? 0)) };
      case 'slider':
        return { obj: ok(this.answerScoreLocalNumber(t.slider?.target ?? 0, t.slider?.tolerance ?? 0)), ctx: this.sliderValue !== null, act: ok(this.answerScoreLocalNumber(t.slider?.target ?? 0, t.slider?.tolerance ?? 0)) };
      case 'area':
        return { obj: this.areaFrom !== null && this.areaTo !== null, ctx: true, act: Math.abs(Math.max(this.areaFrom ?? 0, this.areaTo ?? 0) - Math.min(this.areaFrom ?? 0, this.areaTo ?? 0)) > 0 };
      case 'assembly':
        return {
          obj: this.assemblyIds.length > 0,
          ctx: this.assemblyIds.length === t.assembly?.slots,
          act: this.assemblyIds.every((id) => t.assembly?.pool.some((x) => x.id === id && x.correct)),
        };
    }
  }

  private answerScoreLocalNumber(target: number, tol: number): number {
    const v = this.numberValue ?? this.sliderValue;
    if (v === null) return 0;
    return 100 - (Math.abs(v - target) / tol) * 100;
  }

  private sequenceIds(): string[] {
    return this.stepOrder;
  }

  private sequenceLabel(): string {
    const correct = this.task.correctOrder ?? [];
    const inv = inversions(this.stepOrder, correct);
    return inv === 0 ? 'Порядок собран' : `Порядок: ${this.stepOrder.length}/${correct.length} · перестановок ${inv}`;
  }


  // ------------------------------------------------ number (ввод значения)

  private buildNumber(startY: number): number {
    const def = this.task.number!;
    this.numberValue = def.target; // стартовое значение — середина; игрок крутит вручную
    const snap = (v: number): number => Math.min(def.max, Math.max(def.min, Math.round(v / def.step) * def.step));
    this.numberValue = snap(def.target);

    txt(this, MARGIN + 10, startY + 4, def.hint, FS.micro, C.cyanSoft, { fontStyle: '700' }).setOrigin(0, 0.5);

    const cy = startY + 52;
    rr(this, GAME_W / 2, cy, 200, 62, 14, C.panel2, 1, C.border);
    this.numText = txt(this, GAME_W / 2, cy, `${this.numberValue}${def.unit}`, FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0.5);

    const mkStep = (dx: number, label: string, big: number) => {
      const b = makeButton(this, {
        x: GAME_W / 2 + dx,
        y: cy,
        w: 52,
        h: 52,
        label,
        fill: C.panel3,
        stroke: C.border,
        textColor: C.cyanSoft,
        fontSize: FS.h,
        onClick: () => {
          this.numberValue = snap((this.numberValue ?? def.target) + big);
          this.numText.setText(`${this.numberValue}${def.unit}`);
          this.refreshSubmit();
        },
      });
      b.setScale(1);
    };
    mkStep(-136, '−', -def.step);
    mkStep(136, '+', def.step);

    makeChip(this, {
      x: GAME_W / 2,
      y: cy + 44,
      label: `шаг ${def.step}${def.unit} · ${def.min}–${def.max}${def.unit}`,
      icon: 'target',
      iconColor: CN.textFaint,
      fill: C.panel,
      stroke: C.borderSoft,
      textColor: C.textDim,
      fontSize: FS.micro,
    });
    makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: cy + 44,
      label: 'сброс',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 6,
      onClick: () => {
        this.numberValue = snap(def.target);
        this.numText.setText(`${this.numberValue}${def.unit}`);
        this.refreshSubmit();
      },
    });
    return 96;
  }

  // ------------------------------------------------ slider (шкала)

  private buildSlider(startY: number): number {
    const def = this.task.slider!;
    const cx = GAME_W / 2;
    const trackW = SCREEN_W - 130;

    txt(this, MARGIN + 10, startY + 4, 'Сдвинь ползунок к значению', FS.micro, C.cyanSoft, { fontStyle: '700' }).setOrigin(0, 0.5);

    const ty = startY + 66;
    const trackX = cx - trackW / 2;
    this.sliderRect = this.add.rectangle(cx, ty, trackW, 8, C.panel3, 1).setStrokeStyle(1, C.borderSoft, 1);
    this.sliderFill = this.add.rectangle(trackX, ty, 0, 8, C.accent, 1).setOrigin(0, 0.5);

    this.sliderHandle = this.add.container(trackX, ty);
    const ring = this.add.circle(0, 0, 16, C.panel3, 1);
    ring.setStrokeStyle(2.5, C.accent, 1);
    const dot = this.add.circle(0, 0, 5, C.accent, 1);
    this.sliderHandle.add(ring);
    this.sliderHandle.add(dot);
    this.sliderHandle.setSize(44, 44);

    const valueOf = (x: number): number => {
      const t = Math.min(1, Math.max(0, (x - trackX) / trackW));
      return Math.round((def.min + t * (def.max - def.min)) / def.step) * def.step;
    };
    const place = (v: number) => {
      const t = (v - def.min) / (def.max - def.min);
      const x = trackX + t * trackW;
      this.sliderHandle.setX(x);
      this.sliderFill.setSize(Math.max(2, t * trackW), 8);
      this.sliderValueText.setText(`${v}${def.unit}`);
    };
    const setValue = (v: number) => {
      const clamped = Math.min(def.max, Math.max(def.min, v));
      this.sliderValue = clamped;
      place(clamped);
      this.refreshSubmit();
    };

    this.sliderValueText = txt(this, cx, startY + 24, '', FS.base, C.cyanSoft, { fontStyle: '900' }).setOrigin(0.5);
    txt(this, trackX, ty + 12, def.leftLabel, FS.micro, C.textDim).setOrigin(0, 0.5);
    txt(this, trackX + trackW, ty + 12, def.rightLabel, FS.micro, C.textDim).setOrigin(1, 0.5);

    this.sliderRect.setInteractive({ useHandCursor: true });
    this.sliderRect.on('pointerdown', (ptr: Phaser.Input.Pointer) => setValue(valueOf(ptr.x)));
    this.sliderHandle.setInteractive({ useHandCursor: true, draggable: true });
    this.input.setDraggable(this.sliderHandle);
    this.sliderHandle.on('drag', (ptr: Phaser.Input.Pointer) => setValue(valueOf(ptr.x)));
    this.sliderHandle.on('pointerdown', (ptr: Phaser.Input.Pointer) => setValue(valueOf(ptr.x)));

    setValue(def.min + (def.max - def.min) / 2);
    makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: ty + 12,
      label: 'сброс',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 6,
      onClick: () => setValue(def.min + (def.max - def.min) / 2),
    });
    return 96;
  }

  // ------------------------------------------------ area (область на графике)

  private attachAreaPicker(): void {
    const onDown = (ptr: Phaser.Input.Pointer) => {
      if (this.submitted) return;
      const idx = this.chart.pickAt(ptr.worldX ?? ptr.x);
      if (idx === null) return;
      if (this.areaFrom === null || this.areaTo !== null) {
        this.areaFrom = idx;
        this.areaTo = null;
      } else {
        this.areaTo = idx;
      }
      this.chart.setCandidate(this.areaFrom, this.areaTo);
      this.refreshSubmit();
    };
    this.chart.on('pointerdown', onDown);
    this.events.once('shutdown', () => this.chart.off('pointerdown', onDown));
  }

  private buildArea(startY: number): number {
    const def = this.task.area!;
    txt(this, MARGIN + 10, startY + 4, def.hint, FS.micro, C.cyanSoft, { fontStyle: '700' }).setOrigin(0, 0.5);

    const chip = makeChip(this, {
      x: GAME_W / 2,
      y: startY + 40,
      label: this.areaFrom !== null && this.areaTo !== null ? 'зона отмечена — можно сдать' : 'тап по графику: 1-й — начало, 2-й — конец',
      icon: 'target',
      iconColor: C.accent,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
    });
    const clear = makeButton(this, {
      x: GAME_W / 2,
      y: startY + 84,
      w: 150,
      h: 34,
      label: 'Сбросить зону',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.small,
      onClick: () => {
        this.areaFrom = null;
        this.areaTo = null;
        this.chart.setCandidate(null, null);
        this.refreshSubmit();
      },
    });
    void chip;
    void clear;
    return 110;
  }

  // ------------------------------------------------ assembly (сборка блоков)

  private buildAssembly(startY: number): number {
    const def = this.task.assembly!;
    const slotW = (SCREEN_W - 3 * 8 - 20) / def.slots;

    const slotsY = startY + 30;
    rr(this, GAME_W / 2, slotsY, SCREEN_W, 58, 12, C.panel2, 1, C.border);
    this.assemblySlots = Array.from({ length: def.slots }, (_, i) => {
      const x = MARGIN + 10 + slotW / 2 + i * (slotW + 8);
      const slot = this.add.container(x, slotsY);
      slot.setSize(slotW, 46);
      const bg = rr(this, 0, 0, slotW, 46, 8, 0x0b1528, 0.8, C.borderSoft);
      const num = txt(this, -slotW / 2 + 8, -17, String(i + 1), FS.micro, C.textFaint, { fontStyle: '800' });
      slot.add(bg);
      slot.add(num);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.returnAssemblyTile(i));
      return slot;
    });

    const listY = slotsY + 68;
    const h = 38;
    const gap = 5;
    def.pool.forEach((t, i) => {
      const c = this.add.container(GAME_W / 2, listY + i * (h + gap) + h / 2);
      const bg = rr(this, 0, 0, SCREEN_W, h, 9, C.panel, 1, C.borderSoft);
      const icon = createIcon(this, 'target', 16, CN.textDim);
      icon.setPosition(-SCREEN_W / 2 + 22, 0);
      const label = txt(this, -SCREEN_W / 2 + 42, 0, t.label, FS.micro, C.textBright, { wordWrap: { width: SCREEN_W - 66 } }).setOrigin(0, 0.5);
      c.add(bg);
      c.add(icon);
      c.add(label);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.pickAssemblyTile(t.id));
    });

    const reset = makeChip(this, {
      x: MARGIN + SCREEN_W - 10,
      y: listY + def.pool.length * (h + gap) + 8,
      label: 'сбросить',
      icon: 'x',
      iconColor: CN.textFaint,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 6,
    });
    reset.setInteractive();
    reset.on('pointerup', () => {
      this.assemblyIds = [];
      this.assemblySlots.forEach((slot) => this.clearAssemblySlot(slot));
      this.refreshSubmit();
    });

    return listY + def.pool.length * (h + gap) + 26 - startY;
  }

  private pickAssemblyTile(id: string): void {
    if (this.submitted || this.assemblyIds.includes(id)) return;
    if (this.assemblyIds.length >= (this.task.assembly?.slots ?? 1)) return;
    this.assemblyIds.push(id);
    const slot = this.assemblySlots[this.assemblyIds.length - 1];
    this.fillAssemblySlot(slot, id);
    this.refreshSubmit();
  }

  private returnAssemblyTile(idx: number): void {
    if (this.submitted || idx >= this.assemblyIds.length) return;
    if (this.assemblyIds.length - 1 !== idx) return; // только последний
    this.assemblyIds.pop();
    this.clearAssemblySlot(this.assemblySlots[idx]);
    this.refreshSubmit();
  }

  private fillAssemblySlot(slot: Phaser.GameObjects.Container | null, id: string): void {
    if (!slot) return;
    const tile = slot.list.find((g) => g.getData?.('tile') === id) as Phaser.GameObjects.Container | undefined;
    if (tile) {
      tile.setVisible(true);
      return;
    }
    const def = this.task.assembly!;
    const b = def.pool.find((x) => x.id === id)!;
    const c = this.add.container(0, 0);
    const bg = rr(this, 0, 0, slot.width - 8, 38, 8, C.panel3, 1, C.accent);
    const label = txt(this, 0, 0, b.label, FS.micro, C.cyanSoft, { fontStyle: '700', wordWrap: { width: slot.width - 20 } }).setOrigin(0.5);
    c.add(bg);
    c.add(label);
    c.setData('tile', id);
    c.setAlpha(0);
    slot.add(c);
    this.tweens.add({ targets: c, alpha: 1, duration: 130, ease: 'Back.easeOut' });
  }

  private clearAssemblySlot(slot: Phaser.GameObjects.Container | null): void {
    if (!slot) return;
    slot.removeAll(true);
  }

  // ---------------------------------------------------------------- cards

  private cardRuleText(): string {
    const rule = this.task.cards.rule;
    return rule.type === 'exact' ? String(rule.count) : `${rule.min}–${rule.max}`;
  }

  private buildCards(): void {
    const labelY = this.layout.answerEndY;
    txt(this, MARGIN, labelY, `КАРТЫ НАВЫКОВ · нужна(о): ${this.cardRuleText()}`, FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);

    const n0 = this.task.cards.available.length;
    const cw = n0 <= 3 ? 150 : Math.floor((SCREEN_W - (n0 - 1) * 8 - 4) / n0);
    const ch = 96;
    const gap = 8;
    const n = this.task.cards.available.length;
    const total = n * cw + (n - 1) * gap;
    const startX = GAME_W / 2 - total / 2 + cw / 2;
    const y = labelY + 16 + ch / 2;

    this.task.cards.available.forEach((card, i) => {
      this.buildCard(card, startX + i * (cw + gap), y, cw, ch);
    });
  }

  private buildCard(card: CardDef, x: number, y: number, w: number, h: number): void {
    const c = this.add.container(x, y);
    const bg = rr(this, 0, 0, w, h, 12, C.panel2, 1, C.borderSoft);
    const icon = createIcon(this, 'card', 18, C.purple);
    icon.setPosition(0, -h / 2 + 19);
    const name = txt(this, 0, -h / 2 + 34, card.name, 10.5, C.textBright, { fontFamily: FONT_DISP, fontStyle: '600', align: 'center', wordWrap: { width: w - 12 } }).setOrigin(0.5, 0);
    const desc = txt(this, 0, h / 2 - 21, card.desc, 8.5, C.textFaint, { align: 'center', wordWrap: { width: w - 16 }, lineSpacing: 1 }).setOrigin(0.5, 0.5);

    const check = this.add.container(0, -h / 2 + 14);
    const checkBg = this.add.circle(0, 0, 9, C.accent, 1);
    const checkI = createIcon(this, 'check', 10, 0x041018);
    check.add(checkBg);
    check.add(checkI);
    check.setVisible(false);

    c.add(bg);
    c.add(icon);
    c.add(name);
    c.add(desc);
    c.add(check);
    this.cardContainers.set(card.id, c);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerup', () => this.toggleCard(card.id, c, bg, check));
  }

  private toggleCard(id: string, c: Phaser.GameObjects.Container, bg: any, check: Phaser.GameObjects.Container): void {
    if (this.submitted) return;
    if (this.selectedCards.has(id)) {
      this.selectedCards.delete(id);
    } else {
      // лимит «1–3» — не более max
      const rule = this.task.cards.rule;
      const max = rule.type === 'exact' ? rule.count : rule.max;
      if (this.selectedCards.size >= max) {
        makeToast(this, `Максимум карт: ${max}`);
        return;
      }
      this.selectedCards.add(id);
    }
    const active = this.selectedCards.has(id);
    bg.setStrokeStyle(active ? 2 : 1, active ? C.purple : C.borderSoft, 1);
    bg.setFillStyle(active ? C.panel3 : C.panel2, 1);
    check.setVisible(active);
    this.tweens.add({ targets: c, scaleX: active ? 1.07 : 1, scaleY: active ? 1.07 : 1, y: active ? c.y - 8 : c.y + 8, duration: 140, ease: 'Back.easeOut' });
    if (this.activeTab === 'terminal' && this.chart) {
      const l = this.layout;
      this.renderDeckChip(MARGIN + 10, l.contentY, SCREEN_W - 20);
    }
    this.refreshSubmit();
  }

  // ---------------------------------------------------------------- submit

  private buildSubmit(): void {
    const y = FIELD_BOTTOM - 46;
    this.submitBtn = makeButton(this, {
      x: GAME_W / 2,
      y,
      w: SCREEN_W,
      h: 44,
      label: 'ГОТОВО',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.base,
      onClick: () => this.onSubmit(),
    });
    this.submitBtn.setData('enabled', false);
    this.submitBtn.setAlpha(0.55);
    this.submitBg = this.submitBtn.list[0];
    this.submitLabel = this.submitBtn.list[1] as Phaser.GameObjects.Text;
  }

  private cardSelectionOk(): boolean {
    const rule = this.task.cards.rule;
    if (rule.type === 'exact') return this.selectedCards.size === rule.count;
    return this.selectedCards.size >= rule.min && this.selectedCards.size <= rule.max;
  }

  private answerReady(): boolean {
    switch (this.task.answerFormat) {
      case 'single':
        return this.selectedOption !== null;
      case 'multi':
        return this.selectedFlags.size > 0;
      case 'sequence':
        return this.sequenceOk();
      case 'number':
        return this.numberValue !== null;
      case 'slider':
        return this.sliderValue !== null;
      case 'area':
        return this.areaFrom !== null && this.areaTo !== null;
      case 'assembly':
        return this.assemblyIds.length >= (this.task.assembly?.slots ?? 1);
    }
    return false;
  }

  private refreshSubmit(): void {
    const ok = this.answerReady() && this.cardSelectionOk();
    this.submitBtn.setData('enabled', ok);
    this.submitBtn.setAlpha(ok ? 1 : 0.55);
    this.submitLabel.setColor(ok ? C.cyanSoft : C.textFaint);
    this.submitBg.setStrokeStyle(1.5, ok ? C.accent : C.borderSoft, 1);
    // пульс «Готово», когда всё готово
    if (ok && !this.submitted) {
      this.tweens.add({ targets: this.submitBtn, scaleX: 1.02, scaleY: 1.02, duration: 90, yoyo: true, repeat: 1 });
    }
  }

  private onSubmit(): void {
    if (this.submitted || !this.answerReady()) return;
    this.submitted = true;
    this.submitBtn.setAlpha(0.4);

    const answer: PlayerAnswer = {
      optionId: this.selectedOption,
      flagIds: [...this.selectedFlags],
      stepOrder: [...this.stepOrder],
      numberValue: this.numberValue,
      sliderValue: this.sliderValue,
      areaRange: this.areaFrom !== null && this.areaTo !== null ? [this.areaFrom, this.areaTo] : null,
      assemblyIds: [...this.assemblyIds],
      cardIds: [...this.selectedCards],
    };
    const { score, answerScore, cardDelta, verdict } = scoreTask(this.task, answer);

    const coins = Math.round(score * 0.9 + this.task.level * 6);
    const xp = Math.round((score / 100) * (40 + this.task.level * 12));
    const mult = score >= 95 ? 1.0 : score >= 80 ? 0.6 : 0.15;
    const energyBack = score >= 95 ? this.task.energyCost : score >= 80 ? Math.ceil(this.task.energyCost / 2) : 0;

    const st = playerStore.getState();
    st.addCoins(coins);
    const { leveled, newLevel } = st.addXp(xp);
    st.returnEnergy(energyBack);
    st.recordTask(this.task.topicId, this.task.topic, this.task.entity, score, this.task.level);
    st.recordEntityResult(this.task.entity.toLowerCase().replace(/[^a-z0-9]+/g, '-'), score);
    if (score >= 80) sfx.correct();
    else sfx.wrong();
    if (leveled) sfx.levelup();

    this.showResult({ score, answerScore, cardDelta, coins, xp, mult, energyBack, verdict, selectedCards: [...this.selectedCards], leveled, newLevel });
  }

  // ---------------------------------------------------------------- result overlay

  /** Правильный ответ по формату (для разбора). */
  private correctAnswerLabel(): string {
    const t = this.task;
    switch (t.answerFormat) {
      case 'single': {
        const good = t.options?.find((o) => (o.weight ?? 0) >= 100);
        return good ? good.label : '—';
      }
      case 'multi': {
        const good = t.flags?.filter((f) => (f.weight ?? 0) >= 100) ?? [];
        return good.length ? good.map((f) => f.label).join(' · ') : '—';
      }
      case 'sequence': {
        const good = t.correctOrder ?? [];
        return good.map((id) => t.steps?.find((st) => st.id === id)?.label ?? id).join(' → ');
      }
      case 'number':
        return `${t.number?.target ?? '—'}${t.number?.unit ?? ''} (допуск ±${t.number?.tolerance ?? 0})`;
      case 'slider':
        return `${t.slider?.target ?? '—'}${t.slider?.unit ?? ''} (допуск ±${t.slider?.tolerance ?? 0})`;
      case 'area':
        return `зона ${t.area?.from ?? 0}–${t.area?.to ?? 0} (порог сдвига ±${t.area?.slack ?? 0})`;
      case 'assembly':
        return (t.assembly?.pool.filter((x) => x.correct).map((x) => x.label) ?? []).join(' · ');
    }
  }

  /** Экран 2.3: пошаговый разбор результата (три критерия + правильный ответ + совет). */
  private openStepReview(r: { answerScore: number; cardDelta: number; verdict: string }): void {
    const overlay = this.add.container(0, 0).setDepth(340);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.9).setInteractive();
    overlay.add(dim);
    dim.on('pointerup', () => { sfx.close(); overlay.destroy(); });
    const pw = SCREEN_W - 16;
    const ph = 500;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.accent);
    overlay.add(panel);
    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
    txt(this, GAME_W / 2, top + 26, 'РАЗБОР ПО ШАГАМ', FS.h, C.textBright, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);

    // вопрос + раскладка вкладок терминала (C240) + источник-виновник (C232)
    txt(this, MARGIN + 22, top + 58, 'ВОПРОС', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 22, top + 82, this.task.question, FS.small, C.textBright, { fontStyle: '600', wordWrap: { width: pw - 44 } }).setOrigin(0, 0);
    txt(this, MARGIN + 22, top + 112, 'РАСКЛАДКА ТЕРМИНАЛА (КАК РЕШАЛ)', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const culpritId: TabId = this.task.tabs.some((t) => t.id === 'news') ? 'news' : this.task.tabs.some((t) => t.id === 'indicator') ? 'indicator' : 'terminal';
    this.task.tabs.forEach((tab, i) => {
      const tx = MARGIN + 26 + i * 52;
      const active = tab.id === culpritId;
      const c = this.add.container(tx, top + 140);
      const bg = rr(this, 0, 0, 44, 34, 8, active ? C.panel3 : C.panel, 0.9, active ? C.red : C.borderSoft);
      const icon = createIcon(this, TAB_ICONS[tab.id]?.icon ?? 'terminal', 16, active ? C.red : CN.textDim);
      c.add(bg);
      c.add(icon);
      overlay.add(c);
    });
    const culprit = this.task.tabs.find((t) => t.id === culpritId);
    txt(this, MARGIN + 26 + this.task.tabs.length * 52 + 10, top + 140, `виновник: ${culprit?.title ?? 'терминал'}`, FS.micro, C.redSoft, { fontStyle: '700' }).setOrigin(0, 0.5);
    // правильный ответ
    txt(this, MARGIN + 22, top + 178, 'ПРАВИЛЬНЫЙ ОТВЕТ', FS.micro, C.greenSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 22, top + 200, this.correctAnswerLabel(), FS.small, C.greenSoft, { fontStyle: '700', wordWrap: { width: pw - 44 } }).setOrigin(0, 0);

    // три критерия
    const your = this.answerScoreLocal();
    const crit: [string, boolean, string][] = [
      ['Объект/данные верные', your.obj, 'что за актив и откуда данные — фундамент оценки'],
      ['Сигнал и контекст', your.ctx, 'событие, таймфрейм, конфликты источников'],
      ['Действие и риск', your.act, 'решение, стоп-зона, лимит'],
    ];
    crit.forEach(([label, ok, tip], i) => {
      const yy = top + 240 + i * 46;
      rr(this, MARGIN + 22, yy, pw - 44, 38, 8, C.panel, 1, ok ? C.green : C.red);
      const ic = createIcon(this, ok ? 'check' : 'x', 14, ok ? C.green : C.red);
      ic.setPosition(MARGIN + 40, yy);
      txt(this, MARGIN + 56, yy, label, FS.small, ok ? C.greenSoft : C.redSoft, { fontStyle: '700' }).setOrigin(0, 0.5);
      txt(this, MARGIN + 56, yy + 12, tip, FS.micro, C.textFaint).setOrigin(0, 0.5);
    });

    // совет
    txt(this, MARGIN + 22, top + 390, 'СОВЕТ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 22, top + 412, `${this.task.explanation} ${r.verdict}`, FS.small, C.textDim, { wordWrap: { width: pw - 44 }, lineSpacing: 3 }).setOrigin(0, 0);

    const close = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 34,
      w: pw / 2,
      h: 40,
      label: 'Закрыть',
      fill: C.panel3,
      stroke: C.border,
      textColor: C.textBright,
      onClick: () => { sfx.close(); overlay.destroy(); },
    });
    overlay.add(close);
  }


  private showResult(
    r: {
      score: number;
      answerScore: number;
      cardDelta: number;
      coins: number;
      xp: number;
      mult: number;
      energyBack: number;
      verdict: string;
      selectedCards: string[];
      leveled: boolean;
      newLevel: number;
    },
    replay = false,
  ): void {
    this.lastResult = r;
    if (!replay) this.buildReviewChip();
    const overlay = this.add.container(0, 0).setDepth(100);
    this.resultLayer = overlay;
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.88).setInteractive();
    overlay.add(dim);

    const pw = SCREEN_W - 12;
    const ph = 560;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.accent);
    overlay.add(panel);
    const header = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10 - ph / 2 + 30, 'РЕЗУЛЬТАТ', FS.h, C.textBright, { fontStyle: '900', letterSpacing: 3 }).setOrigin(0.5);
    overlay.add(header);

    const perfect = r.score >= 95;
    const good = r.score >= 80;
    const scoreColor = perfect ? C.greenSoft : good ? C.amberSoft : C.redSoft;
    const scoreT = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 20, '0', 52, scoreColor, { fontStyle: '900' }).setOrigin(0.5);
    overlay.add(scoreT);
    const scoreSub = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 + 18, `/ 100 · множитель ×${r.mult}`, FS.small, C.textDim).setOrigin(0.5);
    overlay.add(scoreSub);

    // экран 3.1: навигация по результату — последние сессии задания (из журнала)
    const recent = playerStore.getState().journal.filter((j) => j.entity === this.task.entity).slice(0, 3);
    if (recent.length) {
      const chips = makeChip(this, {
        x: GAME_W / 2,
        y: FIELD_BOTTOM / 2 - 52,
        label: `сессии: ${recent.map((j) => j.score).join(' · ')}`,
        icon: 'chart',
        iconColor: C.purple,
        fill: C.panel2,
        stroke: C.borderSoft,
        textColor: C.textDim,
        fontSize: FS.micro,
      });
      overlay.add(chips);
    }

    // C244: полоса скора — 0..100, заполняется вместе со счётчиком
    const sbW = pw - 120;
    const sbX = GAME_W / 2 - sbW / 2;
    const sbY = FIELD_BOTTOM / 2 + 40;
    const sb = this.add.graphics();
    const drawScoreBar = (v: number) => {
      sb.clear();
      sb.fillStyle(C.panel3, 1);
      sb.fillRoundedRect(sbX, sbY, sbW, 8, 4);
      sb.fillStyle(v >= 95 ? C.green : v >= 80 ? C.amber : C.red, 1);
      sb.fillRoundedRect(sbX, sbY, Math.max(6, (sbW * v) / 100), 8, 4);
    };
    drawScoreBar(0);
    overlay.add(sb);
    txt(this, sbX, sbY + 18, '0', FS.micro, C.textFaint).setOrigin(0, 0);
    txt(this, sbX + sbW, sbY + 18, '100', FS.micro, C.textFaint).setOrigin(1, 0);
    this.tweens.addCounter({ from: 0, to: r.score, duration: 900, ease: 'Cubic.easeOut', onUpdate: (tw) => {
      const v = Math.round(tw.getValue() ?? 0);
      scoreT.setText(String(v));
      drawScoreBar(v);
    } });

    // разбор
    const brY = FIELD_BOTTOM / 2 + 58;
    const fmtLabel =
      this.task.answerFormat === 'single'
        ? this.selectedOption?.toUpperCase() ?? '—'
        : this.task.answerFormat === 'multi'
          ? `флагов ${this.selectedFlags.size}`
          : this.task.answerFormat === 'sequence'
            ? this.sequenceLabel()
            : this.task.answerFormat === 'number'
              ? `${this.numberValue ?? '—'}${this.task.number?.unit ?? ''}`
              : this.task.answerFormat === 'slider'
                ? `${this.sliderValue ?? '—'}${this.task.slider?.unit ?? ''}`
                : this.task.answerFormat === 'area'
                  ? this.areaFrom !== null && this.areaTo !== null
                    ? `свечи ${Math.min(this.areaFrom, this.areaTo)}–${Math.max(this.areaFrom, this.areaTo)}`
                    : '—'
                  : `блоков ${this.assemblyIds.length}`;
    const rows: [string, string, string][] = [
      ['Ответ', fmtLabel, `${r.answerScore}/100`],
      ['Карты навыков', `${r.selectedCards.length} шт.`, `${r.cardDelta >= 0 ? '+' : ''}${r.cardDelta}`],
      ['Множитель', r.mult >= 1 ? '≥95 — полный' : r.mult >= 0.5 ? '80–94 — 60%' : '<80 — 30%', `×${r.mult}`],
      ['До порога 95', r.score < 95 ? `ещё ${(95 - r.score).toFixed(0)} баллов` : 'порог взят', r.score >= 95 ? '✓' : `−${(95 - r.score).toFixed(0)}`],
      ['Монеты', '+', `+${r.coins}`],
      ['Опыт', '+', `+${r.xp}`],
      ['Энергия', 'возврат', `+${r.energyBack}`],
    ];
    rows.forEach((row, i) => {
      const y = brY + i * 30;
      txt(this, GAME_W / 2 - pw / 2 + 20, y, row[0], FS.small, C.textDim).setOrigin(0, 0.5);
      txt(this, GAME_W / 2 - pw / 2 + 130, y, row[1], FS.small, C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
      txt(this, GAME_W / 2 + pw / 2 - 20, y, row[2], FS.small, C.cyanSoft, { fontStyle: '800' }).setOrigin(1, 0.5);
    });

    // объяснение (вердикт по ответу + разбор по вкладкам)
    const why = txt(this, GAME_W / 2 - pw / 2 + 20, brY + 5 * 30 + 10, `Разбор: ${this.task.explanation}. ${r.verdict}`, FS.small, C.textDim, {
      wordWrap: { width: pw - 40 },
      lineSpacing: 3,
    }).setOrigin(0, 0);
    overlay.add(why);

    // сущность отступает / дрожит
    const entChip = makeChip(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + ph / 2 - 152,
      label: good ? `${this.task.entity} отступает` : `${this.task.entity} держит позицию`,
      icon: good ? 'check' : 'skull',
      iconColor: good ? C.green : C.red,
      fill: C.panel3,
      stroke: good ? C.green : C.red,
      textColor: good ? C.greenSoft : C.redSoft,
      fontSize: FS.small,
    });
    overlay.add(entChip);
    if (good) {
      this.tweens.add({ targets: entChip, alpha: 0, x: entChip.x + 90, duration: 1100, delay: 700 });
    } else {
      this.tweens.add({ targets: entChip, x: entChip.x + 5, duration: 50, yoyo: true, repeat: 8 });
    }

    const again = makeButton(this, {
      x: GAME_W / 2 - pw / 3,
      y: FIELD_BOTTOM / 2 + ph / 2 - 70,
      w: pw / 3 - 14,
      h: 44,
      label: 'Ещё раз',
      fill: C.panel3,
      stroke: C.border,
      textColor: C.textBright,
      onClick: () => this.scene.restart({ taskId: this.task.id }),
    });
    overlay.add(again);

    const next = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + ph / 2 - 70,
      w: pw / 3 - 14,
      h: 44,
      label: 'Следующее →',
      fill: C.panel3,
      stroke: C.purple,
      textColor: C.violetSoft,
      onClick: () => {
        // смешанный режим (рендер 06): идём по очереди, затем — случайный того же уровня
        if (this.mixedQueue.length && this.mixedIdx >= 0 && this.mixedIdx < this.mixedQueue.length - 1) {
          const nx = this.mixedQueue[this.mixedIdx + 1];
          this.scene.start('TaskScene', { taskId: nx, mixedQueue: this.mixedQueue });
          return;
        }
        const same = MOCK_TASKS.filter((t) => t.level === this.task.level && t.id !== this.task.id);
        const pick = same.length ? same[Math.floor(Math.random() * same.length)] : this.task;
        this.scene.start('TaskScene', { taskId: pick.id });
      },
    });
    overlay.add(next);

    const toArena = makeButton(this, {
      x: GAME_W / 2 + pw / 3,
      y: FIELD_BOTTOM / 2 + ph / 2 - 70,
      w: pw / 3 - 14,
      h: 44,
      label: 'На Арену',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      onClick: () => this.scene.start('ArenaScene'),
    });
    overlay.add(toArena);

    // C238: «Скрыть» — разбор можно перечитать из шапки
    const hide = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + ph / 2 - 22,
      w: pw / 2 - 20,
      h: 36,
      label: 'Скрыть разбор',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.small,
      onClick: () => {
        sfx.close();
        overlay.destroy();
        this.resultLayer = null;
      },
    });
    overlay.add(hide);

    // экран 2.3: пошаговый разбор (правильный ответ + три критерия)
    const steps = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + ph / 2 - 116,
      w: pw / 2 - 20,
      h: 38,
      label: 'Разбор по шагам →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.small,
      onClick: () => this.openStepReview(r),
    });
    overlay.add(steps);

    // Level-up: попап с «конфетти» (док 18 §1.7)
    if (r.leveled && !replay) {
      this.time.delayedCall(1400, () => this.showLevelUp(r.newLevel));
    }
  }

  private showLevelUp(level: number): void {
    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.75).setInteractive();
    overlay.add(dim);

    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 - 20, 320, 200, R.xl, C.panel2, 1, C.gold);
    overlay.add(panel);
    const lvl = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 70, `УРОВЕНЬ ${level}`, FS.big, C.amberSoft, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    overlay.add(lvl);
    const sub = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 36, 'Мастерство растёт — серии и награды ждут', FS.small, C.textDim).setOrigin(0.5);
    overlay.add(sub);

    // конфетти: спарклы летят вверх и падают
    if (!this.textures.exists('spark')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture('spark', 8, 8);
      g.destroy();
    }
    this.add.particles(GAME_W / 2, FIELD_BOTTOM / 2 - 110, 'spark', {
      speedX: { min: -140, max: 140 },
      speedY: { min: -260, max: -80 },
      gravityY: 380,
      scale: { start: 1.1, end: 0.1 },
      rotate: { min: 0, max: 360 },
      lifespan: 1300,
      quantity: 24,
      tint: [C.gold, C.accent, C.green, C.purple],
      emitting: false,
    })
      .setDepth(301)
      .explode(48);

    this.time.delayedCall(1700, () => {
      this.tweens.add({ targets: overlay, alpha: 0, duration: 250, onComplete: () => overlay.destroy() });
    });
  }

  // ---------------------------------------------------------------- exit confirm

  private showExitConfirm(): void {
    if (this.resultLayer) return;
    const overlay = this.add.container(0, 0).setDepth(200);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.85).setInteractive();
    overlay.add(dim);
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, SCREEN_W - 40, 220, R.xl, C.panel2, 1, C.amber);
    overlay.add(panel);
    txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 60, 'Выйти из задания?', FS.h, C.textBright, { fontStyle: '800' }).setOrigin(0.5);
    txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 28, `Энергия ${this.task.energyCost} уже списана.\nВернуться — новый вызов.`, FS.small, C.textDim, { align: 'center' }).setOrigin(0.5);

    const yes = makeButton(this, {
      x: GAME_W / 2 - 90,
      y: FIELD_BOTTOM / 2 + 46,
      w: 160,
      h: 44,
      label: 'Выйти',
      fill: C.panel3,
      stroke: C.red,
      textColor: C.redSoft,
      onClick: () => this.scene.start('ArenaScene'),
    });
    const no = makeButton(this, {
      x: GAME_W / 2 + 90,
      y: FIELD_BOTTOM / 2 + 46,
      w: 160,
      h: 44,
      label: 'Остаться',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      onClick: () => {
        overlay.destroy();
        this.resultLayer = null;
      },
    });
    overlay.add(yes);
    overlay.add(no);
  }
}
