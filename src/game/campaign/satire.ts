import type Phaser from 'phaser';
import type { CourseContext, CourseRuntime } from './course';
import { brussels, droneArcade, fit, label, reskinCivicMob, washington } from './satireCivic';
import { makeSatireLevel } from './satireLayout';
import { arc, lettering, line, makeSatireSky, oval, rect, shape, texture } from './satireSky';
import { bossSkin, metalKey, stageTile } from './satireSprites';
import { editLoop, hugPark, proofHall, risingSlop, timeFoundry } from './satireStages';
import { eventHorizon } from './satireSummit';

export const getSatireLevel=makeSatireLevel;
const mechanics:Record<number,(ctx:CourseContext)=>CourseRuntime>={
  13:washington,14:brussels,20:droneArcade,28:hugPark,29:risingSlop,
  30:proofHall,31:editLoop,32:timeFoundry,33:eventHorizon,
};
const bossNames:Record<number,string>={13:'TRUMP’S EXECUTIVE HEAD',28:'THE HUG QUEUE',29:'THE PAPER MILL',
  30:'THE 200,000-PAGE PROOF',31:'THE NEXT VERSION',32:'THE PERSISTENCE UNIT'};
function walkingSkin(ctx:CourseContext,type:string):string{
  const n=ctx.level;
  if(n===32)return metalKey(ctx.scene);
  return texture(ctx.scene,'mob-'+n+'-'+type,48,48,g=>{
    if(n===28){
      const orange=type==='parrot'||type==='influencer';const base=orange?'#edb36a':'#f5ce72';
      oval(g,'#5e4a59',24,26,18,17);oval(g,base,24,23,17,16);oval(g,'#ffe4a4',20,18,8,5);
      if(type==='influencer'){rect(g,'#493e54',9,20,13,6);rect(g,'#493e54',25,20,13,6);rect(g,'#493e54',21,21,5,2);}
      else {oval(g,'#69535a',18,22,1.7,2.2);oval(g,'#69535a',31,22,1.7,2.2);}
      arc(g,'#80545b',24,25,6,.1,Math.PI-.1,2);oval(g,'#db9874',12,28,3,2);oval(g,'#db9874',36,28,3,2);
      oval(g,'#fdce86',7,31,5,4);oval(g,'#fdce86',40,29,5,4);rect(g,'#76586e',14,40,7,3);rect(g,'#76586e',29,40,7,3);
    }else if(n===31){
      shape(g,'#42546c',[[6,12],[32,9],[42,17],[40,36],[14,40],[6,33]]);
      rect(g,'#afb7b2',8,12,26,22);rect(g,'#37594f',11,15,21,14);lettering(g,type==='macII'?'>_':'+1',21,22,9,'#a6edac','center');
      rect(g,'#bccc9f',27,31,3,1);line(g,'#a2b1a6',[[16,37],[14,42],[8,42]],2);line(g,'#a2b1a6',[[28,36],[33,40],[38,39]],2);
    }else{
      const math=n===30;
      for(let i=0;i<3;i++){
        const x=8+i*3,y=11-i*2;
        shape(g,math?'#bdbaa0':'#a3aa87',[[x,y],[x+21,y-2],[x+25,y+2],[x+25,y+25],[x+2,y+28]]);
        rect(g,math?'#e6dbb6':'#d8cfab',x+2,y,18,24);
      }
      lettering(g,math?(type==='critic'?'∑':'ζ'):'AI',25,17,9,'#606c62','center');
      rect(g,'#615851',19,23,3,2);rect(g,'#615851',30,22,3,2);line(g,'#7d7662',[[20,30],[25,28],[31,29]],1);
      line(g,'#727f6b',[[17,36],[14,41],[10,41]],2);line(g,'#727f6b',[[30,35],[33,40],[38,40]],2);
    }
  });
}

export function createSatireCourse(ctx:CourseContext):CourseRuntime|undefined{
  const configure=mechanics[ctx.level];
  if(!configure)return;
  const scrollSky=makeSatireSky(ctx.scene,ctx.level);
  const portrait=bossSkin(ctx.scene,ctx.level);
  if(portrait){
    const size=ctx.level===13?222:ctx.level===30?207:ctx.boss.displayWidth;
    fit(ctx.boss,portrait,size,size,ctx.level===13?.76:.84);
    ctx.boss.setData('displayName',bossNames[ctx.level]);
  }
  if(ctx.level>=28){
    const key=stageTile(ctx.scene,ctx.level);
    for(const plat of ctx.platforms.getChildren())(plat as Phaser.Physics.Arcade.Sprite).setTexture(key);
  }
  const guests=new WeakSet<Phaser.Physics.Arcade.Sprite>();
  const people=new Map<Phaser.Physics.Arcade.Sprite,string>();
  const identify=()=>{
    for(const obj of ctx.enemies.getChildren()){
      const e=obj as Phaser.Physics.Arcade.Sprite;
      if(!e.active||e===ctx.boss||guests.has(e))continue;guests.add(e);
      if(ctx.level<22){
        const name=reskinCivicMob(ctx,e);if(name)people.set(e,name);
      }else if(ctx.level<33)fit(e,walkingSkin(ctx,e.getData('type') as string),ctx.level===32?38:43,ctx.level===32?49:43);
    }
  };
  identify();
  // A single nearby nameplate avoids filling the floor with floating text.
  const nameplate=ctx.level===13||ctx.level===14?label(ctx,0,0,'','#ffe9bc',10).setVisible(false):null;
  const stage=configure(ctx);
  let nextScan=0;
  return {
    update:(time,delta)=>{
      scrollSky();
      if(time>nextScan){identify();nextScan=time+460;}
      if(nameplate){
        let nearest:Phaser.Physics.Arcade.Sprite|undefined,dist=196;
        for(const [person] of people){
          if(!person.active){people.delete(person);continue;}
          const d=Math.hypot(ctx.player.x-person.x,ctx.player.y-person.y);
          if(d<dist){dist=d;nearest=person;}
        }
        if(nearest)nameplate.setText(people.get(nearest)!).setPosition(nearest.x,nearest.y-nearest.displayHeight*.5-8).setVisible(true);
        else nameplate.setVisible(false);
      }
      stage.update?.(time,delta);
    },
    advice:()=>stage.advice?.(),
    destroy:()=>{people.clear();stage.destroy?.();},
  };
}
