import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS } from '../core/tokens';
import { getChapter, type TheoryChapter } from '../data/theory';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';

import { BaseScene } from './BaseScene';

/** Рендер 04: правило-врезка страницы (мок-контент по заголовку параграфа). */
function ruleText(title: string, pageIdx: number): string {
  const rules: [string, string][] = [
    ['Основы', 'Восходящий тренд — серия более высоких максимумов и минимумов; закрытие ниже последнего минимума — признак разворота.'],
    ['свеч', 'Тело = открытие/закрытие; тени = экстремумы; длинная верхняя тень при росте объёма — давление продаж.'],
    ['индикатор', 'Индикатор подтверждает, но не решает: сигнал читается вместе с объёмом и структурой цены.'],
    ['фандинг', 'Положительный фандинг — перегрев лонгов; отрицательный — перегрев шортов. Экстремум > 0.1% — хвост риска.'],
    ['риск', 'Риск на сделку ≤ 1–2% депозита; стоп ставится за уровнем, а не «по ощущению».'],
    ['пробой', 'Пробой без объёма — ложный, пока цена не закрылась за уровнем и не вернулась внутрь.'],
    ['ончейн', 'Потоки в биржевые кошельки — давление на продажу; вывод на холодные — накопление.'],
    ['скам', 'Скам-маркеры: анонимная команда, лимиты на вывод, раздутая эмиссия, «гарантии».'],
    ['психолог', 'План сделки пишется до входа; после входа меняется только стоп, не цель.'],
    ['новости', 'Слух ≠ факт: ждём подтверждения из первоисточника или формулы.'],
  ];
  const hit = rules.find(([k]) => title.toLowerCase().includes(k.toLowerCase()));
  return (hit ? hit[1] : 'Сначала — данные и определение, потом интерпретация и действие. Правило сохраняется и на следующих уровнях.') + (pageIdx > 0 ? ' (продолжение на этой странице)' : '');
}

/** Прогресс чтения: сохраняется между визитами (док 18 §3.3). */
const readingProgress: Record<string, { paraIdx: number; pageIdx: number }> = {};

/**
 * Чтение параграфа: 3–5 экранов, листание, выход с сохранением места.
 * После последней страницы параграфа — мини-квиз (док 08).
 */
export default class TheoryScene extends BaseScene {
  private chapter!: TheoryChapter;
  private paraIdx = 0;
  private pageIdx = 0;

  private contentLayer!: Phaser.GameObjects.Container;
  private nav!: Phaser.GameObjects.Container;
  private progressText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'TheoryScene' });
  }

  init(data: { chapterId: string; paraIdx?: number }): void {
    this.chapter = getChapter(data.chapterId);
    const saved = readingProgress[this.chapter.id];
    this.paraIdx = data.paraIdx ?? saved?.paraIdx ?? 0;
    this.pageIdx = saved?.pageIdx ?? 0;
    // защита от устаревшего сохранения
    const para = this.chapter.paras[this.paraIdx];
    if (!para) {
      this.paraIdx = 0;
      this.pageIdx = 0;
    } else if (this.pageIdx >= para.pages.length) {
      this.pageIdx = 0;
    }
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('lair');

    const y0 = FIELD_TOP + 12;

    // шапка: × | Глава 1 · Параграф 1/4
    const exit = this.add.container(MARGIN + 14, y0 + 14);
    exit.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const exitBg = rr(this, 0, 0, 28, 28, 8, C.panel2, 1, C.border);
    const exitI = createIcon(this, 'x', 14, CN.textDim);
    exit.add(exitBg);
    exit.add(exitI);
    exit.on('pointerup', () => this.scene.start('LairScene', { openChapter: this.chapter.id }));

    txt(this, MARGIN + 40, y0 + 4, `Глава ${this.chapter.num} · ${this.chapter.title}`, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0);
    this.progressText = txt(this, MARGIN + 40, y0 + 26, '', FS.micro, C.textDim).setOrigin(0, 0);

    // прогресс-бар параграфа
    const barY = y0 + 44;
    const bar = rr(this, MARGIN + SCREEN_W / 2, barY, SCREEN_W, 6, 3, C.panel3);
    void bar;

    // контент
    this.contentLayer = this.add.container(0, 0);
    this.nav = this.add.container(0, 0);
    this.renderPage();

    // нижние кнопки навигации
    const ny = FIELD_BOTTOM - 40;
    const back = makeButton(this, {
      x: MARGIN + 90,
      y: ny,
      w: 160,
      h: 42,
      label: '← Назад',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textBright,
      fontSize: FS.small,
      onClick: () => this.goPage(-1),
    });
    const next = makeButton(this, {
      x: MARGIN + SCREEN_W - 90,
      y: ny,
      w: 160,
      h: 42,
      label: 'Далее →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.small,
      onClick: () => this.goPage(1),
    });
    this.nav.add(back);
    this.nav.add(next);
    this.updateNav();

    this.cameras.main.fadeIn(150, 7, 11, 24);
  }

  private renderPage(): void {
    this.contentLayer.removeAll(true);
    const para = this.chapter.paras[this.paraIdx];
    const page = para.pages[this.pageIdx];

    const x = MARGIN + 16;
    const y = FIELD_TOP + 96;
    const w = SCREEN_W - 32;

    // заголовок параграфа
    const title = txt(this, x, y, para.title, FS.h, C.textBright, { fontStyle: '800', wordWrap: { width: w } });
    this.contentLayer.add(title);
    const hl = rr(this, x, y + 40, 44, 4, 2, C.accent);
    this.contentLayer.add(hl);

    // правило-врезка (рендер 04): минимум «что запомнить» на странице
    const ruleY = y + 58;
    const rule = rr(this, x + w / 2, ruleY + 26, w, 56, 10, 0x0d1a2e, 1, C.accent);
    rule.setAlpha(0.94);
    this.contentLayer.add(rule);
    const ruleIc = createIcon(this, 'book', 18, C.accent);
    ruleIc.setPosition(x + 22, ruleY + 26);
    this.contentLayer.add(ruleIc);
    const ruleTxt = txt(this, x + 38, ruleY + 14, 'ПРАВИЛО', FS.micro, C.cyanSoft, { fontStyle: '800', letterSpacing: 1 }).setOrigin(0, 0.5);
    this.contentLayer.add(ruleTxt);
    const ruleBody = txt(this, x + 38, ruleY + 40, ruleText(para.title, this.pageIdx), FS.small, '#dbe7ff', { fontStyle: '600', wordWrap: { width: w - 54 }, lineSpacing: 2 }).setOrigin(0, 0.5);
    this.contentLayer.add(ruleBody);

    // текст
    const body = txt(this, x, ruleY + 72, page, FS.base, '#dbe7ff', { wordWrap: { width: w }, lineSpacing: 7 });
    body.setAlpha(0);
    this.contentLayer.add(body);
    this.tweens.add({ targets: body, alpha: 1, x: x + 6, duration: 260, ease: 'Cubic.easeOut' });

    // номер параграфа и страницы
    this.progressText.setText(
      `Параграф ${this.paraIdx + 1}/${this.chapter.paras.length} · страница ${this.pageIdx + 1}/${para.pages.length} · «${para.title}»`,
    );

    // карта навыка, которую откроет параграф
    const unlock = makeChip(this, {
      x: MARGIN + 10,
      y: FIELD_BOTTOM - 150,
      label: `Откроет карту: ${para.unlocks.join(' · ')}`,
      icon: 'card',
      iconColor: C.purple,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.violetSoft,
      fontSize: FS.micro,
    });
    this.contentLayer.add(unlock);
  }

  private goPage(dir: number): void {
    const para = this.chapter.paras[this.paraIdx];

    if (dir > 0) {
      if (this.pageIdx < para.pages.length - 1) {
        this.pageIdx++;
      } else if (this.paraIdx < this.chapter.paras.length - 1) {
        this.paraIdx++;
        this.pageIdx = 0;
      } else {
        // последняя страница последнего параграфа → мини-квиз
        this.save();
        this.scene.start('QuizScene', { chapterId: this.chapter.id, mode: 'quiz' });
        return;
      }
    } else {
      if (this.pageIdx > 0) {
        this.pageIdx--;
      } else if (this.paraIdx > 0) {
        this.paraIdx--;
        this.pageIdx = this.chapter.paras[this.paraIdx].pages.length - 1;
      }
    }

    this.save();
    this.updateNav();
    this.renderPage();
    this.cameras.main.flash(120, 10, 16, 30);
  }

  private updateNav(): void {
    const para = this.chapter.paras[this.paraIdx];
    const isLast = this.pageIdx === para.pages.length - 1 && this.paraIdx === this.chapter.paras.length - 1;
    const nextBtn = this.nav.list[1] as Phaser.GameObjects.Container;
    const nextLabel = nextBtn.list[1] as Phaser.GameObjects.Text;
    nextLabel.setText(isLast ? 'Мини-квиз →' : 'Далее →');
  }

  private save(): void {
    readingProgress[this.chapter.id] = { paraIdx: this.paraIdx, pageIdx: this.pageIdx };
  }
}
