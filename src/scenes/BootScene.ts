import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../core/constants';
import { C } from '../core/tokens';
import { rr, txt } from '../ui/Kit';
import { atlasManifest } from '../ui/Atlas';
import { ensureGrunge } from '../ui/Grunge';

/**
 * Boot: загрузка «Бдазар-склада» (public/art) + сплэш «сигнал потерян/найден».
 * Шрифты дожидаемся до старта первой игровой сцены — метрики текста честные.
 */
export default class BootScene extends Phaser.Scene {
  private loaded = 0;
  private total = 0;

  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    ensureGrunge(this);
    const manifest = atlasManifest();
    this.total = manifest.length;
    for (const m of manifest) {
      this.load.image(m.key, m.url);
    }
    this.load.on('progress', (v: number) => {
      this.loaded = Math.round(v * this.total);
    });
    this.load.on('loaderror', (file: { key?: string }) => {
      // арт отсутствует — не критично: сцены рисуют процедурный плейсхолдер
      void file;
    });
  }

  create(): void {
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;

    const g = this.add.graphics();
    g.fillStyle(0x0b0c0e, 1);
    g.fillRect(0, 0, GAME_W, GAME_H);

    const term = txt(this, cx, cy + 78, '', 13, '#9aa0a3').setOrigin(0.5);
    const setNet = (): void => {
      term.setText(navigator.onLine ? '▸ СИГНАЛ ПРИНЯТ · ИНИЦИАЛИЗАЦИЯ ТЕРМИНАЛА' : '⚠ СИГНАЛ ПОТЕРЯН · ОФЛАЙН ИЗ КЭША PWA');
    };
    setNet();
    window.addEventListener('online', setNet);
    window.addEventListener('offline', setNet);

    const logo = this.add.graphics();
    // знак: ломаная «свеча-в-щитовом контуре»
    logo.lineStyle(3, 0xb9f22c, 1);
    logo.strokeRoundedRect(cx - 34, cy - 176, 68, 68, 14);
    logo.lineBetween(cx - 16, cy - 128, cx - 6, cy - 150);
    logo.lineBetween(cx - 6, cy - 150, cx + 4, cy - 138);
    logo.lineBetween(cx + 4, cy - 138, cx + 16, cy - 158);
    logo.fillStyle(0xe14b3c, 1);
    logo.fillRect(cx + 12, cy - 162, 6, 10);

    const title = txt(this, cx, cy - 84, 'SIGNAL ARENA', 38, C.textBright, {
      fontFamily: "'Oswald','Saira',sans-serif",
      fontStyle: '700',
      letterSpacing: 8,
    }).setOrigin(0.5);
    txt(this, cx, cy - 52, 'ОБУЧАЮЩАЯ АРЕНА ТРЕЙДЕРА · ПРОТОТИП v2 «БУНКЕР»', 10, '#6b7075', {
      fontFamily: "'Oswald',sans-serif",
      letterSpacing: 3,
    }).setOrigin(0.5);

    rr(this, cx, cy + 34, 260, 10, 3, 0x1a1d21, 1, 0x2a2e33);
    const fill = this.add.rectangle(cx - 128, cy + 34, 0, 6, 0xb9f22c).setOrigin(0, 0.5);
    const pct = txt(this, cx, cy + 52, '', 10, '#c9ff5e', { fontFamily: "'JetBrains Mono',monospace" }).setOrigin(0.5);

    this.tweens.add({ targets: title, alpha: { from: 0.55, to: 1 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const start = (): void => {
      const params = new URLSearchParams(location.search);
      const target = params.get('scene');
      if (target) {
        const data: Record<string, string> = {};
        const task = params.get('task');
        if (task) data.taskId = task;
        const chapter = params.get('chapter');
        if (chapter) data.chapterId = chapter;
        const para = params.get('para');
        if (para) data.paraIdx = para;
        const mode = params.get('mode');
        if (mode) data.mode = mode;
        this.scene.start(target, Object.keys(data).length ? data : undefined);
      } else {
        this.scene.start('TownScene');
      }
    };

    // честный прогресс: грузим арты, потом минимум 900 мс сплэша
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      fill.setSize(256, 6);
      pct.setText('СИГНАЛ В НОРМЕ');
      this.time.delayedCall(260, start);
    };
    this.load.once('complete', () => {
      const fontsReady = Promise.race([
        (document as Document & { fonts?: FontFaceSet }).fonts ? document.fonts.ready : Promise.resolve(),
        new Promise((r) => this.time.delayedCall(1400, r)),
      ]);
      void fontsReady.then(finish);
    });
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 900,
      ease: 'Cubic.easeInOut',
      onUpdate: (tw) => {
        const v = (tw.getValue() ?? 0) as number;
        fill.setSize(256 * Math.max(0.02, v), 6);
        pct.setText(`АРХИВ: ${this.loaded}/${this.total || '—'} · ${Math.round(v * 100)}%`);
      },
      onComplete: () => {
        if (this.load.progress >= 1 || this.total === 0) void (document as Document & { fonts: FontFaceSet }).fonts.ready.then(finish);
      },
    });
  }
}
