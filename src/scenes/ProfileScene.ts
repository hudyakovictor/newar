import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R } from '../core/tokens';
import { hline, makeButton, makeChip, rr, txt } from '../ui/Kit';
import { createIcon } from '../ui/IconFactory';
import { makeToast } from '../ui/ShellChrome';
import { CHAPTERS } from '../data/theory';
import { playerStore } from '../state/playerStore';
import { MOCK_TASKS } from '../data/mockTasks';
import { EXAM_PASS, EXAM_SIZE } from '../data/examBank';
import { BaseScene } from './BaseScene';

const DOMAINS = [
  { key: '2.3', label: 'Графики' },
  { key: '3.1', label: 'Индикаторы' },
  { key: '4.1', label: 'Риск' },
  { key: '5.1', label: 'Психология' },
  { key: '9.2', label: 'Ончейн' },
  { key: '7.1', label: 'Токеномика' },
] as const;

/** Профиль: радар 6 доменов + журнал ошибок (данные из стора). */
export default class ProfileScene extends BaseScene {
  constructor() {
    super({ key: 'ProfileScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('profile');
    const st = playerStore.getState();

    const y0 = FIELD_TOP + 20;

    // планка профиля
    const info = rr(this, MARGIN + SCREEN_W / 2, y0 + 44, SCREEN_W, 88, 2, C.panel, 1, C.borderSoft);
    const av = this.add.circle(MARGIN + 30, y0 + 44, 24, C.panel3, 1);
    av.setStrokeStyle(1.5, C.accent, 1);
    txt(this, MARGIN + 30, y0 + 44, st.avatar, FS.h, C.cyanSoft, { fontStyle: '900' }).setOrigin(0.5);
    let h = 0;
    for (const ch of st.nick) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const playerNo = 1000 + (h % 9000);
    txt(this, MARGIN + 66, y0 + 28, `${st.nick} #${playerNo}`, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
    const lvlChip = makeChip(this, { x: MARGIN + SCREEN_W - 16, y: y0 + 28, label: `LVL ${st.level}`, icon: 'star', iconColor: C.gold, fill: C.panel2 });
    txt(this, MARGIN + 66, y0 + 52, `Кошелёк: ${st.coins.toLocaleString('ru-RU')} монет · ${st.sig.toLocaleString('ru-RU')} $SIG`, FS.small, C.textDim).setOrigin(0, 0.5);

    // радар
    const ry = y0 + 258;
    const rc = this.add.container(GAME_W / 2, ry);
    const R0 = 108;
    const g = this.add.graphics();
    rc.add(g);

    const scores = DOMAINS.map((d) => (st.topics[d.key]?.best ?? 0) / 100);
    const angle = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / DOMAINS.length;

    // кольца
    for (let ring = 1; ring <= 3; ring++) {
      const r = (R0 * ring) / 3;
      g.lineStyle(1, C.borderSoft, 1);
      g.beginPath();
      for (let i = 0; i <= DOMAINS.length; i++) {
        const a = angle(i % DOMAINS.length);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    }
    // спицы
    for (let i = 0; i < DOMAINS.length; i++) {
      const a = angle(i);
      g.lineStyle(1, C.borderSoft, 1);
      g.lineBetween(0, 0, Math.cos(a) * R0, Math.sin(a) * R0);
    }
    // значения
    g.fillStyle(C.accent, 0.28);
    g.lineStyle(2, C.accent, 0.9);
    g.beginPath();
    for (let i = 0; i <= DOMAINS.length; i++) {
      const idx = i % DOMAINS.length;
      const a = angle(idx);
      const r = R0 * Math.max(0.08, scores[idx]);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();

    DOMAINS.forEach((d, i) => {
      const a = angle(i);
      const lx = Math.cos(a) * (R0 + 34);
      const ly = Math.sin(a) * (R0 + 34);
      const label = txt(this, lx, ly, d.label, FS.micro, C.textDim, { fontStyle: '600' }).setOrigin(0.5);
      rc.add(label);
    });

    txt(this, GAME_W / 2, ry - R0 - 46, 'РАДАР МАСТЕРСТВА', FS.small, C.textBright, { fontStyle: '800' }).setOrigin(0.5);
    txt(this, GAME_W / 2, ry + R0 + 42, '6 доменов · лучший результат по темам', FS.micro, C.textFaint).setOrigin(0.5);

    // журнал ошибок
    const jY = ry + R0 + 64;
    const jBg = rr(this, MARGIN + SCREEN_W / 2, jY + 30, SCREEN_W, 118, 2, C.panel2, 1, C.borderSoft);
    txt(this, MARGIN + 14, jY - 16, 'ЖУРНАЛ ОШИБОК', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);

    st.journal.slice(0, 3).forEach((e, i) => {
      const yy = jY + 2 + i * 34;
      hline(this, MARGIN + 14, yy - 15, SCREEN_W - 28, C.borderSoft);
      const color = e.score >= 95 ? C.green : e.score >= 80 ? C.amber : C.red;
      const rowBg = this.add.zone(MARGIN + SCREEN_W / 2, yy, SCREEN_W - 16, 32).setInteractive({ useHandCursor: true });
      rowBg.on('pointerup', () => this.openRepeat(e));
      txt(this, MARGIN + 18, yy, `${e.entity} · L${e.level} · ${e.score}/100`, FS.small, color === C.green ? C.greenSoft : color === C.amber ? C.amberSoft : C.redSoft).setOrigin(0, 0.5);
      const arrows = txt(this, MARGIN + SCREEN_W - 92, yy, 'повторить →', FS.micro, color === C.green ? C.greenSoft : color === C.amber ? C.amberSoft : C.redSoft).setOrigin(1, 0.5);
      void arrows;
      txt(this, MARGIN + SCREEN_W - 22, yy, e.ts, FS.micro, C.textFaint).setOrigin(1, 0.5);
    });

    txt(this, MARGIN + 14, jY + 112, 'Клик по строке — повторение (экран 2.7)', FS.micro, C.textFaint).setOrigin(0, 0.5);

    hline(this, MARGIN + 14, jY + 112, SCREEN_W - 28, C.borderSoft);

    // экзамены (C227): результат + статус двери, из стора
    const eY = jY + 140;
    const examRows = CHAPTERS.filter((ch) => playerStore.getState().exams[ch.id]).slice(0, 3);
    const eBg = rr(this, MARGIN + SCREEN_W / 2, eY + 54, SCREEN_W, 124, 2, C.panel, 1, C.borderSoft);
    txt(this, MARGIN + 14, eY - 6, 'ЭКЗАМЕНЫ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    if (!examRows.length) {
      txt(this, MARGIN + 14, eY + 18, 'Пока ни одного — дверь открыта в Логове («Я знаю материал»)', FS.micro, C.textFaint).setOrigin(0, 0.5);
      txt(this, MARGIN + SCREEN_W / 2, eY + 54, `Серия: ${playerStore.getState().streak} дн подряд · повторения 1/7/30 вплетены в практику`, FS.micro, C.textFaint).setOrigin(0.5, 0);
    } else {
      examRows.forEach((ch, i) => {
        const rec = playerStore.getState().exams[ch.id];
        const yy = eY + 14 + i * 30;
        hline(this, MARGIN + 14, yy - 15, SCREEN_W - 28, C.borderSoft);
        const mark = rec.passed ? 'сдан' : `провал · дверь ${EXAM_PASS}/${EXAM_SIZE}`;
        txt(this, MARGIN + 18, yy, `Гл.${ch.num} · ${ch.title}`, FS.small, C.textBright).setOrigin(0, 0.5);
        txt(this, MARGIN + SCREEN_W - 22, yy, `${mark} · ${rec.last}/${EXAM_SIZE}`, FS.small, rec.passed ? C.greenSoft : C.redSoft).setOrigin(1, 0.5);
      });
    }

    // C268: коллекция карт навыков — уникальные карты из банка заданий
    const CARDS = Array.from(new Map(MOCK_TASKS.flatMap((t) => t.cards.available).map((c) => [c.id, c])).values());
    const bag = new Set(MOCK_TASKS.flatMap((t) => t.cards.available.map((c) => c.id)));
    const owned = new Set<string>([...bag]);
    const kY = eY + 158;
    const kBg = rr(this, MARGIN + SCREEN_W / 2, kY + 66, SCREEN_W, 190, 2, C.panel2, 1, C.borderSoft);
    txt(this, MARGIN + 14, kY - 6, 'КОЛЛЕКЦИЯ КАРТ НАВЫКОВ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + SCREEN_W - 14, kY - 6, `${owned.size}/${CARDS.length}`, FS.micro, C.greenSoft, { fontStyle: '800' }).setOrigin(1, 0.5);
    CARDS.slice(0, 12).forEach((c, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cw = (SCREEN_W - 40) / 4;
      const x = MARGIN + 20 + col * cw + cw / 2;
      const y = kY + 18 + row * 58;
      const open = owned.has(c.id);
      const bg = rr(this, x, y, cw - 6, 48, 8, open ? C.panel3 : C.panel, 0.95, open ? C.border : C.borderSoft);
      const ic = createIcon(this, open ? 'card' : 'lock', 16, open ? C.purple : CN.textFaint);
      ic.setPosition(x, y - 8);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => makeToast(this, open ? `${c.name}: ${c.desc}` : 'Открывается в главах теории (док 08)'));
      txt(this, x, y + 12, open ? c.name : 'закрыто', FS.micro, open ? C.textBright : C.textFaint, { fontStyle: '600', wordWrap: { width: cw - 14 } }).setOrigin(0.5);
    });
    txt(this, GAME_W / 2, kY + 168, `Всего в банке ${CARDS.length} карт · открытие — теория и задания`, FS.micro, C.textFaint).setOrigin(0.5);

    void info;
    void lvlChip;
    void jBg;
    void eBg;
    void kBg;

    this.time.delayedCall(300, () => makeToast(this, 'Профиль: данные из стора — попытки и журнал после заданий'));
  }
  /** Экран 2.7: повторение ошибки — тема, best и кнопки «В Арену»/«В теорию». */
  private openRepeat(e: { topic: string; entity: string; level: number; score: number }): void {
    const topic = playerStore.getState().topics[e.topic] ?? null;
    const task = MOCK_TASKS.find((t) => t.entity === e.entity && t.level === e.level);
    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.86).setInteractive();
    overlay.add(dim);
    dim.on('pointerup', () => overlay.destroy());
    const pw = SCREEN_W - 24;
    const ph = 320;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.red);
    overlay.add(panel);
    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;

    txt(this, GAME_W / 2, top + 30, 'ПОВТОРЕНИЕ ОШИБКИ', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    txt(this, GAME_W / 2, top + 62, `${e.entity} · L${e.level}`, FS.small, C.redSoft, { fontStyle: '700' }).setOrigin(0.5);
    txt(this, MARGIN + 26, top + 96, 'ЧТО БЫЛО', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 26, top + 118, `${e.score}/100 · ${e.topic}`, FS.small, C.textBright, { fontStyle: '600' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 26, top + 148, 'ПРОГРЕСС ТЕМЫ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const hot = topic?.best ? (topic.best >= 95 ? C.greenSoft : topic.best >= 80 ? C.amberSoft : C.redSoft) : C.textFaint;
    txt(this, MARGIN + 26, top + 170, topic ? `лучший ${topic.best} · попыток ${topic.attempts} · последний ${topic.last}` : 'тема ещё не решалась', FS.small, hot, { fontStyle: '600' }).setOrigin(0, 0.5);

    const go = makeButton(this, {
      x: MARGIN + 140,
      y: top + ph - 60,
      w: 220,
      h: 44,
      label: task ? 'Повторить задание →' : 'В Арену →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      onClick: () => {
        if (task) this.scene.start('TaskScene', { taskId: task.id });
        else this.scene.start('ArenaScene');
      },
    });
    overlay.add(go);
    const theory = makeButton(this, {
      x: MARGIN + 380,
      y: top + ph - 60,
      w: 180,
      h: 44,
      label: 'В теорию',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.small,
      onClick: () => this.scene.start('LairScene'),
    });
    overlay.add(theory);
  }

}
