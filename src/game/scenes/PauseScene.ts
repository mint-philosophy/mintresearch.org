import Phaser from 'phaser';
import { oncePerPress } from '../campaign/touch';
import type { LevelScene } from './LevelScene';
import { SCENES, COLORS, GAME_WIDTH, GAME_HEIGHT } from '../constants';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.PAUSE });
  }

  create(): void {
    // Dark overlay
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7);

    // Pause text
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, 'PAUSED', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '24px',
      color: '#2ec4b6',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    // Resume hint
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 10, '[ Resume · ESC ]', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '11px',
      color: '#c7e6e3',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.resume());

    // Quit hint
    const quit = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 35, '[ Q — Quit to Menu ]', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '10px',
      color: '#e06c75',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    quit.on('pointerdown', () => this.quitToMenu());
    const course = this.scene.get(SCENES.LEVEL) as LevelScene;
    if (course.hasOutfits) this.outfitButton(course);
    if (course.inNationalPark) {
      const title = (on:boolean) => on ? 'Park practice · No damage  [I]' : 'Park challenge · Damage on  [I]';
      const mode = this.add.text(GAME_WIDTH/2, GAME_HEIGHT/2 + (course.hasOutfits ? 121 : 79),
        title(course.parkPractice()), {fontFamily:'monospace',fontSize:'13px',color:'#ddf4ba',
          backgroundColor:'#25372e',padding:{x:12,y:9}}).setOrigin(.5).setInteractive({useHandCursor:true});
      const toggle = () => mode.setText(title(course.parkPractice(true)));
      mode.on('pointerdown',toggle);
      this.input.keyboard!.on('keydown-I',oncePerPress(toggle));
    }

    this.input.keyboard!.on('keydown-ESC', () => this.resume());
    this.input.keyboard!.on('keydown-Q', () => this.quitToMenu());
  }

  private outfitButton(course: LevelScene): void {
    const name = (change = false) => 'Outfit for this level · ' + course.courseOutfit(change) + '  [C]';
    const outfit = this.add.text(GAME_WIDTH/2, GAME_HEIGHT/2+79, name(), {
      fontFamily:'monospace',fontSize:'13px',color:'#fff1bc',backgroundColor:'#26372f',padding:{x:10,y:8},
    }).setOrigin(.5).setInteractive({useHandCursor:true});
    const cycle = () => outfit.setText(name(true));
    outfit.on('pointerdown',cycle);
    this.input.keyboard!.on('keydown-C', oncePerPress(cycle));
  }

  private resume(): void {
    this.scene.stop();
    this.scene.resume(SCENES.LEVEL);
  }

  private quitToMenu(): void {
    this.scene.stop(SCENES.LEVEL);
    this.scene.stop(SCENES.HUD);
    this.scene.stop();
    this.scene.start(SCENES.MENU);
  }
}
