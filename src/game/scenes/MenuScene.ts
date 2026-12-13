import Phaser from 'phaser';
import { SCENES, COLORS, GAME_WIDTH, GAME_HEIGHT, LEVEL_THEMES } from '../constants';
import type { LevelNumber } from '../constants';
import { GameStateManager, PARK_ENTRANCE, ARCADE_ENTRANCE, tourRoute } from '../state/GameStateManager';
import { audioEngine } from '../systems/AudioEngine';
import { RUN_UNLOCK_LEVEL } from './RunBonusScene';
import { menuTrack } from '../audio/tracks/menu';
import { closingTrack } from '../audio/tracks/credits';
import { getTotalLevels } from '../levels/LevelRegistry';

export class MenuScene extends Phaser.Scene {
  private static readonly LEVEL_LIST_TOP = 258;
  private static readonly LEVEL_ROW_HEIGHT = 24;
  private static readonly LEVEL_VISIBLE_ROWS = 6;
  private stateManager!: GameStateManager;
  private leaving = false;
  private selectedLevel: number = 1;
  private levelTexts: Phaser.GameObjects.Text[] = [];
  private levelListContainer!: Phaser.GameObjects.Container;
  private konamiBuffer: string[] = [];
  private startRunBonus!: () => void;
  private refreshRunBonus!: () => void;
  private static readonly KONAMI_SEQUENCE = ['UP','UP','DOWN','DOWN','LEFT','RIGHT','LEFT','RIGHT','Z','X','ENTER'];

  constructor() {
    super({ key: SCENES.MENU });
  }

  create(): void {
    this.stateManager = new GameStateManager();
    this.leaving = false;
    audioEngine.setMuted(this.stateManager.muted);
    this.selectedLevel = this.stateManager.canEnter(this.selectedLevel) ? this.selectedLevel : 1;
    this.levelTexts = [];
    this.konamiBuffer = [];
    this.cameras.main.setBackgroundColor(COLORS.bg0);
    this.drawRainbowBackdrop();
    // Title
    const title = this.add.text(GAME_WIDTH / 2, 60, 'DATA DASH', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '32px',
      color: '#2ec4b6',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    // Subtitle
    this.add.text(GAME_WIDTH / 2, 95, 'A MINT Lab Adventure', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '11px',
      color: '#91a0b2',
    }).setOrigin(0.5);

    // Minty mascot
    if (this.textures.exists('minty-cool')) {
      const minty = this.add.image(GAME_WIDTH / 2, 170, 'minty-cool');
      minty.setScale(0.3);
      minty.setAlpha(0.8);
      this.tweens.add({
        targets: minty,
        y: 165,
        duration: 2000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Level select
    const levelNames = this.getLevelNames();

    this.add.text(GAME_WIDTH / 2, 230, '── SELECT LEVEL ──', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '10px',
      color: '#91a0b2',
    }).setOrigin(0.5);

    this.levelListContainer = this.add.container(GAME_WIDTH / 2, MenuScene.LEVEL_LIST_TOP);

    const listMask = this.make.graphics({ x: 0, y: 0 }, false);
    listMask.fillRect(GAME_WIDTH / 2 - 180, MenuScene.LEVEL_LIST_TOP - 12, 360, MenuScene.LEVEL_ROW_HEIGHT * MenuScene.LEVEL_VISIBLE_ROWS);
    this.levelListContainer.setMask(listMask.createGeometryMask());

    levelNames.forEach((name, i) => {
      const level = i + 1;
      const unlocked = this.stateManager.canEnter(level);
      const y = i * MenuScene.LEVEL_ROW_HEIGHT;

      const text = this.add.text(0, y, unlocked ? name : `${level}. ????`, {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '12px',
        color: unlocked ? (level === this.selectedLevel ? '#2ec4b6' : '#abb2bf') : '#718095',
      }).setOrigin(0.5);

      if (unlocked) {
        text.setInteractive({ useHandCursor: true });
        text.on('pointerover', () => {
          this.selectedLevel = level;
          this.updateLevelHighlight();
        });
        text.on('pointerdown', () => {
          this.startLevel(level);
        });
      }

      this.levelListContainer.add(text);
      this.levelTexts.push(text);
    });

    this.add.text(GAME_WIDTH / 2, 410, '[ W/S, arrows, or mouse wheel ]', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '10px',
      color: '#91a0b2',
    }).setOrigin(0.5);

    // High score
    if (this.stateManager.highScore > 0) {
      this.add.text(GAME_WIDTH / 2, 434, `HIGH SCORE: ${this.stateManager.highScore}`, {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '10px',
        color: '#e5c07b',
      }).setOrigin(0.5);
    }

    // Keep the assist discoverable with either a mouse or keyboard.
    const invincibleLabel = () => `INVINCIBLE MINTY: ${this.stateManager.invincibleMinty ? 'ON' : 'OFF'}`;
    const assistBtn = this.add.text(GAME_WIDTH - 24, 122, invincibleLabel(), {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '12px',
      color: '#0d1117',
      backgroundColor: '#7ee5d6',
      padding: { x: 9, y: 6 },
    }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
    const assistHint = this.add.text(GAME_WIDTH - 24, 147, '', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '9px',
      color: '#abb2bf',
    }).setOrigin(1, 0.5);
    const refreshAssist = () => {
      const on = this.stateManager.invincibleMinty;
      assistBtn.setText(invincibleLabel()).setBackgroundColor(on ? '#7ee5d6' : '#abb2bf');
      assistHint.setText(on ? 'Campaign assist • I to toggle' : 'Standard • I to toggle');
    };
    const toggleAssist = () => {
      this.stateManager.toggleInvincibleMinty();
      refreshAssist();
    };
    assistBtn.on('pointerdown', toggleAssist);
    this.input.keyboard!.on('keydown-I', (event: KeyboardEvent) => {
      if (!event.repeat) toggleAssist();
    });
    refreshAssist();

    // The bonus does not occupy a campaign level number.
    const bonusBtn = this.add.text(107, 122, 'BONUS: RUN!', {
      fontFamily: '"JetBrains Mono", monospace', fontSize: '13px', color: '#13253a',
      backgroundColor: '#ffdb81', padding: { x: 9, y: 6 },
    }).setOrigin(0.5);
    const bonusHint = this.add.text(107, 147, '', {
      fontFamily: '"JetBrains Mono", monospace', fontSize: '9px', color: '#e3dfeb',
    }).setOrigin(0.5);
    this.startRunBonus = () => {
      if (this.leaving || this.stateManager.maxLevelUnlocked < RUN_UNLOCK_LEVEL) return;
      this.leaving = true;
      audioEngine.stopTrack();
      this.scene.start(SCENES.RUN_BONUS);
    };
    bonusBtn.on('pointerdown', () => this.startRunBonus());
    this.refreshRunBonus = () => {
      const unlocked = this.stateManager.maxLevelUnlocked >= RUN_UNLOCK_LEVEL;
      bonusBtn.setBackgroundColor(unlocked ? '#ffdb81' : '#c9c4cb');
      bonusHint.setText(!unlocked ? 'Unlocks at Level 10'
        : this.stateManager.runCleared ? 'Cleared! Press R' : 'Press R or click');
      if (unlocked) bonusBtn.setInteractive({ useHandCursor: true });
      else bonusBtn.disableInteractive();
    };
    this.input.keyboard!.on('keydown-R', (event: KeyboardEvent) => {
      if (event.repeat || event.composedPath().some(node => node instanceof HTMLElement &&
          (node.matches('input, textarea, select') || node.isContentEditable))) return;
      this.startRunBonus();
    });
    this.refreshRunBonus();

    const shortcut = (x: number, y: number, label: string, hint: string, key: string, enabled: boolean, action: () => void) => {
      const g = this.add.graphics();
      g.fillStyle(0x14282c, .97).fillRoundedRect(x-87, y-16, 174, 49, 6);
      g.lineStyle(1, enabled ? 0x84bfae : 0x647076).strokeRoundedRect(x-87, y-16, 174, 49, 6);
      this.add.text(x, y, label, {fontFamily:'monospace',fontSize:'14px',fontStyle:'bold',color: enabled ? '#d4f6de' : '#adbbb8'}).setOrigin(.5);
      this.add.text(x, y+20, hint, {fontFamily:'monospace',fontSize:'10px',color:'#b2c7c8'}).setOrigin(.5);
      if (!enabled) return;
      this.add.zone(x,y+8,174,49).setInteractive({useHandCursor:true}).on('pointerdown', action);
      this.input.keyboard!.on('keydown-' + key, (ev: KeyboardEvent) => { if (!ev.repeat) action(); });
    };
    shortcut(107,207,'NATIONAL PARKS',this.stateManager.parkPractice?'P · Yosemite · Practice':'P · Yosemite · Challenge','P',true,() => this.startLevel(PARK_ENTRANCE));
    shortcut(107,272,'ARCADE CIRCUIT','A · Start at Hugging Face','A',true,() => this.startLevel(ARCADE_ENTRANCE));
    shortcut(107,337,'THE SLOPLANDS','F · Open world','F',true,() => {
      if (this.leaving) return;
      // Let the title's gesture handlers finish before suspending Phaser.
      queueMicrotask(() => window.dispatchEvent(new Event('data-dash-explore')));
    });
    shortcut(GAME_WIDTH-107,207,'THE WARDROBE','T · Play for outfits','T',true,() => {
      if (this.leaving) return;
      this.leaving = true; audioEngine.stopTrack(); this.scene.start(SCENES.WARDROBE);
    });
    const savedTour = this.stateManager.tour;
    const tourHint = !this.stateManager.tourAvailable ? 'Clear The Singularity' : savedTour ?
      `G · Resume ${savedTour.leg+1}/${tourRoute.length}` : 'G · All courses in order';
    shortcut(GAME_WIDTH-107,272,'GRAND TOUR',tourHint,'G',this.stateManager.tourAvailable,() => {
      const progress = this.stateManager.beginTour();
      if (!progress || this.leaving) return;
      this.leaving = true; audioEngine.stopTrack();
      const level = tourRoute[progress.leg];
      this.scene.start(level === 0 ? SCENES.RUN_BONUS : SCENES.LEVEL, {level,tour:true});
    });

    // Start prompt
    const prompt = this.add.text(GAME_WIDTH / 2, 466, '[ Press ENTER to start ]', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '11px',
      color: '#2ec4b6',
    }).setOrigin(0.5);

    this.tweens.add({
      targets: prompt,
      alpha: 0.3,
      duration: 800,
      yoyo: true,
      repeat: -1,
    });

    this.setUpTitleMusic();

    // Keyboard controls
    this.input.keyboard!.on('keydown-ENTER', () => this.startLevel(this.selectedLevel));
    this.input.keyboard!.on('keydown-SPACE', () => this.startLevel(this.selectedLevel));
    this.input.keyboard!.on('keydown-UP', () => this.changeSelection(-1));
    this.input.keyboard!.on('keydown-DOWN', () => this.changeSelection(1));
    this.input.keyboard!.on('keydown-W', () => this.changeSelection(-1));
    this.input.keyboard!.on('keydown-S', () => this.changeSelection(1));
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gameObjects: Phaser.GameObjects.GameObject[], _deltaX: number, deltaY: number) => {
      if (Math.abs(deltaY) < 4) return;
      this.changeSelection(deltaY > 0 ? 1 : -1);
    });

    // Konami code listener
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      const key = event.key.toUpperCase().replace('ARROW', '');
      this.konamiBuffer.push(key);
      if (this.konamiBuffer.length > MenuScene.KONAMI_SEQUENCE.length) {
        this.konamiBuffer.shift();
      }
      if (this.konamiBuffer.length === MenuScene.KONAMI_SEQUENCE.length &&
          this.konamiBuffer.every((k, i) => k === MenuScene.KONAMI_SEQUENCE[i])) {
        this.activateKonami();
      }
    });

    this.syncLevelListScroll();
  }

  private setUpTitleMusic(): void {
    const panel = document.getElementById('soundtrack');
    const buttons = panel?.querySelectorAll<HTMLButtonElement>('button[data-theme-song]') ?? [];
    const listeners = new AbortController();
    const songs = { opening: menuTrack, ending: closingTrack };
    type Song = keyof typeof songs;
    let selected: Song | null = null;
    let interacted = false;

    const select = (song: Song | null) => {
      selected = song;
      if (song) audioEngine.playTrack(songs[song]);
      else audioEngine.stopTrack();
      for (const button of buttons) {
        const playing = button.dataset.themeSong === song;
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', (playing ? 'Stop ' : 'Play ') + button.textContent!.toLowerCase());
      }
    };

    const startOpening = () => {
      if (interacted || this.leaving || this.stateManager.muted) return;
      interacted = true;
      select('opening');
    };

    if (panel) {
      panel.hidden = false;
      panel.addEventListener('keydown', event => {
        // Enter and Space activate the focused HTML button rather than starting a level.
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      }, { signal: listeners.signal });
      for (const button of buttons) {
        const song = button.dataset.themeSong as Song;
        button.addEventListener('click', event => {
          if (this.leaving) return;
          interacted = true;
          // Previewing is an explicit request for audio. Restore the saved game volume on exit.
          audioEngine.setMuted(false);
          select(selected === song ? null : song);
          if (event.detail > 0) button.blur();
        }, { signal: listeners.signal });
      }
    }
    window.addEventListener('data-dash-explore', () => select(null), { signal: listeners.signal });
    if (audioEngine.unlocked) startOpening();
    this.input.on('pointerdown', startOpening);
    this.input.keyboard!.on('keydown', startOpening);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      listeners.abort();
      this.input.off('pointerdown', startOpening);
      this.input.keyboard!.off('keydown', startOpening);
      if (panel) panel.hidden = true;
      select(null);
      audioEngine.setMuted(this.stateManager.muted);
    });
  }

  private drawRainbowBackdrop(): void {
    // Pixel-width stripes render consistently in Canvas and WebGL.
    const rainbow = [0xf06278, 0xfb9958, 0xf5ce65, 0x80cb90, 0x58c8d8, 0x7d9ce7, 0xb78bdf];
    const g = this.add.graphics();
    const colorAt = (y: number) => {
      const index = Math.min(rainbow.length - 2, Math.floor(y * (rainbow.length - 1) / (GAME_HEIGHT - 1)));
      const mix = y * (rainbow.length - 1) / (GAME_HEIGHT - 1) - index;
      const a = Phaser.Display.Color.IntegerToColor(rainbow[index]);
      const b = Phaser.Display.Color.IntegerToColor(rainbow[index + 1]);
      const rgb = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, Math.round(mix * 100));
      return Phaser.Display.Color.GetColor(rgb.r, rgb.g, rgb.b);
    };
    for (let y = 0; y < GAME_HEIGHT; y += 4) {
      g.fillStyle(colorAt(y), 1).fillRect(0, y, GAME_WIDTH, 4);
    }
    g.fillStyle(0x0d1117, 0.94).fillRoundedRect(GAME_WIDTH / 2 - 195, 30, 390, GAME_HEIGHT - 53, 14);
    g.lineStyle(1, 0xffffff, 0.35).strokeRoundedRect(GAME_WIDTH / 2 - 195, 30, 390, GAME_HEIGHT - 53, 14);
    g.fillStyle(0x0d1117, 0.95).fillRoundedRect(GAME_WIDTH - 200, 100, 185, 63, 9);
    g.fillRoundedRect(15, 100, 185, 63, 9);
  }

  private changeSelection(dir: number): void {
    let next = this.selectedLevel + dir;
    while (next >= 1 && next <= getTotalLevels() && !this.stateManager.canEnter(next)) next += dir;
    if (this.stateManager.canEnter(next)) this.selectedLevel = next;
    this.updateLevelHighlight();
  }

  private updateLevelHighlight(): void {
    this.levelTexts.forEach((text, i) => {
      const level = i + 1;
      if (this.stateManager.canEnter(level)) {
        text.setColor(level === this.selectedLevel ? '#2ec4b6' : '#abb2bf');
      }
    });
    this.syncLevelListScroll();
  }

  private syncLevelListScroll(): void {
    const maxStart = Math.max(0, getTotalLevels() - MenuScene.LEVEL_VISIBLE_ROWS);
    const desiredStart = Phaser.Math.Clamp(
      this.selectedLevel - 1 - Math.floor(MenuScene.LEVEL_VISIBLE_ROWS / 2),
      0,
      maxStart
    );
    this.levelListContainer.y = MenuScene.LEVEL_LIST_TOP - desiredStart * MenuScene.LEVEL_ROW_HEIGHT;
    this.levelTexts.forEach((item,i) => item.setVisible(i >= desiredStart && i < desiredStart + MenuScene.LEVEL_VISIBLE_ROWS));
  }

  private activateKonami(): void {
    // Unlock all levels
    const totalLevels = getTotalLevels();
    for (let i = 1; i <= totalLevels; i++) {
      this.stateManager.unlockLevel(i);
    }

    // Teal screen flash
    const flash = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x2ec4b6, 0.6);
    flash.setDepth(100);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 600,
      onComplete: () => flash.destroy(),
    });

    // Victory jingle
    audioEngine.playSFX('victory');

    // "ALL LEVELS UNLOCKED" text
    const unlockText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'ALL LEVELS UNLOCKED', {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '18px',
      color: '#2ec4b6',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(101);

    this.tweens.add({
      targets: unlockText,
      y: GAME_HEIGHT / 2 - 30,
      alpha: 0,
      duration: 2000,
      ease: 'Power2',
      onComplete: () => unlockText.destroy(),
    });

    // Refresh level list highlighting
    this.updateLevelHighlight();
    this.refreshRunBonus();
    // Rebuild level text colors to show newly unlocked
    this.levelTexts.forEach((text, i) => {
      const level = i + 1;
      text.setColor(level === this.selectedLevel ? '#2ec4b6' : '#abb2bf');
      text.setText(this.getLevelNames()[i]);
      text.removeInteractive();
      text.removeAllListeners();
      text.setInteractive({ useHandCursor: true });
      text.on('pointerover', () => {
        this.selectedLevel = level;
        this.updateLevelHighlight();
      });
      text.on('pointerdown', () => {
        this.startLevel(level);
      });
    });

    // Clear buffer
    this.konamiBuffer = [];
  }

  private startLevel(level: number): void {
    if (this.leaving || !this.stateManager.canEnter(level)) return;
    this.leaving = true;
    audioEngine.stopTrack();
    this.scene.start(SCENES.LEVEL, { level });
  }

  private getLevelNames(): string[] {
    const totalLevels = getTotalLevels();
    return Array.from({ length: totalLevels }, (_, index) => {
      const level = (index + 1) as LevelNumber;
      return `${level}. ${LEVEL_THEMES[level].name}`;
    });
  }
}
