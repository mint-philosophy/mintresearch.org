import Phaser from 'phaser';
import { SCENES, COLORS, GAME_WIDTH, GAME_HEIGHT, LEVEL_THEMES } from '../constants';
import { getTotalLevels } from '../levels/LevelRegistry';
import { closingTrack } from '../audio/tracks/credits';
import { parkCases } from '../campaign/parksSurvey';
import { audioEngine } from '../systems/AudioEngine';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.GAMEOVER });
  }

  create(data: { score: number; papers: number; level: number; won: boolean; tour?: boolean; parkArena?: boolean }): void {
    this.cameras.main.setBackgroundColor(COLORS.bg0);
    const totalLevels = getTotalLevels();
    if (data.won) {
      audioEngine.playTrack(closingTrack);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => audioEngine.stopTrack());
    }

    const title = data.tour && data.won ? 'GRAND TOUR COMPLETE!' : data.won ? 'LEVEL COMPLETE!' : 'GAME OVER';
    const titleColor = data.won ? '#2ec4b6' : '#e06c75';

    this.add.text(GAME_WIDTH / 2, 100, title, {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '28px',
      color: titleColor,
      fontStyle: 'bold',
    }).setOrigin(0.5);

    // Stats
    const style = {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '12px',
      color: '#abb2bf',
    };

    this.add.text(GAME_WIDTH / 2, 180, `Score: ${data.score}`, style).setOrigin(0.5);
    this.add.text(GAME_WIDTH / 2, 205, `Papers Collected: ${data.papers}`, style).setOrigin(0.5);
    this.add.text(GAME_WIDTH / 2, 230, `Level: ${data.level}`, style).setOrigin(0.5);

    if (data.won && parkCases[data.level]) this.add.text(GAME_WIDTH/2, 264, parkCases[data.level].outcome,
      {...style,color:'#c2e9ab',wordWrap:{width:570},align:'center'}).setOrigin(.5);
    if (data.won && data.level === 26) this.add.text(GAME_WIDTH / 2, 263, 'Bush hats unlocked for Minty and Carol! Equip them in the Wardrobe.', { ...style, color: '#ffdb81' }).setOrigin(.5);
    if (data.won && data.level < totalLevels) {
      const next = this.add.text(GAME_WIDTH / 2, 300, '[ ENTER — Next Level ]', {
        ...style, color: '#2ec4b6',
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });

      next.on('pointerdown', () => {
        this.scene.start(SCENES.LEVEL, { level: data.level + 1 });
      });

      this.input.keyboard!.on('keydown-ENTER', () => {
        this.scene.start(SCENES.LEVEL, { level: data.level + 1 });
      });
    } else if (data.won && data.level === totalLevels) {
      const levelName = LEVEL_THEMES[data.level]?.name.toUpperCase() || 'THE FINAL STAGE';
      this.add.text(GAME_WIDTH / 2, 66, data.tour ? 'ALL 34 COURSES CLEARED' : `YOU PASSED ${levelName}!`, {
        ...style, fontSize: '14px', color: '#e5c07b',
      }).setOrigin(0.5);

      this.add.text(GAME_WIDTH / 2, 143, data.tour ? 'Press B in a course to become a Carolina Wren. Carol has earned her puffed plumage.' : 'Grand Tour unlocked! Find it on the title screen.', {
        ...style, fontSize: '11px', color: '#5c6370',
      }).setOrigin(0.5);

      if (data.tour) this.add.text(GAME_WIDTH / 2, 163, 'Win the three wardrobe games, then listen to the wrens around MINT.', { ...style, color: '#b8d9ba' }).setOrigin(.5);

      // Credits sequence — starts after 2s
      this.time.delayedCall(2000, () => {
        // Credits container that scrolls up
        const creditsY = GAME_HEIGHT + 20;

        const conceived = this.add.text(GAME_WIDTH / 2, creditsY, 'CONCEIVED BY ASH', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '18px',
          color: '#ffd700',
          fontStyle: 'bold',
        }).setOrigin(0.5);

        // Ash + Minty pixel art
        const ashMinty = this.add.image(GAME_WIDTH / 2, creditsY + 60, 'credits-ash-minty');

        const developed = this.add.text(GAME_WIDTH / 2, creditsY + 130, 'DEVELOPED BY MINT RESEARCH LAB', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '12px',
          color: '#abb2bf',
        }).setOrigin(0.5);

        const builtWith = this.add.text(GAME_WIDTH / 2, creditsY + 160, 'BUILT WITH PHASER 3', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '10px',
          color: '#5c6370',
        }).setOrigin(0.5);

        const pressEnter = this.add.text(GAME_WIDTH / 2, creditsY + 200, 'PRESS ENTER TO RETURN', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '10px',
          color: '#2ec4b6',
        }).setOrigin(0.5);

        // Scroll all credits up
        const creditItems = [conceived, ashMinty, developed, builtWith, pressEnter];
        creditItems.forEach(item => {
          this.tweens.add({
            targets: item,
            y: item.y - (GAME_HEIGHT + 60),
            duration: 8000,
            ease: 'Linear',
          });
        });
      });

      this.input.keyboard!.on('keydown-ENTER', () => {
        this.scene.start(SCENES.MENU);
      });
    } else if (data.parkArena) {
      const rematch = () => this.scene.start(SCENES.LEVEL, {level:data.level, tour:data.tour, parkArena:true});
      this.add.text(GAME_WIDTH/2, 300, '[ ENTER · Retry this boss ]', {
        ...style, color:'#d9ffbc', backgroundColor:'#253f35', padding:{x:12,y:9},
      }).setOrigin(.5).setInteractive({useHandCursor:true}).on('pointerdown', rematch);
      this.input.keyboard!.on('keydown-ENTER', rematch);
      this.input.keyboard!.on('keydown-R', rematch);
    } else {
      this.input.keyboard!.on('keydown-ENTER', () => {
        this.scene.start(SCENES.MENU);
      });
    }

    // Menu option
    const menu = this.add.text(GAME_WIDTH / 2, 380, '[ M — Menu ]', {
      ...style, fontSize: '10px', color: '#5c6370',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    menu.on('pointerdown', () => this.scene.start(SCENES.MENU));
    this.input.keyboard!.on('keydown-M', () => this.scene.start(SCENES.MENU));

    if ((data.tour && data.won) || (!data.won && data.parkArena)) return;
    // Retry option
    const retry = this.add.text(GAME_WIDTH / 2, 405, '[ R — Retry Level ]', {
      ...style, fontSize: '10px', color: '#5c6370',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    retry.on('pointerdown', () => this.scene.start(SCENES.LEVEL, { level: data.level, tour: data.tour }));
    this.input.keyboard!.on('keydown-R', () => this.scene.start(SCENES.LEVEL, { level: data.level, tour: data.tour }));
  }
}
