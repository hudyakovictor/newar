import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../core/constants';
import { buildBottomBar, buildStatusBar, buildTopBar, type TabKey } from '../ui/ShellChrome';
import { ensureGrunge, graphiteBackdrop, grungeOverlays } from '../ui/Grunge';

/** Базовая сцена: «бункерный» фон, оболочка, зерно/виньетка поверх. */
export abstract class BaseScene extends Phaser.Scene {
  protected chrome!: Phaser.GameObjects.Container;
  private grungeReady = false;

  /** Строит оболочку; вызывать первым в create(). */
  protected buildChrome(active: TabKey): void {
    this.cameras.main.fadeIn(200, 5, 6, 8);
    this.ensureGrunge();
    this.chrome = this.add.container(0, 0);
    this.chrome.add(buildStatusBar(this));
    this.chrome.add(buildTopBar(this));
    this.chrome.add(buildBottomBar(this, active));
  }

  protected ensureGrunge(): void {
    if (this.grungeReady) return;
    ensureGrunge(this);
    this.grungeReady = true;
  }

  /** Фон: бетон + потёки + трафарет + зерно и виньетка поверх всего. */
  protected drawBackground(): void {
    this.ensureGrunge();
    graphiteBackdrop(this, GAME_W, GAME_H);
    grungeOverlays(this, GAME_W, GAME_H);
  }
}
