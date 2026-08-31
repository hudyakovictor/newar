// Декларация rexUI для TypeScript: плагин регистрируется как scene-плагин.
import UIPlugin from 'phaser3-rex-plugins/templates/ui/ui-plugin.js';

declare module 'phaser' {
  interface Scene {
    rexUI: UIPlugin;
  }
}
