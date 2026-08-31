import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R } from '../core/tokens';
import { generateCandles } from '../data/scenario';
import { getTask } from '../data/mockTasks';
import { formatStopwatch, mockOpponents, payoutFor, prizePool, rankRound, seasonPointsFor, type TournamentResult } from '../data/tournament';
import type { TaskDef } from '../data/types';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { sfx } from '../audio/Sfx';
import { playerStore } from '../state/playerStore';
import { CandleChart } from '../widgets/CandleChart';
import { BaseScene } from './BaseScene';

interface BotSeat {
  nick: string;
  level: number;
  joined: boolean;
  arriveAt: number;
}

const BOT_NAMES = ['crypto_master', 'redline_77', 'market_wizard', 'echo_chamber', 'hares_pocket', 'dark_whale', 'signal_hermit'];
const WINDOW_SEC = 5 * 60;

type Phase = 'waiting' | 'round' | 'table' | 'summary';

/**
 * Комната турнира: ожидание стола 8/8 → раунд (окно 5:00, личный секундомер)
 * → таблица раунда → итоги с выплатами. Мок: остальные 7 — симуляция.
 */
export default class TournamentRoomScene extends BaseScene {
  private entryFee = 300;
  private task!: TaskDef;

  private phase: Phase = 'waiting';
  private bots: BotSeat[] = [];
  private joinedBots = 0;

  private layer!: Phaser.GameObjects.Container;
  private seatContainers: Phaser.GameObjects.Container[] = [];
  private startBtn!: Phaser.GameObjects.Container;
  private startLabel!: Phaser.GameObjects.Text;

  // раунд
  private started = false;
  private answered = false;
  private selectedOption: string | null = null;
  private elapsed = 0;
  private windowLeft = WINDOW_SEC;
  private windowTimer?: Phaser.Time.TimerEvent;
  private stopwatchTimer?: Phaser.Time.TimerEvent;
  private windowText!: Phaser.GameObjects.Text;
  private stopwatchText!: Phaser.GameObjects.Text;
  private optionBgs = new Map<string, any>();
  private optionContainers = new Map<string, Phaser.GameObjects.Container>();
  private chart!: CandleChart;
  private questionLayer!: Phaser.GameObjects.Container;

  private playerResult: TournamentResult | null = null;
  private doneBtn!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'TournamentRoomScene' });
  }

  init(data: { entryFee?: number; taskId?: string }): void {
    this.entryFee = data.entryFee ?? 300;
    this.task = getTask(data.taskId ?? 'task-l3-indicator-cult');
    this.phase = 'waiting';
    this.started = false;
    this.answered = false;
    this.selectedOption = null;
    this.elapsed = 0;
    this.windowLeft = WINDOW_SEC;
    this.playerResult = null;
    this.seatContainers = [];
    this.optionBgs.clear();
    this.optionContainers.clear();
    this.joinedBots = 0;
    this.bots = BOT_NAMES.map((nick, i) => ({
      nick,
      level: 8 + ((i * 7) % 40),
      joined: false,
      arriveAt: 800 + i * 420,
    }));
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('arena');
    this.layer = this.add.container(0, 0);
    this.buildWaiting();
    this.cameras.main.fadeIn(180, 7, 11, 24);
  }

  // ------------------------------------------------------------ waiting

  private buildWaiting(): void {
    this.layer.removeAll(true);
    this.phase = 'waiting';

    const y0 = FIELD_TOP + 14;
    const back = this.add.container(MARGIN + 14, y0 + 14);
    back.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const backBg = rr(this, 0, 0, 28, 28, 8, C.panel2, 1, C.border);
    const backI = createIcon(this, 'x', 14, CN.textDim);
    back.add(backBg);
    back.add(backI);
    back.on('pointerup', () => this.leaveQueue());
    this.layer.add(back);

    txt(this, MARGIN + 40, y0 + 4, 'ОЖИДАНИЕ СТОЛА', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);
    const fee = makeChip(this, { x: GAME_W - MARGIN, y: y0 + 14, label: `взнос ${this.entryFee}`, icon: 'coin', iconColor: C.gold, fill: C.panel2, stroke: C.border, textColor: C.amberSoft, fontSize: FS.small });
    this.layer.add(fee);

    // стол: 8 мест
    const tableY = y0 + 120;
    const tableBg = rr(this, GAME_W / 2, tableY, SCREEN_W, 250, R.xl, C.panel2, 1, C.border);
    this.layer.add(tableBg);
    txt(this, GAME_W / 2, tableY - 92, 'СТОЛ №1 · SIT-AND-GO', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0.5);

    const seatSize = 74;
    const gap = (SCREEN_W - 4 * seatSize) / 5;
    this.seatContainers = [];
    for (let i = 0; i < 8; i++) {
      const col = i % 4;
      const row = i < 4 ? 0 : 1;
      const x = MARGIN + gap + seatSize / 2 + col * (seatSize + gap);
      const y = tableY - 34 + row * 130;
      this.seatContainers.push(this.buildSeat(x, y, seatSize, i));
    }

    // счётчик
    this.startBtn = makeButton(this, {
      x: GAME_W / 2,
      y: tableY + 160,
      w: SCREEN_W - 60,
      h: 46,
      label: 'НАЧАТЬ РАУНД',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      onClick: () => this.startRound(),
    });
    this.startLabel = this.startBtn.list[1] as Phaser.GameObjects.Text;
    this.startBtn.setData('enabled', false);
    this.startBtn.setAlpha(0.5);
    this.layer.add(this.startBtn);

    const leave = makeButton(this, {
      x: GAME_W / 2,
      y: tableY + 214,
      w: SCREEN_W - 120,
      h: 40,
      label: 'Покинуть очередь (взнос вернётся)',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.small,
      onClick: () => this.leaveQueue(),
    });
    this.layer.add(leave);

    // боты приходят
    this.bots.forEach((b) => {
      this.time.delayedCall(b.arriveAt, () => {
        b.joined = true;
        this.joinedBots++;
        const seat = this.seatContainers[this.joinedBots];
        if (seat) this.fillSeat(seat, b.nick, b.level, false);
        if (this.joinedBots >= 7) {
          this.startBtn.setData('enabled', true);
          this.startBtn.setAlpha(1);
          this.startLabel.setColor(C.cyanSoft);
          makeToast(this, 'Стол собран: 8/8. Задание будет одно на всех.');
        }
      });
    });
  }

  private buildSeat(x: number, y: number, size: number, idx: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const bg = this.add.circle(0, 0, size / 2, idx === 0 ? 0x0c2418 : C.panel3, 1);
    bg.setStrokeStyle(2, idx === 0 ? C.green : C.borderSoft, 1);
    const letter = txt(this, 0, 0, idx === 0 ? 'ВЫ' : '—', FS.base, idx === 0 ? C.greenSoft : C.textFaint, { fontStyle: '800' }).setOrigin(0.5);
    const sub = txt(this, 0, size / 2 + 10, idx === 0 ? 'lvl 12' : 'ждёт…', FS.micro, C.textFaint).setOrigin(0.5);
    c.add(bg);
    c.add(letter);
    c.add(sub);
    this.layer.add(c);
    return c;
  }

  private fillSeat(seat: Phaser.GameObjects.Container, nick: string, level: number, isPlayer: boolean): void {
    const letters = seat.list[1] as Phaser.GameObjects.Text;
    const sub = seat.list[2] as Phaser.GameObjects.Text;
    letters.setText(nick.slice(0, 3).toUpperCase());
    letters.setColor(isPlayer ? C.greenSoft : C.cyanSoft);
    sub.setText(`lvl ${level}`);
    sub.setColor(C.textDim);
    this.tweens.add({ targets: seat, scaleX: 1.12, scaleY: 1.12, duration: 120, yoyo: true, ease: 'Back.easeOut' });
  }

  private leaveQueue(): void {
    if (this.phase === 'waiting') {
      playerStore.getState().addCoins(this.entryFee);
      makeToast(this, `Взнос ${this.entryFee} возвращён`);
    }
    this.scene.start('TournamentScene');
  }

  // ------------------------------------------------------------ round

  private startRound(): void {
    if (this.phase !== 'waiting' || this.joinedBots < 7) {
      makeToast(this, 'Стол ещё не собран — 8/8');
      return;
    }
    this.phase = 'round';
    this.layer.removeAll(true);
    sfx.open();
    this.startRoundUi();
  }

  private startRoundUi(): void {
    const y0 = FIELD_TOP + 14;
    txt(this, MARGIN, y0, 'РАУНД 1/1 · ОДНО ЗАДАНИЕ НА ВСЕХ', FS.base, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);

    // окно раунда
    const winBg = rr(this, MARGIN + 120, y0 + 40, 130, 34, 10, 0x1a1026, 1, C.purple);
    const winIcon = createIcon(this, 'target', 16, C.violet);
    winIcon.setPosition(MARGIN + 78, y0 + 40);
    this.windowText = txt(this, MARGIN + 120, y0 + 40, formatStopwatch(this.windowLeft), FS.base, C.violetSoft, { fontStyle: '800' }).setOrigin(0.5);
    void winBg;
    void winIcon;

    // секундомер — в шапке раунда
    const swBg = rr(this, GAME_W - MARGIN - 90, y0 + 40, 120, 34, 10, C.panel2, 1, C.accent);
    this.stopwatchText = txt(this, GAME_W - MARGIN - 90, y0 + 40, '00:00.0', FS.base, C.cyanSoft, { fontStyle: '800' }).setOrigin(0.5);
    void swBg;
    txt(this, GAME_W - MARGIN - 90, y0 + 62, 'личный', FS.micro, C.textFaint).setOrigin(0.5);

    // задание скрыто до «Начать» (док 17 §4: нет преимущества в чтении)
    const hidden = rr(this, GAME_W / 2, FIELD_TOP + 300, SCREEN_W - 40, 180, R.lg, C.panel, 1, C.border);
    this.questionLayer = this.add.container(0, 0);
    this.questionLayer.add(hidden);
    const lock = createIcon(this, 'lock', 34, CN.textDim);
    lock.setPosition(GAME_W / 2, FIELD_TOP + 260);
    const hint = txt(this, GAME_W / 2, FIELD_TOP + 310, 'Задание откроется после «Начать»\nЛичный секундомер запустится сразу', FS.small, C.textDim, { align: 'center', lineSpacing: 5 }).setOrigin(0.5);
    this.questionLayer.add(lock);
    this.questionLayer.add(hint);
    this.layer.add(this.questionLayer);

    const go = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 56,
      w: SCREEN_W,
      h: 48,
      label: 'НАЧАТЬ РАУНД',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.base,
      onClick: () => this.revealTask(),
    });
    this.layer.add(go);

    // тик окна
    this.windowTimer = this.time.addEvent({
      delay: 1000,
      repeat: WINDOW_SEC - 1,
      callback: () => {
        this.windowLeft = Math.max(0, this.windowLeft - 1);
        this.windowText.setText(formatStopwatch(this.windowLeft));
        if (this.windowLeft <= 0) this.forceSubmit();
      },
    });
  }

  private revealTask(): void {
    if (this.started || this.phase !== 'round') return;
    this.started = true;
    this.questionLayer.removeAll(true);
    this.buildTaskUi();

    this.stopwatchTimer = this.time.addEvent({
      delay: 100,
      repeat: -1,
      callback: () => {
        this.elapsed += 0.1;
        this.stopwatchText.setText(formatStopwatch(this.elapsed));
      },
    });
  }

  private buildTaskUi(): void {
    // мини-браузер: терминал + вопрос (то же задание, что в практике)
    const by = FIELD_TOP + 76;
    const bh = 270;
    const win = rr(this, MARGIN + SCREEN_W / 2, by + bh / 2, SCREEN_W, bh, R.lg, C.panel, 1, C.border);
    const titleY = by + 14;
    txt(this, MARGIN + 60, titleY, `signal://arena/${this.task.id.split('-')[1].toUpperCase()}`, FS.micro, C.textDim).setOrigin(0.5);
    void win;

    this.chart = new CandleChart(this, MARGIN + 10, by + 34, SCREEN_W - 20, bh - 44);
    this.chart.setSeries(generateCandles(this.task.chart));
    void this.chart.playReveal(1800);

    // вопрос
    const qy = by + bh + 12;
    const qBg = rr(this, GAME_W / 2, qy + 34, SCREEN_W, 74, 12, C.panel2, 1, C.border);
    txt(this, MARGIN + 12, qy + 12, 'ВОПРОС РАУНДА', FS.micro, C.cyanSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 12, qy + 38, this.task.question, FS.small, C.textBright, { fontStyle: '600', wordWrap: { width: SCREEN_W - 24 } }).setOrigin(0, 0.5);
    void qBg;

    // варианты
    const opts = (this.task.options ?? []).slice(0, 4);
    const startY = qy + 96;
    const h = 40;
    const gap = 5;
    opts.forEach((o, i) => {
      const yy = startY + i * (h + gap);
      const c = this.add.container(MARGIN + SCREEN_W / 2, yy + h / 2);
      const bg = rr(this, 0, 0, SCREEN_W, h, 9, C.panel, 1, C.borderSoft);
      const letter = this.add.circle(-SCREEN_W / 2 + 20, 0, 11, C.panel3, 1);
      const lt = txt(this, -SCREEN_W / 2 + 20, 0, o.letter, FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0.5);
      const label = txt(this, -SCREEN_W / 2 + 38, 0, o.label, FS.micro, C.textBright, { wordWrap: { width: SCREEN_W - 50 } }).setOrigin(0, 0.5);
      c.add(bg);
      c.add(letter);
      c.add(lt);
      c.add(label);
      this.optionBgs.set(o.id, bg);
      this.optionContainers.set(o.id, c);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.pickOption(o.id));
      this.layer.add(c);
    });

    // кнопка готово
    this.doneBtn = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 46,
      w: SCREEN_W,
      h: 42,
      label: 'ГОТОВО',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.base,
      onClick: () => this.submitRound(),
    });
    this.doneBtn.setData('enabled', false);
    this.doneBtn.setAlpha(0.5);
    this.layer.add(this.doneBtn);
  }

  private pickOption(id: string): void {
    if (this.answered || !this.started) return;
    this.selectedOption = id;
    (this.task.options ?? []).forEach((o) => {
      const bg = this.optionBgs.get(o.id);
      const c = this.optionContainers.get(o.id);
      const sel = o.id === id;
      bg.setStrokeStyle(sel ? 2 : 1, sel ? C.accent : C.borderSoft, 1);
      bg.setFillStyle(sel ? C.panel3 : C.panel, 1);
      if (sel) this.tweens.add({ targets: c, scaleX: 1.012, duration: 100, yoyo: true });
    });
    this.doneBtn.setData('enabled', true);
    this.doneBtn.setAlpha(1);
  }

  private submitRound(): void {
    if (this.answered || !this.started) return;
    this.answered = true;
    this.stopwatchTimer?.remove();
    this.windowTimer?.remove();

    const st = playerStore.getState();
    const opt = (this.task.options ?? []).find((o) => o.id === this.selectedOption);
    const score = opt?.weight ?? 0;

    this.playerResult = {
      nick: st.nick,
      avatar: st.avatar,
      level: st.level,
      score,
      timeSec: Math.round(this.elapsed * 10) / 10,
      isPlayer: true,
    };
    this.showTable();
  }

  /** Окно раунда истекло без ответа: скор 0, но не вылет (док 17 §4). */
  private forceSubmit(): void {
    if (this.answered) return;
    this.answered = true;
    this.stopwatchTimer?.remove();
    const st = playerStore.getState();
    this.playerResult = {
      nick: st.nick,
      avatar: st.avatar,
      level: st.level,
      score: 0,
      timeSec: WINDOW_SEC,
      isPlayer: true,
    };
    this.windowText.setText('00:00.0');
    makeToast(this, 'Окно раунда закрыто — скор 0 (взнос сгорает)');
    this.showTable();
  }

  // ------------------------------------------------------------ table + summary

  private showTable(): void {
    this.phase = 'table';
    this.layer.removeAll(true);

    const results = rankRound([this.playerResult!, ...mockOpponents(`t-${this.task.id}-${this.playerResult!.score}`, 7, this.playerResult!)]);
    const myPlace = results.findIndex((r) => r.isPlayer) + 1;

    const y0 = FIELD_TOP + 14;
    txt(this, MARGIN, y0, 'ТАБЛИЦА РАУНДА', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);
    txt(this, MARGIN, y0 + 30, 'Скор → личное время → старт', FS.micro, C.textDim).setOrigin(0, 0);

    const listY = y0 + 72;
    results.forEach((r, i) => {
      const yy = listY + i * 44;
      const isP = r.isPlayer;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 38, 8, isP ? C.panel3 : C.panel, 1, isP ? C.accent : C.borderSoft);
      const place = txt(this, MARGIN + 18, yy, `#${i + 1}`, FS.base, i === 0 ? '#f5c542' : C.textDim, { fontStyle: '900' }).setOrigin(0, 0.5);
      const who = txt(this, MARGIN + 62, yy, isP ? `${r.nick} (вы)` : r.nick, FS.small, isP ? C.cyanSoft : C.textBright, { fontStyle: isP ? '800' : '600' }).setOrigin(0, 0.5);
      const lvl = txt(this, MARGIN + 240, yy, `lvl ${r.level}`, FS.micro, C.textFaint).setOrigin(0, 0.5);
      const score = txt(this, GAME_W - MARGIN - 160, yy, `${r.score}`, FS.base, r.score >= 95 ? C.greenSoft : r.score >= 80 ? C.amberSoft : C.textBright, { fontStyle: '800' }).setOrigin(0.5);
      const time = txt(this, GAME_W - MARGIN - 60, yy, formatStopwatch(r.timeSec), FS.micro, C.textDim).setOrigin(0.5);
      void bg;
      void who;
      void lvl;
      void score;
      void time;
      void place;
    });

    const pool = payoutFor(myPlace, this.entryFee, 8);
    const pts = seasonPointsFor(myPlace);
    const next = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 56,
      w: SCREEN_W,
      h: 46,
      label: `ИТОГИ · ${myPlace}-е место · +${pool} монет · +${pts} очков`,
      fill: C.panel3,
      stroke: C.gold,
      textColor: C.amberSoft,
      fontSize: FS.base,
      onClick: () => this.showSummary(myPlace, pool, pts),
    });
    this.layer.add(next);
  }

  private showSummary(place: number, pool: number, pts: number): void {
    this.phase = 'summary';
    this.layer.removeAll(true);

    const st = playerStore.getState();
    st.addCoins(pool);
    st.addSig(pts); // мок: сезонные очки → $SIG-дозы (док 15 §4)
    if (place === 1) sfx.win();
    else if (pool > 0) sfx.coin();
    else sfx.wrong();

    const y0 = FIELD_TOP + 30;
    const great = place <= 2;
    const title = txt(this, GAME_W / 2, y0, great ? 'ОТЛИЧНАЯ ИГРА' : 'РАУНД ЗАВЕРШЁН', FS.h, great ? '#f5c542' : C.textBright, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
    this.layer.add(title);

    const big = txt(this, GAME_W / 2, y0 + 80, `${place}`, 56, place === 1 ? '#f5c542' : place <= 3 ? C.cyanSoft : C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    this.layer.add(big);
    txt(this, GAME_W / 2, y0 + 128, `место из 8 · +${pool} монет · +${pts} $SIG-очков`, FS.base, C.textDim).setOrigin(0.5);

    const payoutChip = makeChip(this, {
      x: GAME_W / 2,
      y: y0 + 176,
      label: `Пул: ${prizePool(this.entryFee, 8)} монет · выплаты 1–7 мест (35–2%)`,
      icon: 'star',
      iconColor: C.gold,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.amberSoft,
      fontSize: FS.micro,
    });
    this.layer.add(payoutChip);

    const again = makeButton(this, {
      x: GAME_W / 2 - 96,
      y: FIELD_BOTTOM - 70,
      w: 176,
      h: 44,
      label: 'Ещё раунд',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      onClick: () => this.enterQueueAgain(),
    });
    const arena = makeButton(this, {
      x: GAME_W / 2 + 96,
      y: FIELD_BOTTOM - 70,
      w: 176,
      h: 44,
      label: 'На Арену',
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textBright,
      onClick: () => this.scene.start('ArenaScene'),
    });
    this.layer.add(again);
    this.layer.add(arena);

    // сущность не при чём: здесь показываем «стек» за столом
    const note = txt(this, GAME_W / 2, FIELD_BOTTOM - 28, 'Доли: 35/20/12/8/5/3/2% · сезонные очки: 8/5/3/1 · рейк 15%', FS.micro, C.textFaint).setOrigin(0.5);
    this.layer.add(note);
  }

  private enterQueueAgain(): void {
    const st = playerStore.getState();
    if (st.coins < this.entryFee) {
      makeToast(this, 'Не хватает монет на новый взнос');
      this.scene.start('ArenaScene');
      return;
    }
    st.addCoins(-this.entryFee);
    this.scene.restart({ entryFee: this.entryFee, taskId: this.task.id });
  }
}
