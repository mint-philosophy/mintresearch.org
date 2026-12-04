import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { CourseContext } from './course';
import { actorTexture, type ParkActor } from './parksArt';
import { walks } from './parksLayouts';

export function preloadParkScenery(scene:Phaser.Scene,level:number):void {
  const spec=walks[level];
  if(!spec) return;
  const key='park-view-'+spec.plate;
  if(!scene.textures.exists(key)) scene.load.image(key,'/assets/data-dash-parks/'+spec.plate+'.webp');
}

function terrainTexture(scene:Phaser.Scene,level:number):string {
  const key='park-shelf-'+level;
  if(scene.textures.exists(key)) return key;
  const tex=scene.textures.createCanvas(key,64,16);
  if(!tex) return key;
  const c=tex.getContext();
  const palettes:Record<number,string[]> = {
    22:['#343e43','#626e70','#939b8b','#bbd8a0'],
    23:['#493e38','#836d54','#b89b6b','#ead6a0'],
    24:['#3b463b','#706b50','#a49067','#e2cd8d'],
    25:['#53453e','#9f7560','#cc9774','#eed3a3'],
    26:['#4d4c3b','#867254','#b99c6e','#efd898'],
    27:['#253849','#486070','#71848b','#e3b95d'],
  };
  const [dark,mid,hi,edge]=palettes[level];
  c.fillStyle=dark;c.fillRect(0,0,64,16);
  c.fillStyle=mid;c.fillRect(0,2,64,9);
  c.fillStyle=hi;c.fillRect(0,2,64,2);
  c.fillStyle=edge;c.fillRect(0,0,64,2);
  const wood=level===23||level===24||level===26;
  for(let i=0;i<4;i++) {
    const x=i*16;
    if(wood) {
      c.fillStyle=dark;c.fillRect(x+14,2,2,10);c.fillRect(x+2,5,1,1);
      c.fillStyle=hi;c.fillRect(x+3,7+(i%3),7-i,1);c.fillRect(x+2,12,10,1);
    } else if(level===27) {
      c.fillStyle=dark;c.fillRect(x+2,4,9,6);c.fillStyle=hi;c.fillRect(x+1,12,2,2);
    } else {
      c.fillStyle=dark;c.fillRect(x+7,5+i%2,9,1);c.fillRect(x+9,8,2,4);
      c.fillStyle=hi;c.fillRect(x+1,6+i%3,4,1);c.fillRect(x+5,12,5,1);
    }
  }
  tex.refresh();
  return key;
}

function seeded(seed:number):()=>number {
  let state=seed;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/0x100000000;};
}

interface WildAnimal {
  image:Phaser.GameObjects.Image; actor:ParkActor; x:number; y:number; travel:number; phase:number; pace:number;
}

export function dressPark(ctx:CourseContext):(time:number)=>void {
  const {scene,level,config}=ctx;
  const spec=walks[level], rng=seeded(level*10271);
  const key='park-view-'+spec.plate;
  if(scene.textures.exists(key)) {
    const plate=scene.add.image(0,0,key).setOrigin(0).setDepth(-10);
    const width=Math.max(GAME_WIDTH+180,Math.ceil(plate.width*GAME_HEIGHT/plate.height));
    plate.setDisplaySize(width,GAME_HEIGHT).setScrollFactor((width-GAME_WIDTH)/(config.width-GAME_WIDTH),0);
  }
  const tile=terrainTexture(scene,level);
  for(const child of ctx.platforms.getChildren()) (child as Phaser.Physics.Arcade.Sprite).setTexture(tile);
  const ink=scene.add.graphics().setDepth(-1.1);
  // A handful of boardwalk pilings, backyard sawhorses or subway roof trusses
  // give each elevated landing a physical attachment to the world below.
  for(const [i,p] of config.platforms.entries()) {
    const left=p.x-32, right=left+Math.ceil(p.width/64)*64;
    if(level===23||level===24||level===26) {
      ink.lineStyle(level===26?4:3,level===24?0x665f42:0x695340,.75);
      for(let x=left+9;x<right;x+=80) {
        ink.lineBetween(x,p.y+7,x+1,level===26?p.y+37:Math.min(480,p.y+80));
        ink.lineBetween(x,p.y+29,Math.min(x+27,right-5),p.y+7);
      }
    } else if(level===27) {
      ink.lineStyle(2,0x546d7c,.85);
      ink.lineBetween(left,p.y+19,right,p.y+19);
      for(let x=left+5;x<right-18;x+=24) ink.strokeTriangle(x,p.y+7,x+12,p.y+19,x+24,p.y+7);
    } else {
      ink.fillStyle(level===22?0x586565:0x846451,.9);
      let x=left+7;
      while(x<right-8) {
        const length=Math.min(15+rng()*27,right-x);
        ink.fillTriangle(x,p.y+7,x+length,p.y+7,x+length*.48,p.y+10+rng()*18);
        x+=length;
      }
      if(i%3===0) {
        ink.lineStyle(2,0x859357,.9);ink.lineBetween(left+8,p.y-9,left+4,p.y-15);
        ink.lineBetween(left+9,p.y-9,left+12,p.y-18);
      }
    }
  }
  const grass=scene.add.graphics().setDepth(-2.6).setScrollFactor(.63,1);
  const vegetation=level<=26;
  if(vegetation) {
    const c=level===22?0x394c41:level===23?0x807650:level===24?0x526a4c:level===25?0x536b65:0x9b8657;
    const w=(config.width-GAME_WIDTH)*.63+GAME_WIDTH;
    for(let x=0;x<w;x+=18+rng()*25) {
      const y=445+rng()*38;
      grass.lineStyle(2,c,.65);
      for(let i=0;i<4;i++) {
        const h=2+rng()*(level===24?22:10);
        grass.lineBetween(x+i*2,y,x+(i-1.5)*4,y-h);
      }
      if(level===24&&rng()>.53) {
        grass.fillStyle(0x789163,.9);grass.fillEllipse(x+10,y+1,24,4);
        grass.fillStyle(0xe8b4af,.95);
        for(let i=0;i<3;i++) grass.fillEllipse(x+7+i*3,y-1-i%2,4,4+i%2);
      }
    }
  }
  const veil=scene.add.graphics().setScrollFactor(0).setDepth(-.2);
  for(let y=0;y<88;y+=4) {
    veil.fillStyle(0x101b28,(1-y/88)*.64);
    veil.fillRect(0,y,GAME_WIDTH,4);
  }
  const fauna:WildAnimal[]=[];
  const groundAnimal=(actor:ParkActor,x:number,y:number,scale:number,travel:number,pace:number)=>{
    const image=scene.add.image(x,y,actorTexture(scene,actor)).setOrigin(.5,1).setScale(scale)
      .setScrollFactor(.54,1).setDepth(-3.2).setAlpha(.94);
    actorTexture(scene,actor,1);
    fauna.push({image,actor,x,y,travel,phase:rng()*6.28,pace});
  };
  const range=(config.width-GAME_WIDTH)*.54+GAME_WIDTH;
  if(level===22) {
    for(let x=350;x<range;x+=710) {
      groundAnimal('deer',x,431,.71,26,.52);groundAnimal('deer',x+48,429,.50,20,.58);
      groundAnimal('bear',x+270,418,.71,30,.28);groundAnimal('falcon',x+140,189,.65,80,.65);
    }
  } else if(level===23) {
    for(let x=150;x<range;x+=690) {
      for(let i=0;i<5;i++) groundAnimal('bison',x+i*49,440+(i%3)*3,.70+(i%3)*.12,15,.21);
      groundAnimal('bison',x+94,450,.48,19,.38);groundAnimal('raven',x+380,228,.56,65,.42);
    }
  } else if(level===24) {
    for(let x=230;x<range;x+=600) {
      groundAnimal('stork',x,440,1.10,8,.17);groundAnimal('stork',x+62,434,.81,7,.13);
      groundAnimal('croc',x+304,446,1.04,38,.28);
    }
  } else if(level===25) {
    for(let x=245;x<range;x+=650) {
      groundAnimal('lyrebird',x,457,.93,18,.31);
      groundAnimal('rosella',x+130,234,.77,72,.82);
      groundAnimal('rosella',x+174,218,.58,65,.73);
    }
  } else if(level===26) {
    for(let x=80;x<range;x+=360) {
      for(let i=0;i<9;i++) {
        groundAnimal('roo',x+i*38+rng()*11,409+(i%3)*15,.41+(i%3)*.17,18+(i%4)*5,.65+(i%4)*.14);
      }
    }
  }
  let lastFrame=0;
  return (now)=>{
    if(now-lastFrame<70) return;
    lastFrame=now;
    const scroll=scene.cameras.main.scrollX*.54;
    for(const a of fauna) {
      const visible=a.x>scroll-140 && a.x<scroll+GAME_WIDTH+140;
      a.image.setVisible(visible);
      if(!visible) continue;
      const phase=now*.001*a.pace+a.phase;
      const air=a.actor==='falcon'||a.actor==='rosella'||a.actor==='raven';
      const hop=a.actor==='roo'?Math.pow(Math.abs(Math.sin(phase*4)),1.6)*9:0;
      a.image.setPosition(a.x+Math.sin(phase)*a.travel,a.y-hop+(air?Math.sin(phase*2.2)*9:0));
      a.image.setFlipX(Math.cos(phase)<0);
      a.image.setTexture(actorTexture(scene,a.actor,Math.sin(phase*(air?6:3.6))>0?1:0));
    }
  };
}
