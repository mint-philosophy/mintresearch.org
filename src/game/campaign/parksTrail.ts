import Phaser from 'phaser';
import type { CourseContext } from './course';
import { audioEngine } from '../systems/AudioEngine';
import { GAME_HEIGHT } from '../constants';
import { actorTexture, type ParkActor } from './parksArt';
import { parkObjectives } from './parksLayouts';
import { fieldReports, geyserPhase, mistakenLabels, parkCases } from './parksSurvey';

export interface TrailActivity {
  update(time:number,delta:number):void;
  progress():string;
  advice():string;
  ready():boolean;
}

export function caption(scene:Phaser.Scene,x:number,y:number,text:string,color='#fff5db'):Phaser.GameObjects.Text {
  return scene.add.text(x,y,text,{
    fontFamily:'monospace',fontStyle:'bold',fontSize:'10px',color,backgroundColor:'#253437',
    padding:{left:5,right:5,top:2,bottom:2},align:'center',
  }).setOrigin(.5,1).setDepth(2);
}

interface Station {
  x:number; y:number; name:string; done:boolean; label:Phaser.GameObjects.Text;
  subject?:Phaser.GameObjects.Image;
  lockedX?:number;
  measured?:boolean;
}

function marks(ctx:CourseContext):Station[] {
  const {scene,level}=ctx;
  const art=scene.add.graphics().setDepth(1);
  return parkObjectives[level].map(([x,y,name],i)=>{
    const top=y-8;
    if(level===22) {
      art.lineStyle(3,0x3d4143);art.lineBetween(x,top-20,x-9,top);
      art.lineBetween(x,top-20,x+8,top);art.lineBetween(x,top-20,x,top-2);
      art.fillStyle(0x394b4c);art.fillRoundedRect(x-12,top-30,24,12,2);
      art.fillStyle(0x91aba0);art.fillRect(x-10,top-28,11,4);
      art.fillStyle(0xffdf92);art.fillCircle(x+7,top-24,3);
    } else if(level===23) {
      art.lineStyle(3,0x6b5942);art.lineBetween(x,top,x,top-39);
      art.fillStyle(0x214f52);art.fillTriangle(x,top-39,x+28,top-35,x,top-22);
      art.fillStyle(0xffdc83);art.fillCircle(x+8,top-32,3);
    } else if(level===24) {
      art.lineStyle(4,0x5d523b);art.lineBetween(x,top,x,top-31);
      art.fillStyle(0x433f31);art.fillRoundedRect(x-7,top-40,14,13,2);
      art.fillStyle(0xeead66);art.fillRect(x-4,top-38,8,8);
      art.lineStyle(2,0x7b7252);art.lineBetween(x-8,top-41,x+8,top-41);
      // A reed float and a brass gauge occupy opposite ends of the same pier.
      art.lineStyle(2,0xb8d593);art.lineBetween(x-29,top,x-29,top-19);
      art.lineBetween(x-30,top-7,x-35,top-13);
      art.fillStyle(0xf4d89b);art.fillEllipse(x-29,top-2,16,5);
      art.lineStyle(2,0xe7c792);art.strokeCircle(x+22,top-9,7);
      art.lineBetween(x+22,top-9,x+26,top-13);
    }
    const label=caption(scene,x,top-46,name);
    if(scene.scale.displaySize.width<580) label.setFontSize(16);
    const subject=level===25?scene.add.image(x,top+3,actorTexture(scene,'lyrebird'))
      .setOrigin(.5,1).setDisplaySize(72,54).setDepth(1):undefined;
    return {x,y:top,name,done:false,label,subject};
  });
}

function addFerries(ctx:CourseContext):Array<{x:number;tile:Phaser.Physics.Arcade.Sprite}> {
  if(ctx.level!==24) return [];
  const {scene}=ctx;
  const key='parks-canoe';
  if(!scene.textures.exists(key)) {
    const brush=scene.add.graphics();
    const points=[[0,2],[10,6],[26,8],[90,8],[110,5],[120,0],[115,10],[102,16],[24,16],[9,11]];
    brush.fillStyle(0x473d2e);brush.fillPoints(points.map(([x,y])=>({x,y})),true);
    brush.lineStyle(2,0xc6a776);brush.lineBetween(9,6,110,6);
    brush.lineStyle(1,0xac8055);brush.lineBetween(19,11,103,11);
    brush.generateTexture(key,120,17);brush.destroy();
  }
  return [663,1970,3234].map(x=>{
    const tile=ctx.platforms.create(x,438,key) as Phaser.Physics.Arcade.Sprite;
    tile.refreshBody();
    return {x,tile};
  });
}

export function natureWalk(ctx:CourseContext, surveyed=false):TrailActivity {
  const {scene,level,player}=ctx;
  const {unit,instruction,advice:hint}=parkCases[level];
  const stations=marks(ctx), ferries=addFerries(ctx);
  const fx=scene.add.graphics().setDepth(1);
  const ski=scene.add.graphics().setDepth(-.5);
  const vents=[620,2020,3450];
  const basins=[660,1930,3190];
  const crocodiles=level===24?basins.map(x=>scene.add.image(x,480,actorTexture(scene,'croc'))
    .setDisplaySize(102,65).setOrigin(.5,.71).setDepth(.8)):[];
  const ground=GAME_HEIGHT-16;
  if(level===23) for(const [i,x] of vents.entries()){
    ski.fillStyle(0x727968);ski.fillEllipse(x,ground-2,85,18);
    ski.fillStyle(0xb9ad7e);ski.fillEllipse(x,ground-3,67,13);
    ski.fillStyle(0x4e8d88);ski.fillEllipse(x,ground-4,40,8);
    caption(scene,x-18,ground-20,'STEAM LIFT '+(i+1));
  }
  if(level===24) for(const x of basins) {
    ski.fillStyle(0x436c61,.96);ski.fillRect(x-140,ground-8,280,14);
    ski.fillStyle(0x88a992);ski.fillEllipse(x,ground-7,272,7);
  }
  if(surveyed) for(const s of stations) {
    s.done=true;
    s.label.setText('✓ '+s.name).setColor('#b9ffba');
  }
  let count=surveyed?stations.length:0,lastLaunch=-2000,lastBite=-2000,lastVY=0,nearBird=-1,callAt=0,playedNote=-1;
  let detail=instruction;
  const birdNotes=[[392,494,587],[659,523,392],[440,554,740]];
  const stamp=(s:Station,i:number)=>{
    s.done=true;count++;
    s.label.setText('✓ '+s.name).setColor('#b9ffba');
    audioEngine.playSFX('checkpoint');
    if(level===22) {
      const critter:ParkActor=(['falcon','bear','deer'] as const)[i];
      const x=s.x+85,y=s.y-50;
      const sketch=scene.add.image(x,y,actorTexture(scene,critter,1)).setScale(1.02).setDepth(3);
      const frame=scene.add.rectangle(x,y,70,54).setStrokeStyle(2,0xfff2c2).setDepth(3);
      scene.tweens.add({targets:[sketch,frame],y:y-24,delay:1200,alpha:0,duration:600,onComplete:()=>{sketch.destroy();frame.destroy();}});
    }
    ctx.banner(fieldReports[level][i],'#dcf3a4');
  };
  return {
    ready:()=>count===stations.length,
    progress:()=>count===stations.length?'3 FIELD RECORDS FILED  •  Head to the field lab →':
      `${unit}  ${count}/${stations.length}  •  ${detail}`,
    advice:()=>count===stations.length?'All three records are in. Take them to the machine at the field lab.':hint,
    update(now,delta) {
      const body=player.body as Phaser.Physics.Arcade.Body;
      const x=player.x, foot=body.bottom;
      const jumped=body.velocity.y < -195 && body.velocity.y<lastVY-95;
      lastVY=body.velocity.y;
      fx.clear();
      if(level===23) {
        for(const [i,vx] of vents.entries()) {
          if(Math.abs(x-vx)>790) continue;
          const phase=geyserPhase(now,i);
          const plume=phase<.43?Math.sin(phase/.43*Math.PI):0;
          if(plume>0) {
            const height=40+plume*220;
            for(let j=0;j<11;j++) {
              const t=j/10;
              const puffX=vx+Math.sin(t*6+now*.006)*6*t;
              fx.fillStyle(j%2?0xd6f9ed:0xf4faf1,.30+(1-t)*.17);
              fx.fillEllipse(puffX,ground-t*height,12+t*39,16+t*17);
            }
            if(plume>.27 && Math.abs(x-vx)<40 && foot>ground-55 && now-lastLaunch>850) {
              body.setVelocityY(-574);lastLaunch=now;
              audioEngine.playNote(311,.12,'triangle',.32);
            }
          } else {
            fx.lineStyle(2,0xe4fae4,.8);fx.strokeEllipse(vx,ground-7,24+Math.sin(now*.01)*7,5);
          }
        }
      }
      if(level===24) {
        for(const [i,boat] of ferries.entries()) {
          const newX=boat.x+Math.sin(now*.00105+i*1.7)*93;
          const rider=Math.abs(x-boat.tile.x)<65 && Math.abs(foot-(boat.tile.y-8))<7 && body.velocity.y>=0;
          const dx=newX-boat.tile.x;
          boat.tile.x=newX;boat.tile.refreshBody();
          if(rider&&Math.abs(dx)<10) player.x+=dx;
          const cx=basins[i]+Math.sin(now*.00081+i)*94;
          const cy=477+Math.sin(now*.002+i)*2;
          const croc=crocodiles[i];
          croc.setPosition(cx,cy).setFlipX(Math.cos(now*.00081+i)<0);
          fx.lineStyle(1,0xbfdfbc,.6);fx.strokeEllipse(cx,483,82+Math.sin(now*.004)*8,6);
          if(Math.abs(x-cx)<45 && foot>ground-14 && now-lastBite>1900) {
            lastBite=now; ctx.hurt(12);body.setVelocityY(-240);
          }
        }
      }
      let closestBird=-1;
      let localHint='';
      for(const [i,s] of stations.entries()) {
        if(s.done) continue;
        const nearX=Math.abs(s.x-x)<54;
        if(level===25) {
          if(Math.abs(s.x-x)<102 && Math.abs(foot-s.y)<93) closestBird=i;
        } else if(nearX && Math.abs(foot-s.y)<35) {
          if(level===22) {
            if(s.lockedX===undefined) s.lockedX=x;
            if(Math.abs(x-s.lockedX)>=27) stamp(s,i);
            else {
              localHint='Step sideways out of the camera box';
              s.label.setText('AI: '+mistakenLabels[i]+'?  ↔');
            }
          } else if(level===23) {
            const phase=geyserPhase(now,i);
            if(phase>.055 && phase<.41) stamp(s,i);
            else {localHint='Wait for the real steam pulse';s.label.setText('≋  WAIT FOR STEAM');}
          } else if(level===24) {
            if(Math.abs(x-(s.x-29))<18) s.measured=true;
            if(s.measured && x>=s.x+11) stamp(s,i);
            else {
              localHint=s.measured?'Carry the real reading right →':'Touch the reed float on the left';
              s.label.setText(s.measured?'GAUGE →':'← REED FLOAT');
            }
          }
        }
        if(level===22 && s.lockedX!==undefined && !s.done && Math.abs(x-s.x)<160) {
          fx.lineStyle(2,0xfdbb77,.95);
          fx.strokeRect(s.lockedX-20,s.y-49,40,48);
        }
        if(Math.abs(s.x-x)<600) {
          fx.lineStyle(2,0xffec93,.55+.21*Math.sin(now*.004));
          fx.strokeEllipse(s.x,s.y-18,34+Math.sin(now*.005)*4,29);
        }
      }
      if(level===25) {
        if(nearBird!==closestBird) {
          if(nearBird>=0&&!stations[nearBird].done) stations[nearBird].label.setText(stations[nearBird].name);
          nearBird=closestBird;callAt=now;playedNote=-1;
        }
        if(nearBird>=0) {
          const s=stations[nearBird], recordedBeats=nearBird*320;
          const phase=(now-callAt)%(3400+recordedBeats)-recordedBeats;
          const recording=phase<0;
          const response=phase>=990 && phase<3270;
          s.label.setText(recording?'■  COPIED CALL':response?'○  REST · JUMP':'♪  LIVE BIRD');
          localHint=recording?'Wait out the square-wave copy':response?'Jump in the real bird’s rest':'Watch the three round notes';
          const note=recording?-1:Math.floor(phase/260);
          if(note>=0&&note<3&&note!==playedNote) {
            playedNote=note;audioEngine.playNote(birdNotes[nearBird][note],.14,'sine',.58);
          }
          if(phase>1000) playedNote=-1;
          fx.lineStyle(2,response?0xa0ffb3:0xffdd91,.86);
          if(recording) {
            const side=29+Math.floor((phase+recordedBeats)%320/35);
            fx.strokeRect(s.x-side/2,s.y-25-side/2,side,side);
          } else fx.strokeCircle(s.x,s.y-25,19+(response?(phase-990)%650/28:phase%260/26));
          if(response&&jumped) {stamp(s,nearBird);nearBird=-1;}
        }
      }
      const next=stations.find(s=>!s.done);
      if(next) {
        detail=localHint || (next.x<x?'← '+next.name:next.name+' →');
      }
    },
  };
}
