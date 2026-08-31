import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R } from '../core/tokens';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

const REPEATS = [
  { t: '1 день', topic: 'Пробой и ложный пробой', id: '2.3', tone: 'ok' as const },
  { t: '7 дней', topic: 'Индикаторы: RSI и фандинг', id: '3.1', tone: 'warn' as const },
  { t: '30 дней', topic: 'Риск-менеджмент', id: '4.1', tone: 'ok' as const },
];

const EVENTS = [
  { name: 'Праздник Дураков', day: 'Сб · атмосфера: город зазывает покупать на топе', tag: 'атмосфера' },
  { name: 'Турнир выходного дня', day: 'Сб–Вс · смена на 8 · взнос 300', tag: 'турнир' },
  { name: 'Большой ежемесячный', day: 'последняя Пт месяца · пул 85%', tag: 'турнир' },
];

/** Plaza: доска событий, ежедневное задание, серия дней, календарь повторений (док 18 §7). */
export default class PlazaScene extends BaseScene {
  constructor() {
    super({ key: 'PlazaScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('town');

    const y0 = FIELD_TOP + 14;
    const back = this.add.container(MARGIN + 14, y0 + 14);
    back.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const backBg = rr(this, 0, 0, 28, 28, 8, C.panel2, 1, C.border);
    const backI = createIcon(this, 'x', 14, CN.textDim);
    back.add(backBg);
    back.add(backI);
    back.on('pointerup', () => this.scene.start('TownScene'));

    txt(this, MARGIN + 40, y0 + 4, 'PLAZA', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);
    txt(this, MARGIN + 40, y0 + 30, 'доска событий · афиша дня · повторения 1/7/30', FS.micro, C.textDim).setOrigin(0, 0);

    // серия дней — «огонь ×N» (док 17 §2)
    const st = playerStore.getState();
    const streak = makeChip(this, {
      x: GAME_W - MARGIN,
      y: y0 + 14,
      label: `серия ×${st.streak}`,
      icon: 'fire',
      iconColor: C.amber,
      fill: C.panel2,
      stroke: C.amber,
      textColor: C.amberSoft,
      fontSize: FS.small,
    });
    void streak;

    // ---- афиша дня (атмосфера, без бонусов — док 15 §0)
    const cy = y0 + 74;
    const moodBg = rr(this, GAME_W / 2, cy, SCREEN_W, 66, R.lg, C.panel2, 0.95, C.amber);
    const moodIcon = createIcon(this, 'bolt', 24, C.amber);
    moodIcon.setPosition(MARGIN + 30, cy - 14);
    txt(this, MARGIN + 56, cy - 22, 'АФИША ДНЯ · индекс страха 34', FS.micro, C.amberSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 56, cy + 2, 'Рынок осторожен: в подворотнях чаще советы паникующих — повод проверить себя.', FS.small, C.textDim, { wordWrap: { width: SCREEN_W - 80 } }).setOrigin(0, 0.5);
    void moodBg;

    // ---- ежедневное задание (тема — самая «ржавеющая»: мок 3.1)
    const dY = cy + 54;
    const dBg = rr(this, GAME_W / 2, dY, SCREEN_W, 132, R.lg, C.panel2, 1, C.accent);
    dBg.setAlpha(0.96);
    const dIcon = createIcon(this, 'gift', 30, C.accent);
    dIcon.setPosition(MARGIN + 38, dY - 36);
    txt(this, MARGIN + 66, dY - 46, 'ЕЖЕДНЕВНОЕ ЗАДАНИЕ', FS.micro, C.cyanSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 66, dY - 20, 'Индикаторы: RSI и фандинг · L3', FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 66, dY + 4, 'Тема «ржавеет» — скорее востребуй повторение. Награда: 100 монет, при ≥95 — 200.', FS.small, C.textDim, { wordWrap: { width: SCREEN_W - 90 } }).setOrigin(0, 0.5);

    const dailyBtn = makeButton(this, {
      x: MARGIN + 70,
      y: dY + 40,
      w: SCREEN_W - 140,
      h: 38,
      label: 'Выполнить задание →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.small,
      onClick: () => this.scene.start('TaskScene', { taskId: 'task-l3-indicator-cult' }),
    });
    void dailyBtn;
    void dBg;

    // ---- календарь повторений (1/7/30)
    const rY = dY + 110;
    txt(this, MARGIN, rY, 'ЧТО СЕГОДНЯ РЖАВЕЕТ · ПОВТОРЕНИЯ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    REPEATS.forEach((r, i) => {
      const yy = rY + 30 + i * 44;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 38, 8, C.panel, 1, C.borderSoft);
      const chip = makeChip(this, { x: MARGIN + 26, y: yy, label: r.t, icon: 'target', iconColor: r.tone === 'warn' ? C.amber : C.green, fill: C.panel2, stroke: C.border, textColor: r.tone === 'warn' ? C.amberSoft : C.greenSoft, fontSize: FS.micro, paddingX: 6 });
      txt(this, MARGIN + 88, yy, r.topic, FS.small, C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
      const go = createIcon(this, 'arrow-up', 14, C.accent);
      go.setPosition(MARGIN + SCREEN_W - 20, yy);
      void bg;
      void chip;
      void go;
    });

    // ---- события LiveOps
    const eY = rY + 30 + REPEATS.length * 44 + 14;
    txt(this, MARGIN, eY, 'КАЛЕНДАРЬ СОБЫТИЙ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    EVENTS.forEach((ev, i) => {
      const yy = eY + 28 + i * 50;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 42, 10, C.panel2, 0.9, C.borderSoft);
      const tag = makeChip(this, { x: MARGIN + 34, y: yy, label: ev.tag, icon: ev.tag === 'турнир' ? 'arena' : 'star', iconColor: C.purple, fill: C.panel3, stroke: C.border, textColor: C.violetSoft, fontSize: FS.micro, paddingX: 6 });
      txt(this, MARGIN + 96, yy - 8, ev.name, FS.small, C.textBright, { fontStyle: '700' }).setOrigin(0, 0.5);
      txt(this, MARGIN + 96, yy + 10, ev.day, FS.micro, C.textDim).setOrigin(0, 0.5);
      void bg;
      void tag;
    });

    const note = txt(this, GAME_W / 2, Math.min(FIELD_BOTTOM - 30, eY + 28 + EVENTS.length * 50 + 6), 'События меняют атмосферу и подбор тем — но не размер наград (док 20, принцип).', FS.micro, C.textFaint, { align: 'center' }).setOrigin(0.5, 0);
    void note;

    this.time.delayedCall(300, () => makeToast(this, 'Ежедневное задание — из генератора: бесконечная вариативность'));
  }
}
