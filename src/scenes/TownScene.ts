import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FONT_DISP, FONT_MONO, FS } from '../core/tokens';
import { createIcon, type IconKind } from '../ui/IconFactory';
import { cutRect, makeButton, makeChip, pinnedByTape, rr, txt, txtDisp } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { candleGlow, fogBand, stamp, tape } from '../ui/Grunge';
import { playerStore } from '../state/playerStore';
import { entityArtKey, tx } from '../ui/Atlas';
import { MOCK_TASKS } from '../data/mockTasks';
import { BaseScene } from './BaseScene';

let alleyOpen = false;

/**
 * ХАБ «Стена города»: панорамная лента (art/pano) с параллаксом и туманом,
 * три «двери» разделов, плитки-точки города, рекомендованное испытание,
 * подворотня. Состав элементов — как в прототипе (док 18 §2.1), оформление — «Бункер».
 */
export default class TownScene extends BaseScene {
  constructor() {
    super({ key: 'TownScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('town');

    const y0 = FIELD_TOP + 10;

    // ─── заголовок как на рефе: киккер + капс
    txt(this, MARGIN, y0 + 2, 'CITY HUB · СМЕНА 42', 10, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN, y0 + 24, 'ДОБРО ПОЖАЛОВАТЬ', 21, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1 }).setOrigin(0, 0.5);
    txt(this, MARGIN, y0 + 46, '«Рынок стабилен. Это подозрительно.»', FS.micro, C.textFaint).setOrigin(0, 0.5);

    // ─── чипы справа: компас рынка, Plaza, Лидерборд
    const fearChip = makeChip(this, { x: 0, y: 0, label: 'СТРАХ 34', icon: 'eye', iconColor: C.amber, fill: C.panel2, stroke: C.borderSoft, textColor: C.amberSoft, fontSize: FS.micro });
    fearChip.setPosition(GAME_W - MARGIN - Number(fearChip.getData('w')) / 2, y0 + 2);
    const plazaChip = makeChip(this, { x: 0, y: 0, label: 'ПЛОЩАДЬ', icon: 'flag', iconColor: C.purple, fill: C.panel2, stroke: C.borderSoft, textColor: C.violetSoft, fontSize: FS.micro });
    plazaChip.setPosition(GAME_W - MARGIN - Number(plazaChip.getData('w')) / 2, y0 + 28);
    plazaChip.setInteractive(new Phaser.Geom.Rectangle(-plazaChip.getData('w') / 2, -14, plazaChip.getData('w'), 28), Phaser.Geom.Rectangle.Contains);
    plazaChip.on('pointerup', () => this.scene.start('PlazaScene'));
    const lbChip = makeChip(this, { x: 0, y: 0, label: 'ЛИДЕРБОРД', icon: 'star', iconColor: C.gold, fill: C.panel2, stroke: C.borderSoft, textColor: '#f4c96e', fontSize: FS.micro });
    lbChip.setPosition(GAME_W - MARGIN - Number(lbChip.getData('w')) / 2 - Number(plazaChip.getData('w')) - 8, y0 + 28);
    lbChip.setInteractive(new Phaser.Geom.Rectangle(-lbChip.getData('w') / 2, -14, lbChip.getData('w'), 28), Phaser.Geom.Rectangle.Contains);
    lbChip.on('pointerup', () => this.scene.start('LeaderboardScene'));

    // ─── панорамная лента города (пасхалки + туман) — «окно» в 1456px-панораму
    const panoH = 150;
    const panoY = y0 + 62;
    const panoKey = tx(this, 'pano-01-coronation-plaza');
    rr(this, GAME_W / 2, panoY + panoH / 2, SCREEN_W, panoH, 2, 0x0d0e10, 1, C.border);
    if (panoKey) {
      const frame = this.add.graphics();
      const fr = this.textures.get(panoKey).get();
      const ratio = fr.width / fr.height;
      const img = this.add.image(0, 0, panoKey);
      const dispW = SCREEN_W - 6;
      const dispH = Math.max(panoH - 6, dispW / ratio);
      img.setDisplaySize(dispW, dispH);
      img.setPosition(GAME_W / 2, panoY + panoH / 2);
      const mask = this.make.graphics();
      mask.fillRect(MARGIN + 3, panoY + 3, SCREEN_W - 6, panoH - 6);
      img.setMask(mask.createGeometryMask());
      void frame;
      // тёплый досвет + лёгкое вертикальное дыхание «камеры»
      const lift = this.add.rectangle(GAME_W / 2, panoY + panoH / 2, SCREEN_W - 6, panoH - 6, 0xb9f22c, 0.05).setBlendMode(Phaser.BlendModes.ADD);
      mask.fillRect(0, 0, 0, 0);
      void lift;
      if (dispH > panoH - 6) {
        const range = (dispH - (panoH - 6)) / 2;
        this.tweens.add({ targets: img, y: panoY + panoH / 2 - range, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      // подпись-вывеска поверх панорамы
      const sign = txt(this, GAME_W / 2, panoY + 14, 'СИГНАЛ-СИТИ · 03:12 · ВЕТЕР С БИРЖИ', 10, '#d9e0d0', { fontFamily: FONT_MONO, backgroundColor: 'rgba(10,11,13,.72)', padding: { x: 8, y: 3 } }).setOrigin(0.5, 0);
      void sign;
    } else {
      txt(this, GAME_W / 2, panoY + panoH / 2, 'ПАНОРАМА ГОРОДА · АРТ-СЛОЙ', FS.small, C.textFaint).setOrigin(0.5);
    }
    fogBand(this, panoY + panoH - 20, { alpha: 0.09, count: 2, depth: 30, tint: 0x9fb0a0 });
    candleGlow(this, MARGIN + 16, panoY + 12, 0.55);

    // ─── три «двери» разделов
    const yDoors = panoY + panoH + 14;
    const cardW = (SCREEN_W - 20) / 3;
    const sections: { key: string; label: string; desc: string; icon: IconKind; color: number; badge?: string }[] = [
      { key: 'LairScene', label: 'ЛОГОВО', desc: 'теория · экзамены', icon: 'book', color: C.blue },
      { key: 'ArenaScene', label: 'АРЕНА', desc: 'испытания', icon: 'arena', color: C.red, badge: 'ЕСТЬ ДЕЛО' },
      { key: 'BazaarScene', label: 'БДАЗАР', desc: 'оформление', icon: 'bazaar', color: C.gold },
    ];

    sections.forEach((s, i) => {
      const x = MARGIN + i * (cardW + 10) + cardW / 2;
      const card = this.add.container(x, yDoors);
      const bg = rr(this, 0, 0, cardW, 148, 2, C.panel, 1, C.borderSoft);
      card.add(bg);
      // верхняя табличка-крыльцо
      card.add(cutRect(this, 0, -74, cardW - 18, 22, 6, 0x111316, 1, C.borderSoft));
      const icon = createIcon(this, s.icon, 30, s.color, { tier: 1 });
      icon.setPosition(0, -18);
      card.add(icon);
      const label = txt(this, 0, 22, s.label, 15, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 3 }).setOrigin(0.5);
      card.add(label);
      const desc = txt(this, 0, 42, s.desc, FS.micro, C.textDim).setOrigin(0.5);
      card.add(desc);

      if (s.badge) {
          const st2 = stamp(this, 0, 58, s.badge, { color: C.red, size: 10, angle: -4 });
        card.add(st2);
      }

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => {
        this.tweens.add({ targets: card, y: yDoors - 3, duration: 90 });
        bg.setStrokeStyle(1.2, C.accent, 1);
      });
      bg.on('pointerout', () => {
        this.tweens.add({ targets: card, y: yDoors, duration: 90 });
        bg.setStrokeStyle(1, C.borderSoft, 1);
      });
      bg.on('pointerup', () => {
        this.scene.start(s.key);
      });
    });
    pinnedByTape(this, MARGIN + cardW / 2, yDoors - 74, -5);

    // ─── рекомендованное испытание
    const st = playerStore.getState();
    const byTopic = (t: string): { attempts: number; best: number; last: number } => st.topics[t] ?? { attempts: 0, best: 0, last: 0 };
    let recTask = MOCK_TASKS[0];
    let recScore = -1;
    MOCK_TASKS.forEach((t) => {
      const s0 = byTopic(t.topicId);
      const rank = s0.attempts * 2 - s0.best / 50 + (s0.best < 90 ? 6 : 0);
      if (rank > recScore) {
        recScore = rank;
        recTask = t;
      }
    });
    const recStat = byTopic(recTask.topicId);
    const dY = yDoors + 74 + 16 + 59;
    const dW = SCREEN_W;
    this.add.rectangle(GAME_W / 2, dY, dW, 118, 0x11140f, 0.97);
    const dFrame = this.add.graphics();
    dFrame.lineStyle(1.2, C.accentDeep, 0.9);
    dFrame.strokeRect(GAME_W / 2 - dW / 2, dY - 59, dW, 118);
    // «уголки» как в референсе
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      dFrame.lineStyle(2, C.accent, 0.95);
      dFrame.beginPath();
      dFrame.moveTo(GAME_W / 2 + (dW / 2 - 14) * sx, dY + 58 * sy);
      dFrame.lineTo(GAME_W / 2 + (dW / 2) * sx, dY + 58 * sy);
      dFrame.lineTo(GAME_W / 2 + (dW / 2) * sx, dY + (58 - 14) * sy);
      dFrame.strokePath();
    });
    void dFrame;

    const target = createIcon(this, 'target', 30, C.accent, { tier: 1 });
    target.setPosition(MARGIN + 34, dY - 16);
    txt(this, MARGIN + 62, dY - 42, 'РЕКОМЕНДОВАННОЕ ИСПЫТАНИЕ', 10, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 62, dY - 14, `${recTask.topic} · L${recTask.level} · vs ${recTask.entity}`, FS.small, C.textBright, { fontStyle: '700' }).setOrigin(0, 0.5);
    const recMeta = recStat.attempts ? `лучший ${recStat.best}/100 · попыток ${recStat.attempts}` : 'ещё не решалось · первый заход';
    txt(this, MARGIN + 62, dY + 8, recMeta, FS.micro, C.textDim).setOrigin(0, 0.5);

    // портрет сущности в блоке (малый «иконный» размер)
    const entKey = tx(this, entityArtKey(recTask.entity));
    if (entKey) {
      const pic = this.add.image(MARGIN + dW - 66, dY - 4, entKey).setDisplaySize(76, 76);
      const ring = this.add.graphics();
      ring.lineStyle(1.5, C.redDeep, 1);
      ring.strokeRoundedRect(pic.x - 40, pic.y - 40, 80, 80, 8);
      void ring;
    }

    makeButton(this, {
      x: MARGIN + 78,
      y: dY + 38,
      w: 168,
      h: 36,
      label: 'НАЧАТЬ →',
      variant: 'primary',
      fontSize: FS.small,
      onClick: () => this.scene.start('TaskScene', { taskId: recTask.id }),
    });
    makeButton(this, {
      x: MARGIN + 78 + 168 + 12 + 80,
      y: dY + 38,
      w: 160,
      h: 36,
      label: 'СМЕТЬ ОТКАЗАТЬ',
      variant: 'ghost',
      fontSize: 11,
      onClick: () => makeToast(this, 'Отказ записан. Система не обижается. Пока.'),
    });

    // ─── точки города (10 плиток)
    const pY = dY + 59 + 26;
    txt(this, MARGIN, pY, 'ТОЧКИ ГОРОДА', 10, C.textDim, { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, GAME_W - MARGIN, pY, '10 · ОТКРЫТО ПО ГЛАВАМ', 9, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(1, 0.5);
    const POINTS: { label: string; icon: IconKind; scene?: string; open: number }[] = [
      { label: 'Терминал', icon: 'terminal', scene: 'TaskScene', open: 1 },
      { label: 'Арена', icon: 'arena', scene: 'ArenaScene', open: 1 },
      { label: 'Логово', icon: 'book', scene: 'LairScene', open: 1 },
      { label: 'Бдазар', icon: 'bazaar', scene: 'BazaarScene', open: 1 },
      { label: 'Площадь', icon: 'flag', scene: 'PlazaScene', open: 1 },
      { label: 'Турниры', icon: 'shield', scene: 'TournamentScene', open: 1 },
      { label: 'Бестиарий', icon: 'skull', scene: 'BestiaryScene', open: 1 },
      { label: 'Профиль', icon: 'profile', scene: 'ProfileScene', open: 1 },
      { label: 'Подворотня', icon: 'eye', open: 3 },
      { label: 'Бэктест', icon: 'chart', open: 5 },
    ];
    const colsP = 5;
    const cw = (SCREEN_W - (colsP - 1) * 8) / colsP;
    POINTS.forEach((pt, i) => {
      const col = i % colsP;
      const row = Math.floor(i / colsP);
      const x = MARGIN + col * (cw + 8) + cw / 2;
      const y = pY + 14 + 30 + row * 78;
      const locked = st.level < pt.open;
      const c = this.add.container(x, y);
      const tileKey = tx(this, `art-tile-${i + 1}`);
      const bg = tileKey ? cutRect(this, 0, 0, cw, 66, 8, 0x0d0e10, 1, locked ? 0x22262b : C.borderSoft) : rr(this, 0, 0, cw, 66, 3, locked ? C.panel : C.panel2, 0.92, locked ? C.borderSoft : C.border);
      c.add(bg);
      if (tileKey) {
        const tile = this.add.image(0, -4, tileKey).setDisplaySize(cw - 8, 40);
        if (locked) tile.setAlpha(0.18).setTint(0x0a0b0d);
        c.add(tile);
      } else {
        const ic = createIcon(this, pt.icon, 20, locked ? CN.textFaint : C.accent);
        ic.setPosition(0, -12);
        c.add(ic);
      }
      const lb = txt(this, 0, 24, pt.label.toUpperCase(), 8, locked ? C.textFaint : C.textBright, { fontFamily: FONT_DISP, letterSpacing: 0.5, fontStyle: '600' }).setOrigin(0.5);
      c.add(lb);
      if (locked) {
        const lock = createIcon(this, 'lock', 14, 0x62686d);
        lock.setPosition(cw / 2 - 11, -22);
        c.add(lock);
      }
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => {
        if (locked) {
          makeToast(this, `Точка откроется с главой ${pt.open} (док 01 §2)`);
          return;
        }
        if (pt.scene) this.scene.start(pt.scene);
        else if (pt.label === 'Подворотня') this.openAlley();
        else makeToast(this, 'Бэктест: мок-режим для разработчика');
      });
    });

    // ─── «СВОДКА СМЕНЫ»: последние записи журнала (док 19 §2)
    const jY = pY + 176;
    txt(this, MARGIN, jY, 'СВОДКА СМЕНЫ', 10, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, GAME_W - MARGIN, jY, playerStore.getState().journal.length ? 'ЖУРНАЛ · LIME' : 'ЖУРНАЛ ПУСТ', 9, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(1, 0.5);
    const jb = rr(this, GAME_W / 2, jY + 66, SCREEN_W, 116, 2, C.panel, 1, C.borderSoft);
    void jb;
    const rec = playerStore.getState().journal.slice(0, 3);
    if (rec.length === 0) {
      txt(this, GAME_W / 2, jY + 66, 'Пусто. Первый сигнал ждёт в Терминале.', FS.small, C.textFaint).setOrigin(0.5);
    }
    rec.forEach((j, i) => {
      const y = jY + 26 + i * 34;
      txt(this, MARGIN + 14, y, j.ts, 10, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
      txt(this, MARGIN + 96, y, j.entity.toUpperCase(), FS.micro, C.textDim, { fontFamily: FONT_DISP, letterSpacing: 1 }).setOrigin(0, 0.5);
      const sc = j.score >= 95 ? '#c9ff5e' : j.score >= 80 ? '#f4c96e' : C.redSoft;
      txt(this, GAME_W - MARGIN - 14, y, `${j.score}/100`, 12, sc, { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(1, 0.5);
      if (i < 2) {
        const ln = this.add.graphics();
        ln.lineStyle(1, 0x22262b, 1);
        ln.lineBetween(MARGIN + 14, y + 17, GAME_W - MARGIN - 14, y + 17);
      }
    });

    // ─── ежедневные задания: три плитки-квитанции
    const dqY = jY + 150;
    txt(this, MARGIN, dqY, 'ДЕЖУРСТВО ДНЯ', 10, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    const dailies = [
      { title: 'РЕШТЬ СИГНАЛОВ', goal: 3, progress: Math.min(3, Object.values(st.topics).reduce((a, t) => a + t.attempts, 0)) },
      { title: 'ЧИСТАЯ ТОЧКА ≥95', goal: 1, progress: Object.values(st.topics).some((t) => t.best >= 95) ? 1 : 0 },
      { title: 'МОНЕТ НА БДАЗАРЕ', goal: 2000, progress: Math.min(2000, st.coins) },
    ];
    const dw = (SCREEN_W - 16) / 3;
    dailies.slice(0, 3).forEach((q, i) => {
      const x = MARGIN + i * (dw + 8) + dw / 2;
      const done = q.progress >= q.goal;
      const c = this.add.container(x, dqY + 40);
      const bg = cutRect(this, 0, 0, dw, 62, 6, done ? 0x151b12 : C.panel, 1, done ? C.accentDeep : C.borderSoft);
      c.add(bg);
      const ic = createIcon(this, done ? 'check' : 'bolt', 14, done ? C.accent : CN.textDim);
      ic.setPosition(-dw / 2 + 14, -14);
      c.add(ic);
      const lb = txt(this, -dw / 2 + 10, 4, q.title, 9.5, done ? '#c9ff5e' : C.textBright, { wordWrap: { width: dw - 20 }, lineSpacing: 1 }).setOrigin(0, 0.5);
      c.add(lb);
      const pg = txt(this, dw / 2 - 8, 22, `${Math.min(q.progress, q.goal)}/${q.goal}`, 9, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(1, 0.5);
      c.add(pg);
      void lb;
      void pg;
    });

    // пасхалка на стене (едва заметная, тап — тост)
    const egg = txt(this, GAME_W - MARGIN - 4, FIELD_BOTTOM - 26, 'не твои ключи — не твоя игра', 8, '#3f444a', { fontFamily: FONT_MONO, letterSpacing: 1 }).setOrigin(1, 0.5).setAngle(-90);
    egg.setInteractive({ useHandCursor: true });
    egg.on('pointerup', () => makeToast(this, 'Пасхалка 1/260. Остальные — в панорамах.'));

    // «Журнал смены» — тост-подсказка
    this.time.delayedCall(400, () => makeToast(this, 'Город: разделы + рекомендованное + 10 точек (док 18 §2.1)'));
  }

  /** Док 18 §2.2: Подворотня — вход 1 раз/день, 100 монет. */
  private openAlley(): void {
    if (alleyOpen) return;
    alleyOpen = true;
    const overlay = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(GAME_W / 2, 585, GAME_W, 1170, 0x05060a, 0.9).setInteractive();
    overlay.add(dim);
    dim.on('pointerup', () => {
      overlay.destroy();
      alleyOpen = false;
    });
    const pw = SCREEN_W - 20;
    const ph = 410;
    const panel = rr(this, GAME_W / 2, 585, pw, ph, 2, 0x101214, 1, C.border);
    overlay.add(panel);
    tape(this, GAME_W / 2 - pw / 2 + 40, 585 - ph / 2, -6).setDepth(301);
    tape(this, GAME_W / 2 + pw / 2 - 40, 585 - ph / 2, 5).setDepth(301);
    const top = 585 - ph / 2;

    const goblin = tx(this, 'world-12-revenge-wraith-world');
    if (goblin) {
      const pic = this.add.image(GAME_W / 2, top + 84, goblin).setDisplaySize(pw - 40, 120);
      const dimmer = this.add.rectangle(pic.x, pic.y, pw - 40, 120, 0x05060a, 0.35);
      overlay.add(pic);
      overlay.add(dimmer);
    }
    const ic = createIcon(this, 'eye', 40, C.violet);
    ic.setPosition(GAME_W / 2, top + (goblin ? 150 : 60));
    if (!goblin) overlay.add(ic);
    txtDisp(this, GAME_W / 2, top + (goblin ? 168 : 96), 'Подворотня', FS.h, C.textBright).setOrigin(0.5);
    txt(this, GAME_W / 2, top + (goblin ? 192 : 120), 'Вход — по решению системы: 1 раз в день · 100 монет', FS.small, C.textDim).setOrigin(0.5);
    txt(this, GAME_W / 2, top + (goblin ? 214 : 142), 'За занавесом: монеты, буст энергии или карта навыка. Иногда — пусто.', FS.micro, C.textFaint).setOrigin(0.5);

    const st = playerStore.getState();
    const spent = new Date().toISOString().slice(0, 10) === st.alleyLastAt;
    const go = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 70,
      w: pw - 48,
      h: 44,
      label: spent ? 'СЕГОДНЯ УЖЕ БЫЛ — ЗАВТРА СНОВА' : `ВОЙТИ · 100 МОНЕТ · ЗАХОДОВ: ${st.alleyPulls}`,
      variant: spent ? 'ghost' : 'primary',
      fontSize: FS.small,
      onClick: () => {
        const cur = playerStore.getState();
        if (cur.alleyLastAt === new Date().toISOString().slice(0, 10)) {
          makeToast(this, 'Подворотня: завтра снова');
          return;
        }
        if (cur.coins < 100) {
          makeToast(this, 'Не хватает 100 монет — задания на Арене');
          return;
        }
        cur.addCoins(-100, 'подворотня: вход');
        const res = playerStore.getState().pullAlley();
        const result = txt(this, GAME_W / 2, top + ph - 118, '', FS.base, '#c9ff5e', { fontStyle: '800' }).setOrigin(0.5);
        overlay.add(result);
        result.setText(res === null ? 'Пусто — система промолчала' : `Итог: ${res}`);
        makeToast(this, res === null ? 'Пусто' : `Подворотня: ${res}`);
      },
    });
    overlay.add(go);
    const close = makeButton(this, {
      x: GAME_W / 2,
      y: top + ph - 24,
      w: pw / 2,
      h: 32,
      label: 'УЙТИ',
      variant: 'ghost',
      fontSize: FS.micro,
      onClick: () => {
        overlay.destroy();
        alleyOpen = false;
      },
    });
    overlay.add(close);
  }
}
