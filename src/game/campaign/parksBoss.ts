import type Phaser from 'phaser';
import type {CourseContext, EnemyHit} from './course';
import {GAME_HEIGHT, GAME_WIDTH} from '../constants';
import {audioEngine} from '../systems/AudioEngine';
import {parkMachineTexture} from './parksMachineArt';
import {parkMove, type ParkBeat, type ParkArena} from './parksBossMoves';

import {parkBosses} from './parksSurvey';

export function createParkBoss(ctx: CourseContext) {
  const {scene,boss,player,config}=ctx, spec=parkBosses[ctx.level];
  const floor=GAME_HEIGHT-16,home=config.width-175;
  const left=config.width-608, right=config.width-17;
  const ink=scene.add.graphics().setDepth(3);
  const cue=scene.add.text(GAME_WIDTH/2,104,'',{
    fontFamily:'monospace',fontSize:scene.scale.displaySize.width<580?'20px':'15px',
    fontStyle:'bold',color:'#fff3cc',backgroundColor:'#243438',wordWrap:{width:560},
    align:'center',padding:{x:8,y:4},
  }).setOrigin(.5,0).setScrollFactor(0).setDepth(4).setVisible(false);
  const keys: string[]=[];
  let armed=false,inside=false,round=0,late=false,elapsed=0,clock=0,lastHit=-Infinity,hits=0;
  let frame=-1,beat:ParkBeat='waiting';

  function pose(index:number) {
    if(frame===index)return;
    frame=index;
    boss.setTexture(keys[index]);
  }
  function moveBoss(x:number) {
    const y=floor-41+(beat==='open'?4:0);
    if(boss.x===x&&boss.y===y)return;
    boss.setPosition(x,y);
    (boss.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
  }
  function tell(next:ParkBeat,words:string) {
    if(beat!==next){
      beat=next;boss.setData('parkBeat',next);
      pose(next==='open'?2:next==='tell'||next==='strike'?1:0);
    }
    if(cue.text!==words){
      cue.setText(words);
      cue.setColor(next==='open'||next==='reply'?'#baf7c4':next==='strike'?'#ffd3b2':'#fff0bc');
    }
  }
  const arena:ParkArena={
    ink,player,boss,left,right,home,floor,tell,moveBoss,
    hurt:amount=>ctx.hurt(amount),
    tone:(pitch,seconds=.07)=>audioEngine.playNote(pitch,seconds,'triangle',.28),
  };
  const move=parkMove(ctx.level,arena);
  function startMove() {
    ++round;
    late=boss.getData('hp')<=boss.getData('maxHp')*.5;
    boss.setData('currentPhase',late?1:0).setData('parkRound',round);
    elapsed=0;hits=0;
    tell('tell','Watch the machine.');
    move.start(round,late);
    move.tick(0,0);
  }
  function retry() {
    if(!armed||!boss.active)return;
    inside=false;ink.clear();cue.setVisible(false);
    tell('waiting','');
    moveBoss(home);
  }
  boss.disableBody(true,true);
  return {
    arm() {
      if(armed)return;
      armed=true;
      for(const index of [0,1,2])keys.push(parkMachineTexture(scene,spec.kind,index));
      pose(0);
      boss.enableBody(true,home,floor-41,true,true);
      boss.setOrigin(.5).setDisplaySize(108,85).setImmovable(true).setPushable(false).setVelocity(0,0).setDepth(2);
      const body=boss.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setSize(74,58,false).setOffset(15,21);
      body.moves=false;
      body.updateFromGameObject();
      boss.setData('displayName',spec.name).setData('parkBeat',beat).setData('hp',boss.getData('maxHp'));
    },
    update(_time:number,delta:number) {
      if(!armed||!boss.active||!player.active)return;
      // All four fights stop at the sign if Minty leaves the arena. Pausing
      // the scene or a hidden-tab frame cannot advance through a warning.
      if(player.x<left-24){
        if(inside)retry();
        return;
      }
      ink.clear();
      if(!inside){
        inside=true;cue.setVisible(true);startMove();
      }
      const dt=Math.max(0,Math.min(delta,64));
      clock+=dt;elapsed+=dt;
      if(beat==='open'){
        const cap=Math.max(2,Math.min(3,Math.floor(boss.getData('maxHp')/3)));
        if(elapsed>=2700||hits>=cap){
          startMove();return;
        }
        moveBoss(boss.x);
        const r=31+Math.sin(elapsed*.009)*3;
        ink.lineStyle(2,0xa3f5b3,.9).strokeEllipse(boss.x,boss.y-7,r*1.6,r*1.25);
        const top=(boss.body as Phaser.Physics.Arcade.Body).top;
        ink.fillStyle(0xb4ffba,1).fillTriangle(boss.x-5,top-13,boss.x+5,top-13,boss.x,top-6);
        return;
      }
      const result=move.tick(elapsed,dt);
      if(result==='repeat') {startMove();return;}
      if(result==='open'){
        tell('open',spec.opening);elapsed=0;hits=0;
        moveBoss(boss.x);arena.tone(784,.11);
      }
    },
    // Called only by a real contact, projectile or companion hit. The cap
    // gives the second pattern time to play before a stack of rapid papers wins.
    acceptsHit(_source:EnemyHit) {
      if(!armed||beat!=='open'||clock-lastHit<260)return false;
      ++hits;lastHit=clock;
      return true;
    },
    advice:() => spec.hint,
    retry,
    destroy(){ armed=false;ink.destroy();cue.destroy(); },
  };
}
