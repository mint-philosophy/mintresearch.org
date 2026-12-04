import Phaser from 'phaser';
import { SCENES } from '../constants';
import { GameStateManager, type Outfit } from '../state/GameStateManager';
import { audioEngine } from '../systems/AudioEngine';
import { getCourseScore } from '../audio/campaignScore';
import { closingTrack } from '../audio/tracks/credits';
import { oncePerPress } from './touch';
import { dress, outfitNames } from './outfits';

type Trial = 'crocodile' | 'demon' | 'hippie';
const font = 'monospace';
const trials: Record<Trial,string> = { crocodile: 'Billabong Hop', demon: 'Catch the Sparks', hippie: 'Flower Choir' };
const colors = [0xecae54,0xd589c3,0x86cabd];
const notes = [440,554.37,659.25];
const trialLevels: Record<Trial, number> = { crocodile: 24, demon: 32, hippie: 25 };

export class WardrobeScene extends Phaser.Scene {
  private save!: GameStateManager;
  private trial?: Trial;
  private status!: Phaser.GameObjects.Text;
  private art!: Phaser.GameObjects.Graphics;
  private clock = 0;
  private points = 0;
  private lane = 1;
  private dropLane = 0;
  private nextDrop = 0;
  private round = 0;
  private pattern: number[] = [];
  private reply = 0;
  private blink = -1;
  private blinkEnd = 0;
  private listen = true;
  private ended = false;

  constructor() { super(SCENES.WARDROBE); }

  create(data: {trial?: Trial}): void {
    this.save = new GameStateManager();
    this.trial = data.trial;
    this.ended = false;
    this.cameras.main.setBackgroundColor('#101c25');
    this.art = this.add.graphics();
    this.art.fillStyle(0x173239).fillRoundedRect(24,22,752,455,16);
    this.art.lineStyle(2,0x638f84).strokeRoundedRect(24,22,752,455,16);
    this.label(400,55,this.trial ? trials[this.trial] : 'Minty’s Wardrobe',26,'#ffe6a9');
    this.button(708,54,'← Back',() => this.trial ? this.scene.restart({}) : this.scene.start(SCENES.MENU));
    this.input.keyboard!.on('keydown-ESC', () => this.trial ? this.scene.restart({}) : this.scene.start(SCENES.MENU));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => audioEngine.stopTrack());
    if (!this.trial) { this.showRack(); return; }
    this.clock = this.points = this.round = this.reply = 0;
    this.nextDrop = 1450; this.lane = 1; this.dropLane = Phaser.Math.Between(0,2);
    this.art = this.add.graphics();
    const instructions = this.trial === 'crocodile' ? 'Leap as the firefly passes over the lily pad. Land five hops.' :
      this.trial === 'demon' ? 'Catch six gold sparks. Move between the three lanterns.' :
      'Listen to the flowers, then play their notes back in order.';
    this.label(400,103,instructions,15);
    this.status = this.label(400,387,'',17,'#ffe6a9');
    const key = this.input.keyboard!;
    if (this.trial === 'crocodile') {
      this.button(400,435,'Jump  [Space]',() => this.hop());
      key.on('keydown-SPACE',oncePerPress(() => this.hop()));
    } else {
      const flowers = this.trial === 'hippie';
      [0,1,2].forEach(i => {
        this.button(245+i*155,435,(flowers ? ['Marigold','Aster','Bluebell'] : ['Left','Middle','Right'])[i] + '  ['+(i+1)+']', () => this.choose(i));
        key.on('keydown-' + ['ONE','TWO','THREE'][i],oncePerPress(() => this.choose(i)));
      });
      key.on('keydown-LEFT',oncePerPress(() => this.choose(Math.max(0,this.lane-1))));
      key.on('keydown-RIGHT',oncePerPress(() => this.choose(Math.min(2,this.lane+1))));
      if (flowers) { this.pattern = []; this.flowerRound(); }
    }
    audioEngine.setMuted(this.save.muted);
    // Keep the three pitches in the memory game above the backing band.
    audioEngine.playTrack(getCourseScore(trialLevels[this.trial]), { volume: this.trial === 'hippie' ? .22 : 1 });
  }

  private showRack(): void {
    const outfits: Outfit[] = ['classic','crocodile','demon','hippie','bush'];
    outfits.forEach((outfit,i) => {
      const x = 115+i*142;
      this.art.fillStyle(0x213943).fillRoundedRect(x-64,125,128,194,8);
      this.add.image(x,206,'minty-teal').setDisplaySize(67,72);
      dress(this,outfit).setPosition(x,183).setScale(1.5);
      this.label(x,265,outfitNames[outfit],14);
      const owned = this.save.ownsOutfit(outfit);
      if (owned) this.button(x,300,this.save.outfit === outfit ? 'Wearing' : 'Wear',() => { this.save.equip(outfit); this.scene.restart({}); });
      else this.label(x,298,outfit === 'bush' ? 'Win Roo Rally' : 'Win the game',11,'#b7b8ab');
    });
    this.label(400,358,'Play for an outfit',18,'#ffe6a9');
    (Object.keys(trials) as Trial[]).forEach((trial,i) => this.button(174+i*226,411,trials[trial],() => this.scene.restart({trial})));
  }

  private label(x: number,y: number,text: string,size: number,color = '#e2ebe3'): Phaser.GameObjects.Text {
    return this.add.text(x,y,text,{fontFamily:font,fontSize:size+'px',color}).setOrigin(.5);
  }
  private button(x: number,y: number,text: string,fn: () => void): void {
    const b = this.add.text(x,y,text,{fontFamily:font,fontSize:'13px',color:'#11292b',backgroundColor:'#bce0bf',padding:{x:10,y:8}}).setOrigin(.5).setInteractive({useHandCursor:true});
    b.on('pointerdown',fn);
  }
  private hopX(): number { return 400 + 192*Math.sin(this.clock/(430-22*this.points)); }
  private padX(): number { return 315+(this.points%3)*75; }
  private hop(): void {
    if (this.ended) return;
    if (Math.abs(this.hopX()-this.padX()) <= 38) {
      this.points++; audioEngine.playSFX('jump');
      this.status.setText('Splash-free!  '+this.points+' / 5');
      if (this.points === 5) this.win();
    } else { this.status.setText('Splash! Wait for the firefly above the pad.'); audioEngine.playNote(110,.08,'triangle',.4); }
  }
  private choose(i: number): void {
    if (this.ended) return;
    this.lane = i;
    if (this.trial !== 'hippie' || this.listen) return;
    this.lightFlower(i);
    if (this.pattern[this.reply] !== i) {
      this.status.setText('Listen once more.'); this.listen = true;
      this.time.delayedCall(720,() => this.sing());
    } else if (++this.reply === this.pattern.length) {
      this.listen = true;
      if (++this.round === 3) this.win(); else this.time.delayedCall(630,() => this.flowerRound());
    }
  }
  private lightFlower(i: number): void {
    this.blink = i; this.blinkEnd = this.clock+360;
    audioEngine.playNote(notes[i],.24,'triangle',.65);
  }
  private flowerRound(): void { this.pattern.push(Phaser.Math.Between(0,2)); if (this.pattern.length === 1) this.pattern.push(Phaser.Math.Between(0,2)); this.sing(); }
  private sing(): void {
    this.listen = true; this.reply = 0;
    this.status.setText('Listen  ·  round '+(this.round+1)+' of 3');
    this.pattern.forEach((note,i) => this.time.delayedCall(420+i*550,() => this.lightFlower(note)));
    this.time.delayedCall(440+this.pattern.length*550,() => { this.listen = false; this.status.setText('Your turn'); });
  }
  private win(): void {
    if (!this.trial || this.ended) return;
    this.ended = true; this.save.winOutfit(this.trial);
    audioEngine.playTrack(getCourseScore(trialLevels[this.trial], 'finish'), { followWith: closingTrack });
    this.status.setText(outfitNames[this.trial]+' unlocked and equipped!');
    this.status.setColor('#fee29e');
  }
  update(_now: number,delta: number): void {
    if (!this.trial || this.ended) return;
    this.clock += Math.min(delta,70);
    const g=this.art; g.clear();
    if (this.trial === 'crocodile') {
      g.fillStyle(0x204d60).fillRoundedRect(125,240,550,98,20);
      for (let i=0;i<11;i++) g.lineStyle(2,0x4a8190).lineBetween(152+i*46,286+Math.sin(i+this.clock/920)*7,169+i*46,286+Math.sin(i+this.clock/920)*7);
      g.fillStyle(0x8bbc77).fillEllipse(this.padX(),261,80,20);
      g.fillStyle(0xdce681).fillCircle(this.hopX(),224,8); g.fillStyle(0xfff6b8,.4).fillCircle(this.hopX(),224,14);
    } else if (this.trial === 'demon') {
      const falling = 1-(this.nextDrop-this.clock)/1450;
      for (let i=0;i<3;i++) {
        const x=245+i*155;
        g.fillStyle(i===this.lane ? 0xebad5d : 0x566a70).fillRoundedRect(x-31,296,62,40,7);
        g.lineStyle(3,0x414b55).strokeEllipse(x,294,63,12);
      }
      const y=142+Math.min(1,falling)*150,x=245+this.dropLane*155;
      g.fillStyle(0xe78251).fillTriangle(x-9,y,x+4,y-23,x+10,y);
      g.fillStyle(0xffdb82).fillCircle(x,y,8);
      if (this.clock >= this.nextDrop) {
        if (this.lane === this.dropLane) { this.points++; audioEngine.playSFX('collect'); }
        this.status.setText('Sparks caught  '+this.points+' / 6');
        this.nextDrop += 1450; this.dropLane=Phaser.Math.Between(0,2);
        if (this.points >= 6) this.win();
      }
    } else {
      for (let i=0;i<3;i++) {
        const x=245+i*155,y=233, active=this.blink===i && this.clock < this.blinkEnd;
        g.lineStyle(5,0x83a775).lineBetween(x,y+11,x,324);
        g.fillStyle(0x85ab73).fillEllipse(x+12,y+58,25,12);
        for (let j=0;j<6;j++) { const a=j*Math.PI/3; g.fillStyle(active?0xffedaa:colors[i]).fillCircle(x+Math.cos(a)*18,y+Math.sin(a)*18,active?17:13); }
        g.fillStyle(0x855a42).fillCircle(x,y,12);
      }
    }
  }
}
