import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_H, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R } from '../core/tokens';
import { myRow, seasonTable, type LeaderRow } from '../data/leaderboard';
import { createIcon, type IconKind } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

const RANK_META: { color: number; text: string; icon: IconKind }[] = [
  { color: C.gold, text: '#ffd76a', icon: 'star' },
  { color: 0xc0c8d8, text: '#dbe3f0', icon: 'star' },
  { color: 0xcd7f32, text: '#f0b58a', icon: 'star' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
  { color: C.accent, text: C.cyanSoft, icon: 'target' },
];

/** Лидерборд: один глобальный топ сезона, без чата (док 17 §6). */
export default class LeaderboardScene extends BaseScene {
  constructor() {
    super({ key: 'LeaderboardScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('profile');

    const y0 = FIELD_TOP + 14;
    txt(this, MARGIN, y0, 'ЛИДЕРБОРД', 22, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);
    txt(this, MARGIN, y0 + 30, 'Сезон 1 «Бычий» · сезонные очки · без чата', FS.small, C.textDim).setOrigin(0, 0);

    const back = makeChip(this, { x: GAME_W - MARGIN, y: y0 + 14, label: 'Назад', icon: 'x', iconColor: CN.textDim, fill: C.panel2, stroke: C.border, textColor: C.textDim, fontSize: FS.small });
    back.setInteractive(new Phaser.Geom.Rectangle(-back.getData('w') / 2, -back.getData('h') / 2, back.getData('w'), back.getData('h')), Phaser.Geom.Rectangle.Contains);
    back.on('pointerup', () => this.scene.start('TownScene'));

    const rows = seasonTable();
    const me = myRow(rows);

    // ---- твой ранг + прогресс до следующего места
    if (me) {
      const pY = y0 + 108;
      const bg = rr(this, GAME_W / 2, pY, SCREEN_W, 84, R.lg, C.panel2, 1, C.accent);
      bg.setAlpha(0.94);
      const rankIcon = createIcon(this, RANK_META[me.place - 1]?.icon ?? 'target', 26, RANK_META[me.place - 1]?.color ?? C.accent);
      rankIcon.setPosition(MARGIN + 34, pY - 18);
      txt(this, MARGIN + 60, pY - 26, `#${me.place} · ${me.row.nick}`, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
      txt(this, MARGIN + 60, pY - 2, `${me.row.seasonPts} очков · уровень ${me.row.level}${me.place > 1 ? ` · до #${me.place - 1} ещё ${me.gap}` : ' · ты лидер сезона'}`, FS.small, C.textDim).setOrigin(0, 0.5);

      // полоса прогресса к следующему месту
      const barY = pY + 24;
      const barW = SCREEN_W - 120;
      rr(this, MARGIN + 12, barY, barW, 8, 4, C.panel, 1);
      const pct = me.place > 1 ? Math.min(0.96, me.row.seasonPts / me.next) : 0.96;
      rr(this, MARGIN + 12, barY, Math.max(10, barW * pct), 8, 4, C.accent, 1);
      txt(this, MARGIN + barW + 24, barY, me.place > 1 ? `${Math.round(pct * 100)}%` : 'TOP-1', FS.micro, C.cyanSoft, { fontStyle: '700' }).setOrigin(0, 0.5);
    }

    // ---- таблица топ-10
    const listY = y0 + 196;
    const rowH = 46;
    const rowsTitle = txt(this, MARGIN, listY - 10, 'ТОП-10 СЕЗОНА', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);

    rows.forEach((r: LeaderRow, i) => {
      const yy = listY + 12 + i * rowH;
      const meta = RANK_META[i];
      const isMe = r.isPlayer;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, rowH - 6, 10, isMe ? C.panel3 : C.panel, 1, isMe ? C.accent : i < 3 ? meta.color : C.borderSoft);
      bg.setAlpha(isMe ? 0.96 : 0.9);

      const rankIc = createIcon(this, meta.icon, 14, meta.color);
      rankIc.setPosition(MARGIN + 26, yy);
      const place = txt(this, MARGIN + 40, yy, String(i + 1).padStart(2, '0'), FS.micro, i < 3 ? meta.text : C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
      const av = createIcon(this, 'star', 12, i < 3 ? meta.color : CN.textFaint);
      av.setPosition(MARGIN + 74, yy);
      const nick = txt(this, MARGIN + 90, yy, `${r.nick}${isMe ? ' (ты)' : ''}`, FS.small, isMe ? C.cyanSoft : C.textBright, { fontStyle: isMe ? '800' : '600' }).setOrigin(0, 0.5);
      const lvl = txt(this, MARGIN + SCREEN_W - 160, yy, `Lv ${r.level}`, FS.micro, C.textDim).setOrigin(0.5);
      const pts = txt(this, MARGIN + SCREEN_W - 24, yy, `${r.seasonPts}`, FS.small, isMe ? C.cyanSoft : C.textBright, { fontStyle: '800' }).setOrigin(1, 0.5);
      void place; void av; void nick; void lvl; void pts;
    });

    // ---- экран 9.1: этапы сезона (награды по очкам) + таймер
    const sp = playerStore.getState().seasonPts;
    const TIERS: [number, string, string][] = [
      [500, 'Город: прокачка арены', 'монеты 500'],
      [1000, 'Скин терминала', '$SIG 50'],
      [1500, 'Трофей сезона', 'монеты 2 000'],
    ];
    const sY = listY + 12 + rows.length * rowH + 8;
    txt(this, MARGIN, sY, 'ЭТАПЫ СЕЗОНА · ТВОИ ОЧКИ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + SCREEN_W / 2, sY, `${sp} очков`, FS.micro, '#ffd76a', { fontStyle: '800' }).setOrigin(1, 0.5);
    TIERS.forEach(([need, name, reward], i) => {
      const yy = sY + 24 + i * 44;
      const done = sp >= need;
      const bg = rr(this, GAME_W / 2, yy, SCREEN_W, 38, 8, done ? C.panel3 : C.panel, 0.92, done ? C.gold : C.borderSoft);
      void bg;
      const ic = createIcon(this, done ? 'star' : 'lock', 16, done ? C.gold : CN.textFaint);
      ic.setPosition(MARGIN + 26, yy);
      txt(this, MARGIN + 44, yy, name, FS.small, done ? C.textBright : C.textDim, { fontStyle: '600' }).setOrigin(0, 0.5);
      txt(this, MARGIN + SCREEN_W - 150, yy, reward, FS.micro, done ? '#ffd76a' : C.textFaint).setOrigin(1, 0.5);
      txt(this, MARGIN + SCREEN_W - 24, yy, `${Math.min(need, sp)}/${need}`, FS.micro, done ? C.greenSoft : C.textDim, { fontStyle: '800' }).setOrigin(1, 0.5);
      // мини-полоса
      const bw = 90;
      rr(this, MARGIN + SCREEN_W - 164, yy, bw, 4, 2, C.panel, 1);
      rr(this, MARGIN + SCREEN_W - 164, yy, Math.max(2, (bw * Math.min(1, sp / need))), 4, 2, done ? C.gold : C.purple, 1);
    });
    const remain = 10 * 7 - 3;
    txt(this, GAME_W / 2, sY + 24 + TIERS.length * 44 + 8, `Сезон 1 «Бычий» · осталось ${remain} дней · главы +100 очков`, FS.micro, C.textFaint).setOrigin(0.5);

    // ---- источник очков
    const fxY = Math.min(GAME_H - 170, sY + 24 + TIERS.length * 44 + 34);
    const fx = makeChip(this, {
      x: GAME_W - MARGIN,
      y: fxY,
      label: 'Очки: турниры 8/5/3/1 · главы +100 · сезон 10 нед.',
      icon: 'star',
      iconColor: C.gold,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.textDim,
      fontSize: FS.micro,
      paddingX: 8,
    });
    void fx;
    void rowsTitle;

    const hint = txt(this, GAME_W / 2, fxY + 34, 'Чата и рейтинга «в реальном времени» в прототипе нет — только таблица сезона.', FS.micro, C.textFaint, { align: 'center' }).setOrigin(0.5);
    void hint;

    // кнопка: заработать очки
    makeButton(this, {
      x: GAME_W / 2,
      y: Math.min(FIELD_BOTTOM - 40, fxY + 74),
      w: SCREEN_W,
      h: 44,
      label: 'Турнир → очки сезона',
      fill: C.panel3,
      stroke: C.gold,
      textColor: '#ffd76a',
      fontSize: FS.base,
      onClick: () => this.scene.start('TournamentScene'),
    });

    void playerStore.getState().seasonPts;
  }
}
