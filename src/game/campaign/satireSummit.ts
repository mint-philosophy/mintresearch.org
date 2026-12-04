import type Phaser from 'phaser';
import type { CourseContext, CourseRuntime } from './course';
import { gleam, label, placard } from './satireCivic';
import { SUMMIT_WIDTH, summitSurface } from './satireLayout';
import { stageTile } from './satireSprites';

export function eventHorizon(ctx:CourseContext):CourseRuntime{
  const {scene,player}=ctx,body=player.body as Phaser.Physics.Arcade.Body;
  const ceiling=-1550;
  scene.physics.world.setBounds(0,ceiling,SUMMIT_WIDTH,500-ceiling);
  scene.cameras.main.setBounds(0,ceiling,SUMMIT_WIDTH,500-ceiling);
  ctx.boss.disableBody(true,true);
  const key=stageTile(scene,33);
  const ground=scene.add.graphics().setDepth(-2);
  ground.fillStyle(0x413753).beginPath().moveTo(0,540);
  for(let x=0;x<=SUMMIT_WIDTH;x+=16)ground.lineTo(x,summitSurface(x)+1);
  ground.lineTo(SUMMIT_WIDTH,540).closePath().fillPath();
  for(const [drop,color] of [[13,0xc296bc],[27,0x9b779e],[48,0x795f83],[79,0x665572],[125,0x51445f]]){
    ground.lineStyle(drop<30?3:2,color,.95).beginPath();
    for(let x=0;x<=SUMMIT_WIDTH;x+=16){
      const y=summitSurface(x)+drop+Math.sin(x*.017+drop)*Math.min(11,drop*.15);
      if(x===0)ground.moveTo(x,y);else ground.lineTo(x,y);
    }
    ground.strokePath();
  }
  // One-way horizontal treads provide real contact for normal jumps, papers and companions.
  // Foot projection between adjacent treads keeps the final fifty-degree ascent smooth.
  for(let x=0;x<SUMMIT_WIDTH;x+=24){
    const tile=ctx.platforms.create(x+12,summitSurface(x+12)+4,key) as Phaser.Physics.Arcade.Sprite;
    tile.setDisplaySize(27,8).refreshBody();
    const staticBody=tile.body as Phaser.Physics.Arcade.StaticBody;
    staticBody.checkCollision.left=false;staticBody.checkCollision.right=false;staticBody.checkCollision.down=false;
  }
  for(let x=210,i=0;x<SUMMIT_WIDTH;x+=209,i++){
    const y=summitSurface(x);
    scene.add.triangle(x,y,0,0,i%3===1?-4:7+(i%3)*3,-25-(i%4)*8,15,0,0x9f89aa,.87).setOrigin(0).setDepth(-2);
    ground.lineStyle(1,0x9e83a6,.6).lineBetween(x+15,y+41,x+37,y+24);
  }
  placard(ctx,48,382,'THE SINGULARITY','Follow the glowing ridge to the eye.','#f4d2ea');
  const gates=[
    {x:990,title:'EVENT 1 • THE SKY IS FALLING UP',tip:'Gravity has loosened. Try a jump.',color:'#ecd4aa'},
    {x:2330,title:'EVENT 2 • LIGHT ARRIVES TWICE',tip:'Your last few footsteps have caught up with you.',color:'#b8e1e0'},
    {x:3510,title:'EVENT 3 • THE GROUND OUTRUNS ITS SHADOW',tip:'The bright lip is solid. Keep going uphill.',color:'#f2b6df'},
  ].map((g,i)=>{
    const y=summitSurface(g.x);
    const ring=scene.add.ellipse(g.x,y-63,78-i*7,123,0x8b679b,.09).setStrokeStyle(4,[0xe2b8ad,0x98d6d0,0xdfa6d1][i],.8).setDepth(-1);
    const glint=scene.add.ellipse(g.x,y-63,63-i*7,105,0,0).setStrokeStyle(1,0xddc6cf,.8).setDepth(-1);
    return {...g,ring,glint,fired:false};
  });
  const motes=Array.from({length:20},(_,i)=>scene.add.rectangle(0,0,i%3+2,2,0xf1ceca,.63).setDepth(-3).setVisible(false));
  const echoes=Array.from({length:4},(_,i)=>scene.add.image(player.x,player.y,player.texture.key).setAlpha(.25-i*.045)
    .setTint(i%2?0xf5a3e5:0x94e6df).setDepth(-1).setVisible(false));
  let echoIndex=0,nextEcho=0,phase=0,won=false,onSlope=true;
  const finishX=4528,finishY=summitSurface(finishX);
  const eye=scene.add.ellipse(finishX,finishY-67,107,106,0x2d233d).setStrokeStyle(4,0xedbfdf).setDepth(-1);
  const iris=scene.add.ellipse(finishX,finishY-67,57,57,0xecc9c9).setStrokeStyle(4,0xa688bc).setDepth(-1);
  const pupil=scene.add.ellipse(finishX,finishY-67,25,32,0x412e56).setDepth(-1);
  label(ctx,finishX,finishY-142,'EVENT HORIZON','#f2d5ef',13);
  return { update:(time,dt)=>{
    const x=player.x, surface=summitSurface(x),gap=body.bottom-surface;
    if(body.allowGravity){
      if(body.velocity.y>=0&&(gap> -4&&gap<36||onSlope&&Math.abs(gap)<14)){
        body.position.y-=gap;body.updateCenter();body.setVelocityY(0);body.blocked.down=true;body.touching.down=true;onSlope=true;
      }else onSlope=false;
      // Recover from tunnelling at the seams without defeating the player or losing the ascent.
      if(gap>100){const vx=body.velocity.x;body.reset(x,surface-player.displayHeight*.5-2);body.setVelocity(vx,0);onSlope=true;}
    }
    for(const gate of gates){
      if(gate.fired||x<gate.x)continue;
      gate.fired=true;phase++;ctx.banner(gate.title,gate.color);gleam(ctx,gate.x,summitSurface(gate.x)-44,0xefc1dd);
      scene.tweens.add({targets:[gate.ring,gate.glint],alpha:.36,scaleX:1.3,duration:500});
      if(phase===1)body.setGravityY(-125);else if(phase===3)body.setGravityY(-200);
    }
    if(phase){
      const left=scene.cameras.main.scrollX,top=scene.cameras.main.scrollY;
      motes.forEach((m,i)=>{
        const speed=phase===3?1.8:1;
        const px=(i*137+Math.sin(time*.0006+i)*20)%845,py=((515+i*83-time*.039*speed)%515+515)%515;
        m.setVisible(true).setPosition(left+px,top+py).setAngle(phase===3?time*.035+i*41:0);
      });
    }
    if(phase>=2&&time>nextEcho){
      nextEcho=time+95;const echo=echoes[echoIndex++%echoes.length];
      echo.setTexture(player.texture.key).setDisplaySize(player.displayWidth,player.displayHeight).setFlipX(player.flipX)
        .setPosition(x,player.y).setVisible(true);
    }
    iris.setScale(1+Math.sin(time*.003)*.06);pupil.x=finishX+Math.max(-10,Math.min(10,(x-finishX)*.12));
    eye.setAngle(Math.sin(time*.0008)*8);
    if(!won&&x>finishX-35&&Math.abs(player.y-finishY)<145){won=true;ctx.finish();}
  },advice:()=>phase===0?'Stay on the bright lip. The hill gets steeper all the way to the eye.':gates[phase-1].tip,
    destroy:()=>{if(player.body)body.setGravityY(0);}};
}
