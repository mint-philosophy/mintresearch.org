import Phaser from 'phaser';
import { isNationalPark } from '../state/GameStateManager';
import { SCENES, COLORS, GAME_WIDTH, PLAYER_MAX_HEALTH } from '../constants';

export class HUDScene extends Phaser.Scene {
  private healthBar!: Phaser.GameObjects.Graphics;
  private healthText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private papersText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private ammoText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private bossBar: Phaser.GameObjects.Graphics | null = null;
  private bossNameText: Phaser.GameObjects.Text | null = null;
  private maxHealth: number = PLAYER_MAX_HEALTH;

  constructor() {
    super({ key: SCENES.HUD });
  }

  create(data: { health: number; maxHealth?: number; lives: number; score: number; papers: number; ammo: number; level: number; levelName: string; invincibleMinty?: boolean; wrenBooster?: boolean; muted: boolean; toggleMute: () => boolean }): void {
    this.maxHealth = data.maxHealth ?? PLAYER_MAX_HEALTH;

    this.bossBar = null;
    this.bossNameText = null;
    const backing = this.add.graphics().fillStyle(0x101c23,.82);
    backing.fillRoundedRect(2,14,112,62,4);
    backing.fillRoundedRect(GAME_WIDTH-72,14,70,43,4);
    const style = {
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: '10px',
      color: '#abb2bf',
    };

    // Level name
    this.levelText = this.add.text(GAME_WIDTH / 2, 6, `L${data.level} — ${data.levelName}`, {
      ...style, fontSize: '10px', color: '#d7ece1', backgroundColor:'#182829', padding:{x:4,y:1},
    }).setOrigin(0.5, 0);

    if (isNationalPark(data.level)) {
      const label = this.add.text(GAME_WIDTH/2,22,'',{
        ...style,fontSize:'9px',color:'#d0e9c2',backgroundColor:'#182829',padding:{x:4,y:1},
      }).setOrigin(.5,0);
      const showMode = (on:boolean) => label.setText(on ? 'PARK PRACTICE · NO DAMAGE' : 'PARK CHALLENGE');
      showMode(!!data.invincibleMinty);
      this.events.on('parkPractice',showMode);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN,() => this.events.off('parkPractice',showMode));
    } else if (data.invincibleMinty) {
      this.add.text(GAME_WIDTH / 2, 22, 'INVINCIBLE MINTY', {
        ...style, fontSize: '10px', color: '#7ee5d6', backgroundColor:'#182829', padding:{x:4,y:1},
      }).setOrigin(0.5, 0);
    }

    const wrenHint = this.add.text(GAME_WIDTH / 2, 38, data.wrenBooster ? 'B · Become a wren' : '', {
      ...style, fontSize: '9px', color: '#fff4c6', stroke:'#182829', strokeThickness:3,
    }).setOrigin(0.5, 0);
    const updateWrenHint = ({ flying, form }: { flying: boolean; form: boolean }) => {
      wrenHint.setText(data.wrenBooster ? form ? 'B · Back to Minty   ↑/↓ to steer' : 'B · Become a wren' : flying ? 'TYPE FALL TO LAND  •  ↑/↓ to steer' : 'TYPE FLY TO FLY');
    };
    this.events.on('wrenFlightUpdate', updateWrenHint);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('wrenFlightUpdate', updateWrenHint);
    });

    // Health bar
    this.healthBar = this.add.graphics();
    this.add.text(8, 20, 'INTEGRITY', { ...style, fontSize: '8px', color: '#cadbd3' });
    this.healthText = this.add.text(80, 20, `${Math.round(data.health * 100 / this.maxHealth)}%`, { ...style, fontSize: '8px' });

    // Score
    this.scoreText = this.add.text(8, 34, `SCORE: ${data.score}`, style);

    // Papers
    this.papersText = this.add.text(8, 48, `PAPERS: ${data.papers}`, style);

    // Ammo
    this.ammoText = this.add.text(8, 62, `AMMO: ${data.ammo}`, style);

    // Lives
    this.livesText = this.add.text(GAME_WIDTH - 8, 20, `♥ ${data.lives}`, {
      ...style, color: '#e06c75',
    }).setOrigin(1, 0);

    // Mute button
    this.muteBtn = this.add.text(GAME_WIDTH - 8, 34, data.muted ? '♪ OFF' : '♪ ON', {
      ...style, fontSize: '10px', color: '#bddbd1',
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', () => {
      this.muteBtn.setText(data.toggleMute() ? '♪ OFF' : '♪ ON');
    });

    this.drawHealthBar(data.health);

    // Listen for updates from LevelScene
    const updateStats = (d: { health: number; maxHealth?: number; lives: number; score: number; papers: number; ammo: number }) => {
      this.maxHealth = d.maxHealth ?? this.maxHealth;
      this.healthText.setText(`${Math.round(Math.max(0, d.health)*100/this.maxHealth)}%`);
      this.scoreText.setText(`SCORE: ${d.score}`);
      this.papersText.setText(`PAPERS: ${d.papers}`);
      this.ammoText.setText(`AMMO: ${d.ammo}`);
      this.livesText.setText(`♥ ${d.lives}`);
      this.drawHealthBar(d.health);
    };
    this.events.on('hudUpdate',updateStats);

    // Boss health bar
    const updateBoss = (d: { hp: number; maxHp: number; name: string }) => {
      if (!this.bossBar) {
        this.bossBar = this.add.graphics();
        const bossNames: Record<string, string> = {
          algorithmVortex: 'ALGORITHM VORTEX',
          engagementKing: 'ENGAGEMENT KING',
          forkSwarm: 'FORK SWARM',
          paperMill: 'PAPER MILL',
          theVoid: 'THE VOID',
          shoggoth: 'SHOGGOTH',
          angryNeckbeard: 'ANGRY NECKBEARD',
          schmidhuber: 'SCHMIDHUBER',
          pauseSign: 'PAUSE SIGN',
          bernie: 'BERNIE',
          euvScanner: 'EUV SCANNER',
          marketMaker: 'MARKET MAKER',
          hearingDais: 'HEARING DAIS',
          aiActBinder: 'AI ACT BINDER',
          mirrorTower: 'MIRROR TOWER',
          robotaxi: 'ROBOTAXI',
          trawlerNet: 'TRAWLER NET',
          launchVehicle: 'LAUNCH VEHICLE',
          deepfakeDirector: 'DEEPFAKE DIRECTOR',
          warClaude: 'WAR CLAUDE',
          weightsCore: 'THE WEIGHTS',
        };
        this.bossNameText = this.add.text(GAME_WIDTH / 2, isNationalPark(data.level)?69:76, bossNames[d.name] || d.name.toUpperCase(), {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: isNationalPark(data.level) ? '12px' : '8px',
          color: '#ffb1ad', backgroundColor:'#281f25', padding:{x:4,y:1},
          fontStyle: 'bold',
        }).setOrigin(0.5, 0);
      }
      this.drawBossBar(d.hp, d.maxHp);
    };
    this.events.on('bossHealthUpdate',updateBoss);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('hudUpdate',updateStats); this.events.off('bossHealthUpdate',updateBoss);
    });
  }

  private drawBossBar(hp: number, maxHp: number): void {
    if (!this.bossBar) return;
    this.bossBar.clear();
    const pct = Math.max(0, hp / maxHp);
    const barWidth = 200;
    const barHeight = 8;
    const x = GAME_WIDTH / 2 - barWidth / 2;
    const y = 88;

    // Background
    this.bossBar.fillStyle(0x333333);
    this.bossBar.fillRect(x, y, barWidth, barHeight);

    // Fill (red)
    this.bossBar.fillStyle(0xe06c75);
    this.bossBar.fillRect(x, y, barWidth * pct, barHeight);

    // Border
    this.bossBar.lineStyle(1, 0x888888);
    this.bossBar.strokeRect(x, y, barWidth, barHeight);
  }

  private drawHealthBar(health: number): void {
    this.healthBar.clear();
    const pct = Math.max(0, health / this.maxHealth);
    const barWidth = 60;
    const barHeight = 6;
    const x = 8;
    const y = 30;

    // Background
    this.healthBar.fillStyle(0x333333);
    this.healthBar.fillRect(x, y, barWidth, barHeight);

    // Fill
    const color = pct > 0.5 ? 0x98c379 : pct > 0.25 ? 0xe5c07b : 0xe06c75;
    this.healthBar.fillStyle(color);
    this.healthBar.fillRect(x, y, barWidth * pct, barHeight);

    // Border
    this.healthBar.lineStyle(1, 0x555555);
    this.healthBar.strokeRect(x, y, barWidth, barHeight);
  }
}
