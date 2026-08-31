import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R, FONT_DISP, FONT_MONO } from '../core/tokens';
import { MOCK_TASKS } from '../data/mockTasks';
import { liveEntities, TIER_COLOR } from '../data/entities';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

/** Арена: выбор испытания — рекомендованное + лестница L1–L5. */
export default class ArenaScene extends BaseScene {
  constructor() {
    super({ key: 'ArenaScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('arena');

    const y0 = FIELD_TOP + 10;
    txt(this, MARGIN, y0 + 2, 'ARENA · 13 МЕХАНИК', 9.5, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN, y0 + 20, 'АРЕНА', 24, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 3 }).setOrigin(0, 0);
    txt(this, MARGIN + 118, y0 + 24, 'испытания · враги-сущности', 10.5, C.textDim).setOrigin(0, 0.5);

    // верхний ярус: турниры (док 18 §5.1)
    const tChip = makeChip(this, { x: 0, y: 0, label: 'ТУРНИРЫ', icon: 'arena', iconColor: C.purple, fill: C.panel2, stroke: C.borderSoft, textColor: C.violetSoft, fontSize: FS.small });
    tChip.setPosition(GAME_W - MARGIN - Number(tChip.getData('w')) / 2, y0 + 12);
    tChip.setInteractive(new Phaser.Geom.Rectangle(-tChip.getData('w') / 2, -tChip.getData('h') / 2, tChip.getData('w'), tChip.getData('h')), Phaser.Geom.Rectangle.Contains);
    tChip.on('pointerup', () => this.scene.start('TournamentScene'));

    // ─── рекомендованное испытание — широкая «полоса» с кнопкой справа
    const recY = y0 + 56;
    const recH = 86;
    rr(this, GAME_W / 2, recY + recH / 2, SCREEN_W, recH, 2, 0x141218, 0.96, C.purple);
    const rail = this.add.graphics();
    rail.fillStyle(C.purple, 0.95);
    rail.fillRect(MARGIN, recY + 8, 3, recH - 16);
    void rail;
    const rIcon = createIcon(this, 'target', 26, C.violet);
    rIcon.setPosition(MARGIN + 26, recY + 24);
    txt(this, MARGIN + 48, recY + 14, 'РЕКОМЕНДОВАННОЕ ИСПЫТАНИЕ', 9.5, '#c9a6ff', { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1.5 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 48, recY + 34, 'Пробой и ложный пробой · L1 · vs Fake Breakout Phantom', 12, C.textBright, { fontStyle: '600', fontFamily: FONT_DISP, wordWrap: { width: 250 }, lineSpacing: 1 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 48, recY + 56, 'энергия 3 · 1 источник · карта «выбрать 1»', 9.5, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
    const recBtn = makeButton(this, {
      x: GAME_W - MARGIN - 86,
      y: recY + recH / 2,
      w: 156,
      h: 40,
      label: 'НАЧАТЬ →',
      variant: 'primary',
      fontSize: 12,
      onClick: () => this.tryStart('task-l1-fake-breakout', 3),
    });
    void recBtn;

    // ─── случайный кейс + смешанный режим — компактные тикеты
    const mkRow = (yy: number, title: string, sub: string, btnLabel: string, color: number, onClick: () => void): void => {
      rr(this, GAME_W / 2, yy + 38, SCREEN_W, 48, 2, C.panel2, 0.95, 0x2a2e33);
      const ic = createIcon(this, title.includes('СЛУЧАЙ') ? 'dice' : 'target', 16, color);
      ic.setPosition(MARGIN + 20, yy + 24);
      txt(this, MARGIN + 40, yy + 12, title, 11.5, color === C.gold ? '#f4c96e' : '#c9ff5e', { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1 }).setOrigin(0, 0.5);
      txt(this, MARGIN + 40, yy + 32, sub, 9.5, C.textDim, { wordWrap: { width: 300 } }).setOrigin(0, 0.5);
      const b = makeButton(this, {
        x: 0,
        y: yy + 24,
        w: 108,
        h: 32,
        label: btnLabel,
        variant: 'ghost',
        fontSize: 10.5,
        onClick,
      });
      b.x = GAME_W - MARGIN - 60;
      void b;
      void ic;
    };
    mkRow(recY + recH + 10, 'СЛУЧАЙНОЕ ЗАДАНИЕ', 'уровень, сущность и формат — наугад', 'КРУТИТЬ', C.accent, () => {
      const pick = MOCK_TASKS[Math.floor(Math.random() * MOCK_TASKS.length)];
      this.tryStart(pick.id, pick.energyCost);
    });
    mkRow(recY + recH + 66, 'СМЕШАННЫЙ РЕЖИМ · 3 КЕЙСА', 'темы и уровни вперемешку — как в реальной смене', 'СТАРТ', C.gold, () => {
      const picks = [...MOCK_TASKS].sort(() => Math.random() - 0.5).slice(0, 3);
      playerStore.getState().setDeck([]);
      this.scene.start('TaskScene', { taskId: picks[0].id, mixedQueue: picks.map((t) => t.id) });
    });
    // сущности: ряд тиров
    // рендер 06: сущности с тирами и сериями — лента 6 штук из Бестиария
    const entY = recY + recH + 128;
    txt(this, MARGIN, entY, 'СУЩНОСТИ — ТИРЫ И СЕРИИ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const live = liveEntities();
    const row6 = live.slice(0, 6);
    const ew = (SCREEN_W - 10) / 6;
    row6.forEach((en, i) => {
      const x = MARGIN + 5 + i * ew + ew / 2;
      const y = entY + 44;
      const color = TIER_COLOR[en.tier] ?? C.borderSoft;
      const bg = rr(this, x, y, ew - 6, 64, 10, en.tamed ? C.panel3 : C.panel, 0.92, en.tamed ? C.green : color);
      void bg;
      const ic = createIcon(this, en.tamed ? 'check' : 'skull', 16, en.tamed ? C.green : color);
      ic.setPosition(x, y - 18);
      txt(this, x, y + 2, `T${en.tier} · ${en.series}/5`, FS.micro, en.tamed ? C.greenSoft : C.textBright, { fontStyle: '700' }).setOrigin(0.5);
      txt(this, x, y + 20, en.domain, FS.micro, C.textFaint).setOrigin(0.5);
      const zone = this.add.zone(x, y, ew - 6, 64).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.scene.start('BestiaryScene'));
    });

    const listY = recY + 260;
    txt(this, MARGIN, listY + 16, 'ЛЕСТНИЦА СЛОЖНОСТИ — ОДИН БРАУЗЕР, ПЯТЬ УРОВНЕЙ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0);

    MOCK_TASKS.forEach((task, i) => {
      const yy = listY + 46 + i * 74;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 64, R.md, C.panel, 1, C.borderSoft);

      makeChip(this, { x: MARGIN + 26, y: yy, label: `L${task.level}`, fill: i === 0 ? C.panel3 : C.panel3, stroke: i === 0 ? C.accent : C.border, textColor: i === 0 ? C.cyanSoft : C.textBright, fontSize: FS.base, paddingX: 10 });
      txt(this, MARGIN + 62, yy - 12, `${task.topic} · ${task.symbol}`, FS.small, C.textBright, { fontStyle: '700' }).setOrigin(0, 0.5);
      const tag = `${task.tabs.length} ист. · карт: ${task.cards.rule.type === 'exact' ? task.cards.rule.count : `1–${task.cards.rule.max}`} · энергия ${task.energyCost}`;
      txt(this, MARGIN + 62, yy + 12, tag, FS.micro, C.textDim).setOrigin(0, 0.5);

      const go = createIcon(this, 'arrow-up', 18, C.accent);
      go.setPosition(MARGIN + SCREEN_W - 26, yy);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => this.tweens.add({ targets: bg, scaleX: 1.015, duration: 90 }));
      bg.on('pointerout', () => this.tweens.add({ targets: bg, scaleX: 1, duration: 90 }));
      bg.on('pointerup', () => this.tryStart(task.id, task.energyCost));
    });

    const foot = txt(
      this,
      GAME_W / 2,
      listY + 46 + MOCK_TASKS.length * 74 + 6,
      'Сложность растёт объёмом данных и числом решений — таймеров нет (док 21 §6).',
      FS.micro,
      C.textFaint,
      { align: 'center' },
    ).setOrigin(0.5, 0);

    this.time.delayedCall(300, () => makeToast(this, 'Любой уровень — тот же браузер. Растёт контент.'));
    void foot;
  }

  /** Гейт энергии (после деки): без энергии — экран «нет энергии» (B138). */
  private enterTask(taskId: string, cost: number): void {
    const st = playerStore.getState();
    if (st.energy >= cost) {
      this.scene.start('TaskScene', { taskId });
      return;
    }
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.86).setInteractive();
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, SCREEN_W - 24, 320, R.xl, C.panel2, 1, C.amber);
    txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 110, 'ЭНЕРГИЯ ВЫШЛА', FS.h, C.amberSoft, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    const sub = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 62, `Нужно ${cost} ⚡ · сейчас ${st.energy}/${st.energyMax}`, FS.small, C.textDim).setOrigin(0.5);
    const regen = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 28, '', FS.small, C.amberSoft, { fontStyle: '600' }).setOrigin(0.5);
    const fmt = (ms: number): string => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    const tick = () => {
      playerStore.getState().regenEnergy();
      const e = playerStore.getState();
      if (e.energy >= cost) {
        this.time.addEvent({ delay: 300, callback: () => this.scene.restart() });
        return;
      }
      regen.setText(e.energy >= e.energyMax ? `полный бак · реген +1 ${fmt(Math.max(0, e.energyRegenAt - Date.now()))}` : `+1 через ${fmt(Math.max(0, e.energyRegenAt - Date.now()))}`);
    };
    tick();
    this.time.addEvent({ delay: 1000, loop: true, callback: tick });
    const boost = makeButton(this, {
      x: GAME_W / 2 - 80,
      y: FIELD_BOTTOM / 2 + 70,
      w: 150,
      h: 44,
      label: 'Буст в Shop',
      fill: C.panel3,
      stroke: C.amber,
      textColor: C.amberSoft,
      onClick: () => this.scene.start('BazaarScene'),
    });
    const back = makeButton(this, {
      x: GAME_W / 2 + 80,
      y: FIELD_BOTTOM / 2 + 70,
      w: 150,
      h: 44,
      label: 'Вернуться',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      onClick: () => this.scene.restart(),
    });
    void dim; void panel; void sub; void boost; void back;
  }

  /** A50: сборка набора карт до задания (оверлей). Дека = до 3 карт из открытых. */
  private openDeckPanel(taskId: string, cost: number): void {
    const task = MOCK_TASKS.find((t) => t.id === taskId);
    if (!task) return;
    const st = playerStore.getState();
    const rule = task.cards.rule;
    const max = rule.type === 'exact' ? rule.count : rule.max;
    const need = `${rule.type === 'exact' ? rule.count : `${rule.min}–${rule.max}`}`;
    const chosen = new Set<string>(st.deck.filter((id) => task.cards.available.some((c) => c.id === id)));

    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.9).setInteractive();
    overlay.add(dim);
    const pw = SCREEN_W - 16;
    const ph = 440;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.purple);
    overlay.add(panel);
    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
    txt(this, MARGIN + 22, top + 28, 'СОБЕРИ ДЕКУ ПЕРЕД ЗАДАНИЕМ', FS.micro, C.violetSoft, { fontStyle: '800', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 22, top + 54, `${task.topic} · L${task.level} · карт: ${need}`, FS.small, C.textBright, { fontStyle: '700' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 22, top + 78, 'Навык, который ты планируешь применить. Задание можно начать и без деки.', FS.micro, C.textDim).setOrigin(0, 0.5);
    const close = this.add.container(MARGIN + pw - 26, top + 24);
    const closeBg = rr(this, 0, 0, 24, 24, 8, C.panel3, 1, C.border);
    const closeI = createIcon(this, 'x', 12, CN.textDim);
    close.add(closeBg); close.add(closeI);
    closeBg.setInteractive({ useHandCursor: true });
    closeBg.on('pointerup', () => overlay.destroy());

    const cnt = txt(this, MARGIN + pw - 60, top + 28, `выбрано ${chosen.size}/${max}`, FS.micro, C.textDim).setOrigin(1, 0.5);
    const rows = task.cards.available.slice(0, 6);
    rows.forEach((card, i) => {
      const yy = top + 116 + i * 40;
      const on = chosen.has(card.id);
      const row = rr(this, GAME_W / 2, yy, pw - 48, 34, 8, on ? C.panel3 : C.panel, 1, on ? C.purple : C.borderSoft);
      const ic = createIcon(this, on ? 'check' : 'card', 14, on ? C.green : CN.textDim);
      ic.setPosition(MARGIN + 34, yy);
      txt(this, MARGIN + 52, yy, card.name, FS.small, on ? C.greenSoft : C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
      row.setInteractive({ useHandCursor: true });
      row.on('pointerup', () => {
        if (chosen.has(card.id)) chosen.delete(card.id);
        else if (chosen.size < max) chosen.add(card.id);
        else return makeToast(this, `Максимум карт: ${max}`);
        row.setStrokeStyle(on ? 1 : 2, on ? C.borderSoft : C.purple, 1);
        row.setFillStyle(on ? C.panel : C.panel3, 1);
        cnt.setText(`выбрано ${chosen.size}/${max}`);
      });
    });

    const go = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 44,
      w: pw - 60,
      h: 42,
      label: chosen.size ? `Начать с декой (${chosen.size}) →` : 'Начать без деки →',
      fill: C.panel3,
      stroke: chosen.size ? C.purple : C.border,
      textColor: chosen.size ? C.violetSoft : C.textDim,
      fontSize: FS.small,
      onClick: () => {
        st.setDeck([...chosen]);
        overlay.destroy();
        this.enterTask(taskId, cost);
      },
    });
    overlay.add(go);
  }

  /** Впуск на задание: сначала сборка деки карт (A50), затем гейт энергии. */
  private tryStart(taskId: string, cost: number): void {
    const st = playerStore.getState();
    if (st.energy >= cost) {
      this.openDeckPanel(taskId, cost);
      return;
    }
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.86).setInteractive();
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, SCREEN_W - 24, 320, R.xl, C.panel2, 1, C.amber);
    txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 110, 'ЭНЕРГИЯ ВЫШЛА', FS.h, C.amberSoft, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    const sub = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 62, `Нужно ${cost} ⚡ · сейчас ${st.energy}/${st.energyMax}`, FS.small, C.textDim).setOrigin(0.5);
    const regen = txt(this, GAME_W / 2, FIELD_BOTTOM / 2 - 28, '', FS.small, C.amberSoft, { fontStyle: '600' }).setOrigin(0.5);
    const fmt = (ms: number): string => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    const tick = () => {
      playerStore.getState().regenEnergy();
      const e = playerStore.getState();
      if (e.energy >= cost) {
        this.time.addEvent({ delay: 300, callback: () => this.scene.restart() });
        return;
      }
      regen.setText(e.energy >= e.energyMax ? `полный бак · реген +1 ${fmt(Math.max(0, e.energyRegenAt - Date.now()))}` : `+1 через ${fmt(Math.max(0, e.energyRegenAt - Date.now()))}`);
    };
    tick();
    this.time.addEvent({ delay: 1000, loop: true, callback: tick });
    const boost = makeButton(this, {
      x: GAME_W / 2 - 80,
      y: FIELD_BOTTOM / 2 + 70,
      w: 150,
      h: 44,
      label: 'Буст в Shop',
      fill: C.panel3,
      stroke: C.amber,
      textColor: C.amberSoft,
      onClick: () => this.scene.start('BazaarScene'),
    });
    const back = makeButton(this, {
      x: GAME_W / 2 + 80,
      y: FIELD_BOTTOM / 2 + 70,
      w: 150,
      h: 44,
      label: 'Вернуться',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textBright,
      onClick: () => { dim.destroy(); panel.destroy(); sub.destroy(); regen.destroy(); boost.destroy(); back.destroy(); },
    });
    void panel;
  }
}
