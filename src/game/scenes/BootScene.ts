import Phaser from 'phaser';
import { SCENES, COLORS, GAME_WIDTH, GAME_HEIGHT } from '../constants';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.BOOT });
  }

  preload(): void {
    // Load essential assets (Minty sprites)
    const base = document.querySelector('meta[name="base"]')?.getAttribute('content') || '';
    const colors = ['teal', 'green', 'purple', 'yellow', 'indigo', 'red', 'brown', 'cool'];
    colors.forEach(c => {
      this.load.image(`minty-${c}`, `${base}/assets/minty-${c}.png`);
    });
    this.load.image('minty-shades', `${base}/assets/minty-shades-scan.webp`);
    this.load.image('minty-cool-scan', `${base}/assets/minty-cool-scan.webp`);
    this.load.image('minty-bandage', `${base}/assets/minty-bandage.webp`);
    // Carolina wren companion (unlocked by clearing the RUN! bonus).
    for (const frame of ['wren-side', 'wren-singing', 'puffed', 'fly-side-up', 'fly-side-mid', 'fly-side-down']) {
      this.load.image(`companion-${frame}`, `${base}/assets/wrens/${frame}.webp`);
    }
  }

  create(): void {
    this.scene.start(SCENES.PRELOAD);
  }
}
