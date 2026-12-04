import type Phaser from 'phaser';
import type { CourseContext } from './course';
import { parkObjectives } from './parksLayouts';
import { parkMachineTexture } from './parksMachineArt';
import { parkPatrols, type FieldMachine, type Patrol } from './parksPatrols';

type Sprite = Phaser.Physics.Arcade.Sprite;
type Body = Phaser.Physics.Arcade.Body;
type Ink = Phaser.GameObjects.Graphics;
type Phase = 'watch' | 'tell' | 'strike' | 'rest';
type Kit = {
  name: string; windup: string; action: string; tip: string;
  tellMs: number; activeMs: number; restMs: number; range: number; damage: number;
};

const kits: Record<FieldMachine, Kit> = {
  labeler: {
    name:'VISION TAGGER', windup:'99% PINE CONE', action:'LABEL PRINTED',
    tip:'The camera thinks you’re a pine cone. Step out of the box after it takes your picture.',
    tellMs:810, activeMs:240, restMs:1840, range:230, damage:16,
  },
  scraper: {
    name:'DATA SCRAPER', windup:'WINDING REEL', action:'SCRAPING!',
    tip:'The scraper follows the arrows on its rail. Hop on the reel when it rolls past.',
    tellMs:710, activeMs:460, restMs:1880, range:196, damage:0,
  },
  thermal: {
    name:'PEAK METER', windup:'GPU AT 98%', action:'WASTE HEAT',
    tip:'The notched orange vent is compute exhaust. Step beside it. The park’s white geysers still give you a lift.',
    tellMs:880, activeMs:660, restMs:1740, range:205, damage:18,
  },
  crawler: {
    name:'COOLING CRAWLER', windup:'FAN SPINNING', action:'HOT EXHAUST',
    tip:'The server fan blows in one direction. Jump over its exhaust or cross behind the fan.',
    tellMs:760, activeMs:850, restMs:1790, range:211, damage:15,
  },
  proxy: {
    name:'PROXY GAUGE', windup:'WATER SCORE 100%', action:'READING LOCKED',
    tip:'The gauge measures one painted waterline. Jump over the low reading or walk under the high one.',
    tellMs:800, activeMs:540, restMs:1720, range:177, damage:16,
  },
  skimmer: {
    name:'SAMPLE SKIMMER', windup:'SAMPLE SELECTED', action:'FLASK AWAY',
    tip:'The sampling flask follows the dotted arc. Run under it while it is in the air.',
    tellMs:760, activeMs:740, restMs:1640, range:220, damage:15,
  },
  echo: {
    name:'VOICE CLONE', windup:'RECORDING…', action:'PLAYBACK ×2',
    tip:'The voice clone records your height. Its two square sound waves replay at exactly that height.',
    tellMs:830, activeMs:1080, restMs:1620, range:241, damage:16,
  },
  relay: {
    name:'TRAINING RELAY', windup:'LEARNING DUET', action:'CALL / RESPONSE',
    tip:'The relay plays two straight columns in order. The space between the columns stays clear.',
    tellMs:820, activeMs:940, restMs:1780, range:179, damage:15,
  },
};

interface Machine {
  site: Patrol; sprite: Sprite; label: Phaser.GameObjects.Text; art: string[];
  phase: Phase; at: number; delay: number; seed: number; frame: number;
  dir: number; startX: number; startY: number; targetX: number; targetY: number; spent: boolean;
}

const warn = 0xffdb7d, hot = 0xff735d, dark = 0x25333a;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo,Math.min(hi,v));

function move(machine: Machine, x: number, y: number): void {
  machine.sprite.setPosition(x,y);
  (machine.sprite.body as Body).updateFromGameObject();
}

function begin(machine: Machine, player: Body, clock: number): void {
  const { sprite, site } = machine;
  machine.phase='tell'; machine.at=clock; machine.spent=false;
  machine.dir=player.center.x < sprite.x ? -1 : 1;
  machine.startX=sprite.x; machine.startY=sprite.y;
  machine.targetX=player.center.x; machine.targetY=player.center.y;
  sprite.setFlipX(machine.dir<0);
  switch (site.kind) {
    case 'scraper': machine.targetX=site.x+machine.dir*site.span; break;
    case 'thermal': machine.targetX=sprite.x+machine.dir*62; break;
    case 'proxy': machine.targetY=player.center.y < site.feet-60 ? site.feet-93 : site.feet-22; break;
    case 'skimmer':
      machine.targetX=sprite.x+machine.dir*clamp(Math.abs(player.center.x-sprite.x),78,177);
      machine.targetY=site.feet-11;
      break;
    case 'echo': machine.targetY=clamp(player.center.y,sprite.y-78,sprite.y+21); break;
  }
}

function rectangleHits(b: Body, x: number, y: number, w: number, h: number): boolean {
  return b.right>x-w/2 && b.left<x+w/2 && b.bottom>y-h/2 && b.top<y+h/2;
}

// Outlined amber is the warning. The filled shape matches the live hit region.
function zone(g: Ink, x: number, y: number, w: number, h: number, live: boolean): void {
  const left=x-w/2, top=y-h/2;
  g.fillStyle(live?hot:warn,live?.66:.09).fillRect(left,top,w,h);
  g.lineStyle(4,dark,.85).strokeRect(left,top,w,h);
  g.lineStyle(2,live?0xffe1a4:warn,1).strokeRect(left,top,w,h);
}

function arrow(g: Ink, x: number, y: number, dir: number, color: number): void {
  g.lineStyle(2,color,1).beginPath().moveTo(x-dir*5,y-4).lineTo(x,y).lineTo(x-dir*5,y+4).strokePath();
}

function flaskPoint(m: Machine, t: number): [number,number] {
  return [m.startX+(m.targetX-m.startX)*t, m.startY+(m.targetY-m.startY)*t-230*t*(1-t)];
}

function attack(g: Ink, m: Machine, player: Body, elapsed: number): boolean {
  const { site, startX:x, targetX:tx, targetY:ty, dir }=m;
  const live=m.phase==='strike', tint=live?hot:warn, floor=site.feet;
  const fraction=clamp(elapsed/(live?kits[site.kind].activeMs:kits[site.kind].tellMs),0,1);
  switch (site.kind) {
    case 'labeler': {
      g.lineStyle(1,tint,.78).lineBetween(x,m.startY,tx,ty);
      zone(g,tx,ty,47,43,live);
      if (live) {
        g.lineStyle(3,dark,1).lineBetween(tx-12,ty-2,tx-3,ty+6).lineBetween(tx-3,ty+6,tx+14,ty-8);
      } else {
        const scanY=ty-18+36*fraction; g.lineStyle(2,warn,.9).lineBetween(tx-21,scanY,tx+21,scanY);
      }
      return live && rectangleHits(player,tx,ty,47,43);
    }
    case 'scraper': {
      const y=floor-4;
      g.lineStyle(3,dark,1).lineBetween(x,y,tx,y);
      g.lineStyle(1,tint,1).lineBetween(x,y,tx,y);
      for (let i=1;i<=3;i++) arrow(g,x+(tx-x)*i/3,y-2,dir,tint);
      // The rolling machine itself is the moving hitbox and can be stomped.
      if (live) move(m,x+(tx-x)*Math.sin(fraction*Math.PI/2),m.startY);
      return false;
    }
    case 'thermal': {
      zone(g,tx,floor-57,29,114,live);
      for (let i=0;i<3;i++) {
        const y=floor-8-((fraction*36+i*29)%99);
        g.lineStyle(2,tint,1).lineBetween(tx-7,y+5,tx,y-3).lineBetween(tx,y-3,tx+7,y+5);
      }
      return live && rectangleHits(player,tx,floor-57,29,114);
    }
    case 'crawler': {
      const mid=x+dir*89, y=floor-24;
      zone(g,mid,y,135,25,live);
      for(let i=0;i<4;i++) arrow(g,x+dir*(29+(i*31+fraction*20)%122),y,dir,live?dark:warn);
      return live && rectangleHits(player,mid,y,135,25);
    }
    case 'proxy': {
      zone(g,x,ty,204,11,live);
      for(let i=-4;i<=4;i++) {
        const tick=x+i*22;
        g.lineStyle(2,live?dark:warn,1).lineBetween(tick,ty+4,tick,ty-(i%2?0:4));
      }
      return live && rectangleHits(player,x,ty,204,11);
    }
    case 'skimmer': {
      for(let i=0;i<=12;i++) {
        const [px,py]=flaskPoint(m,i/12);
        g.fillStyle(warn,i%2?.8:.48).fillCircle(px,py,1.9);
      }
      if (!live) return false;
      const [px,py]=flaskPoint(m,fraction);
      g.fillStyle(0x70e2d2).fillCircle(px,py,8);
      g.lineStyle(2,dark).strokeCircle(px,py,8);
      g.fillStyle(0xffd889).fillRect(px-4,py-11,8,5);
      const dx=px-clamp(px,player.left,player.right), dy=py-clamp(py,player.top,player.bottom);
      return dx*dx+dy*dy<=64;
    }
    case 'echo': {
      for(let i=0;i<8;i++) arrow(g,x+dir*(23+i*26),ty,dir,tint);
      if (!live) return false;
      let hit=false;
      for(const delay of [0,340]) {
        const advance=(elapsed-delay)/740;
        if(advance<0 || advance>1) continue;
        const wx=x+dir*(16+196*advance);
        zone(g,wx,ty,13,27,true);
        g.lineStyle(2,0x56345a).beginPath().moveTo(wx-5,ty+3).lineTo(wx-3,ty+3).lineTo(wx-3,ty-4)
          .lineTo(wx+2,ty-4).lineTo(wx+2,ty+3).lineTo(wx+5,ty+3).strokePath();
        hit ||= rectangleHits(player,wx,ty,13,27);
      }
      return hit;
    }
    case 'relay': {
      let hit=false;
      for(const i of [0,1]) {
        const px=x+(i===0?dir:-dir)*71, py=floor-43;
        const lit=live && (i===0?fraction<.32:fraction>.66);
        zone(g,px,py,20,86,lit);
        for(let tick=0;tick<=i;tick++) g.fillStyle(lit?dark:warn).fillCircle(px+tick*6-i*3,py-32,2);
        if (lit && rectangleHits(player,px,py,20,86)) hit=true;
      }
      return hit;
    }
  }
}

export function createParkMobs(ctx: CourseContext) {
  const {scene,player} = ctx;
  const sites=parkPatrols[ctx.level] ?? [];
  const labelSize=scene.scale.displaySize.width<580?'16px':'12px';
  const shells=new Map((ctx.enemies.getChildren() as Sprite[])
    .filter(enemy=>!enemy.getData('isBoss')).map(enemy=>[enemy.getData('originX') as number,enemy]));
  const ink=scene.add.graphics().setDepth(3.1);
  const machines: Machine[]=[];
  for(const [index,site] of sites.entries()) {
    const sprite=shells.get(site.x);
    if(!sprite) continue;
    const art=[0,1,2].map(frame=>parkMachineTexture(scene,site.kind,frame));
    sprite.setTexture(art[0]).setDisplaySize(56,42).setDepth(1.8).setImmovable(true);
    sprite.setData('frozen',true).setData('fieldMachine',site.kind);
    const body=sprite.body as Body;
    body.setAllowGravity(false).setVelocity(0,0).setSize(45,32,false).setOffset(9.5,10);
    body.moves=false;
    const label=scene.add.text(site.x,site.feet-52,'',{
      fontFamily:'monospace',fontSize:labelSize,fontStyle:'bold',color:'#ffebb1',
      backgroundColor:'#202f34',padding:{x:3,y:2},
    }).setOrigin(.5,1).setDepth(3.2).setVisible(false);
    const m: Machine={site,sprite,label,art,phase:'watch',at:0,delay:0,seed:index*2.1+.37,frame:0,
      dir:1,startX:site.x,startY:site.feet-21,targetX:site.x,targetY:site.feet-21,spent:false};
    move(m,m.startX,m.startY);
    machines.push(m);
  }

  let clock=0, advice: string | undefined;
  const stations=parkObjectives[ctx.level] ?? [];
  const checkpoints=ctx.config.checkpoints;
  return {
    advice:()=>advice,
    update(_time: number, delta: number): void {
      // Phaser stops calling update while paused. Use elapsed play time so a resumed tell is still readable.
      clock+=clamp(delta,0,50); ink.clear(); advice=undefined;
      const body=player.body as Body, px=body.center.x, py=body.center.y;
      const refuge=px<178 || checkpoints.some(cp=>Math.abs(cp.x-px)<65 && body.bottom>430) ||
        stations.some(([x,y])=>Math.abs(x-px)<62 && Math.abs(body.bottom-y)<66);
      const camera=scene.cameras.main.worldView;
      let occupied=machines.filter(m=>m.sprite.active && (m.phase==='tell'||m.phase==='strike')).length;
      let closest=215;
      for(const m of machines) {
        const {sprite,site,label}=m;
        if(!sprite.active) { if(label.active && label.visible) label.setVisible(false); continue; }
        const kit=kits[site.kind];
        const inView=sprite.x>camera.left+12 && sprite.x<camera.right-12;
        const distance=Math.hypot(px-sprite.x,py-sprite.y);
        const near=Math.abs(px-sprite.x)<kit.range && Math.abs(py-sprite.y)<145;
        if((refuge||!inView||distance>360) && (m.phase==='tell'||m.phase==='strike')) {
          m.phase='rest'; m.at=clock; m.delay=550; occupied--;
        }
        if(m.phase==='rest' && clock-m.at>=m.delay) m.phase='watch';
        if(m.phase==='watch' || m.phase==='rest') {
          const angle=clock*.00155+m.seed, roam=site.kind==='scraper'?site.span*.25:site.span*.72;
          const next=site.x+Math.sin(angle)*roam;
          const hovering=site.kind==='echo'||site.kind==='skimmer';
          const ty=site.feet-21-(hovering?6+4*Math.sin(angle*1.7):0);
          if(m.phase==='rest' && site.kind==='scraper' && clock-m.at<500) {
            const back=clamp(delta/120,0,1); move(m,sprite.x+(next-sprite.x)*back,ty);
          } else move(m,next,ty);
          sprite.setFlipX(near?px<sprite.x:Math.cos(angle)<0);
          if(m.phase==='watch' && !refuge && inView && near && occupied<2) { begin(m,body,clock); occupied++; }
        }
        if(m.phase==='tell' && clock-m.at>=kit.tellMs) { m.phase='strike'; m.at=clock; }
        if(m.phase==='strike' && clock-m.at>=kit.activeMs) {
          m.phase='rest'; m.at=clock; m.delay=kit.restMs; occupied--;
        }
        const active=m.phase==='tell'||m.phase==='strike';
        if(active && inView) {
          const hit=attack(ink,m,body,clock-m.at);
          if(hit && !m.spent && !refuge) { m.spent=true; ctx.hurt(kit.damage); }
        }
        const frame=m.phase==='strike'?2:m.phase==='tell'?1:0;
        if(frame!==m.frame) { sprite.setTexture(m.art[frame]); m.frame=frame; }
        if(inView && (active||distance<157) && !refuge) {
          const caption=m.phase==='tell'?kit.windup:m.phase==='strike'?kit.action:kit.name;
          if(label.text!==caption) label.setText(caption);
          label.setPosition(sprite.x,sprite.y-24).setVisible(true);
        } else if(label.visible) label.setVisible(false);
        if(!refuge && inView && distance<closest) { advice=kit.tip; closest=distance; }
      }
    },
    destroy(): void {
      if(ink.active) ink.destroy();
      for(const {sprite,label} of machines) {
        if(label.active) label.destroy();
        if(sprite.active) sprite.destroy();
      }
      machines.length=0; advice=undefined;
    },
  };
}
