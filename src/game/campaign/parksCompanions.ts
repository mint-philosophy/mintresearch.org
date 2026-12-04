import Phaser from 'phaser';
import type { CourseContext } from './course';
import { GAME_HEIGHT } from '../constants';
import { audioEngine } from '../systems/AudioEngine';
import { actorTexture } from './parksArt';
import { caption, type TrailActivity } from './parksTrail';
import { parkObjectives } from './parksLayouts';

const floor=GAME_HEIGHT-16;

function activeMobs(ctx:CourseContext):Phaser.Physics.Arcade.Sprite[] {
  return (ctx.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])
    .filter(enemy=>enemy.active&&!enemy.getData('isBoss')&&!enemy.getData('isBossClone'));
}

function dressMob(scene:Phaser.Scene,mob:Phaser.Physics.Arcade.Sprite,critter:'juglo'|'lens'):void {
  if(mob.getData('parkCritter')) return;
  mob.setTexture(actorTexture(scene,critter)).setDisplaySize(critter==='juglo'?65:54,critter==='juglo'?51:41);
  const body=mob.body as Phaser.Physics.Arcade.Body;
  body.setSize(critter==='juglo'?45:42,critter==='juglo'?38:27);
  body.setOffset(critter==='juglo'?15:12,critter==='juglo'?7:10);
  mob.setData('parkCritter',true);
  mob.setData('frozen',true); // The course supplies the movement and actions for these skins.
  mob.setData('homeY',Math.min(415,Math.max(220,mob.y)));
  mob.setData('wake',false);
  if(critter==='lens') { body.setAllowGravity(false);mob.setVelocity(0,0); }
  else { body.setAllowGravity(true);actorTexture(scene,critter,1); }
}

export function backyard(ctx:CourseContext):TrailActivity {
  const {scene,player}=ctx;
  const xMount=282;
  const roo=scene.add.image(xMount,floor,actorTexture(scene,'roo')).setOrigin(.5,.94).setScale(1.22).setDepth(2);
  const saddle=caption(scene,xMount,floor-62,'Hop aboard!');
  const fences=[722,1302,2104,2940,3762,4752,5322];
  const rail=scene.add.graphics().setDepth(.38);
  for(const [i,x] of fences.entries()) {
    const height=38+(i%3)*7;
    rail.fillStyle(0x554330);rail.fillRect(x-18,floor-height,5,height);rail.fillRect(x+18,floor-height,5,height);
    rail.lineStyle(3,0xcb9766);rail.lineBetween(x-19,floor-height+3,x+22,floor-height+3);
    rail.lineBetween(x-17,floor-7,x+18,floor-height+6);
    rail.lineStyle(1,0xf1ce8a);rail.lineBetween(x-17,floor-height+1,x+22,floor-height+1);
  }
  const rings=[1030,2260,3504,4664,5508];
  const ringArt=scene.add.graphics().setDepth(1);
  const crossed=new Set<number>();
  let mounted=false,lastVY=0,lastBump=-2000,distance=0,anim=0;
  const bushHat=caption(scene,ctx.config.width-195,403,'BACK GATE');
  bushHat.setColor('#ffdb9a');
  return {
    ready:()=>true,
    progress:()=>mounted?`ROO RALLY  •  ${distance}%   ☆ ${crossed.size}/5`:
      (player.x<510?'Jump onto the golden roo by the fence':'Outrun the Juglos and reach the back gate →'),
    advice:()=>mounted?'A mounted jump reaches the high loops. Hop before a Juglo lands.':
      'The ochre kangaroo by the first fence will carry you. The purple ones have antennas and chase you.',
    update(now,dt){
      const body=player.body as Phaser.Physics.Arcade.Body;
      const foot=body.bottom;
      if(!mounted) {
        const ry=floor-Math.abs(Math.sin(now*.003))*4;
        roo.y=ry;
        if(Math.abs(player.x-xMount)<43 && foot>ry-51 && foot<ry+6) {
          mounted=true;saddle.destroy();
          // The same playable Minty keeps its current outfit, with its sprite seated
          // above the roo and its collision feet at the original ground height.
          player.y-=21;
          body.setOffset(body.offset.x,body.offset.y+21/player.scaleY);
          ctx.banner('Roo ride! Your jumps now clear the high hoops.','#ffdb9a');
          audioEngine.playSFX('powerup');
        }
      }
      if(mounted) {
        // Pickups and the permanent wren form can resize the player during the ride.
        const offset=player.height-body.sourceHeight+21/player.scaleY;
        if(Math.abs(body.offset.y-offset)>.25) body.setOffset(body.offset.x,offset);
        if(body.velocity.y<=-240 && body.velocity.y<lastVY-90) {
          body.setVelocityY(Math.max(-520,body.velocity.y*1.26));
        }
        if(Math.abs(body.velocity.x)>40) body.setVelocityX(body.velocity.x*1.10);
        const speed=Math.min(2,Math.abs(body.velocity.x)/175);
        anim+=dt*.009*speed;
        const feet=player.y+player.displayHeight*.5+21;
        roo.setPosition(player.x+(player.flipX?-5:5),feet+Math.min(2,Math.sin(anim)*2))
          .setTexture(actorTexture(scene,'roo',body.velocity.y<0||Math.sin(anim)>.1?1:0)).setFlipX(player.flipX)
          .setDepth(player.depth-.05);
      }
      lastVY=body.velocity.y;
      distance=Math.round(Math.min(100,player.x/(ctx.config.width-112)*100));
      for(const mob of activeMobs(ctx)) {
        dressMob(scene,mob,'juglo');
        const mb=mob.body as Phaser.Physics.Arcade.Body;
        const dx=player.x-mob.x,home=Number(mob.getData('originX'));
        if(Math.abs(dx)<365) mob.setData('wake',true);
        if(mob.getData('wake')&&Math.abs(dx)<900) {
          const spread=(Math.floor(home)%3)*.12;
          const speed=dx>0?183+spread*100:98+spread*80;
          mob.setVelocityX(Math.sign(dx)*speed);
          if(mb.blocked.down && (Math.abs(dx)<125 || (now+home*6)%1400<Math.min(125,dt*2))) {
            mob.setVelocityY(-244-spread*60);
          }
        } else mob.setVelocityX(0);
        mob.setFlipX(mb.velocity.x<0).setTexture(actorTexture(scene,'juglo',mb.velocity.y<0?1:0));
      }
      for(const [i,x] of fences.entries()) if(Math.abs(player.x-x)<21&&foot>floor-(38+(i%3)*7)+8&&now-lastBump>1300){
        lastBump=now;ctx.hurt(9);body.setVelocityY(-235);audioEngine.playSFX('hit');
      }
      ringArt.clear();
      for(const [i,x] of rings.entries()) {
        if(crossed.has(i)||Math.abs(x-player.x)>840) continue;
        const ry=215+(i%2)*18;
        ringArt.lineStyle(5,0x9a713a);ringArt.strokeEllipse(x,ry,35,53);
        ringArt.lineStyle(2,0xffe398);ringArt.strokeEllipse(x,ry,36,54);
        ringArt.fillStyle(0xfff3c1);ringArt.fillCircle(x+Math.sin(now*.003)*17,ry+Math.cos(now*.003)*25,3);
        if(Math.abs(x-player.x)<33&&Math.abs(ry-player.y)<42) {
          crossed.add(i);audioEngine.playSFX('collect');
          if(crossed.size===5) ctx.banner('Five golden hoops!','#ffdb74');
        }
      }
    },
  };
}

function frame(g:Phaser.GameObjects.Graphics,x:number,y:number,w:number,h:number,color:number):void {
  const left=x-w/2,right=x+w/2,top=y-h,bottom=y;
  g.lineStyle(2,color);
  for(const [xx,d] of [[left,1],[right,-1]]) for(const [yy,v] of [[top,1],[bottom,-1]]) {
    g.lineBetween(xx,yy,xx+7*d,yy);g.lineBetween(xx,yy,xx,yy+7*v);
  }
}

export function theMachine(ctx:CourseContext):TrailActivity {
  const {scene,player}=ctx;
  const stations=parkObjectives[27].map(([x,,name],i)=>{
    const phoneX=x-420;
    const person=scene.add.image(x,floor,actorTexture(scene,'civilian')).setOrigin(.5,.94).setScale(1.12).setDepth(1);
    if(i===1)person.setTint(0x99c7cf);
    if(i===2)person.setTint(0xe5d1aa);
    const label=caption(scene,phoneX,424,'Ringing payphone');
    return {x,phoneX,name,person,label,called:false,safe:false};
  });
  const art=scene.add.graphics().setDepth(.5);
  for(const s of stations) {
    art.fillStyle(0x27333c);art.fillRect(s.phoneX-8,436,16,47);
    art.fillStyle(0x627b7c);art.fillRect(s.phoneX-9,432,18,23);
    art.fillStyle(0x303f4f);art.fillRect(s.phoneX-6,436,12,14);
    art.lineStyle(2,0xbfd9cd);art.lineBetween(s.phoneX-4,437,s.phoneX-4,447);
    art.lineBetween(s.phoneX-4,447,s.phoneX-1,448);
    art.fillStyle(0xc0b494);art.fillRect(s.phoneX+1,440,3,5);
  }
  const dog=scene.add.image(126,floor,actorTexture(scene,'dog')).setOrigin(.5,.94).setScale(.94).setDepth(2);
  const suit=scene.add.image(40,floor,actorTexture(scene,'suit')).setOrigin(.5,.94).setScale(1.18).setDepth(2);
  const lines=scene.add.graphics().setDepth(2.1);
  const dogLabel=caption(scene,126,floor-47,'BEAR'), suitLabel=caption(scene,42,floor-69,'MAN IN SUIT');
  let safe=0,lastBlock=-2800,lastBark=-1500,dogV=0,lastBell=-3500,lastLoop=-1;
  const warm=0xf4ce5f;
  return {
    ready:()=>safe===stations.length,
    progress:()=>{
      const next=stations.find(s=>!s.safe);
      if(!next)return 'ALL THREE SAFE  •  Make for the library →';
      const wanted=next.called?next.x:next.phoneX;
      return `THE MACHINE  ${safe}/3  •  ${wanted<player.x?'← ':''}${next.called?next.name:'Find the ringing phone'}${wanted>=player.x?' →':''}`;
    },
    advice:()=>{
      const next=stations.find(s=>!s.safe);
      return !next?'Reese has the library open. Bear knows the way.':next.called?
        'Bear is leading you to the yellow box. Reach the person and he will escort them clear.':
        'A payphone rings down at street level. Go close to pick up the next number.';
    },
    update(now,dt) {
      const sec=Math.min(dt,50)/1000, x=player.x, body=player.body as Phaser.Physics.Arcade.Body;
      const next=stations.find(s=>!s.safe);
      const fade=Phaser.Math.Clamp(1-(x-140)/220,0,1);
      dogLabel.setPosition(dog.x,dog.y-48).setAlpha(fade);suitLabel.setPosition(suit.x,suit.y-60).setAlpha(fade);
      const leading=Boolean(next?.called&&Math.abs(x-next.x)<320);
      const target=leading?Math.min(next!.x-10,x+78):x+(player.flipX?34:-34);
      const dogDx=target-dog.x;
      dog.x+=Phaser.Math.Clamp(dogDx,-(410+Math.abs(dogDx)*1.1)*sec,(410+Math.abs(dogDx)*1.1)*sec);
      const targetFoot=leading?floor:Math.min(floor,body.bottom);
      if(dog.y>targetFoot+13) dogV=-290;
      dogV+=650*sec;dog.y=Math.min(targetFoot,dog.y+dogV*sec);
      if(dog.y>=targetFoot) dogV=0;
      dog.setFlipX(dogDx<-2).setTexture(actorTexture(scene,'dog',Math.abs(dogDx)>2&&Math.sin(now*.022)>0?1:0));
      const sx=x-79;
      suit.x+=Phaser.Math.Clamp(sx-suit.x,-385*sec,385*sec);
      suit.y+=(Math.min(floor,body.bottom+10)-suit.y)*Math.min(1,sec*7);
      suit.setFlipX(sx<suit.x-4).setTexture(actorTexture(scene,'suit',Math.sin(now*.016)>0&&Math.abs(sx-suit.x)>4?1:0));
      lines.clear();
      if(next) {
        if(!next.called) {
          frame(lines,next.phoneX,457,29,34,warm);
          if(Math.abs(x-next.phoneX)<270 && now-lastBell>3700) {lastBell=now;audioEngine.playNote(740,.11,'triangle',.44); }
          if(Math.abs(x-next.phoneX)<56 && body.bottom>420) {
            next.called=true;next.label.setText('Call received').setColor('#a8c6b2');
            ctx.banner('Finch has a number. Follow Bear to '+next.name.toLowerCase()+'.','#f3d582');
            audioEngine.playSFX('checkpoint');
          }
        } else {
          frame(lines,next.x,floor,36,56,warm);
          if(leading){
            lines.lineStyle(1,warm,.65);lines.lineBetween(dog.x+12,dog.y-20,next.x-20,floor-36);
          }
          if(Math.abs(x-next.x)<79 && Math.abs(dog.x-next.x)<82 && body.bottom>410) {
            next.safe=true;safe++;
            ctx.banner(next.name+' is safe.','#bde9bc');audioEngine.playSFX('checkpoint');
            scene.tweens.add({targets:next.person,x:next.x-110,alpha:0,duration:900});
          }
        }
      }
      if(now-lastBlock<230) frame(lines,suit.x,suit.y,66,58,0x8be5cf);
      if(now-lastBark<280) {lines.lineStyle(2,warm,.78);lines.strokeCircle(dog.x+15,dog.y-25,8+(now-lastBark)/16);}
      for(const mob of activeMobs(ctx)) {
        dressMob(scene,mob,'lens');
        const home=Number(mob.getData('originX'));
        const oldY=Number(mob.getData('homeY'));
        const mx=home+Math.sin(now*.0013+home)*72, my=oldY+Math.sin(now*.0022+home)*32;
        mob.setPosition(mx,my);
        if(Math.abs(mx-x)>470)continue;
        const phase=(now+home*5)%2440;
        const beam=phase<420 && Math.abs(mx-x)<180;
        lines.lineStyle(beam?3:1,beam?0xe9686e:0xf1aa75,beam?.93:.34);
        const beamX=mx+Math.sin((now+home)*.002)*73;
        lines.lineBetween(mx,my+3,beamX,floor);
        if(beam && Math.abs(x-beamX)<20 && body.bottom>my+10) {
          if(Math.abs(suit.x-x)<110&&now-lastBlock>2200) {
            lastBlock=now;ctx.damageEnemy(mob,2);audioEngine.playNote(294,.12,'triangle',.4);
          } else if(now-lastBlock>450 && lastLoop!==scene.game.loop.frame) {
            lastLoop=scene.game.loop.frame;ctx.hurt(8);
          }
        }
        if(mob.active && Math.abs(dog.x-mx)<82 && Math.abs(dog.y-my)<160 && now-lastBark>2750) {
          lastBark=now;ctx.damageEnemy(mob,1);
          audioEngine.playNote(145,.055,'triangle',.36);
        }
      }
    },
  };
}
