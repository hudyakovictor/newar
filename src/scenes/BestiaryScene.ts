import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R } from '../core/tokens';
import { liveEntities, TIER_COLOR, TIER_LABEL, type EntityDef } from '../data/entities';
import { MOCK_TASKS } from '../data/mockTasks';
import { playerStore } from '../state/playerStore';
import { createIcon } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { BaseScene } from './BaseScene';

/** Entities: стена карточек 24 сущностей (док 18 §3.7). */
export default class BestiaryScene extends BaseScene {
  constructor() {
    super({ key: 'BestiaryScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('lair');

    const y0 = FIELD_TOP + 14;
    // назад
    const back = this.add.container(MARGIN + 14, y0 + 14);
    back.setSize(28, 28).setInteractive(new Phaser.Geom.Rectangle(-14, -14, 28, 28), Phaser.Geom.Rectangle.Contains);
    const backBg = rr(this, 0, 0, 28, 28, 8, C.panel2, 1, C.border);
    const backI = createIcon(this, 'x', 14, CN.textDim);
    back.add(backBg);
    back.add(backI);
    back.on('pointerup', () => this.scene.start('LairScene'));

    txt(this, MARGIN + 40, y0 + 4, 'ENTITIES', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0, 0);
    txt(this, MARGIN + 40, y0 + 30, 'про обучение, не про антураж', FS.micro, C.textDim).setOrigin(0, 0);
    const tamed = liveEntities().filter((e) => e.tamed).length;
    const sub = makeChip(this, {
      x: GAME_W - MARGIN,
      y: y0 + 14,
      label: `укрощено ${tamed}/24`,
      icon: 'check',
      iconColor: C.green,
      fill: C.panel2,
      stroke: C.border,
      textColor: C.greenSoft,
      fontSize: FS.small,
    });

    const cols = 3;
    const gap = 8;
    const tileW = (SCREEN_W - gap * (cols - 1)) / cols;
    const tileH = 118;
    const startY = FIELD_TOP + 96;

    // D328: поиск + фильтры. Перерисовываем сетку при изменении.
    const grid = this.add.container(0, 0);
    let query = '';
    let tierFilter: 0 | 1 | 2 | 3 | 4 | 5 = 0;
    let statusFilter: 'all' | 'tamed' | 'untamed' = 'all';

    const redraw = () => {
      grid.removeAll(true);
      const list = liveEntities().filter((e) => {
        const q = query.trim().toLowerCase();
        const okQ = !q || e.name.toLowerCase().includes(q) || e.domain.toLowerCase().includes(q);
        const okT = tierFilter === 0 || e.tier === tierFilter;
        const okS = statusFilter === 'all' || (statusFilter === 'tamed' ? e.tamed : !e.tamed);
        return okQ && okT && okS;
      });
      list.forEach((e, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = MARGIN + col * (tileW + gap) + tileW / 2;
        const y = startY + row * (tileH + gap) + tileH / 2;
        grid.add(this.buildTileInto(e, x, y, tileW, tileH));
      });
      const empty = list.length === 0;
      if (empty) {
        grid.add(txt(this, GAME_W / 2, FIELD_BOTTOM / 2, 'Ничего не найдено', FS.h, C.textDim, { fontStyle: '700' }).setOrigin(0.5));
      }
    };

    // строка фильтров: поиск слева, статус справа, тиры ниже, сброс — правее тиров
    const filterY = FIELD_TOP + 44;
    const searchW = 218;
    const searchBg = rr(this, MARGIN, filterY - 11, searchW, 22, 7, C.panel, 1, C.border);
    searchBg.setInteractive({ useHandCursor: true });
    const searchTxt = txt(this, MARGIN + 9, filterY, 'Поиск: имя или домен', FS.micro, C.textDim).setOrigin(0, 0.5);
    searchBg.on('pointerup', () => {
      const v = window.prompt('Поиск: имя или домен');
      if (v !== null) {
        query = v.trim();
        searchTxt.setText(query ? `⌕ ${query}` : 'Поиск: имя или домен');
        redraw();
      }
    });

    const statusLabel = () =>
      statusFilter === 'all' ? 'Статус: все' : statusFilter === 'tamed' ? 'Статус: укрощено' : 'Статус: дикие';
    const tiers = [1, 2, 3, 4, 5] as const;

    // фильтр-чипы пересоздаются при изменении (D328)
    const filterSlot: Phaser.GameObjects.Container[] = [];
    const renderFilters = () => {
      filterSlot.forEach((c) => c.destroy());
      filterSlot.length = 0;
      const statusChip = makeChip(this, {
        x: GAME_W - MARGIN,
        y: filterY,
        label: statusLabel(),
        icon: statusFilter === 'tamed' ? 'check' : statusFilter === 'untamed' ? 'skull' : 'star',
        iconColor: statusFilter === 'all' ? C.accent : statusFilter === 'tamed' ? C.green : C.red,
        fill: C.panel2,
        stroke: C.border,
        textColor: C.textBright,
        fontSize: FS.micro,
        paddingX: 7,
        onClick: () => {
          statusFilter = statusFilter === 'all' ? 'tamed' : statusFilter === 'tamed' ? 'untamed' : 'all';
          renderFilters();
          redraw();
        },
      });
      filterSlot.push(statusChip);
      tiers.forEach((t, i) => {
        const on = tierFilter === t;
        const chip = makeChip(this, {
          x: MARGIN + 14 + i * 38,
          y: filterY + 24,
          label: `T${t}`,
          icon: 'star',
          iconColor: on ? 0xffffff : TIER_COLOR[t],
          fill: on ? TIER_COLOR[t] : C.panel2,
          stroke: on ? TIER_COLOR[t] : C.border,
          textColor: on ? '#ffffff' : C.textBright,
          fontSize: FS.micro,
          paddingX: 7,
          onClick: () => {
            tierFilter = on ? 0 : t;
            renderFilters();
            redraw();
          },
        });
        filterSlot.push(chip);
      });
      const resetChip = makeChip(this, {
        x: MARGIN + 14 + tiers.length * 38,
        y: filterY + 24,
        label: 'Сбросить',
        icon: 'x',
        iconColor: CN.textDim,
        fill: C.panel2,
        stroke: C.border,
        textColor: C.textDim,
        fontSize: FS.micro,
        paddingX: 7,
        onClick: () => {
          query = '';
          tierFilter = 0;
          statusFilter = 'all';
          searchTxt.setText('Поиск: имя или домен');
          renderFilters();
          redraw();
        },
      });
      filterSlot.push(resetChip);
    };
    renderFilters();

    void sub;
  }

  private buildTileInto(e: EntityDef, x: number, y: number, w: number, h: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const tierColor = TIER_COLOR[e.tier];
    const bg = rr(this, 0, 0, w, h, 12, e.tamed ? C.panel2 : C.panel, 0.92, e.tamed ? C.green : C.borderSoft, e.tamed ? 1.4 : 1);

    const icon = createIcon(this, e.tamed ? 'check' : 'skull', 22, e.tamed ? C.green : tierColor);
    icon.setPosition(0, -h / 2 + 24);
    const name = txt(this, 0, -h / 2 + 44, e.name, FS.micro, e.tamed ? C.greenSoft : C.textBright, { fontStyle: '700', align: 'center', wordWrap: { width: w - 10 } }).setOrigin(0.5, 0);
    const domain = txt(this, 0, h / 2 - 42, e.domain, FS.micro, C.textDim).setOrigin(0.5);

    // серия 0..5
    const dotY = h / 2 - 24;
    for (let s = 0; s < 5; s++) {
      const on = s < e.series;
      const d = this.add.circle(-16 + s * 8, dotY, 2.6, on ? C.amber : C.panel3, 1);
      c.add(d);
    }
    const seriesTxt = txt(this, w / 2 - 8, dotY, `${e.series}/5`, FS.micro, e.series >= 5 ? C.amberSoft : C.textDim).setOrigin(1, 0.5);
    c.add(seriesTxt);

    // D318: бейдж за полную серию 5/5 (и угловой значок, если укрощена)
    if (e.series >= 5) {
      const badge = this.add.container(w / 2 - 10, -h / 2 + 10);
      const bbg = rr(this, 0, 0, 66, 18, 9, C.panel3, 1, C.amber);
      const bic = createIcon(this, 'star', 12, C.amber);
      bic.setPosition(-22, 0);
      const bt = txt(this, -8, 0, '5/5', FS.micro, C.amberSoft, { fontStyle: '800' }).setOrigin(0.5);
      badge.add(bbg); badge.add(bic); badge.add(bt);
      c.add(badge);
    }

    c.add(bg);
    c.add(icon);
    c.add(name);
    c.add(domain);
    c.add(seriesTxt);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => this.tweens.add({ targets: c, scaleX: 1.03, scaleY: 1.03, duration: 80 }));
    bg.on('pointerout', () => this.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 80 }));
    bg.on('pointerup', () => this.showEntity(e));
    return c;
  }

  private showEntity(e: EntityDef): void {
    e = liveEntities().find((x) => x.id === e.id) ?? e;
    const overlay = this.add.container(0, 0).setDepth(200);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.86).setInteractive();
    overlay.add(dim);

    const pw = SCREEN_W - 24;
    const ph = 470;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, e.tamed ? C.green : TIER_COLOR[e.tier]);
    overlay.add(panel);

    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
    const icon = createIcon(this, e.tamed ? 'check' : 'skull', 40, e.tamed ? C.green : TIER_COLOR[e.tier]);
    icon.setPosition(GAME_W / 2, top + 52);
    overlay.add(icon);
    txt(this, GAME_W / 2, top + 92, e.name, FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    const tierChip = makeChip(this, { x: GAME_W / 2, y: top + 122, label: `Тир ${e.tier} · ${TIER_LABEL[e.tier]}`, icon: 'star', iconColor: TIER_COLOR[e.tier], fill: C.panel3, stroke: TIER_COLOR[e.tier], textColor: C.textBright, fontSize: FS.small });
    overlay.add(tierChip);

    const stats: [string, string][] = [
      ['Домен', e.domain],
      ['Попыток', String(e.attempts)],
      ['Лучший скор', `${e.best}/100`],
      ['Серия до победы', `${e.series}/5`],
      ['Статус', e.tamed ? 'укрощена' : 'не укрощена'],
      ['Достижение', e.series >= 5 ? '🏆 серия 5/5 закрыта' : `до победы ${5 - e.series}× ≥95`],
    ];
    stats.forEach(([k, v], i) => {
      const yy = top + 160 + i * 28;
      txt(this, GAME_W / 2 - pw / 2 + 24, yy, k, FS.small, C.textDim).setOrigin(0, 0.5);
      txt(this, GAME_W / 2 + pw / 2 - 24, yy, v, FS.small, e.tamed ? C.greenSoft : C.textBright, { fontStyle: '700' }).setOrigin(1, 0.5);
    });

    // C264: карты, связанные с доменом сущности (из банка заданий)
    const cards = new Map<string, string>();
    MOCK_TASKS.filter((t) => t.entity === e.name || t.topicId === e.domain).forEach((t) => t.cards.available.forEach((cd) => cards.set(cd.id, cd.name)));
    if (cards.size) {
      txt(this, GAME_W / 2 - pw / 2 + 24, top + 318, 'КАРТЫ ТЕМЫ (C264)', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
      [...cards.values()].slice(0, 4).forEach((nm, i) => {
        const chip = makeChip(this, {
          x: GAME_W / 2 - pw / 2 + 24 + i * 96,
          y: top + 340,
          label: nm.length > 14 ? `${nm.slice(0, 13)}…` : nm,
          icon: 'card',
          iconColor: C.purple,
          fill: C.panel2,
          stroke: C.border,
          textColor: C.violetSoft,
          fontSize: FS.micro,
          paddingX: 6,
        });
        chip.setInteractive(new Phaser.Geom.Rectangle(-chip.getData('w') / 2, -chip.getData('h') / 2, chip.getData('w'), chip.getData('h')), Phaser.Geom.Rectangle.Contains);
        chip.on('pointerup', () => makeToast(this, `${nm}: карта применяется в задании этой сущности`));
      });
    }

    // экран 7.1: прогресс по сущности — последние сессии из журнала (карта попыток)
    const rows = playerStore.getState().journal.filter((j) => j.entity === e.name).slice(0, 5);
    if (rows.length) {
      txt(this, GAME_W / 2 - pw / 2 + 24, top + 340, 'ПОСЛЕДНИЕ СЕССИИ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
      const segW = (pw - 72) / 5;
      rows.forEach((j, i) => {
        const xx = GAME_W / 2 - pw / 2 + 42 + segW * (i + 0.5);
        const color = j.score >= 95 ? C.green : j.score >= 80 ? C.amber : C.red;
        rr(this, xx, top + 362, segW - 8, 18, 5, C.panel, 1, C.borderSoft);
        txt(this, xx, top + 362, String(j.score), FS.micro, color === C.green ? C.greenSoft : color === C.amber ? C.amberSoft : C.redSoft, { fontStyle: '800' }).setOrigin(0.5);
      });
      txt(this, GAME_W / 2 + pw / 2 - 24, top + 340, `записей: ${playerStore.getState().journal.filter((x) => x.entity === e.name).length}`, FS.micro, C.textFaint).setOrigin(1, 0.5);
    }

    // связанное задание, если есть
    const task = MOCK_TASKS.find((t) => t.entity === e.name);
    const challenge = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + 10 + ph / 2 - 44,
      w: pw - 48,
      h: 44,
      label: task ? `Испытание: ${task.topic} · L${task.level}` : 'Вызвать на Арену',
      fill: C.panel3,
      stroke: task ? C.accent : C.border,
      textColor: task ? C.cyanSoft : C.textDim,
      fontSize: FS.small,
      onClick: () => {
        if (task) this.scene.start('TaskScene', { taskId: task.id });
        else {
          overlay.destroy();
          makeToast(this, 'Зал испытаний темы откроется с контентом (док 13)');
        }
      },
    });
    overlay.add(challenge);
  }
}
