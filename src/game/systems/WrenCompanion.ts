// ═══════════════════════════════════════════════════
// Carol the Carolina wren — companion unlocked by clearing RUN!
// Flies beside Minty; click her (or press H) for a tip.
// ═══════════════════════════════════════════════════
import Phaser from 'phaser';
import { audioEngine } from './AudioEngine';

const FONT = '"JetBrains Mono", monospace';
const FLY_FRAMES = ['companion-fly-side-up', 'companion-fly-side-mid', 'companion-fly-side-down', 'companion-fly-side-mid'];
const PERCH = 'companion-wren-side';
const SING = 'companion-wren-singing';

export type CompanionAnchor = { x: number; y: number; facing: number };

export class WrenCompanion {
  readonly sprite: Phaser.GameObjects.Image;
  private hit: Phaser.GameObjects.Zone;
  private bubble: Phaser.GameObjects.Container | null = null;
  private bubbleUntil = 0;
  private singingUntil = 0;
  private x: number;
  private y: number;
  private age = 0;
  private facing = 1;
  private puff = 0;
  private plush = false;
  private hidden = false;
  private readonly fallback: boolean;

  constructor(
    private scene: Phaser.Scene,
    private anchor: () => CompanionAnchor | null,
    private advice: () => string,
    private depth = 40,
    private size = 1,
  ) {
    const start = anchor() ?? { x: 0, y: 0, facing: 1 };
    this.x = start.x - 40;
    this.y = start.y - 30;
    this.fallback = !scene.textures.exists(FLY_FRAMES[1]);
    this.sprite = scene.add.image(this.x, this.y, this.fallback ? 'minty-wren' : FLY_FRAMES[1]).setDepth(depth);
    this.sizeSprite();
    this.hit = scene.add.zone(this.x, this.y, 52 * size, 44 * size).setDepth(depth).setInteractive({ useHandCursor: true });
    this.hit.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation?.();
      this.ask();
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  ask(): void {
    if (this.hidden) return;
    audioEngine.playSFX('collect');
    this.say(this.advice());
    const note = this.scene.add.text(this.x+10, this.y-8, '♫', {fontFamily:'sans-serif',fontSize:'16px',color:'#fff0b4',stroke:'#603e2d',strokeThickness:2}).setDepth(this.depth + 1);
    this.scene.tweens.add({ targets: note, x: note.x+20, y: note.y-27, alpha:0, duration:850, onComplete: () => note.destroy() });
  }

  say(text: string, ms = 5200): void {
    this.bubble?.destroy();
    const label = this.scene.add.text(0, 0, text, {
      fontFamily: FONT, fontSize: '12px', color: '#2b1d14',
      wordWrap: { width: 230 }, lineSpacing: 2,
    }).setOrigin(.5, 1);
    const w = label.width + 20, h = label.height + 14;
    const g = this.scene.add.graphics();
    g.fillStyle(0x5b3a22, 1).fillRoundedRect(-w / 2 - 2, -h - 2, w + 4, h + 4, 9);
    g.fillStyle(0xfff6e2, 1).fillRoundedRect(-w / 2, -h, w, h, 8);
    g.fillStyle(0xfff6e2, 1).fillTriangle(-7, -1, 7, -1, 0, 9);
    label.setPosition(0, -7);
    const name = this.scene.add.text(-w / 2 + 8, -h - 9, 'CAROL', {
      fontFamily: FONT, fontSize: '9px', color: '#fff6e2', backgroundColor: '#a85a2c',
      padding: { left: 4, right: 4, top: 1, bottom: 1 },
    });
    this.bubble = this.scene.add.container(this.x, this.y, [g, label, name]).setDepth(this.depth + 1);
    this.bubbleUntil = this.scene.time.now + ms;
    this.singingUntil = this.scene.time.now + 900;
    this.placeBubble();
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.sprite.setVisible(!hidden);
    if (hidden) {
      this.hit.disableInteractive();
      this.bubble?.destroy();
      this.bubble = null;
    } else {
      this.hit.setInteractive({ useHandCursor: true });
    }
  }

  update(deltaMs: number): void {
    if (!this.sprite.active) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    this.age += dt;
    const a = this.anchor();
    if (!a) return;
    if (a.facing) this.facing = a.facing;
    const tx = a.x - this.facing * 42;
    const ty = a.y - 34 * this.size + Math.sin(this.age * 3.1) * 6;
    const k = 1 - Math.exp(-dt * 7);
    const vx = (tx - this.x) * k / Math.max(dt, 1e-3);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.sprite.setPosition(this.x, this.y).setFlipX(this.facing < 0);
    this.hit.setPosition(this.x, this.y);
    if (!this.fallback) {
      const singing = this.scene.time.now < this.singingUntil;
      const fast = Math.abs(vx) > 60;
      const key = (this.puff > .08 || this.plush && !fast) && this.scene.textures.exists('companion-puffed') ? 'companion-puffed' : singing ? SING
        : FLY_FRAMES[Math.floor(this.age * (fast ? 14 : 7)) % FLY_FRAMES.length];
      if (this.sprite.texture.key !== key) {
        this.sprite.setTexture(key);
        this.sizeSprite();
      }
    }
    if (this.bubble) {
      if (this.scene.time.now > this.bubbleUntil) {
        this.bubble.destroy();
        this.bubble = null;
      } else {
        this.placeBubble();
      }
    }
  }

  plump(charge: number, plush: boolean): void {
    if (!this.sprite.active || this.puff === charge && this.plush === plush) return;
    this.puff = charge;
    this.plush = plush;
    this.sizeSprite();
  }

  destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    if (this.sprite.active) this.sprite.destroy();
    if (this.hit.active) this.hit.destroy();
  }

  private sizeSprite(): void {
    const key = this.sprite.texture.key;
    const width = (key === SING || key === PERCH ? 30 : key === 'minty-wren' ? 26 : 38) * this.size * (1 + this.puff * .37);
    const src = this.sprite.texture.getSourceImage() as { width: number; height: number };
    this.sprite.setDisplaySize(width, width * src.height / Math.max(1, src.width));
  }

  private placeBubble(): void {
    if (!this.bubble) return;
    const view = this.scene.cameras.main.worldView;
    const bounds = this.bubble.getBounds();
    const half = bounds.width / 2;
    const bx = Phaser.Math.Clamp(this.x, view.x + half + 6, view.right - half - 6);
    const by = Math.max(this.y - 14 * this.size, view.y + bounds.height + 6);
    this.bubble.setPosition(bx, by);
  }
}
