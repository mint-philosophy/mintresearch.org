import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { CourseContext, CourseRuntime } from './course';
import { walks } from './parksLayouts';
import { dressPark } from './parksScenery';
import { backyard, theMachine } from './parksCompanions';
import { caption, natureWalk } from './parksTrail';

export { getParkLevel } from './parksLayouts';
export { preloadParkScenery } from './parksScenery';

export function createParkCourse(ctx:CourseContext):CourseRuntime|undefined {
  if(!walks[ctx.level]) return;
  const {scene,config,player,level}=ctx;
  const updateWildlife=dressPark(ctx);
  ctx.boss.disableBody(true,true);
  ctx.boss.setPosition(-2000,-2000);
  const activity=level===26?backyard(ctx):level===27?theMachine(ctx):natureWalk(ctx);
  const end=config.width-112;
  const entrance=scene.add.graphics().setDepth(1);
  const foot=GAME_HEIGHT-16;
  const city=level===27;
  entrance.fillStyle(city?0x43535a:0x614c37);entrance.fillRect(end-25,foot-71,6,71);
  entrance.fillRect(end+19,foot-71,6,71);
  entrance.fillStyle(city?0x354953:0x6b6346);entrance.fillRoundedRect(end-34,foot-79,68,23,3);
  entrance.lineStyle(2,0xe3c890);entrance.strokeRoundedRect(end-34,foot-79,68,23,3);
  scene.add.text(end,foot-68,city?'LIBRARY':level===26?'GATE →':'TRAIL END',{
    fontFamily:'monospace',fontSize:'10px',fontStyle:'bold',color:'#fff0c4',
  }).setOrigin(.5).setDepth(2);
  const book=caption(scene,GAME_WIDTH/2,72,'').setScrollFactor(0).setDepth(4);
  const sign=caption(scene,end,foot-86,'');
  let complete=false, previous='', open:boolean|undefined;
  return {
    advice:activity.advice,
    update(time,delta) {
      if(complete||!player.active) return;
      updateWildlife(time);
      activity.update(time,delta);
      const progress=activity.progress();
      if(progress!==previous) {book.setText(progress); previous=progress;}
      const ready=activity.ready();
      if(open!==ready) {
        sign.setText(ready?'OPEN →':'Return to the marked stop').setColor(ready?'#d9ffb1':'#f8d09a');
        open=ready;
      }
      if(ready && player.x>=end-20) {complete=true;ctx.finish();}
    },
  };
}
