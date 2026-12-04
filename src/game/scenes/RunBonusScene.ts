import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, PLAYER_SPEED, SCENES } from '../constants';
import { GameStateManager, tourRoute } from '../state/GameStateManager';
import { audioEngine } from '../systems/AudioEngine';
import { oncePerPress } from '../campaign/touch';
import { getRunScore } from '../audio/campaignScore';
import { closingTrack } from '../audio/tracks/credits';
import { dress, outfitNames } from '../campaign/outfits';
import { PageBirdVisits, type VisitSpot } from '../campaign/visits';
import { WrenCompanion } from '../systems/WrenCompanion';
import {
  buildCourse, DANGER_X, landingY, RUN_FINISH, RUN_GROUND, RUN_START, SIXTY_SEVEN_X,
  type Course, type MonsterSpec, type Solid,
} from './run/runCourse';
import { makeOutbackMintyTexture, makeRainbowPad, makeSlopMintyTexture, OUTBACK_TEXTURE, SIXTY_SEVEN_TEXTURE, SLOP_TEXTURE } from './run/runArt';

export const RUN_UNLOCK_LEVEL = 10;

const FONT = '"JetBrains Mono", monospace';
const RUN_SPEED = PLAYER_SPEED;
const GRAVITY = 1250;
const JUMP = -500;
const DOUBLE_JUMP = -380;
const JUMP_CUT = -230;
const COYOTE = 0.12;
const BUFFER = 0.15;
const HALF_W = 12;
const BODY_H = 40;
const PIT_Y = RUN_GROUND + 110;
const WAVE_COLOURS = [0xe3e4ff, 0xffecc4, 0xffd4df, 0xd2f2ef];
const CRASH_TIME = 1.5;

type FailReason = 'wave' | 'slop' | 'pit' | 'sea';
type RunData = { checkpoint?: number; elapsed?: number; tour?: boolean };
type Monster = MonsterSpec & {
  mx: number; my: number; vy: number; dir: number; alive: boolean; clock: number;
  img: Phaser.GameObjects.Image;
};
type MoverState = { s: Solid; dx: number; dy: number; art?: Phaser.GameObjects.Container };

const OUTBACK_LINES = [
  "G'day, legend! You outran the whole flamin' paperwork sea!",
  "Strewth! Fancier footwork than a brolga at a bush dance.",
  "Like me knife? It's a red tape cutter. Goes through a grant form in one swipe.",
  "Careful, she's sharp. Last week she cut a two-hour meeting down to five minutes.",
  "No wuckas if you fell in a few times. Catch your breath, then have another crack.",
  "You're a bonzer little squid, you know that?",
  "Fair dinkum, the dingoes back home aren't half as quick as you.",
  "She'll be right. Next time, leave that wave eating your dust!",
];

const GENERAL_TIPS = [
  'Hold jump for a big leap. Tap it for a little hop.',
  'Press jump again in mid-air for a double jump.',
  'Land on a slop monster\'s seaweed to squash it. Squashing one gives you your double jump back.',
  'Checkpoints save your place. Press R after a fall to try again from the last one.',
  'Keep moving! The paperwork never stops.',
];

export class RunBonusScene extends Phaser.Scene {
  private touring = false;
  private wrenForm = false;
  private costume!: Phaser.GameObjects.Graphics;
  private carolHat?: Phaser.GameObjects.Graphics;
  private course!: Course;
  private bg!: Phaser.GameObjects.Graphics;
  private world!: Phaser.GameObjects.Graphics;
  private dynamic!: Phaser.GameObjects.Graphics;
  private front!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Graphics;
  private minty!: Phaser.GameObjects.Image;
  private distance!: Phaser.GameObjects.Text;
  private clock!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private controls!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    A: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key; W: Phaser.Input.Keyboard.Key;
  };
  private monsters: Monster[] = [];
  private movers: MoverState[] = [];
  private flags: Phaser.GameObjects.Text[] = [];
  private wren: WrenCompanion | null = null;
  private visitors?: PageBirdVisits;
  private save!: GameStateManager;

  private x = RUN_START;
  private y = RUN_GROUND;
  private vy = 0;
  private facing = 1;
  private standing: Solid | null = null;
  private lastGrounded = 0;
  private jumpPressedAt = -1;
  private airJumps = 1;
  private waveX = 0;
  private seaY = 2000;
  private crashT = -1;
  private age = 0;
  private elapsed = 0;
  private checkpoint = 0;
  private dangerShown = false;
  private state: 'running' | 'caught' | 'won' = 'running';
  private retryAt = 0;
  private assist = true;
  private sceneInputUsed = false;
  private camX = 0;
  private camY = 0;
  private tipIndex = 0;
  private outbackBusy = false;
  private pausePanel: Phaser.GameObjects.Container | null = null;

  constructor() { super(SCENES.RUN_BONUS); }

  init(data: RunData): void {
    this.touring = !!data?.tour;
    this.wrenForm = false;
    this.carolHat = undefined;
    this.checkpoint = Math.max(0, Math.floor(data?.checkpoint ?? 0));
    this.elapsed = data?.elapsed ?? 0;
  }

  preload(): void {
    if (!this.textures.exists(SIXTY_SEVEN_TEXTURE)) {
      const base = document.querySelector('meta[name="base"]')?.getAttribute('content') || '';
      this.load.svg(SIXTY_SEVEN_TEXTURE, `${base}/assets/run-rainbow-67.svg`);
    }
  }

  create(): void {
    this.save = new GameStateManager();
    if (this.touring && (!this.save.tour || tourRoute[this.save.tour.leg] !== 0) || !this.touring && this.save.maxLevelUnlocked < RUN_UNLOCK_LEVEL) {
      this.scene.start(SCENES.MENU);
      return;
    }
    makeSlopMintyTexture(this);
    makeOutbackMintyTexture(this);
    this.assist = this.save.invincibleMinty;
    this.state = 'running';
    this.sceneInputUsed = false;
    this.outbackBusy = false;
    this.pausePanel = null;
    this.time.paused = false;
    this.age = 0;
    this.crashT = -1;
    this.seaY = 2000;
    this.course = buildCourse();
    this.checkpoint = Math.min(this.checkpoint, this.course.checkpoints.length - 1);
    const cp = this.course.checkpoints[this.checkpoint];
    this.x = cp.x;
    this.y = cp.y;
    this.vy = 0;
    this.facing = 1;
    this.standing = null;
    this.airJumps = 1;
    this.jumpPressedAt = -1;
    this.lastGrounded = 0;
    this.waveX = this.x - 370;
    this.dangerShown = this.x >= DANGER_X;
    if (this.x >= this.course.stage3StartX) {
      this.crashT = CRASH_TIME;
      this.seaY = this.y + 240;
    }
    audioEngine.setMuted(this.save.muted);
    audioEngine.playTrack(getRunScore(this.x >= SIXTY_SEVEN_X ? 'crest' : this.dangerShown ? 'parkour' : 'chase'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => audioEngine.stopAll());
    this.camX = Math.max(0, this.x - 300);
    this.camY = Math.min(0, this.y - 330);
    this.movers = this.course.solids.filter(s => s.kind === 'mover').map(s => ({ s, dx: 0, dy: 0 }));

    this.cameras.main.setBackgroundColor(0x11182b);
    this.cameras.main.setScroll(this.camX, this.camY);
    this.bg = this.add.graphics().setScrollFactor(0).setDepth(-10);
    this.world = this.add.graphics().setDepth(2);
    this.dynamic = this.add.graphics().setDepth(3);
    this.front = this.add.graphics().setDepth(8);
    this.drawStaticCourse();
    for (const m of this.movers) if (m.s.rainbow) m.art = makeRainbowPad(this, m.s);
    this.addLandmarks();
    this.spawnMonsters();
    this.visitors = new PageBirdVisits(this, () => ({x:this.x, y:this.y - 24}), () => this.visitorSpot(), true);
    this.minty = this.add.image(this.x, this.y, 'minty-teal').setOrigin(.5, 1).setDisplaySize(40, 44).setDepth(5);

    this.applyOutfit();

    // HUD
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(9.5);
    const hudText = (x: number, y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle) =>
      this.add.text(x, y, text, { fontFamily: FONT, ...style }).setScrollFactor(0).setDepth(9.6);
    hudText(25, 14, 'RUN!', { color: '#ffdc80', fontSize: '26px', fontStyle: 'bold' });
    const musicLabel = (muted: boolean) => muted ? '♪ OFF [M]' : '♪ ON [M]';
    const musicButton = hudText(116, 22, musicLabel(this.save.muted), { color: '#cfdae6', fontSize: '11px' })
      .setInteractive({ useHandCursor: true });
    const toggleSound = () => {
      const muted = this.save.toggleMute();
      audioEngine.setMuted(muted);
      musicButton.setText(musicLabel(muted));
    };
    musicButton.on('pointerdown', toggleSound);
    this.subtitle = hudText(25, 48, '', { color: '#f3dfef', fontSize: '11px' });
    this.distance = hudText(GAME_WIDTH - 24, 20, '', { color: '#a8f5e6', fontSize: '13px' }).setOrigin(1, 0);
    this.clock = hudText(GAME_WIDTH - 24, 62, '', { color: '#e3e4f5', fontSize: '11px' }).setOrigin(1, 0);
    hudText(GAME_WIDTH / 2, 480, '← →  Run  ·  ↑ / W / Space  Jump (again in mid-air: double jump)  ·  '
      + (this.save.tourWon ? 'B  Wren  ·  ' : '') + (this.save.runCleared ? 'H  Ask Carol  ·  ' : '') + 'P  Pause  ·  Esc  Menu', {
      color: '#e3e4f5', fontSize: '11px', backgroundColor: '#11182bcc', padding: { left: 8, right: 8, top: 3, bottom: 3 },
    }).setOrigin(.5, .5);

    const keyboard = this.input.keyboard!;
    this.controls = keyboard.createCursorKeys();
    keyboard.on('keydown-B', oncePerPress(() => {
      if (!this.save.tourWon || this.state !== 'running' || this.pausePanel) return;
      this.wrenForm = !this.wrenForm;
      this.standing = null; this.vy = 0;
      this.minty.setTexture(this.wrenForm ? 'minty-wren' : 'minty-teal').setDisplaySize(40,44);
    }));
    this.keys = keyboard.addKeys('A,D,W') as typeof this.keys;
    keyboard.on('keydown-M', oncePerPress(toggleSound));
    keyboard.on('keydown-P', oncePerPress(() => this.togglePause()));
    keyboard.on('keydown-ESC', oncePerPress(() => this.pausePanel ? this.togglePause() : this.backToMenu()));
    keyboard.on('keydown-ENTER', () => this.retry(false));
    keyboard.on('keydown-R', () => this.retry(this.state === 'won'));
    keyboard.on('keydown-S', () => this.retry(true));
    keyboard.on('keydown-H', () => { if (this.state === 'running' && !this.pausePanel) this.wren?.ask(); });

    this.wren = null;
    if (this.save.runCleared) {
      this.wren = new WrenCompanion(this, () => ({ x: this.x, y: this.y - 30, facing: this.facing }),
        () => this.runAdvice(), 12, this.save.tourWon ? 1.32 : 1);
      if (this.checkpoint === 0) {
        this.time.delayedCall(700, () => this.wren?.say('Hi, I\'m Carol! Click me or press H for tips.', 3800));
      }
    }
    if (this.checkpoint > 0) {
      this.flashBanner(`CHECKPOINT: ${cp.label}`, '#a8f5e6', 1300);
      if (this.save.runCleared) this.time.delayedCall(500, () => this.outbackShout(cp.x < SIXTY_SEVEN_X - 100
        ? 'Back on the horse! Show that parkour who\'s boss.'
        : 'Up ya go! Don\'t let that sea get your boots wet!'));
    }
    this.render();
    // Console hook for checks, like the Plumping Simulator's window.MintPlump.
    (window as unknown as { MintRun?: object }).MintRun = {
      warp: (x: number, y = RUN_GROUND - 300) => {
        this.x = x; this.y = y; this.vy = 0; this.standing = null;
        this.waveX = x - 330; this.camY = Math.min(0, y - 330);
        if (this.crashT >= 0) this.seaY = y + 215;
      },
      info: () => ({ vy: this.vy, standing: !!this.standing, x: this.x, y: this.y, state: this.state, checkpoint: this.checkpoint, seaY: this.seaY, crashT: this.crashT }),
    };
  }

  update(_time: number, elapsedMs: number): void {
    if (this.pausePanel) return;
    this.wren?.update(elapsedMs);
    this.wren?.plump(0, this.save.tourWon);
    if (this.state !== 'running') return;
    // Clamp elapsed time so an unfocused tab can never cause an instant catch.
    const dt = Math.min(elapsedMs, 50) / 1000;
    this.age += dt;
    this.elapsed += dt * 1000;

    this.updateMovers();
    if (this.standing?.kind === 'mover') {
      const m = this.movers.find(state => state.s === this.standing);
      if (m) { this.x += m.dx; this.y += m.dy; }
    }

    const direction = Number(this.controls.right.isDown || this.keys.D.isDown) -
      Number(this.controls.left.isDown || this.keys.A.isDown);
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.controls.up) ||
      Phaser.Input.Keyboard.JustDown(this.controls.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W);
    const jumpHeld = this.controls.up.isDown || this.controls.space.isDown || this.keys.W.isDown;
    if (jumpPressed) this.jumpPressedAt = this.age;
    if (direction !== 0) this.facing = direction;

    // Jumping: buffered presses, coyote time, one air jump.
    const onGround = this.standing !== null;
    const canGroundJump = onGround || this.age - this.lastGrounded < COYOTE;
    if (this.jumpPressedAt >= 0 && this.age - this.jumpPressedAt < BUFFER && canGroundJump && this.vy >= 0) {
      this.vy = JUMP;
      this.standing = null;
      this.lastGrounded = -1;
      this.jumpPressedAt = -1;
      audioEngine.playSFX('jump');
    } else if (jumpPressed && !onGround && this.airJumps > 0) {
      this.vy = DOUBLE_JUMP;
      this.airJumps = 0;
      this.jumpPressedAt = -1;
      this.puff(this.x, this.y);
      audioEngine.playSFX('jump');
    }
    if (!jumpHeld && this.vy < JUMP_CUT) this.vy = JUMP_CUT;

    if (this.wrenForm) {
      this.standing = null;
      this.vy = (Number(this.controls.down.isDown) - Number(jumpHeld)) * 230;
      this.x = Math.max(RUN_START - 160,this.x + direction * RUN_SPEED * dt);
      this.y = Phaser.Math.Clamp(this.y + this.vy * dt, this.course.ledge.y - 360, RUN_GROUND);
    } else {
      this.moveHorizontal(direction * RUN_SPEED * dt);
      this.moveVertical(dt);
    }
    this.updateMonsters(dt);
    if (this.state !== 'running') return;

    this.updateMilestones();
    if (this.state !== 'running') return;
    this.updateThreats(dt);
    if (this.state !== 'running') return;

    this.updateCamera(dt);
    this.visitors?.update(elapsedMs);
    this.render();
    if (this.x >= RUN_FINISH) this.showWin();
  }

  // ── Physics ──

  private updateMovers(): void {
    const t = this.age;
    for (const m of this.movers) {
      const s = m.s;
      const w = (Math.PI * 2 * t) / (s.period ?? 2) + (s.phase ?? 0);
      const nx = (s.baseX ?? s.x) + (s.ax ?? 0) * Math.sin(w);
      const ny = (s.baseY ?? s.y) + (s.ay ?? 0) * Math.sin(w);
      m.dx = nx - s.x;
      m.dy = ny - s.y;
      s.x = nx;
      s.y = ny;
      m.art?.setPosition(nx, ny);
    }
  }

  private moveHorizontal(dx: number): void {
    let nx = Math.max(RUN_START - 160, this.x + dx);
    const top = this.y - BODY_H;
    for (const s of this.course.solids) {
      if (s.rainbow) continue; // Jump through the open digits and land on their painted crowns.
      if (this.y <= s.y + 1 || top >= s.y + s.h) continue;
      if (nx + HALF_W <= s.x || nx - HALF_W >= s.x + s.w) continue;
      nx = this.x <= s.x + s.w / 2 ? Math.min(nx, s.x - HALF_W) : Math.max(nx, s.x + s.w + HALF_W);
    }
    this.x = nx;
  }

  private moveVertical(dt: number): void {
    const prevY = this.y;
    this.vy = Math.min(this.vy + GRAVITY * dt, 900);
    let ny = this.y + this.vy * dt;
    let landed: Solid | null = null;
    let floor = Infinity;
    for (const s of this.course.solids) {
      const surface = landingY(s, this.x, HALF_W);
      if (surface === null) continue;
      if (this.vy >= 0) {
        const slack = s.kind === 'mover' ? Math.abs(this.movers.find(m => m.s === s)?.dy ?? 0) + 1 : 0.5;
        const riding = s.rainbow && s === this.standing;
        if ((riding || (prevY <= surface + slack && ny >= surface)) && surface < floor) {
          landed = s;
          floor = surface;
        }
      } else if (!s.rainbow && prevY - BODY_H >= s.y + s.h - 0.5 && ny - BODY_H < s.y + s.h) {
        ny = s.y + s.h + BODY_H;
        this.vy = 0;
      }
    }
    if (landed) {
      if (!this.standing && this.vy > 300) this.squash();
      ny = floor;
      this.vy = 0;
      this.standing = landed;
      this.lastGrounded = this.age;
      this.airJumps = 1;
    } else {
      this.standing = null;
    }
    this.y = ny;
  }

  // ── Slop monsters ──

  private spawnMonsters(): void {
    this.monsters = this.course.monsters.map(spec => {
      const img = this.add.image(spec.x, spec.surface, SLOP_TEXTURE).setOrigin(.5, 1).setDisplaySize(42, 46).setDepth(4);
      return { ...spec, mx: spec.x, my: spec.surface, vy: 0, dir: -1, alive: true, clock: spec.hopDelay ?? 0, img };
    });
  }

  private updateMonsters(dt: number): void {
    for (const m of this.monsters) {
      if (!m.alive) continue;
      if (m.hop) {
        m.clock += dt;
        if (m.my >= m.surface && m.clock >= (m.hopEvery ?? 1.5)) {
          m.clock = 0;
          m.vy = -470;
        }
        m.vy += GRAVITY * dt;
        m.my = Math.min(m.surface, m.my + m.vy * dt);
        if (m.my >= m.surface) m.vy = 0;
        m.img.setFlipX(this.x > m.mx);
      } else {
        m.mx += m.dir * m.speed * dt;
        const lo = m.minX + 16, hi = m.maxX - 16;
        if (m.mx < lo) { m.mx = lo; m.dir = 1; }
        if (m.mx > hi) { m.mx = hi; m.dir = -1; }
        m.img.setFlipX(m.dir > 0);
      }
      const wobble = Math.sin(this.age * 9 + m.x) * 0.08;
      m.img.setPosition(m.mx, m.my).setRotation(wobble);
      if (Math.abs(m.mx - this.x) > 300) continue;

      const mTop = m.my - 38;
      if (this.x + HALF_W < m.mx - 15 || this.x - HALF_W > m.mx + 15) continue;
      if (this.y < mTop || this.y - BODY_H > m.my) continue;
      if (this.vy > 0 && this.y - this.vy / 60 <= mTop + 14) {
        this.stomp(m);
      } else {
        this.showFail('slop');
        return;
      }
    }
  }

  private stomp(m: Monster): void {
    m.alive = false;
    this.vy = -470;
    this.standing = null;
    this.airJumps = 1;
    audioEngine.playSFX('hit');
    this.puff(m.mx, m.my - 10, 0x9db43c);
    this.tweens.add({
      targets: m.img, scaleY: m.img.scaleY * .25, scaleX: m.img.scaleX * 1.4, alpha: 0, duration: 380,
      onComplete: () => m.img.setVisible(false),
    });
    const splat = this.add.text(m.mx, m.my - 52, 'SPLAT!', {
      fontFamily: FONT, fontSize: '14px', color: '#d6ef7a', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(9);
    this.tweens.add({ targets: splat, y: splat.y - 30, alpha: 0, duration: 700, onComplete: () => splat.destroy() });
  }

  // ── Milestones, threats ──

  private updateMilestones(): void {
    if (!this.dangerShown && this.x >= DANGER_X - 280) {
      this.dangerShown = true;
      audioEngine.cueTrack(getRunScore('parkour'));
      audioEngine.playSFX('boss');
      this.cameras.main.shake(450, 0.008);
      this.flashBanner('!! DANGER !!', '#ff4d5e', 2400, 'HARD PARKOUR AHEAD. ONE SLIP AND YOU\'RE IN THE PIT.');
    }
    for (let i = this.checkpoint + 1; i < this.course.checkpoints.length; i++) {
      const cp = this.course.checkpoints[i];
      if (this.x < cp.x || this.x > cp.x + 130 || Math.abs(this.y - cp.y) > 90) continue;
      this.checkpoint = i;
      this.flags[i - 1]?.setColor('#13253a').setBackgroundColor('#77ebc2');
      audioEngine.playSFX('checkpoint');
      this.flashBanner('CHECKPOINT!', '#a8f5e6', 1100, undefined, 262);
      if (this.save.runCleared) {
        this.outbackShout(cp.x < SIXTY_SEVEN_X - 100 ? 'Strewth, it gets tough from here. Go on, ya legend!'
          : 'Here comes the big one! Up and away, mate!');
      }
    }
    if (this.crashT < 0 && this.x >= SIXTY_SEVEN_X) this.triggerCrash();
  }

  private triggerCrash(): void {
    this.crashT = 0;
    this.seaY = this.course.ledge.y + 130;
    audioEngine.cueTrack(getRunScore('crest'));
    audioEngine.playSFX('boss');
    this.cameras.main.shake(900, 0.013);
    const pop = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, SIXTY_SEVEN_TEXTURE)
      .setScrollFactor(0).setDepth(9.8).setScale(.1).setAlpha(.95);
    this.tweens.add({
      targets: pop, scale: 1.15, duration: 420, ease: 'Back.Out',
      onComplete: () => this.tweens.add({ targets: pop, alpha: 0, scale: 1.5, delay: 500, duration: 500, onComplete: () => pop.destroy() }),
    });
    this.flashBanner('', '#ffffff', 1, 'THE WAVE IS CRASHING! CLIMB!');
  }

  private updateThreats(dt: number): void {
    if (this.crashT < 0) {
      // The paperwork wall chases; it always stays just inside the camera.
      const stage1 = this.x < this.course.stage2StartX;
      const speed = stage1 ? 148 + 20 * Math.min(1, this.x / DANGER_X) : 142;
      if (this.age > .85) this.waveX = Math.max(this.waveX + speed * dt, this.x - (stage1 ? 350 : 380));
      if (this.waveX + 14 >= this.x) { this.showFail('wave'); return; }
      if (this.y > PIT_Y) { this.showFail('pit'); return; }
      return;
    }
    this.crashT += dt;
    if (this.crashT > CRASH_TIME * .7) {
      const s3 = this.course.stage3StartX;
      const frac = Phaser.Math.Clamp((this.x - s3) / (RUN_FINISH - s3), 0, 1);
      const rate = 12 + 14 * frac;
      this.seaY = Math.min(this.seaY - rate * dt, this.y + 270);
    }
    if (this.y - 12 > this.seaY) this.showFail('sea');
    else if (this.y > PIT_Y + 400) this.showFail('sea');
  }

  private updateCamera(dt: number): void {
    const tx = Math.max(0, this.x - 300);
    const ty = Math.min(0, this.y - (this.crashT >= 0 ? 255 : 330));
    const k = 1 - Math.exp(-dt * 6);
    this.camX = tx;
    this.camY += (ty - this.camY) * k;
    this.cameras.main.setScroll(this.camX, this.camY);
  }

  // ── Drawing ──

  private drawStaticCourse(): void {
    const g = this.world;
    const pitEnd = this.course.ledge.x + this.course.ledge.w;
    // The paper pit under the first two stages.
    g.fillStyle(0x5a4c86, 1).fillRect(-400, RUN_GROUND + 48, pitEnd + 400, 420);
    for (let i = 0; i < pitEnd / 23; i++) {
      const px = -400 + i * 23 + (i * 13) % 17;
      const py = RUN_GROUND + 44 + (i * 29) % 60;
      g.fillStyle(WAVE_COLOURS[i % 4], .85).fillRoundedRect(px, py, 26, 18, 2);
      g.fillStyle(0x796f93, .7).fillRect(px + 4, py + 5, 17, 2).fillRect(px + 4, py + 10, 13, 2);
    }
    for (const s of this.course.solids) {
      if (s.kind === 'ground') {
        g.fillStyle(0x06baff, .22).fillRect(s.x, s.y - 5, s.w, 5);
        g.fillStyle(0x11182b, 1).fillRect(s.x, s.y, s.w, s.h);
        g.fillStyle(0x8bc7e5, .8).fillRect(s.x, s.y, s.w, 3);
        for (let xx = s.x + 6; xx < s.x + s.w - 16; xx += 36) g.fillStyle(0x304d66, .9).fillRect(xx, s.y + 11, 16, 3);
      } else if (s.kind === 'stack') {
        for (let h = 0; h < s.h; h += 6) {
          g.fillStyle(h % 12 ? 0xe1e8ff : 0xfff0cf, 1).fillRoundedRect(s.x, s.y + s.h - h - 6, s.w, 6, 2);
          g.fillStyle(0x6d7296, 1).fillRect(s.x + 5, s.y + s.h - h - 2, s.w - 10, 1);
        }
      } else if (s.kind === 'platform') {
        if (s.rainbow) makeRainbowPad(this, s);
        else this.drawPlatform(g, s);
      }
    }
    // Finish flag on the summit.
    const f = RUN_FINISH;
    const top = this.course.finishPlatform.y;
    g.fillStyle(0xeaf3ff).fillRect(f, top - 210, 5, 210);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) {
      g.fillStyle((row + col) % 2 ? 0x1d2641 : 0xa2f6cc).fillRect(f + 5 + col * 11, top - 210 + row * 11, 11, 11);
    }
  }

  private drawPlatform(g: Phaser.GameObjects.Graphics, s: Solid): void {
    g.fillStyle(0x070b18, .45).fillRoundedRect(s.x + 3, s.y + 5, s.w, s.h, 4);
    g.fillStyle(0x2c3a63, 1).fillRoundedRect(s.x, s.y, s.w, s.h, 4);
    g.fillStyle(0xa8f5e6, 1).fillRect(s.x + 2, s.y, s.w - 4, 3);
    g.fillStyle(0xffffff, .12).fillRect(s.x + 6, s.y + 8, s.w - 12, 2);
  }

  private addLandmarks(): void {
    // The giant danger sign at 51%.
    const dx = DANGER_X, base = RUN_GROUND;
    const g = this.world;
    g.fillStyle(0x59607a).fillRect(dx - 120, base - 100, 14, 100).fillRect(dx + 106, base - 100, 14, 100);
    g.fillStyle(0x111111).fillTriangle(dx, base - 412, dx - 206, base - 80, dx + 206, base - 80);
    g.fillStyle(0xffd23f).fillTriangle(dx, base - 386, dx - 182, base - 94, dx + 182, base - 94);
    g.fillStyle(0xd7263d).fillRoundedRect(dx - 176, base - 92, 352, 66, 8);
    g.fillStyle(0xffffff, .9).fillRect(dx - 168, base - 86, 336, 3);
    this.add.text(dx, base - 205, '!', {
      fontFamily: FONT, fontSize: '170px', color: '#111111', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(2.1);
    this.add.text(dx, base - 70, 'DANGER', {
      fontFamily: FONT, fontSize: '34px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(2.1);
    this.add.text(dx, base - 40, 'HARD PARKOUR AHEAD', {
      fontFamily: FONT, fontSize: '12px', color: '#ffe3e6', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(2.1);

    // The giant 67 over the launch ledge.
    const sixty = this.add.image(SIXTY_SEVEN_X, this.course.ledge.y - 215, SIXTY_SEVEN_TEXTURE)
      .setScale(1.3).setDepth(1).setAlpha(.95);
    this.tweens.add({ targets: sixty, scale: 1.38, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // Checkpoint flags.
    this.flags = this.course.checkpoints.slice(1).map((cp, i) => {
      g.fillStyle(0xeaf3ff).fillRect(cp.x - 2, cp.y - 64, 4, 64);
      const reached = this.checkpoint >= i + 1;
      return this.add.text(cp.x + 3, cp.y - 64, 'CHECKPOINT', {
        fontFamily: FONT, fontSize: '9px', color: reached ? '#13253a' : '#ffe8f0',
        backgroundColor: reached ? '#77ebc2' : '#b0487a', padding: { left: 4, right: 4, top: 3, bottom: 3 },
      }).setDepth(2.2);
    });
  }

  private render(): void {
    const vx = this.camX, vy = this.camY;
    const left = vx - 20, right = vx + GAME_WIDTH + 20, top = vy - 20, bottom = vy + GAME_HEIGHT + 20;

    // Parallax skyline (screen space).
    const bg = this.bg;
    bg.clear();
    const altitude = Phaser.Math.Clamp(-vy / 700, 0, 1);
    bg.fillStyle(Phaser.Display.Color.GetColor(27 - 12 * altitude, 36 - 14 * altitude, 65 - 10 * altitude), 1)
      .fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    if (altitude > 0) {
      for (let i = 0; i < 46; i++) {
        const sx = ((i * 173 - vx * .05) % GAME_WIDTH + GAME_WIDTH) % GAME_WIDTH;
        const sy = (i * 97) % (GAME_HEIGHT - 60);
        bg.fillStyle(0xfdf6d8, altitude * (.35 + (i % 3) * .2)).fillRect(sx, sy, 2, 2);
      }
    }
    const horizon = RUN_GROUND - vy * .55;
    for (let i = 0; i < 20; i++) {
      const bx = ((i * 97 - vx * .25) % (GAME_WIDTH + 110) + GAME_WIDTH + 110) % (GAME_WIDTH + 110) - 65;
      const high = 83 + (i * 47) % 142;
      bg.fillStyle(i % 2 ? 0x273153 : 0x202947, 1).fillRoundedRect(bx, horizon - high, 64, high + 400, 7);
      for (let line = 0; line < 3; line++) {
        bg.fillStyle(0x798ab0, .26).fillRect(bx + 11, horizon - high + 19 + line * 17, 42, 4);
      }
    }

    // Moving platforms and slop-monster flies (world space).
    const d = this.dynamic;
    d.clear();
    for (const m of this.movers) {
      const s = m.s;
      if (s.rainbow || s.x > right || s.x + s.w < left) continue;
      this.drawPlatform(d, s);
      d.fillStyle(0xffffff, .55);
      if (s.ax) d.fillTriangle(s.x + 5, s.y + 9, s.x + 11, s.y + 5, s.x + 11, s.y + 13)
        .fillTriangle(s.x + s.w - 5, s.y + 9, s.x + s.w - 11, s.y + 5, s.x + s.w - 11, s.y + 13);
      else d.fillTriangle(s.x + s.w / 2, s.y + 4, s.x + s.w / 2 - 5, s.y + 10, s.x + s.w / 2 + 5, s.y + 10);
    }
    for (const m of this.monsters) {
      if (!m.alive || m.mx < left || m.mx > right) continue;
      for (let f = 0; f < 3; f++) {
        const a = this.age * (4 + f) + f * 2.1;
        d.fillStyle(0x1a1a12, .9).fillCircle(m.mx + Math.cos(a) * 20, m.my - 50 + Math.sin(a * 1.3) * 8, 1.6);
      }
    }
    // Danger-sign beacons.
    if (Math.abs(DANGER_X - this.x) < 900) {
      const on = Math.floor(this.age * 4) % 2 === 0;
      d.fillStyle(on ? 0xff3344 : 0x661a22, 1).fillCircle(DANGER_X - 150, RUN_GROUND - 100, 9);
      d.fillStyle(on ? 0x661a22 : 0xff3344, 1).fillCircle(DANGER_X + 150, RUN_GROUND - 100, 9);
      d.fillStyle(on ? 0xffaa33 : 0x664411, 1).fillCircle(DANGER_X, RUN_GROUND - 420, 11);
    }

    // The wave: a chasing wall of paper, then a crashing curl, then the rising sea.
    const f = this.front;
    f.clear();
    if (this.crashT < 0) {
      this.drawWall(f, this.waveX, top, bottom, left);
    } else {
      const p = Math.min(1, this.crashT / CRASH_TIME);
      if (p < 1) this.drawCrash(f, p, left, top, bottom);
      if (p > .55) this.drawSea(f, left, right, bottom, Math.min(1, (p - .55) / .45));
    }
    this.costume.setPosition(this.x, this.y-35).setScale(this.facing, 1);
    if (this.carolHat && this.wren) {
      const bird = this.wren.sprite;
      this.carolHat.setPosition(bird.x, bird.y-bird.displayHeight*.37).setScale(bird.flipX ? -.55 : .55,.55);
    }
    this.minty.setPosition(this.x, this.y).setFlipX(this.facing < 0)
      .setRotation(this.standing ? 0 : Phaser.Math.Clamp(this.vy / 2400, -.18, .18) * this.facing);

    // HUD
    const progress = Phaser.Math.Clamp(Math.floor((this.x - RUN_START) * 100 / (RUN_FINISH - RUN_START)), 0, 100);
    this.distance.setText(`${progress}% TO FINISH`);
    this.clock.setText(`TIME ${formatTime(this.elapsed)}`);
    this.subtitle.setText(this.crashT >= 0 ? 'THE SEA IS RISING! KEEP CLIMBING!'
      : this.x >= DANGER_X ? 'DANGER ZONE: HARD PARKOUR' : 'THE PAPERWORK IS COMING!');
    this.subtitle.setColor(this.crashT >= 0 ? '#9fe8ff' : this.x >= DANGER_X ? '#ffb3bd' : '#f3dfef');
    const h = this.hud;
    h.clear();
    const barX = GAME_WIDTH - 182, barW = 158;
    h.fillStyle(0x3b4867).fillRoundedRect(barX, 41, barW, 9, 4);
    if (progress) h.fillStyle(0x77ebc2).fillRoundedRect(barX, 41, barW * progress / 100, 9, 4);
    h.fillStyle(0xff4d5e).fillRect(barX + barW * .51 - 1, 37, 3, 17);
    h.fillStyle(0xffe575).fillRect(barX + barW * .67 - 1, 37, 3, 17);
  }

  private drawWall(f: Phaser.GameObjects.Graphics, front: number, top: number, bottom: number, left: number): void {
    if (front < left - 70) return;
    f.fillStyle(0x8978bf, .9).fillRect(left, top, Math.max(0, front - 12 - left), bottom - top);
    this.drawPages(f, front, top + 10, 156, bottom - top - 20, 42);
  }

  /** The wall rears up into a curling breaker, then slams down below the ledge. */
  private drawCrash(f: Phaser.GameObjects.Graphics, p: number, left: number, top: number, bottom: number): void {
    const rise = Math.min(1, p / .45);
    const fall = Math.max(0, (p - .45) / .55);
    const crestX = Phaser.Math.Linear(this.waveX, this.x + 120, p);
    const crestY = Phaser.Math.Linear(Phaser.Math.Linear(top + 260, top + 30, rise), this.seaY - 10, fall * fall);
    const lip = 90 * (1 - fall);
    const body: Phaser.Types.Math.Vector2Like[] = [
      { x: left, y: bottom + 40 },
      { x: left, y: crestY + 150 },
      { x: crestX - 190, y: crestY + 60 },
      { x: crestX - 100, y: crestY + 8 },
      { x: crestX - 30, y: crestY },
      { x: crestX + 30, y: crestY + 20 },
      { x: crestX + 30 + lip * .5, y: crestY + 30 + lip * .6 },
      { x: crestX + lip * .2, y: crestY + 40 + lip },
      { x: crestX - 20, y: crestY + 30 + lip * .7 },
      { x: crestX - 50, y: crestY + 60 },
      { x: crestX + 10, y: bottom + 40 },
    ];
    f.fillStyle(0x2c5aa0, .95).fillPoints(body, true);
    f.fillStyle(0x3f78c6, .9).fillPoints(body.slice(1, 6).concat([{ x: crestX - 40, y: crestY + 90 }, { x: left, y: crestY + 200 }]), true);
    f.lineStyle(7, 0xe8f6ff, .95).strokePoints(body.slice(2, 9), false);
    this.drawPages(f, crestX - 30, crestY + 30, 180, Math.max(60, bottom - crestY - 40), 26);
    if (fall > 0) {
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI;
        const r = 40 + fall * (120 + (i * 37) % 90);
        f.fillStyle(i % 3 ? 0xe8f6ff : 0x9fd0ff, 1 - fall).fillCircle(crestX + Math.cos(a) * r, this.seaY - Math.sin(a) * r * .7, 4 + i % 4);
      }
    }
  }

  private drawPages(f: Phaser.GameObjects.Graphics, front: number, top: number, depth: number, height: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const px = front - (i * 37 % depth) + Math.sin(this.age * 7 + i) * 14;
      const py = top + (i * 43 % Math.max(40, height)) + Math.cos(this.age * 8 + i) * 13;
      const ww = 24 + i % 10;
      f.fillStyle(0x665785, .63).fillRoundedRect(px + 3, py + 3, ww, 24, 3);
      f.fillStyle(WAVE_COLOURS[i % 4], 1).fillRoundedRect(px, py, ww, 24, 3);
      f.fillStyle(0x796f93, .8).fillRect(px + 4, py + 6, ww - 8, 2);
      f.fillRect(px + 4, py + 11, ww - 12, 2).fillRect(px + 4, py + 16, ww - 8, 2);
    }
  }

  private drawSea(f: Phaser.GameObjects.Graphics, left: number, right: number, bottom: number, alpha: number): void {
    const surface = this.seaY;
    if (surface > bottom) return;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let xx = left; xx <= right + 20; xx += 20) {
      pts.push({ x: xx, y: surface + Math.sin(xx * .03 + this.age * 3) * 6 + Math.sin(xx * .011 - this.age * 1.7) * 5 });
    }
    pts.push({ x: right + 20, y: bottom + 40 }, { x: left, y: bottom + 40 });
    f.fillStyle(0x2c5aa0, .9 * alpha).fillPoints(pts, true);
    f.fillStyle(0x1d3f78, .7 * alpha).fillRect(left, surface + 60, right - left + 20, Math.max(0, bottom - surface));
    for (let i = 0; i < pts.length - 3; i++) {
      f.fillStyle(0xd9f2ff, .75 * alpha).fillRect(pts[i].x!, pts[i].y! - 2, 12, 3);
    }
    for (let i = 0; i < 18; i++) {
      const px = left + ((i * 151 + this.age * 20 * (i % 3 + 1)) % (right - left + 40));
      const py = surface + 10 + (i * 37) % 120 + Math.sin(this.age * 2 + i) * 5;
      if (py > bottom) continue;
      f.fillStyle(WAVE_COLOURS[i % 4], .8 * alpha).fillRoundedRect(px, py, 22, 15, 2);
    }
  }

  private puff(x: number, y: number, colour = 0xdfe8ff): void {
    for (let i = 0; i < 6; i++) {
      const c = this.add.circle(x, y - 4, 3 + (i % 3), colour, .8).setDepth(6);
      this.tweens.add({
        targets: c, x: x + Math.cos(i) * 22, y: y + Math.sin(i * 2) * 8, alpha: 0, scale: .3, duration: 360,
        onComplete: () => c.destroy(),
      });
    }
  }

  private squash(): void {
    this.tweens.add({
      targets: this.minty, displayHeight: 36, displayWidth: 46, duration: 70, yoyo: true,
      onComplete: () => this.minty.setDisplaySize(40, 44),
    });
  }

  private flashBanner(title: string, colour: string, ms: number, sub?: string, y = 150): void {
    const objs: Phaser.GameObjects.Text[] = [];
    if (title) {
      objs.push(this.add.text(GAME_WIDTH / 2, y, title, {
        fontFamily: FONT, fontSize: title.includes('DANGER') ? '68px' : '30px', color: colour, fontStyle: 'bold',
        stroke: '#0b0f1f', strokeThickness: 8,
      }).setOrigin(.5).setScrollFactor(0).setDepth(9.8));
    }
    if (sub) {
      objs.push(this.add.text(GAME_WIDTH / 2, title ? 205 : 110, sub, {
        fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold',
        backgroundColor: '#0b0f1fcc', padding: { left: 10, right: 10, top: 5, bottom: 5 },
      }).setOrigin(.5).setScrollFactor(0).setDepth(9.8));
    }
    if (title.includes('DANGER')) {
      this.tweens.add({ targets: objs[0], alpha: .25, duration: 180, yoyo: true, repeat: 5 });
    }
    this.time.delayedCall(Math.max(ms, 1400), () => objs.forEach(o => this.tweens.add({
      targets: o, alpha: 0, duration: 300, onComplete: () => o.destroy(),
    })));
  }

  // ── Outback Minty and Carol ──

  private outbackShout(line: string): void {
    if (this.outbackBusy || !this.textures.exists(OUTBACK_TEXTURE)) return;
    this.outbackBusy = true;
    const img = this.add.image(GAME_WIDTH - 90, GAME_HEIGHT + 160, OUTBACK_TEXTURE)
      .setDisplaySize(170, 170).setOrigin(.5, 1).setScrollFactor(0).setDepth(9.7);
    const text = this.add.text(GAME_WIDTH - 190, GAME_HEIGHT - 130, line, {
      fontFamily: FONT, fontSize: '12px', color: '#3a2412', backgroundColor: '#ffe9c2',
      wordWrap: { width: 240 }, padding: { left: 9, right: 9, top: 7, bottom: 7 },
    }).setOrigin(1, .5).setScrollFactor(0).setDepth(9.7).setAlpha(0);
    this.tweens.add({ targets: img, y: GAME_HEIGHT + 20, duration: 320, ease: 'Back.Out' });
    this.tweens.add({ targets: text, alpha: 1, delay: 260, duration: 200 });
    this.time.delayedCall(2900, () => {
      this.tweens.add({ targets: text, alpha: 0, duration: 200 });
      this.tweens.add({
        targets: img, y: GAME_HEIGHT + 180, duration: 300, ease: 'Sine.In',
        onComplete: () => { img.destroy(); text.destroy(); this.outbackBusy = false; },
      });
    });
  }

  private visitorSpot(): VisitSpot | undefined {
    if (this.state !== 'running' || this.pausePanel) return;
    const monster = this.monsters.filter(m => m.alive && m.mx > this.x - 36 && m.mx < this.x + 340 && Math.abs(m.my - this.y) < 160)
      .sort((a,b) => Math.abs(a.mx - this.x - 74) - Math.abs(b.mx - this.x - 74))[0];
    if (monster) {
      return { x: monster.mx, y: monster.my - 33, touch: () => {
        if (!monster.alive) return;
        monster.alive = false;
        this.puff(monster.mx, monster.my - 26, 0xb6ce72);
        this.tweens.add({ targets:monster.img, x:monster.mx + 24, y:monster.my - 57, angle:-16,
          scaleX:monster.img.scaleX * .38, scaleY:monster.img.scaleY * .38, alpha:0, duration:480,
          onComplete:()=>monster.img.setVisible(false) });
      } };
    }
    const here = this.standing;
    // The authored order matters in the two towers: the next safe 67 can be to the left.
    const nextStep = here?.rainbow ? this.course.solids[this.course.solids.indexOf(here) + 1] : undefined;
    const ledge = nextStep || this.course.solids
      .filter(s => s !== here && s.x > this.x + 24 && s.x < this.x + 440 && Math.abs(s.y - this.y) < 160)
      .sort((a,b) => a.x - b.x)[0];
    if (!ledge) return;
    const offset = Math.min(38, ledge.w * .25);
    const x = ledge.x + offset;
    const top = landingY(ledge, x, HALF_W);
    if (top === null || x < this.camX + 16 || x > this.camX + GAME_WIDTH - 16 || top < this.camY + 30 || top > this.camY + GAME_HEIGHT) return;
    return { x, y:top - 7, touch:() => {
      const ring = this.add.ellipse(x,top - 1,32,7,0xffdf88,.28).setStrokeStyle(2,0xffdd85).setDepth(5);
      const mark = this.add.text(x,top - 22,'LAND HERE',{fontFamily:FONT,fontSize:'10px',fontStyle:'bold',color:'#ffecae',stroke:'#263947',strokeThickness:3})
        .setOrigin(.5).setDepth(6);
      this.tweens.add({ targets:[ring,mark],alpha:0,delay:650,duration:650,
        onUpdate:()=>{ const nextX = ledge.x + offset, nextY = landingY(ledge,nextX,HALF_W) ?? ledge.y;
          ring.setPosition(nextX,nextY - 1); mark.setPosition(nextX,nextY - 22); },
        onComplete:()=>{ring.destroy();mark.destroy();} });
    } };
  }

  private runAdvice(): string {
    const ahead = (x: number) => x > this.x - 10 && x < this.x + 650;
    if (this.crashT >= 0) {
      const tower = this.course.solids.some(s => s.kind === 'platform' && ahead(s.x) && s.y < this.y - 60 && Math.abs(s.x - this.x) < 260);
      if (tower) return 'Zig-zag up! Jump to the platform above you, then back the other way.';
      if (this.y - this.seaY > -140) return 'The sea is right under you! Climb, climb, climb!';
      return 'The sea keeps rising. Higher platforms buy you time, so don\'t stop to look down.';
    }
    if (this.x - this.waveX < 170) return 'Don\'t stop! The paperwork is right behind you.';
    const monster = this.monsters.find(m => m.alive && ahead(m.mx));
    if (monster?.hop) return 'That slop monster bounces. Run under it while it\'s up, or land on its seaweed.';
    if (monster) return 'Slop monster ahead! Land right on its seaweed head to squash it.';
    const mover = this.movers.find(m => ahead(m.s.x));
    if (mover) return mover.s.ay
      ? 'That platform moves up and down. Jump when it\'s level with you.'
      : 'Moving platform ahead. Wait until it swings close, then jump.';
    const here = this.standing;
    if (here) {
      const next = this.course.solids
        .filter(s => (s.kind === 'platform' || s.kind === 'ground') && s.x > here.x + here.w - 1)
        .sort((a, b) => a.x - b.x)[0];
      if (next && next.x - (here.x + here.w) > 210) {
        return 'Big gap! Run off the edge, jump, then press jump again at the top for a double jump.';
      }
    }
    if (this.x < DANGER_X && this.course.solids.some(s => s.kind === 'stack' && ahead(s.x))) {
      return 'Hop over the file stacks. Hold jump for a big leap, tap it for a small one.';
    }
    const tip = GENERAL_TIPS[this.tipIndex % GENERAL_TIPS.length];
    this.tipIndex++;
    return tip;
  }

  // ── Results ──

  private showFail(reason: FailReason): void {
    this.visitors?.release();
    this.state = 'caught';
    this.retryAt = this.time.now + 300;
    audioEngine.stopTrack();
    audioEngine.playSFX('death');
    this.wren?.setHidden(true);
    this.overlay();
    const cx = GAME_WIDTH / 2;
    const titles: Record<FailReason, string> = {
      wave: 'THE PAPERWORK CAUGHT UP!',
      slop: 'SLOPPED!',
      pit: 'LOST IN THE PAPER PIT!',
      sea: 'SWALLOWED BY THE PAPER SEA!',
    };
    const hints: Record<FailReason, string> = {
      wave: 'Keep moving. The wave never stops.',
      slop: 'Squash slop monsters by landing on their seaweed.',
      pit: 'Big gaps need a double jump: jump, then jump again in mid-air.',
      sea: 'Keep climbing. The sea catches anyone who dawdles.',
    };
    this.add.text(cx, 150, titles[reason], {
      fontFamily: FONT, color: '#ffd2df', fontSize: '25px', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(11).setScrollFactor(0);
    this.add.text(cx, 200, this.assist
      ? 'Invincible Minty: no lives or health lost.'
      : 'This bonus run doesn’t cost campaign lives.', {
      fontFamily: FONT, color: '#a8f5e6', fontSize: '13px',
    }).setOrigin(.5).setDepth(11).setScrollFactor(0);
    this.add.text(cx, 228, hints[reason], {
      fontFamily: FONT, color: '#e4e7f4', fontSize: '13px',
    }).setOrigin(.5).setDepth(11).setScrollFactor(0);
    if (this.checkpoint > 0) {
      this.button(cx - 190, 300, 'FROM CHECKPOINT [R]', () => this.retry(false));
      this.button(cx + 20, 300, 'START OVER [S]', () => this.retry(true));
      this.button(cx + 190, 300, 'MENU [ESC]', () => this.backToMenu());
    } else {
      this.button(cx - 115, 300, 'TRY AGAIN [R]', () => this.retry(false));
      this.button(cx + 115, 300, 'MENU [ESC]', () => this.backToMenu());
    }
    if (this.save.runCleared && this.textures.exists(OUTBACK_TEXTURE)) {
      this.add.image(GAME_WIDTH - 70, GAME_HEIGHT + 8, OUTBACK_TEXTURE).setOrigin(.5, 1)
        .setDisplaySize(150, 150).setDepth(11).setScrollFactor(0);
      this.add.text(GAME_WIDTH - 150, GAME_HEIGHT - 70,
        Phaser.Utils.Array.GetRandom(['No wuckas, mate. Have another crack!', 'Shake it off, legend. You\'ve got this!',
          'Strewth, that was close! Again!', 'Even the best roos trip sometimes. Up ya get!']), {
          fontFamily: FONT, fontSize: '12px', color: '#3a2412', backgroundColor: '#ffe9c2',
          padding: { left: 9, right: 9, top: 7, bottom: 7 },
        }).setOrigin(1, .5).setDepth(11).setScrollFactor(0);
    }
  }

  private showWin(): void {
    this.visitors?.release();
    this.state = 'won';
    this.retryAt = this.time.now + 300;
    const firstWin = !this.save.runCleared;
    const newBest = this.save.recordRunWin(this.elapsed);
    if (this.touring && this.save.tour) {
      const leg = this.save.tour.leg + 1;
      this.save.setTour({ ...this.save.tour, leg });
      this.scene.start(SCENES.LEVEL, { level: tourRoute[leg], tour: true });
      return;
    }
    this.wren?.destroy();
    this.wren = null;
    this.cameras.main.setScroll(0, 0);
    this.overlay(.95);
    this.addFlying67s();
    audioEngine.playTrack(getRunScore('finish'), { followWith: closingTrack });
    this.add.text(GAME_WIDTH / 2, 36, 'YOU OUTRAN THE PAPERWORK!', {
      fontFamily: FONT, color: '#fff1c3', fontSize: '25px', fontStyle: 'bold',
    }).setOrigin(.5).setDepth(11);
    this.add.text(GAME_WIDTH / 2, 68, `Time ${formatTime(this.elapsed)}  ·  Best ${formatTime(this.save.runBestMs)}${newBest ? '  ·  NEW BEST!' : ''}`, {
      fontFamily: FONT, color: '#acf4e7', fontSize: '13px',
    }).setOrigin(.5).setDepth(11);

    // Giant Outback Minty, with encouragement on every click.
    let line = 0;
    const big = this.add.image(632, GAME_HEIGHT + 6, OUTBACK_TEXTURE).setOrigin(.5, 1)
      .setDisplaySize(350, 350).setDepth(11).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: big, y: big.y - 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const bubble = this.add.text(300, 150, OUTBACK_LINES[0], {
      fontFamily: FONT, fontSize: '14px', color: '#3a2412', backgroundColor: '#ffe9c2',
      wordWrap: { width: 300 }, padding: { left: 12, right: 12, top: 10, bottom: 10 }, lineSpacing: 3,
    }).setOrigin(.5).setDepth(12).setInteractive({ useHandCursor: true });
    this.add.text(bubble.x - bubble.width / 2, bubble.y - bubble.height / 2 - 16, 'OUTBACK MINTY', {
      fontFamily: FONT, fontSize: '10px', color: '#ffe9c2', backgroundColor: '#7a4d27',
      padding: { left: 5, right: 5, top: 2, bottom: 2 },
    }).setDepth(12);
    const next = () => {
      line = (line + 1) % OUTBACK_LINES.length;
      bubble.setText(OUTBACK_LINES[line]);
      audioEngine.playSFX('collect');
    };
    big.on('pointerdown', next);
    bubble.on('pointerdown', next);
    this.add.text(300, 214, '(click Outback Minty for more)', {
      fontFamily: FONT, fontSize: '10px', color: '#c9c4cb',
    }).setOrigin(.5).setDepth(12);

    // The wren reward.
    const card = this.add.graphics().setDepth(11);
    card.fillStyle(0x2a2140, 1).fillRoundedRect(40, 268, 400, 128, 12);
    card.lineStyle(2, 0xd88b52, 1).strokeRoundedRect(40, 268, 400, 128, 12);
    this.add.text(150, 282, firstWin ? 'NEW FRIEND UNLOCKED!' : 'CAROL IS FLYING WITH YOU', {
      fontFamily: FONT, fontSize: '14px', color: '#ffcf8a', fontStyle: 'bold',
    }).setDepth(12);
    this.add.text(150, 306, 'Carol the Carolina wren now flies beside Minty in every level. Click her or press H for advice. Try clicking her now!', {
      fontFamily: FONT, fontSize: '11px', color: '#efe7f7', wordWrap: { width: 275 }, lineSpacing: 2,
    }).setDepth(12);
    const perch = { x: 140, y: 400, facing: 1 };
    this.wren = new WrenCompanion(this, () => perch, () => Phaser.Utils.Array.GetRandom([
      'You did it! Next time, try to beat your best time.',
      'In the levels, papers heal you. Collect them when you\'re hurt.',
      'Squash slop monsters from above and you get your double jump back.',
      'Big gaps need a double jump: jump, then jump again at the top.',
    ]), 13, 1.8);

    this.button(150, 450, 'REPLAY [R]', () => this.retry(true));
    this.button(330, 450, 'MENU [ESC]', () => this.backToMenu());
  }

  private overlay(alpha = .9): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x090c1e, alpha)
      .setDepth(10).setScrollFactor(0);
  }

  private addFlying67s(): void {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const orbit = (phase: number) => ({
      x: GAME_WIDTH / 2 + Math.cos(phase) * 330,
      y: GAME_HEIGHT / 2 + Math.sin(phase) * 200,
    });
    for (let i = 0; i < 6; i++) {
      const phase = (i + 0.35) * Math.PI / 3;
      const start = orbit(phase);
      const bubble = this.add.image(start.x, start.y, SIXTY_SEVEN_TEXTURE)
        .setName(`flying-67-${i}`)
        .setScale(0.1 + (i % 3) * 0.025)
        .setRotation(Math.sin(phase) * 0.19)
        .setAlpha(0.55)
        .setDepth(10.5);
      if (reduceMotion) continue;
      this.tweens.addCounter({
        from: phase, to: phase + Math.PI * 2, duration: 14000, repeat: -1,
        onUpdate: tween => {
          const current = tween.getValue() ?? phase;
          const point = orbit(current);
          bubble.setPosition(point.x, point.y).setRotation(Math.sin(current * 2) * 0.22);
        },
      });
    }
  }

  private button(x: number, y: number, label: string, action: () => void): void {
    const b = this.add.text(x, y, label, {
      fontFamily: FONT, color: '#13253a', backgroundColor: '#b6f2e3', fontSize: '13px',
      padding: { left: 14, right: 14, top: 9, bottom: 9 },
    }).setOrigin(.5).setDepth(12).setScrollFactor(0).setInteractive({ useHandCursor: true });
    b.on('pointerdown', action);
  }

  private retry(fromStart: boolean): void {
    if (this.state === 'running' || this.sceneInputUsed || this.time.now < this.retryAt) return;
    this.sceneInputUsed = true;
    const restart = fromStart || this.state === 'won';
    this.scene.restart({ tour: this.touring, checkpoint: restart ? 0 : this.checkpoint, elapsed: restart ? 0 : this.elapsed });
  }

  private applyOutfit(): void {
    this.costume?.destroy();
    this.carolHat?.destroy();
    const outfit = this.save.outfitFor(0);
    this.costume = dress(this, outfit).setDepth(5.5);
    this.carolHat = outfit === 'bush' && this.save.runCleared ? dress(this,'bush').setDepth(12.2) : undefined;
  }

  private togglePause(): void {
    if (this.state !== 'running') return;
    if (this.pausePanel) {
      this.pausePanel.destroy();
      this.pausePanel = null;
      this.time.paused = false;
      this.tweens.resumeAll();
      audioEngine.resumeTrack();
      return;
    }
    this.visitors?.release();
    this.time.paused = true;
    this.tweens.pauseAll();
    audioEngine.pauseTrack();
    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2;
    this.pausePanel = this.add.container(0, 0, [
      this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x090c1e, .75),
      this.add.text(cx, cy - 18, 'PAUSED', { fontFamily: FONT, fontSize: '26px', color: '#a8f5e6' }).setOrigin(.5),
      this.add.text(cx, cy + 22, 'Resume  [P / Esc]', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(.5)
        .setInteractive({useHandCursor:true}).on('pointerdown',() => this.togglePause()),
      this.add.text(cx,cy+104,'Return to menu',{fontFamily:FONT,fontSize:'13px',color:'#eab4ba'}).setOrigin(.5)
        .setInteractive({useHandCursor:true}).on('pointerdown',() => this.backToMenu()),
    ]).setDepth(15).setScrollFactor(0);
    if (this.save.hasOutfits) {
      const label = () => 'Outfit for RUN! · ' + outfitNames[this.save.outfitFor(0)];
      const change = this.add.text(cx,cy+63,label(),{fontFamily:FONT,fontSize:'13px',color:'#ffe3b4',backgroundColor:'#20382e',padding:{x:8,y:6}})
        .setOrigin(.5).setInteractive({useHandCursor:true});
      change.on('pointerdown',() => {this.save.cycleOutfit(0);this.applyOutfit();change.setText(label());});
      this.pausePanel.add(change);
    }
  }

  private backToMenu(): void {
    if (this.sceneInputUsed) return;
    this.sceneInputUsed = true;
    this.scene.start(SCENES.MENU);
  }
}

function formatTime(ms: number): string {
  if (!ms) return '--:--.-';
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
