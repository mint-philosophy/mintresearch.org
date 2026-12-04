import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { CourseContext, CourseRuntime } from './course';
import { isNationalPark } from '../state/GameStateManager';
import { createParkMobs } from './parksMobs';
import { parkCases } from './parksSurvey';
import { createParkBoss } from './parksBoss';
import { parkArenaStart, walks } from './parksLayouts';
import { dressPark } from './parksScenery';
import { backyard, theMachine } from './parksCompanions';
import { caption, natureWalk } from './parksTrail';

export { getParkLevel } from './parksLayouts';
export { preloadParkScenery } from './parksScenery';

export function createParkCourse(ctx:CourseContext, retryArena=false):CourseRuntime|undefined {
  if(!walks[ctx.level]) return;
  const {scene,config,player,level}=ctx;
  const updateWildlife=dressPark(ctx);
  ctx.boss.disableBody(true,true);
  ctx.boss.setPosition(-2000,-2000);
  const park=isNationalPark(level);
  const activity=level===26?backyard(ctx):level===27?theMachine(ctx):natureWalk(ctx,retryArena);
  const machines=park?createParkMobs(ctx):undefined;
  const boss=park?createParkBoss(ctx):undefined;
  const end=config.width-112;
  const entrance=scene.add.graphics().setDepth(1);
  const foot=GAME_HEIGHT-16;
  const city=level===27;
  entrance.fillStyle(city?0x43535a:0x614c37);entrance.fillRect(end-25,foot-71,6,71);
  entrance.fillRect(end+19,foot-71,6,71);
  entrance.fillStyle(city?0x354953:0x6b6346);entrance.fillRoundedRect(end-34,foot-79,68,23,3);
  entrance.lineStyle(2,0xe3c890);entrance.strokeRoundedRect(end-34,foot-79,68,23,3);
  scene.add.text(end,foot-68,city?'LIBRARY':level===26?'GATE →':'FIELD LAB',{
    fontFamily:'monospace',fontSize:'10px',fontStyle:'bold',color:'#fff0c4',
  }).setOrigin(.5).setDepth(2);
  const book=caption(scene,GAME_WIDTH/2,72,'').setScrollFactor(0).setDepth(4);
  const dispatch=park?caption(scene,GAME_WIDTH/2,54,parkCases[level].dispatch,'#e8d6a7').setScrollFactor(0).setDepth(4):undefined;
  if(park && scene.scale.displaySize.width<580) {
    book.setFontSize(15).setY(77);
    dispatch?.setFontSize(15);
  }
  const sign=caption(scene,end,foot-86,'');
  let complete=false, previous='', open:boolean|undefined, inArena=false;
  return {
    boss,
    advice:()=>inArena?boss?.advice():machines?.advice?.() || activity.advice(),
    update(time,delta) {
      if(complete||!player.active) return;
      updateWildlife(time);
      if(inArena) return;
      // Keep the field order at the trailhead. The active station stays on the HUD throughout the walk.
      if(dispatch) dispatch.setVisible(player.x<700);
      activity.update(time,delta);
      machines?.update(time,delta);
      const progress=activity.progress();
      if(progress!==previous) {book.setText(progress); previous=progress;}
      const ready=activity.ready();
      if(open!==ready) {
        sign.setText(ready?(boss?'AUDIT READY':'OPEN →'):(boss?'3 field records needed':'Return to the marked stop')).setColor(ready?'#d9ffb1':'#f8d09a');
        open=ready;
      }
      if(!ready) return;
      if(boss && player.x>=parkArenaStart(config.width)) {
        inArena=true;
        machines?.destroy?.();
        book.setVisible(false);
        dispatch?.setVisible(false);
        sign.setVisible(false);
        boss.arm();
        ctx.startBossFight();
      } else if(!boss && player.x>=end-20) {
        complete=true;
        ctx.finish();
      }
    },
    destroy() {
      machines?.destroy?.();
      boss?.destroy?.();
    },
  };
}
