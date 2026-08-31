import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS } from '../core/tokens';
import { getChapter, nextChapterAfter, type QuizQuestion, type TheoryChapter } from '../data/theory';
import { EXAM_BANK, EXAM_PASS, EXAM_SIZE, pickExamQuestions } from '../data/examBank';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

/**
 * Мини-квиз (4 вопроса, проход 3/4) и экзамен (12 из банка 40+, дверь 10/12,
 * пересдача через 30 мин другими вопросами — док 01 §4.1).
 */
export default class QuizScene extends BaseScene {
  private chapter!: TheoryChapter;
  private mode: 'quiz' | 'exam' = 'quiz';
  private questions: QuizQuestion[] = [];
  private idx = 0;
  private correctCount = 0;
  private selected: number | null = null;
  private answered = false;

  private qLayer!: Phaser.GameObjects.Container;
  private progressText!: Phaser.GameObjects.Text;
  private attempt = 0;

  constructor() {
    super({ key: 'QuizScene' });
  }

  init(data: { chapterId: string; mode?: 'quiz' | 'exam' }): void {
    this.chapter = getChapter(data.chapterId);
    this.mode = data.mode ?? 'quiz';
    const st = playerStore.getState();
    this.attempt = st.exams[this.chapter.id]?.attempts ?? 0;
    if (this.mode === 'exam') {
      // экзамен: 12 вопросов из банка 40+; попытка даёт другой набор
      this.questions = pickExamQuestions(this.chapter.id, this.attempt);
    } else {
      this.questions = this.chapter.quiz.length ? this.chapter.quiz : [];
    }
    this.idx = 0;
    this.correctCount = 0;
    this.selected = null;
    this.answered = false;
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('lair');

    const y0 = FIELD_TOP + 12;
    const exit = this.add.container(MARGIN + 14, y0 + 14);
    exit.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const exitBg = rr(this, 0, 0, 28, 28, 8, C.panel2, 1, C.border);
    const exitI = createIcon(this, 'x', 14, CN.textDim);
    exit.add(exitBg);
    exit.add(exitI);
    exit.on('pointerup', () => this.scene.start('LairScene'));

    txt(this, MARGIN + 40, y0 + 4, `${this.mode === 'exam' ? 'ЭКЗАМЕН' : 'МИНИ-КВИЗ'} · Глава ${this.chapter.num}`, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0);
    // дверь видна до старта (C228): 10/12, банк 40+, попытка №N
    const door =
      this.mode === 'exam'
        ? `дверь ${EXAM_PASS}/${EXAM_SIZE} · банк ${EXAM_BANK.length}+ · попытка ${this.attempt + 1}`
        : 'проход 3/4';
    this.progressText = txt(this, MARGIN + 40, y0 + 26, door, FS.micro, C.textDim).setOrigin(0, 0);

    // дверь экзамена: уже сдан / кулдаун 30 мин / пустой банк
    if (this.mode === 'exam') {
      const st = playerStore.getState();
      const rec = st.exams[this.chapter.id];
      const readyAt = st.examReadyAt[this.chapter.id] ?? 0;
      if (rec?.passed) {
        this.renderGate('ЭКЗАМЕН СДАН', `Враг ${this.chapter.entity} уже открыт — возвращайтесь на Арену.`, true);
        return;
      }
      if (!this.questions.length) {
        this.renderGate('БАНК ПУСТ', 'Контент главы в наполнении (док 16) — возьмите мини-квиз.', false);
        return;
      }
      if (Date.now() < readyAt) {
        this.renderGate('ДВЕРЬ ЗАКРЫТА', '', false, readyAt);
        return;
      }
      this.qLayer = this.add.container(0, 0);
      this.renderQuestion();
      return;
    }

    this.qLayer = this.add.container(0, 0);
    this.renderQuestion();
  }

  /** Дверь экзамена: сдан / кулдаун 30 мин / пустой банк. */
  private renderGate(title: string, note: string, passed: boolean, readyAt = 0): void {
    const y = FIELD_TOP + 130;
    const w = SCREEN_W - 28;
    txt(this, GAME_W / 2, y, title, FS.h, passed ? C.greenSoft : C.amberSoft, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    const sub = txt(this, GAME_W / 2, y + 44, note, FS.small, C.textDim, { align: 'center', wordWrap: { width: w } }).setOrigin(0.5, 0);
    this.qLayer = this.add.container(0, 0);
    this.qLayer.add(sub);

    if (!passed && readyAt > 0) {
      // сразу показываем таймер, а не пустой note
      const l0 = Math.max(0, readyAt - Date.now());
      sub.setText(`Экзамен пересдаётся через 30 минут · сейчас ${String(Math.floor(l0 / 60000)).padStart(2, '0')}:${String(Math.floor((l0 % 60000) / 1000)).padStart(2, '0')}`);
      this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
          const l = Math.max(0, readyAt - Date.now());
          const m = String(Math.floor(l / 60000)).padStart(2, '0');
          const sc = String(Math.floor((l % 60000) / 1000)).padStart(2, '0');
          if (l <= 0) {
            sub.setText('Дверь открыта — можно пересдать.');
            this.time.addEvent({ delay: 400, callback: () => this.scene.restart({ chapterId: this.chapter.id, mode: this.mode }) });
          } else if (note) {
            sub.setText(`${note} · сейчас ${m}:${sc}`);
          } else {
            sub.setText(`Экзамен пересдаётся через 30 минут · сейчас ${m}:${sc}`);
          }
        },
      });
    }

    const btn = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 60,
      w: 200,
      h: 44,
      label: passed ? 'На Арену' : 'В Academy',
      fill: C.panel2,
      stroke: passed ? C.accent : C.border,
      textColor: passed ? C.cyanSoft : C.textBright,
      onClick: () => this.scene.start(passed ? 'ArenaScene' : 'LairScene'),
    });
    this.qLayer.add(btn);
  }

  private renderQuestion(): void {
    this.qLayer.removeAll(true);
    this.selected = null;
    this.answered = false;

    const q = this.questions[this.idx];
    const x = MARGIN + 14;
    const y = FIELD_TOP + 92;
    const w = SCREEN_W - 28;

    // прогресс точек
    const dots = this.questions.map((_, i) => {
      const color = i < this.idx ? (i < this.correctCount ? C.green : C.red) : C.panel3;
      const d = this.add.circle(MARGIN + 20 + i * (this.questions.length > 6 ? 15 : 22), y - 24, 5, color, 1);
      this.qLayer.add(d);
      return d;
    });
    void dots;

    const num = txt(this, x, y, `Вопрос ${this.idx + 1} из ${this.questions.length}`, FS.micro, C.textDim, { fontStyle: '800' });
    this.qLayer.add(num);
    const qTxt = txt(this, x, y + 24, q.q, FS.mid, C.textBright, { fontStyle: '700', wordWrap: { width: w }, lineSpacing: 4 });
    this.qLayer.add(qTxt);

    const optY = y + 110;
    const h = 52;
    const gap = 8;
    q.options.forEach((opt, i) => {
      const oy = optY + i * (h + gap) + h / 2;
      const c = this.add.container(MARGIN + SCREEN_W / 2, oy);
      const bg = rr(this, 0, 0, SCREEN_W, h, 10, C.panel, 1, C.borderSoft);
      const letter = this.add.circle(-SCREEN_W / 2 + 22, 0, 13, C.panel3, 1);
      const letterT = txt(this, -SCREEN_W / 2 + 22, 0, String.fromCharCode(65 + i), FS.small, C.textDim, { fontStyle: '800' }).setOrigin(0.5);
      const label = txt(this, -SCREEN_W / 2 + 44, 0, opt, FS.small, C.textBright, { wordWrap: { width: SCREEN_W - 62 } }).setOrigin(0, 0.5);
      c.add(bg);
      c.add(letter);
      c.add(letterT);
      c.add(label);
      this.qLayer.add(c);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.pick(i, c, bg, letterT));
    });
  }

  private pick(i: number, c: Phaser.GameObjects.Container, bg: any, letterT: Phaser.GameObjects.Text): void {
    if (this.answered) return;
    this.answered = true;
    this.selected = i;
    const q = this.questions[this.idx];
    const correct = i === q.correct;

    bg.setStrokeStyle(2, correct ? C.green : C.red, 1);
    bg.setFillStyle(correct ? 0x0b2418 : 0x2a1016, 1);
    letterT.setColor(correct ? C.greenSoft : C.redSoft);
    this.tweens.add({ targets: c, scaleX: 1.02, scaleY: 1.02, duration: 120, yoyo: true });

    if (correct) {
      this.correctCount++;
      this.tweens.add({ targets: c, x: c.x + 4, duration: 60, yoyo: true, repeat: 2 });
    } else {
      // подсветим правильный вариант
      this.tweens.add({ targets: c, x: c.x - 4, duration: 50, yoyo: true, repeat: 3 });
    }

    this.time.delayedCall(650, () => {
      if (this.idx < this.questions.length - 1) {
        this.idx++;
        this.renderQuestion();
      } else {
        this.renderResult();
      }
    });
  }

  private renderResult(): void {
    this.qLayer.removeAll(true);
    const y = FIELD_TOP + 120;
    const w = SCREEN_W - 28;
    const passed = this.correctCount >= (this.mode === 'exam' ? EXAM_PASS : 3);

    const title = txt(this, GAME_W / 2, y - 20, passed ? 'ГЛАВА СДАНА' : 'ПЕРЕСДАЧА', FS.h, passed ? C.greenSoft : C.redSoft, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    this.qLayer.add(title);

    const big = txt(this, GAME_W / 2, y + 46, `${this.correctCount} / ${this.questions.length}`, 46, C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    this.qLayer.add(big);
    this.tweens.addCounter({
      from: 0,
      to: this.correctCount,
      duration: 700,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => big.setText(`${Math.round(tw.getValue() ?? 0)} / ${this.questions.length}`),
    });

    const sub = txt(
      this,
      GAME_W / 2,
      y + 96,
      passed
        ? this.mode === 'exam'
          ? `Экзамен сдан: враг ${this.chapter.entity} открыт на Арене. Пересдача заблокирована.`
          : `Глава ${this.chapter.num} освоена. Открытие врага: ${this.chapter.entity}.`
        : this.mode === 'exam'
          ? `Нужно ${EXAM_PASS} из ${EXAM_SIZE}. Пересдача — через 30 минут, вопросы будут другие.`
          : 'Нужно 3 из 4. Ошибки — часть обучения: возвращайтесь к параграфу.',
      FS.small,
      C.textDim,
      { align: 'center', wordWrap: { width: w } },
    ).setOrigin(0.5, 0);
    this.qLayer.add(sub);

    const firstReward =
      this.mode !== 'exam' || !(playerStore.getState().exams[this.chapter.id]?.passed ?? false);
    if (this.mode === 'exam') {
      playerStore.getState().recordExam(this.chapter.id, this.correctCount, this.questions.length, passed);
    }

    if (passed && firstReward) {
      // награда + открытие карт (в бою — по док 10; здесь фиксированные мок-значения)
      const rewardCoins = 300;
      playerStore.getState().addCoins(rewardCoins);
      const cards = this.chapter.paras.flatMap((p) => p.unlocks);
      const chips = cards.slice(0, 3).map((cname, i) =>
        makeChip(this, { x: GAME_W / 2, y: y + 150 + i * 34, label: `Открыта карта: ${cname}`, icon: 'card', iconColor: C.purple, fill: C.panel2, stroke: C.border, textColor: C.violetSoft, fontSize: FS.micro }),
      );
      chips.forEach((c) => this.qLayer.add(c));
      const reward = makeChip(this, { x: GAME_W / 2, y: y + 150 + cards.length * 34 + 14, label: `+${rewardCoins} монет`, icon: 'coin', iconColor: C.gold, fill: C.panel2, stroke: C.gold, textColor: C.amberSoft, fontSize: FS.small });
      this.qLayer.add(reward);
    }

    const retryable = this.mode !== 'exam';
    const btn1 = makeButton(this, {
      x: GAME_W / 2 - 90,
      y: FIELD_BOTTOM - 60,
      w: 160,
      h: 44,
      label: passed ? 'На Арену' : retryable ? 'Пересдать' : 'Дверь через 30 мин',
      fill: passed ? C.panel3 : retryable ? C.panel2 : C.panel,
      stroke: passed ? C.accent : retryable ? C.red : C.borderSoft,
      textColor: passed ? C.cyanSoft : retryable ? C.redSoft : C.textFaint,
      onClick: () => {
        if (passed) this.scene.start('ArenaScene');
        else if (retryable) this.scene.restart({ chapterId: this.chapter.id, mode: this.mode });
        else this.scene.start('LairScene');
      },
    });
    const btn2 = makeButton(this, {
      x: GAME_W / 2 + 90,
      y: FIELD_BOTTOM - 60,
      w: 160,
      h: 44,
      label: 'В Academy',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textBright,
      onClick: () => this.scene.start('LairScene'),
    });
    this.qLayer.add(btn1);
    this.qLayer.add(btn2);

    // iter 70: после сдачи экзамена — продолжение прогрессии «следующая глава»
    const next = passed && this.mode === 'exam' ? nextChapterAfter(this.chapter) : null;
    if (next) {
      const nextBtn = makeButton(this, {
        x: GAME_W / 2,
        y: FIELD_BOTTOM - 112,
        w: 264,
        h: 38,
        label: `Следующая глава: ${next.num}. ${next.title}`,
        fill: C.panel2,
        stroke: C.amber,
        textColor: C.amberSoft,
        fontSize: FS.micro,
        onClick: () => this.scene.start('TheoryScene', { chapterId: next.id }),
      });
      this.qLayer.add(nextBtn);
    }

    if (passed && this.mode === 'exam') {
      this.time.delayedCall(400, () => makeToast(this, `Экзамен главы ${this.chapter.num} сдан — враг ${this.chapter.entity} ждёт на Арене`));
    }
  }
}
