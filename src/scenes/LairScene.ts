import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R, FONT_DISP } from '../core/tokens';
import { CHAPTERS, isChapterUnlocked } from '../data/theory';
import { playerStore } from '../state/playerStore';
import { createIcon, type IconKind } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { BaseScene } from './BaseScene';

const STATUS_META: Record<string, { label: string; color: number; text: string; icon: IconKind }> = {
  done: { label: 'пройдена', color: C.green, text: C.greenSoft, icon: 'check' },
  reading: { label: 'в чтении', color: C.accent, text: C.cyanSoft, icon: 'book' },
  rusty: { label: 'ржавеет', color: C.amber, text: C.amberSoft, icon: 'warn' },
  locked: { label: 'закрыта', color: CN.textFaint, text: C.textFaint, icon: 'lock' },
};

type StatusKey = keyof typeof STATUS_META;

/** iter 74: живой статус плитки — прогрессия + экзамены + «ржавчина» по результату. */
function tileStatus(
  ch: (typeof CHAPTERS)[number],
  exams: Record<string, { passed?: boolean; best?: number }>,
  demo: boolean,
): StatusKey {
  if (!demo && !isChapterUnlocked(ch, exams)) return 'locked';
  if (exams[ch.id]?.passed) {
    // «ржавеет»: экзамен сдан, но результат ниже 90 — тема вернулась в повторение
    const best = exams[ch.id]?.best ?? 0;
    return best >= 90 ? 'done' : 'rusty';
  }
  return 'reading';
}

/** Academy: полка 17 глав (док 18 §3) + вход в чтение/квиз. */
export default class LairScene extends BaseScene {
  constructor() {
    super({ key: 'LairScene' });
  }

  private pendingChapter: string | null = null;

  init(data: { openChapter?: string }): void {
    this.pendingChapter = data.openChapter ?? null;
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('lair');

    const y0 = FIELD_TOP + 14;
    txt(this, MARGIN, y0 + 1, 'ЛАГЕРЬ · ПОВТОРЕНИЯ 1/7/30', 9.5, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN, y0 + 20, 'ЛОГОВО', 24, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 3 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 108, y0 + 24, '17 глав · академия сигналов', 10.5, C.textDim).setOrigin(0, 0.5);

    // Entities
    const best = makeChip(this, { x: GAME_W - MARGIN, y: y0 + 14, label: 'СУЩНОСТИ 24', icon: 'skull', iconColor: C.red, fill: C.panel2, stroke: C.border, textColor: C.redSoft, fontSize: FS.small });
    best.setInteractive(new Phaser.Geom.Rectangle(-best.getData('w') / 2, -best.getData('h') / 2, best.getData('w'), best.getData('h')), Phaser.Geom.Rectangle.Contains);
    best.on('pointerup', () => this.scene.start('BestiaryScene'));

    // карточка «продолжить»
    const ch1 = CHAPTERS[0];
    const cy = y0 + 76;
    const card = rr(this, GAME_W / 2, cy, SCREEN_W, 92, R.lg, C.panel2, 1, C.accent);
    const icon = createIcon(this, 'book', 26, C.accent);
    icon.setPosition(MARGIN + 34, cy - 20);
    const contTitle = txt(this, MARGIN + 62, cy - 30, `Глава 1 · ${ch1.title}`, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
    const contSub = txt(this, MARGIN + 62, cy - 4, `${ch1.paras.length} параграфа · мин. 4 вопроса · враг: ${ch1.entity}`, FS.small, C.textDim).setOrigin(0, 0.5);
    const btn = makeButton(this, {
      x: MARGIN + SCREEN_W / 2 - 60,
      y: cy + 26,
      w: 190,
      h: 34,
      label: 'Читать главу →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.small,
      onClick: () => this.openChapter(ch1),
    });
    void card;
    void contTitle;
    void contSub;
    void btn;

    // «Я знаю материал» — скип к экзамену (док 17 §1); статус из стора
    const examSt = playerStore.getState();
    const examRec = examSt.exams['ch1'];
    const examReady = examSt.examReadyAt['ch1'] ?? 0;
    const examIsOpen = !examRec?.passed && (examReady === 0 || Date.now() >= examReady);
    const examLabel = examRec?.passed ? 'Экзамен сдан ✓' : examIsOpen ? 'Я знаю материал' : 'Пересдача 30 мин';
    const skip = makeChip(this, {
      x: MARGIN + SCREEN_W - 12,
      y: cy + 26,
      label: examLabel,
      icon: examRec?.passed ? 'check' : 'book',
      iconColor: examRec?.passed ? C.green : C.amber,
      fill: C.panel3,
      stroke: examRec?.passed ? C.green : C.border,
      textColor: examRec?.passed ? C.greenSoft : C.amberSoft,
      fontSize: FS.micro,
      paddingX: 8,
    });
    skip.setInteractive(new Phaser.Geom.Rectangle(-skip.getData('w') / 2, -skip.getData('h') / 2, skip.getData('w'), skip.getData('h')), Phaser.Geom.Rectangle.Contains);
    skip.on('pointerup', () => {
      if (!examIsOpen) {
        makeToast(this, examRec?.passed ? 'Экзамен уже сдан — враг открыт на Арене' : 'Дверь закрыта: пересдача через 30 мин');
        return;
      }
      this.scene.start('QuizScene', { chapterId: 'ch1', mode: 'exam' });
    });

    // полка глав — сетка 3×6
    const gridY = cy + 74;
    txt(this, MARGIN, gridY, 'ПОЛКА ГЛАВ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);

    const cols = 3;
    const tileW = (SCREEN_W - 2 * 8) / cols;
    const tileH = 62;
    const gap = 8;
    const startY = gridY + 22;

    CHAPTERS.forEach((ch, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = MARGIN + col * (tileW + gap) + tileW / 2;
      const y = startY + row * (tileH + gap) + tileH / 2;
      const demo = new URLSearchParams(location.search).has('unlock');
      const exams = playerStore.getState().exams;
      const live = tileStatus(ch, exams, demo);
      const locked = live === 'locked';
      const meta = STATUS_META[live];

      const tile = this.add.container(x, y);
      const bg = rr(this, 0, 0, tileW, tileH, 10, locked ? C.panel : C.panel2, 0.9, locked ? C.borderSoft : meta.color);
      const num = txt(this, -tileW / 2 + 10, -tileH / 2 + 8, String(ch.num).padStart(2, '0'), FS.micro, locked ? C.textFaint : C.textBright, { fontStyle: '800' }).setOrigin(0, 0);
      const name = txt(this, -tileW / 2 + 40, -tileH / 2 + 8, ch.title, FS.micro, locked ? C.textFaint : C.textBright, { fontStyle: '600', wordWrap: { width: tileW - 48 } }).setOrigin(0, 0);
      const stIcon = createIcon(this, meta.icon, 12, meta.color);
      stIcon.setPosition(tileW / 2 - 14, tileH / 2 - 12);
      const stTxt = txt(this, tileW / 2 - 8, tileH / 2 - 12, meta.label, FS.micro, meta.text).setOrigin(1, 0.5);

      tile.add(bg);
      tile.add(num);
      tile.add(stIcon);
      tile.add(stTxt);
      tile.add(name);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => this.tweens.add({ targets: tile, scaleX: 1.04, scaleY: 1.04, duration: 80 }));
      bg.on('pointerout', () => this.tweens.add({ targets: tile, scaleX: 1, scaleY: 1, duration: 80 }));
      bg.on('pointerup', () => {
        // прогрессия (iter 69): глава N открывается после экзамена N−1; демо-обход `?unlock=all`
        if (!demo && !isChapterUnlocked(ch, playerStore.getState().exams)) {
          makeToast(this, `Глава ${ch.num} откроется после экзамена главы ${ch.num - 1}`);
          return;
        }
        this.openChapter(ch);
      });
    });

    // карта мастерства (док 18 §6.1): 17 тем, лучший результат/попытки из стора
    const TOPICS: { key: string; label: string }[] = [
      { key: '1.1', label: 'Свечи' },
      { key: '2.3', label: 'Пробой/ложный пробой' },
      { key: '3.1', label: 'RSI и фандинг' },
      { key: '4.1', label: 'Риск и лимиты' },
      { key: '5.1', label: 'Психология' },
      { key: '6.1', label: 'Ликвидность' },
      { key: '7.1', label: 'Токеномика' },
      { key: '7.2', label: 'Эмиссия' },
      { key: '8.1', label: 'Форс-мажоры' },
      { key: '9.2', label: 'Ончейн-потоки' },
      { key: '9.4', label: 'Скам-аудит' },
      { key: '10.1', label: 'Регуляторы' },
      { key: '11.1', label: 'Новости' },
      { key: '12.1', label: 'Опционы' },
      { key: '13.1', label: 'Фандинг' },
      { key: '15.1', label: 'Конфликт источников' },
      { key: '17.2', label: 'Цепочка решений' },
    ];
    const st = playerStore.getState();
    const mY = startY + 6 * (tileH + gap) + 26;
    txt(this, MARGIN, mY, 'КАРТА МАСТЕРСТВА · 17 ТЕМ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const mCols = 3;
    const mW = (SCREEN_W - 2 * 8) / mCols;
    TOPICS.forEach((tp, i) => {
      const col = i % mCols;
      const row = Math.floor(i / mCols);
      const x = MARGIN + col * (mW + 8) + mW / 2;
      const y = mY + 22 + row * 30;
      const rec = st.topics[tp.key];
      const best = rec?.best ?? 0;
      const hot = best >= 95 ? C.greenSoft : best >= 80 ? C.amberSoft : best > 0 ? C.redSoft : C.textFaint;
      rr(this, x, y, mW, 24, 2, C.panel2, 0.85, C.borderSoft);
      const stat = best > 0 ? `${best}×${rec?.attempts ?? 0}` : '—';
      let lab = tp.label;
      const maxLabW = mW - 66;
      const probe = txt(this, 0, -100, lab, FS.micro, '#000');
      if (probe.width > maxLabW) {
        while (lab.length > 3 && txt(this, 0, -100, lab + '…', FS.micro).width > maxLabW) lab = lab.slice(0, -1);
        lab += '…';
      }
      probe.destroy();
      txt(this, x - mW / 2 + 8, y, lab, FS.micro, best > 0 ? C.textBright : C.textFaint, { fontStyle: '600' }).setOrigin(0, 0.5);
      txt(this, x + mW / 2 - 8, y, stat, FS.micro, hot, { fontStyle: '800' }).setOrigin(1, 0.5);
    });
    void st;

    const foot = txt(
      this,
      GAME_W / 2,
      mY + 22 + Math.ceil(TOPICS.length / mCols) * 30 + 10,
      'Мастерство растёт по best/попыткам из журнала Арены.\nПолные тексты параграфов — механическая работа по тезисам док 08.',
      FS.micro,
      C.textFaint,
      { align: 'center' },
    ).setOrigin(0.5, 0);
    void foot;

    // B145: возврат из чтения — открываем ту же главу
    if (this.pendingChapter) {
      const ch = CHAPTERS.find((c) => c.id === this.pendingChapter);
      if (ch) this.time.delayedCall(120, () => this.openChapter(ch));
    }
  }

  /**
   * Экран главы (док 18 §3.2): список параграфов, прогресс,
   * «Я знаю материал», экзамен, результат главы (награда 1 раз — 3.6).
   */
  private openChapter(ch: (typeof CHAPTERS)[number]): void {
    const examSt = playerStore.getState();
    const examRec = examSt.exams[ch.id];
    const ready = examSt.examReadyAt[ch.id] ?? 0;
    const isOpen = !examRec?.passed && (ready === 0 || Date.now() >= ready);
    const examLabel = examRec?.passed ? 'Экзамен сдан ✓' : isOpen ? 'Я знаю материал' : 'Пересдача 30 мин';
    const hasContent = ch.paras.length > 0;

    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.9).setInteractive();
    overlay.add(dim);

    const pw = SCREEN_W - 16;
    const ph = 470;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.accent);
    overlay.add(panel);
    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;

    // шапка
    txt(this, MARGIN + 24, top + 26, `ГЛАВА ${ch.num}`, FS.micro, C.cyanSoft, { fontStyle: '800', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 24, top + 52, ch.title, FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 24, top + 80, `${ch.paras.length} параграфов · квиз 4/3 · экзамен 12/10 · враг: ${ch.entity}`, FS.micro, C.textDim).setOrigin(0, 0.5);
    const close = this.add.container(MARGIN + pw - 30, top + 24);
    const closeBg = rr(this, 0, 0, 26, 26, 8, C.panel3, 1, C.border);
    const closeI = createIcon(this, 'x', 13, CN.textDim);
    close.add(closeBg); close.add(closeI);
    closeBg.setInteractive({ useHandCursor: true });
    closeBg.on('pointerup', () => overlay.destroy());

    // список параграфов
    const listTop = top + 108;
    const rowH = 52;
    const paras: { id: string; title: string; pages: string[]; unlocks?: string[] }[] = ch.paras.length
      ? ch.paras.map((pp) => ({ ...pp }))
      : [{ id: '—', title: 'Контент главы — после наполнения (док 08)', pages: [], unlocks: [] }];
    paras.forEach((para, i) => {
      const yy = listTop + 14 + i * rowH;
      const row = rr(this, GAME_W / 2, yy, pw - 48, rowH - 6, 10, C.panel, 1, C.borderSoft);
      const num = txt(this, MARGIN + 44, yy, String(i + 1).padStart(2, '0'), FS.micro, para.pages.length ? C.textDim : C.textFaint, { fontStyle: '800' }).setOrigin(0, 0.5);
      const name = txt(this, MARGIN + 74, yy, para.title, FS.small, para.pages.length ? C.textBright : C.textFaint, { fontStyle: '600' }).setOrigin(0, 0.5);
      const unlock = para.pages.length ? `карта: ${(para.unlocks ?? [])[0] ?? '—'} · ${para.pages.length} стр.` : 'нет текста';
      const meta = txt(this, MARGIN + pw - 44, yy, unlock, FS.micro, para.pages.length ? C.textDim : C.textFaint).setOrigin(1, 0.5);
      void num; void name; void meta;
      if (para.pages.length) {
        row.setInteractive({ useHandCursor: true });
        row.on('pointerup', () => this.scene.start('TheoryScene', { chapterId: ch.id, paraIdx: i }));
      }
    });

    // низ: кнопки
    const by = top + ph - 60;
    const read = makeButton(this, {
      x: MARGIN + 96,
      y: by,
      w: 164,
      h: 40,
      label: hasContent ? 'Читать с 1-го →' : 'Читать (нет текста)',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.small,
      onClick: () => {
        overlay.destroy();
        if (hasContent) this.scene.start('TheoryScene', { chapterId: ch.id });
        else makeToast(this, `Глава ${ch.num}: полные тексты — по тезисам док 08`);
      },
    });
    overlay.add(read);
    const exam = makeButton(this, {
      x: MARGIN + 276,
      y: by,
      w: 150,
      h: 40,
      label: examLabel,
      fill: examRec?.passed ? C.panel3 : C.panel3,
      stroke: examRec?.passed ? C.green : C.amber,
      textColor: examRec?.passed ? C.greenSoft : C.amberSoft,
      fontSize: FS.small,
      onClick: () => {
        if (!isOpen) {
          makeToast(this, examRec?.passed ? 'Экзамен уже сдан — враг открыт на Арене' : 'Дверь закрыта: пересдача через 30 мин');
          return;
        }
        overlay.destroy();
        this.scene.start('QuizScene', { chapterId: ch.id, mode: 'exam' });
      },
    });
    overlay.add(exam);

    // результат главы (3.6): если сдана — награда/враг
    const resY = by - 22;
    const res = makeChip(this, {
      x: MARGIN + pw - 24,
      y: resY,
      label: examRec?.passed ? 'Обучено ✓ · враг на Арене' : 'Награда: монеты 1 раз · враг + точка города',
      icon: examRec?.passed ? 'check' : 'star',
      iconColor: examRec?.passed ? C.green : C.gold,
      fill: C.panel3,
      stroke: examRec?.passed ? C.green : C.border,
      textColor: examRec?.passed ? C.greenSoft : C.textDim,
      fontSize: FS.micro,
      paddingX: 8,
    });
    overlay.add(res);
  }
}
