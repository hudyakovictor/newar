/**
 * SHELL CHROME v2 — «Бункер».
 * Верхний бар: рамка-аватар + позывной + LVL + XP-полоса | заряд | кошель (MON/SIG) |
 * уведомления | настройки. Нижний: 5 разделов капсом, активный — лаймовый кант.
 * Тосты/панели — индустриальные карточки с тейп-лентой. Элементный состав — как в прототипе.
 */
import Phaser from 'phaser';
import { BOTTOMBAR_H, FIELD_BOTTOM, GAME_W, MARGIN, SCREEN_W, STATUS_H, TOPBAR_H } from '../core/constants';
import { C, FONT_DISP, FONT_MONO, FS } from '../core/tokens';
import { createIcon } from './IconFactory';
import { cutRect, makeButton, makeChip, rr, txt, txtDisp, txtMono } from './Kit';
import { ensureGrunge, tape } from './Grunge';
import { playerStore, xpForLevel } from '../state/playerStore';
import { isMuted, setMuted, sfx } from '../audio/Sfx';
import { tx } from './Atlas';

export type TabKey = 'town' | 'lair' | 'arena' | 'bazaar' | 'profile';

export const TABS: { key: TabKey; label: string; icon: 'home' | 'book' | 'arena' | 'bazaar' | 'profile'; scene: string }[] = [
  { key: 'town', label: 'Хаб', icon: 'home', scene: 'TownScene' },
  { key: 'lair', label: 'Логово', icon: 'book', scene: 'LairScene' },
  { key: 'arena', label: 'Арена', icon: 'arena', scene: 'ArenaScene' },
  { key: 'bazaar', label: 'Бдазар', icon: 'bazaar', scene: 'BazaarScene' },
  { key: 'profile', label: 'Профиль', icon: 'profile', scene: 'ProfileScene' },
];

/** Фейковый статус-бар устройства — моно-цифры, сигнал/вай-фай/батарея. */
export function buildStatusBar(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  const bg = scene.add.rectangle(GAME_W / 2, STATUS_H / 2, GAME_W, STATUS_H, 0x08090b, 1).setOrigin(0.5);
  c.add(bg);
  const time = txtMono(scene, MARGIN, STATUS_H / 2, '09:41', FS.small, C.textBright, { fontStyle: '700' }).setOrigin(0, 0.5);
  c.add(time);
  const g = scene.add.graphics();
  g.fillStyle(0x8d9297, 1);
  for (let i = 0; i < 3; i++) g.fillRect(GAME_W - 76 + i * 7, STATUS_H / 2 - 3 - i * 2, 5, 4 + i * 2);
  g.lineStyle(1.4, 0x8d9297, 1);
  g.strokeRoundedRect(GAME_W - 48, STATUS_H / 2 - 6, 26, 12, 2);
  g.fillStyle(0xb9f22c, 1);
  g.fillRect(GAME_W - 45, STATUS_H / 2 - 3, 16, 6);
  g.fillStyle(0x8d9297, 1);
  g.fillRect(GAME_W - 21, STATUS_H / 2 - 3, 3, 6);
  c.add(g);
  return c;
}

/** Верхний бар — виджеты игры: слева аватар/позывной/XP, справа — заряд, кошельки, уведомления, настройки. */
export function buildTopBar(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const c = scene.add.container(0, STATUS_H);
  ensureGrunge(scene);
  const st = playerStore.getState();
  const y = TOPBAR_H / 2;

  // подложка — тёмная плита
  const plate = scene.add.rectangle(GAME_W / 2, y, GAME_W, TOPBAR_H, 0x101214, 1).setOrigin(0.5);
  c.add(plate);
  const seam = scene.add.graphics();
  seam.lineStyle(1, 0x2a2e33, 1);
  seam.lineBetween(0, TOPBAR_H - 0.5, GAME_W, TOPBAR_H - 0.5);
  c.add(seam);

  // ─── слева: рамка-аватар + позывной + LVL + XP-полоса
  const avX = MARGIN + 2;
  const frame = cutRect(scene, avX + 18, y, 38, 38, 9, C.panel3, 1, C.accentDeep);
  c.add(frame);
  const avTex = tx(scene, 'assistant-archivarius');
  if (avTex) {
    const img = scene.add.image(avX + 18, y, avTex).setDisplaySize(34, 34).setCrop(250, 120, 340, 340);
    c.add(img);
  } else {
    const avT = txt(scene, avX + 18, y, st.avatar, FS.base, C.greenSoft, { fontFamily: FONT_DISP, fontStyle: '700' }).setOrigin(0.5);
    c.add(avT);
  }

  const nickT = txt(scene, avX + 44, y - 9, st.nick || 'SIGNALER', 12, C.textBright, { fontFamily: FONT_DISP, fontStyle: '600', letterSpacing: 2 }).setOrigin(0, 0.5);
  c.add(nickT);
  const lvlT = txt(scene, avX + 44, y + 10, `LVL ${st.level}`, 11, '#c9ff5e', { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1 }).setOrigin(0, 0.5);
  c.add(lvlT);

  const barW = 60;
  const barX = avX + 44 + 58;
  const back = rr(scene, barX, y + 12, barW, 4, 2, 0x22262b);
  back.setOrigin(0, 0.5);
  c.add(back);
  const xpPct = Math.min(1, Math.max(0, st.xp / xpForLevel(st.level)));
  const xpFill = scene.add.rectangle(barX, y + 12, Math.max(2, barW * xpPct), 4, C.accent).setOrigin(0, 0.5);
  c.add(xpFill);

  const refresh = (): void => {
    const s2 = playerStore.getState();
    lvlT.setText(`LVL ${s2.level}`);
    nickT.setText(s2.nick || 'SIGNALER');
    const p = Math.min(1, Math.max(0, s2.xp / xpForLevel(s2.level)));
    xpFill.setSize(Math.max(2, barW * p), 4);
    coinText.setText(s2.coins.toLocaleString('ru-RU'));
    sigText.setText(s2.sig.toLocaleString('ru-RU'));
    eText.setText(`${s2.energy}/${s2.energyMax}`);
    eText.setColor(s2.energy >= 30 ? '#c9ff5e' : '#f08a7c');
    if (regenT) regenT.setText(s2.energy >= s2.energyMax ? 'МАКС' : `+1 ${fmtLeft(Math.max(0, s2.energyRegenAt - Date.now()))}`);
  };
  scene.events.once('shutdown', () => unsub());
  const unsub = playerStore.subscribe(refresh);

  // ─── справа налево: настройки, уведомления, SIG, MON, заряд — все «по замеру»
  let rightX = GAME_W - MARGIN - 15;
  const gear = createIcon(scene, 'gear', 18, 0x6b7075);
  gear.setPosition(rightX, y);
  const gearZone = scene.add.zone(rightX, y, 40, 44).setInteractive({ useHandCursor: true });
  gearZone.on('pointerup', () => openSettingsPanel(scene));
  c.add(gear);
  c.add(gearZone);

  rightX -= 40;
  const bell = createIcon(scene, 'bell', 20, 0x9aa0a3);
  bell.setPosition(rightX, y);
  const dot = scene.add.circle(rightX + 8, y - 9, 5.5, C.red, 1).setStrokeStyle(1.5, 0x101214, 1);
  const dotN = txt(scene, rightX + 8, y - 9, '3', 8, '#ffe9e4', { fontFamily: FONT_DISP, fontStyle: '700' }).setOrigin(0.5);
  const bellZone = scene.add.zone(rightX, y, 40, 44).setInteractive({ useHandCursor: true });
  bellZone.on('pointerup', () => openAssistantPanel(scene));
  c.add(bell);
  c.add(dot);
  c.add(dotN);
  c.add(bellZone);

  const mkWallet = (cx: number, icon: 'coin' | 'sig', value: number, color: string, iconColor: number, label: string): { t: Phaser.GameObjects.Text; left: number } => {
    const chipW = 86;
    const cont = scene.add.container(cx, y);
    cont.add(cutRect(scene, 0, 0, chipW, 30, 7, 0x141619, 1, C.borderSoft));
    const ic = createIcon(scene, icon, 15, iconColor);
    ic.setPosition(-chipW / 2 + 13, 0);
    cont.add(ic);
    const tv = txtMono(scene, -chipW / 2 + 26, 0, value.toLocaleString('ru-RU'), 12, color, { fontStyle: '700' }).setOrigin(0, 0.5);
    cont.add(tv);
    const plus = txt(scene, chipW / 2 - 12, 0, '+', 15, '#c9ff5e', { fontFamily: FONT_DISP, fontStyle: '700' }).setOrigin(0.5);
    cont.add(plus);
    const cap = txt(scene, -chipW / 2 + 26, 13, label, 7, C.textFaint, { fontFamily: FONT_DISP, letterSpacing: 2 }).setOrigin(0, 0.5);
    cont.add(cap);
    cont.setSize(chipW, 40).setInteractive({ useHandCursor: true });
    cont.on('pointerup', () => openWalletPanel(scene));
    c.add(cont);
    return { t: tv, left: cx - chipW / 2 };
  };
  const sig = mkWallet(rightX - 30 - 43, 'sig', st.sig, C.cyanSoft, C.blue, 'SIG');
  const mon = mkWallet(sig.left - 6 - 43, 'coin', st.coins, '#f4c96e', C.gold, 'MON');
  const coinText = mon.t;
  const sigText = sig.t;

  // ─── энергия: после XP-полосы — компактный моно-индикатор (B139: всегда видна + regen)
  const eX = barX + barW + 10;
  const eChipW = 62;
  c.add(rr(scene, eX + eChipW / 2, y + 10, eChipW, 20, 4, 0x15171a, 1, C.borderSoft));
  const eIc = createIcon(scene, 'bolt', 11, C.accent);
  eIc.setPosition(eX + 10, y + 10);
  c.add(eIc);
  const eText = txtMono(scene, eX + 21, y + 10, `${st.energy}/${st.energyMax}`, 9.5, '#c9ff5e', { fontStyle: '700' }).setOrigin(0, 0.5);
  c.add(eText);
  const regenT = txt(scene, eX + eChipW / 2, y - 8, '', 8, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(0.5);
  c.add(regenT);
  const eZone = scene.add.zone(eX + eChipW / 2, y + 10, eChipW + 14, 30).setInteractive({ useHandCursor: true });
  eZone.on('pointerup', () => openEnergyPanel(scene));
  c.add(eZone);
  const fmtLeft = (ms: number): string => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
  const regenTick = (): void => {
    const s3 = playerStore.getState();
    s3.regenEnergy();
    refresh();
  };
  scene.time.addEvent({ delay: 1000, loop: true, callback: regenTick });
  refresh();

  return c;
}

// ──────────────────────────── вспомогательные панели ────────────────────────────
let walletPanelOpen = false;

/** Кошелёк (док 18 §1.5). */
export function openWalletPanel(scene: Phaser.Scene): void {
  if (walletPanelOpen) return;
  walletPanelOpen = true;
  const st = playerStore.getState();
  const overlay = scene.add.container(0, 0).setDepth(420);
  const dim = scene.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x05060a, 0.84).setInteractive();
  overlay.add(dim);
  dim.on('pointerup', () => {
    sfx.close();
    overlay.destroy();
    walletPanelOpen = false;
  });

  const pw = SCREEN_W - 30;
  const ph = 410;
  const panel = rr(scene, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, 10, 0x141619, 1, C.border);
  overlay.add(panel);
  tape(scene, GAME_W / 2 - pw / 2 + 26, FIELD_BOTTOM / 2 + 10 - ph / 2 + 4, -4).setDepth(421);
  const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
  txtDisp(scene, GAME_W / 2, top + 30, 'КОШЕЛЁК', FS.h).setOrigin(0.5);

  const half = pw / 2 - 12;
  const bal = (bx: number, icon: 'coin' | 'sig', label: string, val: number, color: string, iconColor: number): void => {
    overlay.add(cutRect(scene, bx, top + 76, half - 8, 62, 10, 0x1a1d21, 1, C.borderSoft));
    const ic = createIcon(scene, icon, 20, iconColor);
    ic.setPosition(bx - half / 2 + 22, top + 76);
    overlay.add(ic);
    txt(scene, bx - half / 2 + 40, top + 62, label, 9, C.textFaint, { fontFamily: FONT_DISP, letterSpacing: 2 }).setOrigin(0, 0.5);
    txtMono(scene, bx - half / 2 + 40, top + 82, val.toLocaleString('ru-RU'), 16, color, { fontStyle: '700' }).setOrigin(0, 0.5);
  };
  bal(GAME_W / 2 - half / 2 - 2, 'coin', 'МОНЕТЫ', st.coins, '#f4c96e', C.gold);
  bal(GAME_W / 2 + half / 2 + 2, 'sig', '$SIG', st.sig, C.cyanSoft, C.blue);

  txt(scene, MARGIN + 24, top + 120, 'КАК ЗАРАБОТАТЬ', 10, C.textDim, { fontFamily: FONT_DISP, letterSpacing: 2 }).setOrigin(0, 0.5);
  const ways: [string, string][] = [
    ['задания', '10–40 монет · $SIG 1–5'],
    ['турниры', 'монеты + сезонные очки'],
    ['экзамены', '50–300 монет за главу'],
    ['серия дней', 'бонус ×1.5 за 7 дней'],
  ];
  ways.forEach(([k, v], i) => {
    const yy = top + 142 + i * 24;
    txt(scene, MARGIN + 24, yy, '›', 11, '#c9ff5e', { fontFamily: FONT_MONO }).setOrigin(0, 0.5);
    txt(scene, MARGIN + 40, yy, k, FS.small, C.textBright).setOrigin(0, 0.5);
    txt(scene, MARGIN + pw - 30, yy, v, FS.micro, C.textDim).setOrigin(1, 0.5);
  });

  txt(scene, MARGIN + 24, top + 252, 'ИСТОРИЯ', 10, C.textDim, { fontFamily: FONT_DISP, letterSpacing: 2 }).setOrigin(0, 0.5);
  const sep = scene.add.graphics();
  sep.lineStyle(1, 0x2a2e33, 1);
  sep.lineBetween(MARGIN + 20, top + 266, MARGIN + pw - 20, top + 266);
  overlay.add(sep);
  st.walletHistory.slice(0, 6).forEach((h, i) => {
    const yy = top + 284 + i * 18;
    txt(scene, MARGIN + 24, yy, `${h.type === 'in' ? '+' : '−'}${h.amount}`, FS.small, h.type === 'in' ? '#c9ff5e' : C.redSoft, { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(0, 0.5);
    txt(scene, MARGIN + 92, yy, h.label, FS.micro, C.textDim).setOrigin(0, 0.5);
    txt(scene, MARGIN + pw - 30, yy, h.ts, FS.micro, C.textFaint, { fontFamily: FONT_MONO }).setOrigin(1, 0.5);
  });
}

let energyPanelOpen = false;

/** Энергия (док 18 §1.4). */
export function openEnergyPanel(scene: Phaser.Scene): void {
  if (energyPanelOpen) return;
  energyPanelOpen = true;
  const st = playerStore.getState();
  const overlay = scene.add.container(0, 0).setDepth(420);
  const dim = scene.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x05060a, 0.84).setInteractive();
  overlay.add(dim);
  dim.on('pointerup', () => {
    sfx.close();
    overlay.destroy();
    energyPanelOpen = false;
  });

  const pw = SCREEN_W - 30;
  const ph = 386;
  const panel = rr(scene, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, 10, 0x141619, 1, C.border);
  overlay.add(panel);
  tape(scene, GAME_W / 2 + pw / 2 - 30, FIELD_BOTTOM / 2 + 10 - ph / 2 + 4, 5).setDepth(421);
  const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
  txtDisp(scene, GAME_W / 2, top + 30, 'ЭНЕРГИЯ', FS.h).setOrigin(0.5);

  const pct = Math.round((st.energy / st.energyMax) * 100);
  txtMono(scene, GAME_W / 2, top + 58, `${st.energy} / ${st.energyMax} · ${pct}%`, FS.small, st.energy >= 30 ? '#c9ff5e' : C.redSoft).setOrigin(0.5);
  const barW = pw - 60;
  overlay.add(rr(scene, GAME_W / 2, top + 86, barW, 12, 3, 0x1a1d21, 1, C.borderSoft));
  overlay.add(scene.add.rectangle(GAME_W / 2 - barW / 2 + 2, top + 86, Math.max(4, (barW - 4) * (st.energy / st.energyMax)), 8, C.accent).setOrigin(0, 0.5));

  const rules: [string, string][] = [
    ['≥95', 'возврат 100% энергии'],
    ['80–94', 'возврат 50%'],
    ['<80', 'возврат 0% — платите за ошибки'],
    ['буст', '150 монет · макс 3/день'],
    ['кап', '60 задач в день'],
  ];
  rules.forEach(([k, v], i) => {
    const yy = top + 118 + i * 30;
    overlay.add(cutRect(scene, MARGIN + 44, yy, 52, 22, 6, 0x1a1d21, 1, C.borderSoft));
    txt(scene, MARGIN + 44, yy, k, FS.micro, '#c9ff5e', { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(0.5);
    txt(scene, MARGIN + 82, yy, v, FS.small, C.textDim).setOrigin(0, 0.5);
  });

  const boost = makeButton(scene, {
    x: GAME_W / 2,
    y: top + ph - 46,
    w: pw - 44,
    h: 44,
    label: 'БУСТ +100 · 150 МОНЕТ',
    variant: 'primary',
    fontSize: FS.base,
    onClick: () => {
      const s = playerStore.getState();
      if (s.coins < 150) {
        makeToast(scene, 'Не хватает монет — решайте задания');
        return;
      }
      if (s.boostUsedToday >= 3) {
        makeToast(scene, 'Лимит буста на сегодня: 3');
        return;
      }
      s.addCoins(-150);
      s.addEnergy(100);
      s.useBoost();
      makeToast(scene, '+100 энергии');
      overlay.destroy();
      energyPanelOpen = false;
    },
  });
  overlay.add(boost);
}

let assistantOpen = false;

/** Центр уведомлений: совет Архивариуса (док 04, 18 §1.6). */
export function openAssistantPanel(scene: Phaser.Scene): void {
  if (assistantOpen) return;
  assistantOpen = true;
  sfx.open();
  scene.events.once('shutdown', () => {
    assistantOpen = false;
  });

  const overlay = scene.add.container(0, 0).setDepth(400);
  const dim = scene.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x05060a, 0.78).setInteractive();
  overlay.add(dim);
  dim.on('pointerup', () => {
    sfx.close();
    overlay.destroy();
    assistantOpen = false;
  });

  const pw = SCREEN_W - 30;
  const ph = 388;
  const panel = rr(scene, GAME_W / 2, FIELD_BOTTOM / 2 + 20, pw, ph, 10, 0x141619, 1, C.border);
  overlay.add(panel);
  const top = FIELD_BOTTOM / 2 + 20 - ph / 2;

  const avBox = cutRect(scene, GAME_W / 2 - pw / 2 + 42, top + 42, 56, 56, 12, 0x1a1d21, 1, C.accentDeep);
  overlay.add(avBox);
  const avTex = tx(scene, 'assistant-archivarius');
  if (avTex) {
    const img = scene.add.image(GAME_W / 2 - pw / 2 + 42, top + 42, avTex).setDisplaySize(52, 52).setCrop(300, 160, 300, 300);
    overlay.add(img);
  } else {
    const eye = createIcon(scene, 'eye', 26, C.accent);
    eye.setPosition(GAME_W / 2 - pw / 2 + 42, top + 42);
    overlay.add(eye);
  }
  txt(scene, GAME_W / 2 - pw / 2 + 78, top + 28, 'АРХИВАРИУС', 13, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
  txt(scene, GAME_W / 2 - pw / 2 + 78, top + 50, 'совет терминала · молчит внутри задания', 10, C.textDim).setOrigin(0, 0.5);

  const TOPIC_LABELS: Record<string, string> = {
    '1.1': 'Свечи', '2.3': 'Пробой и ложный пробой', '3.1': 'RSI и фандинг', '4.1': 'Риск и лимиты',
    '5.1': 'Психология', '7.2': 'Эмиссия', '9.2': 'Ончейн-потоки', '9.4': 'Скам-аудит', '15.1': 'Конфликт источников', '17.2': 'Цепочка решений',
  };
  const tops = Object.entries(playerStore.getState().topics).filter(([, v]) => v.attempts > 0);
  const worst = tops.length ? tops.reduce((a, b) => (a[1].best <= b[1].best ? a : b)) : null;
  const worstKey = worst ? TOPIC_LABELS[worst[0]] : 'Индикаторы: RSI и фандинг';
  const worstBest = worst ? worst[1].best : null;
  const adviceText = worst
    ? `Сегодня «ржавеет» тема «${worstKey}» — лучший ${worstBest}/100. Скор ниже 90 — тема уходит в повторение. Одно задание вернёт её в форму.`
    : 'Начни с рекомендованного испытания на Арене. Скор ниже 90 — тема уходит в повторение. Одно задание вернёт её в форму.';

  // заметка-совет (карточка с тейпом)
  const note = overlay.add(rr(scene, GAME_W / 2, top + 116, pw - 36, 66, 8, 0x1a1d21, 1, C.borderSoft));
  const adviceBody = txt(scene, GAME_W / 2 - pw / 2 + 28, top + 92, adviceText, FS.small, '#dfe0d8', { wordWrap: { width: pw - 64 }, lineSpacing: 4 });
  overlay.add(adviceBody);
  tape(scene, GAME_W / 2 - pw / 2 + 30, top + 84, -6);
  void note;

  const feed: [string, string, string][] = [
    ['Серия дней', '×4 · сегодня вход зачтён', '+0'],
    ['Ежедневное задание', 'тема дня: RSI и фандинг', '100–200'],
    ['Турнир в 18:00', 'смена на 8 · взнос 300', 'пул 85%'],
  ];
  feed.forEach((f, i) => {
    const yy = top + 168 + i * 40;
    overlay.add(rr(scene, GAME_W / 2, yy, pw - 40, 34, 4, 0x16181b, 1, C.borderSoft));
    txt(scene, GAME_W / 2 - pw / 2 + 32, yy, f[0], FS.micro, C.textBright, { fontFamily: FONT_DISP, fontStyle: '600', letterSpacing: 1 }).setOrigin(0, 0.5);
    txt(scene, GAME_W / 2 - pw / 2 + 150, yy, f[1], 10, C.textDim).setOrigin(0, 0.5);
    txt(scene, GAME_W / 2 + pw / 2 - 32, yy, f[2], 11, '#c9ff5e', { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(1, 0.5);
  });

  const action = makeButton(scene, {
    x: GAME_W / 2,
    y: FIELD_BOTTOM / 2 + 20 + ph / 2 - 38,
    w: pw - 56,
    h: 42,
    label: 'К ЕЖЕДНЕВНОМУ ЗАДАНИЮ →',
    variant: 'primary',
    fontSize: FS.small,
    onClick: () => {
      scene.scene.start('TaskScene', { taskId: 'task-l3-indicator-cult' });
    },
  });
  overlay.add(action);

  const close = makeButton(scene, {
    x: GAME_W / 2,
    y: FIELD_BOTTOM / 2 + 20 + ph / 2 + 8,
    w: pw - 56,
    h: 34,
    label: 'ЗАКРЫТЬ',
    variant: 'ghost',
    fontSize: FS.micro,
    onClick: () => {
      sfx.close();
      overlay.destroy();
      assistantOpen = false;
    },
  });
  overlay.add(close);
}

let settingsOpen = false;

/** Настройки: звук, тихий режим, версия. */
export function openSettingsPanel(scene: Phaser.Scene): void {
  if (settingsOpen) return;
  settingsOpen = true;
  sfx.open();
  const overlay = scene.add.container(0, 0).setDepth(430);
  const dim = scene.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x05060a, 0.84).setInteractive();
  overlay.add(dim);
  const closeAll = (): void => {
    sfx.close();
    overlay.destroy();
    settingsOpen = false;
  };
  dim.on('pointerup', closeAll);

  const pw = SCREEN_W - 60;
  const ph = 250;
  overlay.add(rr(scene, GAME_W / 2, FIELD_BOTTOM / 2, pw, ph, 10, 0x141619, 1, C.border));
  tape(scene, GAME_W / 2, FIELD_BOTTOM / 2 - ph / 2, 2);
  const top = FIELD_BOTTOM / 2 - ph / 2;
  txtDisp(scene, GAME_W / 2, top + 26, 'НАСТРОЙКИ', FS.h).setOrigin(0.5);

  const muteBtn = makeButton(scene, {
    x: GAME_W / 2,
    y: top + 70,
    w: pw - 48,
    h: 40,
    label: isMuted() ? 'ЗВУК: ВЫКЛ — ВКЛЮЧИТЬ' : 'ЗВУК: ВКЛ — ВЫКЛЮЧИТЬ',
    fontSize: FS.small,
    onClick: () => {
      setMuted(!isMuted());
      (muteBtn.getData('label') as Phaser.GameObjects.Text).setText(isMuted() ? 'ЗВУК: ВЫКЛ — ВКЛЮЧИТЬ' : 'ЗВУК: ВКЛ — ВЫКЛЮЧИТЬ');
    },
  });
  overlay.add(muteBtn);

  const resetBtn = makeButton(scene, {
    x: GAME_W / 2,
    y: top + 122,
    w: pw - 48,
    h: 40,
    label: 'СБРОСИТЬ ПРОГРЕСС (ДЕМО)',
    fontSize: FS.small,
    onClick: () => {
      playerStore.getState().reset();
      makeToast(scene, 'Прогресс сброшен');
      closeAll();
    },
  });
  overlay.add(resetBtn);

  const quiet = makeButton(scene, {
    x: GAME_W / 2,
    y: top + 172,
    w: pw - 48,
    h: 36,
    label: 'ТИХИЙ РЕЖИМ · АРХИВАРИУС СПИТ',
    variant: 'ghost',
    fontSize: FS.micro,
    onClick: () => makeToast(scene, 'Режим «Архивариус спит» — в демо всегда включён'),
  });
  overlay.add(quiet);

  const version = txt(scene, GAME_W / 2, top + ph - 14, 'v2.0 «Бункер» · арт и тексты — прототип · мок-сервер (док 09 §6)', 9, C.textFaint).setOrigin(0.5);
  overlay.add(version);
}

let toastContainer: Phaser.GameObjects.Container | null = null;
let toastTimer: Phaser.Time.TimerEvent | null = null;

/** Тост — карточка с тейпом поверх поля. */
export function makeToast(scene: Phaser.Scene, message: string, oy?: number): void {
  toastContainer?.destroy();
  toastTimer?.remove();
  ensureGrunge(scene);
  const w = GAME_W - 90;
  const ty = oy ?? FIELD_BOTTOM - 74;
  const c = scene.add.container(GAME_W / 2, ty + 12).setDepth(500);
  const bg = rr(scene, 0, 0, w, 42, 6, 0x181b1e, 0.98, C.accentDeep, 1.2);
  c.add(bg);
  const edge = scene.add.graphics();
  edge.fillStyle(C.accent, 0.9);
  edge.fillRect(-w / 2, -21, 3, 42);
  c.add(edge);
  const t = txt(scene, 0, 0, message, FS.small, '#e6e6df', { wordWrap: { width: w - 30 } }).setOrigin(0.5);
  c.add(t);
  tape(scene, -w / 2 + 18, -22, -5).setDepth(501);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, y: ty, duration: 140 });
  toastContainer = c;
  toastTimer = scene.time.delayedCall(2300, () => {
    scene.tweens.add({ targets: c, alpha: 0, y: FIELD_BOTTOM - 94, duration: 180, onComplete: () => c.destroy() });
  });
}

/** Нижний бар разделов: 5 вкладок, активная — лаймовый кант сверху (как на рефе). */
export function buildBottomBar(scene: Phaser.Scene, active: TabKey): Phaser.GameObjects.Container {
  const c = scene.add.container(0, FIELD_BOTTOM);
  ensureGrunge(scene);
  const bg = scene.add.rectangle(GAME_W / 2, BOTTOMBAR_H / 2, GAME_W, BOTTOMBAR_H, 0x0e1012, 1).setOrigin(0.5);
  c.add(bg);
  const topLine = scene.add.graphics();
  topLine.lineStyle(1, 0x2a2e33, 1);
  topLine.lineBetween(0, 0.5, GAME_W, 0.5);
  c.add(topLine);

  const itemW = GAME_W / TABS.length;

  TABS.forEach((tab, i) => {
    const x = itemW * i + itemW / 2;
    const isActive = tab.key === active;
    const color = isActive ? C.accent : 0x70767c;

    if (isActive) {
      const cant = scene.add.graphics();
      cant.fillStyle(C.accent, 1);
      cant.fillRect(x - itemW / 2 + 8, 1, itemW - 16, 3);
      c.add(cant);
    }

    const icon = createIcon(scene, tab.icon, 24, color, { tier: isActive ? 1 : 0 });
    icon.setPosition(x, BOTTOMBAR_H / 2 - 10);
    c.add(icon);

    const label = txt(scene, x, BOTTOMBAR_H / 2 + 15, tab.label.toUpperCase(), 10, isActive ? '#c9ff5e' : '#6b7075', {
      fontFamily: FONT_DISP,
      fontStyle: isActive ? '700' : '500',
      letterSpacing: 1.6,
    }).setOrigin(0.5);
    c.add(label);

    const zone = scene.add.zone(x, BOTTOMBAR_H / 2, itemW - 4, BOTTOMBAR_H - 6).setInteractive({ useHandCursor: true });
    c.add(zone);
    zone.on('pointerover', () => {
      if (!isActive) scene.tweens.add({ targets: icon, alpha: 1.6, duration: 80 });
    });
    zone.on('pointerout', () => {
      if (!isActive) scene.tweens.add({ targets: icon, alpha: 1, duration: 80 });
    });
    zone.on('pointerup', () => {
      if (!isActive) {
        sfx.click();
        scene.tweens.add({ targets: c, alpha: 0.5, duration: 80, yoyo: true });
        scene.scene.start(tab.scene);
      }
    });
  });

  return c;
}

/** Шапка экрана: трафаретный подзаголовок + капс-заголовок (как «PRACTICE TASK / L5 BROWSER»). */
export function buildScreenHeader(scene: Phaser.Scene, x: number, y: number, title: string, subtitle?: string): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  if (subtitle) {
    const s = txt(scene, 0, 0, subtitle.toUpperCase(), 10, '#8fbf4a', { fontFamily: FONT_DISP, letterSpacing: 3, fontStyle: '600' }).setOrigin(0, 0);
    c.add(s);
  }
  const t = txt(scene, 0, subtitle ? 16 : 0, title.toUpperCase(), FS.h, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 1.5 }).setOrigin(0, 0);
  c.add(t);
  return c;
}

export { C, FONT_DISP };
