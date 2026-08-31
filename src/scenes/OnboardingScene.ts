import Phaser from 'phaser';
import { FIELD_BOTTOM, FIELD_TOP, GAME_W, MARGIN, SCREEN_W } from '../core/constants';
import { C, CN, FS } from '../core/tokens';
import { createIcon, type IconKind } from '../ui/IconFactory';
import { makeButton, makeChip, rr, txt } from '../ui/Kit';
import { makeToast } from '../ui/ShellChrome';
import { playerStore } from '../state/playerStore';
import { BaseScene } from './BaseScene';

const AVATARS: { icon: IconKind; color: number; label: string }[] = [
  { icon: 'target', color: C.accent, label: 'Снайпер' },
  { icon: 'star', color: C.gold, label: 'Звезда' },
  { icon: 'bolt', color: C.amber, label: 'Импульс' },
  { icon: 'shield', color: C.green, label: 'Страж' },
  { icon: 'skull', color: C.red, label: 'Волк' },
  { icon: 'flag', color: C.purple, label: 'Флагман' },
];

/** Первый вход: приветствие Архивариуса, ник с номером, выбор из 6 аватаров (док 17 §1). */
export default class OnboardingScene extends BaseScene {
  private nick = '';
  private avatarIdx = 0;
  private nickText!: Phaser.GameObjects.Text;
  private avatarBoxes: Phaser.GameObjects.Container[] = [];
  private nickInput?: HTMLInputElement;

  constructor() {
    super({ key: 'OnboardingScene' });
  }

  create(): void {
    this.drawBackground();
    // без нижнего бара — это первый вход; статус-бар оставим
    const st = playerStore.getState();
    this.nick = st.nick;

    const cx = GAME_W / 2;
    const y0 = FIELD_TOP + 30;

    // Архивариус — полный рост (плейсхолдер: иконка в келье)
    const nimbus = this.add.circle(cx, y0 + 60, 72, C.panel2, 1);
    nimbus.setStrokeStyle(2, C.accent, 0.8);
    const avatarIcon = createIcon(this, 'eye', 48, C.accent);
    avatarIcon.setPosition(cx, y0 + 60);
    const halo = this.add.circle(cx, y0 - 18, 10, C.gold, 0.5);
    this.tweens.add({ targets: halo, scaleX: 1.4, scaleY: 1.4, alpha: 0.2, duration: 900, yoyo: true, repeat: -1 });

    txt(this, cx, y0 + 152, 'Архивариус', FS.h, C.textBright, { fontStyle: '900' }).setOrigin(0.5);
    txt(this, cx, y0 + 180, '«Назови себя — и рынок будет знать, кого учит.\nВсе ответы уже написаны. Ты просто не дочитал.»', FS.small, C.textDim, { align: 'center', lineSpacing: 5 }).setOrigin(0.5);

    // ник
    const ny = y0 + 250;
    txt(this, MARGIN, ny, 'ТВОЙ ПОЗЫВНОЙ', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const nickBg = rr(this, MARGIN + SCREEN_W / 2, ny + 30, SCREEN_W, 52, 12, C.panel2, 1, C.accent);
    this.nickText = txt(this, MARGIN + SCREEN_W / 2, ny + 30, this.nick, FS.mid, C.cyanSoft, { fontStyle: '800' }).setOrigin(0.5);
    nickBg.setInteractive({ useHandCursor: true });
    nickBg.on('pointerup', () => this.openInput());
    // подсказка «номер добавится сам»
    makeChip(this, { x: MARGIN + SCREEN_W / 2, y: ny + 66, label: '#1234 добавится автоматически', icon: 'lock', iconColor: CN.textFaint, fill: C.panel2, stroke: C.border, textColor: C.textFaint, fontSize: FS.micro }).setAlpha(0.9);

    // случайный ник
    const dice = makeChip(this, { x: 0, y: ny + 30, label: 'СЛУЧАЙНО', icon: 'dice', iconColor: C.accent, fill: C.panel3, stroke: C.border, textColor: '#c9ff5e', fontSize: FS.micro, paddingX: 8 });
    dice.setPosition(MARGIN + SCREEN_W - 14 - Number(dice.getData('w')) / 2 + Number(dice.getData('w')) / 2, ny + 30);
    dice.x = MARGIN + SCREEN_W - 14 - Number(dice.getData('w')) / 2;
    dice.setInteractive(new Phaser.Geom.Rectangle(-18, -18, 36, 36), Phaser.Geom.Rectangle.Contains);
    dice.on('pointerup', () => this.randomNick());

    // аватары 6
    const ay = ny + 130;
    txt(this, MARGIN, ay, 'ВЫБЕРИ АВАТАР', FS.micro, C.textDim, { fontStyle: '800' }).setOrigin(0, 0.5);
    const size = 62;
    const gap = (SCREEN_W - 6 * size) / 5;
    AVATARS.forEach((a, i) => {
      const x = MARGIN + size / 2 + i * (size + gap);
      const c = this.add.container(x, ay + 66);
      const bg = this.add.circle(0, 0, size / 2, C.panel2, 1);
      bg.setStrokeStyle(2, i === this.avatarIdx ? a.color : C.borderSoft, 1);
      const ic = createIcon(this, a.icon, 28, a.color);
      c.add(bg);
      c.add(ic);
      const label = txt(this, 0, size / 2 + 12, a.label, FS.micro, C.textDim).setOrigin(0.5);
      c.add(label);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => this.pickAvatar(i));
      this.avatarBoxes.push(c);
    });

    // кнопки
    const start = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 76,
      w: SCREEN_W,
      h: 50,
      label: 'НАЧАТЬ ПУТЬ →',
      fill: C.panel3,
      stroke: C.accent,
      textColor: C.cyanSoft,
      fontSize: FS.mid,
      onClick: () => this.finish(),
    });
    void start;

    // C296: пропуск онбординга — случайный ник + аватар по умолчанию
    const skip = makeButton(this, {
      x: GAME_W / 2,
      y: FIELD_BOTTOM - 118,
      w: SCREEN_W,
      h: 36,
      label: 'Пропустить (ник и аватар выберутся сами)',
      fill: C.panel2,
      stroke: C.borderSoft,
      textColor: C.textDim,
      fontSize: FS.small,
      onClick: () => {
        this.randomNick();
        this.pickAvatar(0);
        this.finish();
      },
    });
    void skip;
    const note = txt(this, GAME_W / 2, FIELD_BOTTOM - 36, 'Теория — без энергии · экзамен главы 1 откроет Арену и Shop', FS.micro, C.textFaint).setOrigin(0.5);
    void note;

    this.cameras.main.fadeIn(300, 7, 11, 24);
  }

  private pickAvatar(i: number): void {
    this.avatarIdx = i;
    AVATARS.forEach((a, idx) => {
      const c = this.avatarBoxes[idx];
      const bg = c.list[0] as Phaser.GameObjects.Arc;
      bg.setStrokeStyle(2, idx === i ? a.color : C.borderSoft, 1);
      if (idx === i) {
        this.tweens.add({ targets: c, scaleX: 1.12, scaleY: 1.12, duration: 120, ease: 'Back.easeOut' });
      } else {
        this.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 100 });
      }
    });
  }

  private randomNick(): void {
    const words = ['trader', 'signal', 'whale', 'liquidity', 'candle', 'halt', 'pivot', 'delta'];
    const w = words[Math.floor(Math.random() * words.length)];
    this.nick = `${w}_${Math.floor(1000 + Math.random() * 9000)}`;
    this.nickText.setText(this.nick);
    this.tweens.add({ targets: this.nickText, scaleX: 1.08, scaleY: 1.08, duration: 90, yoyo: true });
  }

  private openInput(): void {
    if (this.nickInput) {
      this.nickInput.focus();
      this.nickInput.select();
      return;
    }
    const el = document.createElement('input');
    el.type = 'text';
    el.maxLength = 16;
    el.value = this.nick;
    el.placeholder = 'ник 3–16 символов';
    el.style.position = 'fixed';
    el.style.left = '50%';
    el.style.top = '50%';
    el.style.transform = 'translate(-50%,-50%)';
    el.style.width = '280px';
    el.style.padding = '12px 16px';
    el.style.borderRadius = '12px';
    el.style.border = '2px solid #22d3ee';
    el.style.background = '#132238';
    el.style.color = '#eaf2ff';
    el.style.fontSize = '18px';
    el.style.textAlign = 'center';
    el.style.outline = 'none';
    el.style.zIndex = '999';
    document.body.appendChild(el);
    this.nickInput = el;
    el.focus();
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.commitInput(el.value.trim());
      }
      if (e.key === 'Escape') {
        el.remove();
        this.nickInput = undefined;
      }
    });
    el.addEventListener('blur', () => this.commitInput(el.value.trim()));
  }

  private commitInput(value: string): void {
    if (!this.nickInput) return;
    const clean = value.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '').slice(0, 16);
    if (clean.length >= 3) {
      this.nick = clean;
      this.nickText.setText(clean);
    } else {
      makeToast(this, 'Ник: минимум 3 символа (a–z, 0–9, _)');
    }
    this.nickInput.remove();
    this.nickInput = undefined;
  }

  private finish(): void {
    const av = AVATARS[this.avatarIdx];
    playerStore.getState().setProfile(this.nick, av.label);
    playerStore.getState().reset(); // свежий путь: L1, стартовый кошелёк
    playerStore.getState().setProfile(this.nick, av.label);
    this.scene.start('LairScene');
  }
}
