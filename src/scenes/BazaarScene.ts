import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS, R, FONT_DISP, FONT_MONO } from '../core/tokens';
import { createIcon, type IconKind } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { sfx } from '../audio/Sfx';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

interface ItemDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  icon: IconKind;
  color: number;
  rarity: 'обычный' | 'редкий' | 'эпический' | 'легендарный';
  /** sale % (секретные покупки — дока 17 §9) */
  sale?: number;
}

const CATEGORIES: { key: string; label: string }[] = [
  { key: 'cosmetics', label: 'Оформление' },
  { key: 'boosters', label: 'Бусты' },
  { key: 'cards', label: 'Рамки карт' },
  { key: 'premium', label: 'Премиум' },
];

const ITEMS: ItemDef[] = [
  { id: 'theme-neon', name: 'Тема «Неон»', desc: 'Оформление терминала', price: 200, icon: 'terminal', color: C.accent, rarity: 'обычный' },
  { id: 'frame-phantom', name: 'Рамка «Фантом»', desc: 'Рамка карточек навыков', price: 300, icon: 'card', color: C.purple, rarity: 'редкий' },
  { id: 'avatar-bull', name: 'Аватар «Бык»', desc: 'Аватар профиля', price: 500, icon: 'shield', color: C.green, rarity: 'эпический' },
  { id: 'theme-gold', name: 'Тема «Золото»', desc: 'Оформление терминала · лимит сезона', price: 750, icon: 'star', color: C.gold, rarity: 'легендарный', sale: 40 },
];

const BOOSTERS: ItemDef[] = [
  { id: 'boost-energy', name: 'Буст энергии +100', desc: 'Мгновенное восстановление (макс 3/день)', price: 150, icon: 'bolt', color: C.amber, rarity: 'обычный' },
  { id: 'boost-pass', name: 'Пропуск турнира', desc: '1 вход на стол (взнос внутриигровой)', price: 400, icon: 'arena', color: C.purple, rarity: 'редкий' },
];

/** Shop: витрина + карточка товара + сезонный пропуск (док 18 §6). Оформление не влияет на обучение. */
export default class BazaarScene extends BaseScene {
  private cat = 'cosmetics';
  private owned = (): Set<string> => new Set(playerStore.getState().ownedItems);

  constructor() {
    super({ key: 'BazaarScene' });
  }

  create(): void {
    this.drawBackground();
    this.buildChrome('bazaar');

    const y0 = FIELD_TOP + 14;
    txt(this, MARGIN, y0 + 1, 'THE SHOP · БЕЗ ВРАНЬЯ', 9.5, '#8fbf4a', { fontStyle: '700', letterSpacing: 2 }).setOrigin(0, 0.5);
    txt(this, MARGIN, y0 + 20, 'БДАЗАР', 24, C.textBright, { fontFamily: FONT_DISP, fontStyle: '700', letterSpacing: 3 }).setOrigin(0, 0.5);
    txt(this, MARGIN + 130, y0 + 24, 'бусты · «торгуют надеждой по оптовым»', 10.5, C.textDim).setOrigin(0, 0.5);
    const coins = makeChip(this, { x: 0, y: y0 + 12, label: playerStore.getState().coins.toLocaleString('ru-RU'), icon: 'coin', iconColor: C.gold, fill: C.panel2, stroke: C.borderSoft, textColor: C.amberSoft, fontSize: FS.small });
    coins.setPosition(GAME_W - MARGIN - Number(coins.getData('w')) / 2, y0 + 12);

    // категории
    const catY = y0 + 56;
    let cx = MARGIN + 2;
    CATEGORIES.forEach((cat, i) => {
      const chip = makeChip(this, {
        x: 1000,
        y: catY,
        label: cat.label,
        fill: this.cat === cat.key ? C.panel3 : C.panel,
        stroke: this.cat === cat.key ? C.accent : C.borderSoft,
        textColor: this.cat === cat.key ? C.cyanSoft : C.textDim,
        fontSize: FS.small,
        paddingX: 9,
        icon: cat.key === 'cosmetics' ? 'bazaar' : cat.key === 'boosters' ? 'bolt' : cat.key === 'cards' ? 'card' : 'star',
        iconColor: this.cat === cat.key ? C.accent : CN.textDim,
      });
      chip.setInteractive(new Phaser.Geom.Rectangle(-chip.getData('w') / 2, -chip.getData('h') / 2, chip.getData('w'), chip.getData('h')), Phaser.Geom.Rectangle.Contains);
      chip.on('pointerup', () => {
        this.cat = cat.key;
        this.scene.restart();
      });
      chip.x = cx + Number(chip.getData('w')) / 2;
      cx += Number(chip.getData('w')) + 6;
      void i;
    });

    // акция «секретные покупки» (док 17 §9)
    const promoY = catY + 54;
    const promo = rr(this, GAME_W / 2, promoY, SCREEN_W, 56, 12, 0x1a1230, 1, C.purple);
    const pIcon = createIcon(this, 'gift', 22, C.violet);
    pIcon.setPosition(MARGIN + 30, promoY - 13);
    txt(this, MARGIN + 56, promoY - 20, 'СЕКРЕТНЫЕ ПОКУПКИ · −40–70%', FS.micro, C.violetSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 56, promoY + 4, 'Только 3 позиции в месяц — исчезнут после сезона', FS.small, C.textDim).setOrigin(0, 0.5);
    // ежедневный кейс (док 18 §10.2): клик по промо → деталь
    const promoZone = this.add.zone(GAME_W / 2, promoY, SCREEN_W, 56).setInteractive({ useHandCursor: true });
    promoZone.on('pointerup', () => {
      const st = playerStore.getState();
      const today = new Date().toISOString().slice(0, 10);
      const claimed = st.dailyCaseAt === today;
      const ov = this.add.container(0, 0).setDepth(300);
      const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.85).setInteractive();
      ov.add(dim);
      dim.on('pointerup', () => ov.destroy());
      const pw = SCREEN_W - 24;
      const ph = 300;
      const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, C.violet);
      ov.add(panel);
      const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
      txt(this, GAME_W / 2, top + 30, 'ЕЖЕДНЕВНЫЙ КЕЙС', FS.h, C.textBright, { fontStyle: '900', letterSpacing: 2 }).setOrigin(0.5);
      txt(this, GAME_W / 2, top + 66, claimed ? 'Кейс уже открыт — завтра снова' : 'Один кейс в день · награда: монеты + буст-скидка', FS.small, claimed ? C.greenSoft : C.textDim).setOrigin(0.5);
      const cIcon = createIcon(this, 'gift', 56, claimed ? CN.textFaint : C.violet);
      cIcon.setPosition(GAME_W / 2, top + 150);
      ov.add(cIcon);
      const claim = makeButton(this, {
        x: GAME_W / 2,
        y: top + ph - 48,
        w: pw - 48,
        h: 44,
        label: claimed ? 'Открыто ✓' : 'Открыть кейс',
        fill: C.panel3,
        stroke: claimed ? C.green : C.violet,
        textColor: claimed ? C.greenSoft : C.textBright,
        onClick: () => {
          if (claimed) return;
          const ok = playerStore.getState().claimDailyCase();
          makeToast(this, ok ? 'Кейс открыт: +150 монет' : 'Уже открыт сегодня');
          ov.destroy();
        },
      });
      ov.add(claim);
    });
    void promo;

    // список товаров
    const list = this.cat === 'boosters' ? BOOSTERS : ITEMS;
    // рендер 11: ларёк с аудитом — 3 позиции, у каждой 3 красных флага
    const auditY = promoY + 44;
    txt(this, MARGIN, auditY, 'ЛАРЁК С АУДИТОМ · 3 КРАСНЫХ ФЛАГА', FS.micro, C.redSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    const AUDIT: { name: string; price: string; flags: [string, string, string] }[] = [
      { name: '«Гарантированная прибыль»', price: 'бесплатно', flags: ['обещание дохода', 'нет торгового журнала', 'команда анонимна'] },
      { name: 'Сигнальщик «100% точность»', price: '499 монет', flags: ['результаты скриншотами', 'уклоняется от разбора ошибок', 'продаёт и «обучение»'] },
      { name: 'Коллекционная тема «Rug»', price: '1 999 монет', flags: ['накрутка отзывов', 'нет аудита контракта', 'исчезает после сезона'] },
    ];
    AUDIT.forEach((a, i) => {
      const yy = auditY + 22 + i * 52;
      const bg = rr(this, GAME_W / 2, yy + 20, SCREEN_W, 46, 2, 0x1c0b12, 0.94, C.red);
      void bg;
      const flag = createIcon(this, 'warn', 14, C.red);
      flag.setPosition(MARGIN + 24, yy + 20);
      txt(this, MARGIN + 40, yy + 8, `${a.name} · ${a.price}`, 11.5, C.redSoft, { fontStyle: '700', wordWrap: { width: 344 } }).setOrigin(0, 0.5);
      txt(this, MARGIN + 40, yy + 32, a.flags.join(' · '), 9, C.textDim, { wordWrap: { width: 344 } }).setOrigin(0, 0.5);
      const no = makeButton(this, {
        x: MARGIN + SCREEN_W - 64,
        y: yy + 20,
        w: 96,
        h: 30,
        label: 'Не брать',
        fill: C.panel3,
        stroke: C.red,
        textColor: C.redSoft,
        fontSize: FS.micro,
        onClick: () => makeToast(this, 'Аудит: оформление не влияет на обучение — но и обманывать не надо'),
      });
      void no;
    });

    const listY = auditY + 24 + AUDIT.length * 52 + 14;
    txt(this, MARGIN, listY, this.cat === 'boosters' ? 'БУСТЫ' : 'ВИТРИНА', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);

    list.forEach((item, i) => {
      const yy = listY + 24 + i * 96;
      this.buildItem(item, yy);
    });

    // сезонный пропуск
    const pY = listY + 24 + list.length * 96 + 4;
    const pass = rr(this, GAME_W / 2, pY, SCREEN_W, 128, 2, C.panel2, 1, C.gold);
    const passIcon = createIcon(this, 'star', 28, C.gold);
    passIcon.setPosition(MARGIN + 34, pY - 38);
    txt(this, MARGIN + 62, pY - 48, 'СЕЗОННЫЙ ПРОПУСК', FS.micro, C.amberSoft, { fontStyle: '800' }).setOrigin(0, 0.5);
    txt(this, MARGIN + 62, pY - 22, '50 наград по возрастанию · $9.99', FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
    // прогресс 12/50
    const bar = rr(this, MARGIN + 62, pY + 12, SCREEN_W - 140, 8, 4, C.panel3);
    bar.setOrigin(0, 0.5);
    const fill = rr(this, MARGIN + 62, pY + 12, (SCREEN_W - 140) * 0.24, 8, 4, C.gold);
    fill.setOrigin(0, 0.5);
    txt(this, MARGIN + 62, pY + 28, 'Уровень 12 из 50 · ×2 очков на неделе 9', 9.5, C.textDim).setOrigin(0, 0.5);
    const buyPass = makeButton(this, {
      x: MARGIN + SCREEN_W / 2,
      y: pY + 50,
      w: SCREEN_W - 120,
      h: 36,
      label: 'КУПИТЬ ПРОПУСК',
      fill: C.panel3,
      stroke: C.gold,
      textColor: C.amberSoft,
      fontSize: 12,
      onClick: () => makeToast(this, 'Платежи — вне прототипа (док 16: производственные пробелы)'),
    });
    void bar;
    void buyPass;
    void pass;

    const note = txt(this, GAME_W / 2, Math.min(FIELD_BOTTOM - 24, pY + 96), 'Оформление никогда не влияет на оценки, награды и сложность.', FS.micro, C.textFaint).setOrigin(0.5, 0);
    void note;
  }

  private buildItem(item: ItemDef, y: number): void {
    const c = this.add.container(GAME_W / 2, y);
    const bg = rr(this, 0, 0, SCREEN_W, 84, 12, C.panel, 1, C.borderSoft);
    const icon = createIcon(this, item.icon, 28, item.color);
    icon.setPosition(-SCREEN_W / 2 + 34, -10);
    c.add(bg);
    c.add(icon);

    const name = txt(this, -SCREEN_W / 2 + 66, -24, item.name, FS.base, C.textBright, { fontStyle: '800' }).setOrigin(0, 0.5);
    const desc = txt(this, -SCREEN_W / 2 + 66, 0, item.desc, FS.micro, C.textDim).setOrigin(0, 0.5);
    const rarity = makeChip(this, { x: -SCREEN_W / 2 + 66, y: 22, label: item.rarity, icon: 'star', iconColor: item.rarity === 'легендарный' ? C.gold : item.rarity === 'эпический' ? C.purple : CN.textDim, fill: C.panel2, stroke: C.border, textColor: C.textDim, fontSize: FS.micro, paddingX: 6 });
    c.add(name);
    c.add(desc);
    c.add(rarity);

    // цена / купить
    const price = item.sale ? Math.round(item.price * (1 - item.sale / 100)) : item.price;
    const priceTxt = txt(this, SCREEN_W / 2 - 60, -14, `${price}`, FS.base, C.amberSoft, { fontStyle: '900' }).setOrigin(1, 0.5);
    const coinI = createIcon(this, 'coin', 14, C.gold);
    coinI.setPosition(SCREEN_W / 2 - 48, -14);
    c.add(priceTxt);
    c.add(coinI);
    if (item.sale && !this.owned().has(item.id)) {
      const saleTag = txt(c.scene, SCREEN_W / 2 - 132, -14, `−${item.sale}%`, 11, '#c9ff5e', { fontFamily: FONT_MONO, fontStyle: '700' }).setOrigin(1, 0.5);
      c.add(saleTag);
    }

    const owned = this.owned().has(item.id);
    const buy = makeButton(this, {
      x: SCREEN_W / 2 - 62,
      y: 22,
      w: 96,
      h: 34,
      label: owned ? 'У ВАС' : 'КУПИТЬ',
      fill: owned ? C.panel3 : C.panel2,
      stroke: owned ? C.border : item.sale ? C.purple : C.accent,
      textColor: owned ? C.textDim : item.sale ? C.violetSoft : C.cyanSoft,
      fontSize: FS.micro,
      onClick: () => this.buy(item, price, owned),
    });
    c.add(buy);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => this.tweens.add({ targets: c, scaleX: 1.008, duration: 80 }));
    bg.on('pointerout', () => this.tweens.add({ targets: c, scaleX: 1, duration: 80 }));
    bg.on('pointerup', () => this.openItem(item, price, owned));
  }

  private buy(item: ItemDef, price: number, owned: boolean): void {
    if (owned) return;
    const st = playerStore.getState();
    if (st.coins < price) {
      makeToast(this, 'Не хватает монет — решайте задания на Арене');
      return;
    }
    st.addCoins(-price, `покупка: ${item.name}`);
    st.ownItem(item.id);
    sfx.coin();
    makeToast(this, `Куплено: ${item.name}`);
    this.scene.restart();
  }

  private openItem(item: ItemDef, price: number, owned: boolean): void {
    const overlay = this.add.container(0, 0).setDepth(200);
    const dim = this.add.rectangle(GAME_W / 2, FIELD_BOTTOM / 2 + 10, GAME_W, FIELD_BOTTOM, 0x03060f, 0.86).setInteractive();
    overlay.add(dim);

    const pw = SCREEN_W - 20;
    const ph = 340;
    const panel = rr(this, GAME_W / 2, FIELD_BOTTOM / 2 + 10, pw, ph, R.xl, C.panel2, 1, item.color);
    overlay.add(panel);

    const top = FIELD_BOTTOM / 2 + 10 - ph / 2;
    const icon = createIcon(this, item.icon, 52, item.color);
    icon.setPosition(GAME_W / 2, top + 64);
    overlay.add(icon);
    txt(this, GAME_W / 2, top + 108, item.name, FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    const rarity = makeChip(this, { x: GAME_W / 2, y: top + 136, label: `${item.rarity} · ${item.desc}`, icon: 'star', iconColor: item.color, fill: C.panel3, stroke: item.color, textColor: C.textBright, fontSize: FS.small });
    overlay.add(rarity);

    const priceChip = makeChip(this, { x: GAME_W / 2, y: top + 180, label: `${price} монет`, icon: 'coin', iconColor: C.gold, fill: C.panel2, stroke: C.gold, textColor: C.amberSoft, fontSize: FS.mid, paddingX: 14 });
    overlay.add(priceChip);

    const buy = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM / 2 + 10 + ph / 2 - 56,
      w: pw - 60,
      h: 46,
      label: owned ? 'Уже в коллекции' : 'Купить',
      fill: C.panel3,
      stroke: owned ? C.border : C.accent,
      textColor: owned ? C.textDim : C.cyanSoft,
      onClick: () => {
        this.buy(item, price, owned);
        overlay.destroy();
      },
    });
    overlay.add(buy);
  }
}
