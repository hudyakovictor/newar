import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FONT_DISP, FONT_MONO, FS } from '../core/tokens';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { stamp } from '../ui/Grunge';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

const CALENDAR = [
  { name: 'Турнир выходного дня', when: 'Сб–Вс · смена на 8 · взнос 300', color: C.accent },
  { name: 'Большой ежемесячный', when: 'последняя Пт месяца · пул 85%', color: C.purple },
  { name: 'Чемпионский · неделя 10', when: 'финал сезона · вход за $SIG', color: C.gold },
];

const HISTORY = [
  { place: 2, reward: 408, when: '3 дня назад' },
  { place: 1, reward: 714, when: '2 недели назад' },
  { place: 5, reward: 102, when: 'месяц назад' },
];

const QUEUE = ['trader_rio (вы)', 'night_shift', 'whale_bait', 'retest_ghost', 'fomo_nope', '—', '—', '—'];

/** Зал турниров: очередь смены + календарь + история (док 18 §5.1). Без игровых столов — только «сменный лист». */
export default class TournamentScene extends BaseScene {
  constructor() {
    super({ key: 'TournamentScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('arena');

    const y0 = FIELD_TOP + 12;
    const back = this.add.container(MARGIN + 14, y0 + 14);
    back.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const backBg = rr(this, 0, 0, 28, 28, 4, C.panel2, 1, C.border);
    const backI = createIcon(this, 'x', 14, CN.textDim);
    back.add(backBg);
    back.add(backI);
    back.on('pointerup', () => this.scene.start('ArenaScene'));

    txt(this, MARGIN + 40, y0 + 1, 'ARENA HALL · LIME SHIFT', 9.5, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 40, y0 + 17, 'ТУРНИРЫ', FS.h, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0);
    const sig = makeChip(this, { x: 0, y: 0, label: '$SIG 1 240', icon: 'sig', iconColor: C.purple, fill: C.panel2, stroke: C.borderSoft, textColor: C.violetSoft, fontSize: FS.small });
    sig.setPosition(GAME_W - MARGIN - Number(sig.getData('w')) / 2, y0 + 12);

    // ─── «СМЕННЫЙ ЛИСТ»: очередь sit-and-go — список, не стол
    const sY = y0 + 52;
    const boxH = 236;
    rr(this, GAME_W / 2, sY + boxH / 2, SCREEN_W, boxH, 2, C.panel2, 1, C.accentDeep);
    const head = this.add.graphics();
    head.fillStyle(0x141712, 1);
    head.fillRect(MARGIN, sY, SCREEN_W, 30);
    head.lineStyle(1, C.accentDeep, 0.9);
    head.lineBetween(MARGIN, sY + 30, MARGIN + SCREEN_W, sY + 30);
    void head;
    txt(this, MARGIN + 10, sY + 15, 'SIT-AND-GO · СМЕНА НА 8 — ОДНО ЗАДАНИЕ НА ВСЕХ', 9.5, '#8fbf4a', { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1.2 }).setOrigin(0, 0.5);
    const cnt = txt(this, MARGIN + SCREEN_W - 10, sY + 15, '6/8', 11, C.textBright, { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(1, 0.5);
    void cnt;

    const rosterTop = sY + 38;
    const colW = (SCREEN_W - 20) / 2;
    QUEUE.forEach((nick, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = MARGIN + 10 + col * colW;
      const y = rosterTop + row * 30 + 10;
      const taken = nick !== '—';
      const me = nick.includes('вы');
      const dot = this.add.graphics();
      dot.fillStyle(me ? C.accent : taken ? C.green : 0x2a2e33, 1);
      dot.fillCircle(x + 6, y, me ? 4.5 : 3.5);
      void dot;
      const name = txt(this, x + 18, y, taken ? nick : 'свободно', 11, me ? '#c9ff5e' : taken ? C.textBright : C.textFaint, { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
      void name;
      if (me) {
        const tag = makeChip(this, { x: 0, y: 0, label: 'ВЫ', fill: 0x1c2311, stroke: C.accent, textColor: '#c9ff5e', fontSize: 8, paddingX: 5 });
        tag.setPosition(x + colW - 30, y);
        this.add.existing(tag);
      }
      const ln = this.add.graphics();
      if (row < 3) {
        ln.lineStyle(1, 0x22262b, 1);
        ln.lineBetween(x, y + 15, x + colW - 8, y + 15);
      }
      void ln;
    });

    const chips = [
      { label: 'взнос 300', icon: 'coin' as const, color: C.gold, text: C.amberSoft },
      { label: 'пул 85%', icon: 'star' as const, color: C.purple, text: C.violetSoft },
      { label: 'раунд 5 мин', icon: 'target' as const, color: C.accent, text: '#c9ff5e' },
    ];
    chips.forEach((c, i) => {
      const chip = makeChip(this, { x: 0, y: sY + 170, label: c.label, icon: c.icon, iconColor: c.color, fill: C.panel3, stroke: C.borderSoft, textColor: c.text, fontSize: FS.micro, paddingX: 7 });
      const w = Number(chip.getData('w'));
      chip.setPosition(MARGIN + 10 + w / 2 + i * (w + 8), sY + 170);
      void chip;
    });
    const stmp = stamp(this, MARGIN + SCREEN_W - 58, sY + 168, 'ИДЁТ СБОР', { color: C.amber, size: 9.5, angle: -6 });
    this.add.existing(stmp);

    const enter = makeButton(this, {
      x: MARGIN + 10 + 84,
      y: sY + 208,
      w: 168,
      h: 36,
      label: 'ВОЙТИ В ОЧЕРЕДЬ',
      variant: 'primary',
      fontSize: 11,
      onClick: () => this.enterQueue(),
    });
    this.add.existing(enter);
    const watch = makeButton(this, {
      x: MARGIN + 10 + 168 + 16 + 54,
      y: sY + 208,
      w: 110,
      h: 36,
      label: 'СМОТРЕТЬ',
      variant: 'ghost',
      fontSize: 11,
      onClick: () => makeToast(this, 'Зрительский режим: тот же seed, без ставок'),
    });
    this.add.existing(watch);

    // ─── календарь
    const cY = sY + boxH + 26;
    txt(this, MARGIN, cY, 'КАЛЕНДАРЬ · запись сохраняется', 10, C.textDim, { fontFamily: FONT_DISP, letterSpacing: 1.5, fontStyle: '600' }).setOrigin(0, 0.5);
    CALENDAR.forEach((ev, i) => {
      const yy = cY + 36 + i * 52;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 44, 2, C.panel, 1, C.borderSoft);
      const ic = createIcon(this, 'star', 18, ev.color);
      ic.setPosition(MARGIN + 24, yy);
      txt(this, MARGIN + 46, yy - 8, ev.name, 12.5, C.textBright, { fontFamily: FONT_DISP, fontStyle: '600' }).setOrigin(0, 0.5);
      txt(this, MARGIN + 46, yy + 10, ev.when, 9.5, C.textDim, { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
      const regged = playerStore.getState().tourneyRegs.includes(ev.name);
      if (regged) {
        const st2 = stamp(this, MARGIN + SCREEN_W - 46, yy - 2, 'ЗАПИСАН', { color: C.green, size: 8.5, angle: -5 });
        this.add.existing(st2);
      }
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.openCalendarDetail(ev));
      void ic;
    });

    // ─── история
    const hY = cY + 36 + CALENDAR.length * 52 + 16;
    txt(this, MARGIN, hY, 'ИСТОРИЯ ВЫСТУПЛЕНИЙ', 10, C.textDim, { fontFamily: FONT_DISP, letterSpacing: 1.5, fontStyle: '600' }).setOrigin(0, 0.5);
    HISTORY.forEach((h, i) => {
      const yy = hY + 22 + i * 34;
      const color = h.place === 1 ? C.gold : h.place === 2 ? C.accent : CN.textDim;
      const chip = makeChip(this, { x: MARGIN + 24, y: yy, label: `#${h.place}`, icon: h.place === 1 ? 'star' : 'check', iconColor: color, fill: C.panel3, stroke: 0x2a2e33, textColor: C.textBright, fontSize: FS.micro });
      txt(this, MARGIN + 68, yy, `+${h.reward} монет`, 11, C.textBright, { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
      txt(this, MARGIN + SCREEN_W - 12, yy, h.when, 9.5, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(1, 0.5);
      void chip;
    });

    txt(this, GAME_W / 2, Math.min(FIELD_BOTTOM - 20, hY + 22 + HISTORY.length * 34 + 16), 'Один seed на всех · анти-чит — сервер (док 09 §8)', FS.micro, C.textFaint).setOrigin(0.5, 0);
  }

  /** Экран 8.1: деталь события + запись (персист в сторе). */
  private openCalendarDetail(ev: (typeof CALENDAR)[number]): void {
    const st = playerStore.getState();
    const regged = st.tourneyRegs.includes(ev.name);
    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.85).setInteractive();
    overlay.add(dim);
    dim.on('pointerup', () => overlay.destroy());
    const pw = SCREEN_W - 24;
    const ph = 350;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, 2, 0x101214, 1, ev.color);
    overlay.add(panel);
    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;

    txt(overlay.scene, GAME_W / 2, top + 26, ev.name, FS.base, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1 }).setOrigin(0.5);
    const rows: [string, string][] = [
      ['формат', ev.when],
      ['взнос', '300 монет'],
      ['пул', '85% от взносов · выплаты топ-3'],
      ['задание', 'одно на всех · один seed'],
      ['анти-чит', 'серверная сверка ответа'],
    ];
    rows.forEach(([k, v], i) => {
      const yy = top + 68 + i * 36;
      txt(overlay.scene, GAME_W / 2 - pw / 2 + 20, yy, k.toUpperCase(), 9.5, C.textFaint, { fontFamily: FONT_DISP, letterSpacing: 1 }).setOrigin(0, 0.5);
      txt(overlay.scene, GAME_W / 2 - pw / 2 + 20, yy + 16, v, 11.5, C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
      const ln = this.add.graphics();
      ln.lineStyle(1, 0x22262b, 1);
      ln.lineBetween(GAME_W / 2 - pw / 2 + 20, yy + 30, GAME_W / 2 + pw / 2 - 20, yy + 30);
      overlay.add(ln);
    });

    const regBtn = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 56,
      w: pw - 48,
      h: 42,
      label: regged ? '✓ ВЫ ЗАПИСАНЫ — ОТМЕНИТЬ?' : 'ЗАПИСАТЬСЯ · 300 МОНЕТ',
      variant: regged ? 'ghost' : 'primary',
      fontSize: FS.small,
      onClick: () => {
        const cur = playerStore.getState();
        const wasRegged = cur.tourneyRegs.includes(ev.name);
        if (!cur.tourneyRegs.includes(ev.name) && cur.coins < 300) {
          makeToast(this, 'Не хватает 300 монет — задания на Арене');
          return;
        }
        cur.toggleTourneyReg(ev.name);
        if (!wasRegged) cur.addCoins(-300, `турнир: ${ev.name}`);
        else makeToast(this, 'Запись снята — взнос вернём к старту');
        if (!wasRegged) makeToast(this, 'Записаны — ждите старт смены');
        overlay.destroy();
        this.scene.restart();
      },
    });
    overlay.add(regBtn);
    const close = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 18,
      w: pw / 2,
      h: 30,
      label: 'ЗАКРЫТЬ',
      variant: 'ghost',
      fontSize: FS.micro,
      onClick: () => overlay.destroy(),
    });
    overlay.add(close);
  }

  private enterQueue(): void {
    const st = playerStore.getState();
    if (st.coins < 300) {
      makeToast(this, 'Взнос 300 монет — не хватает. Загляни в Бдазар');
      return;
    }
    st.addCoins(-300, 'турнир: очередь');
    st.toggleTourneyReg('Турнир выходного дня');
    makeToast(this, 'В очереди — старт, когда соберём смену');
  }
}
