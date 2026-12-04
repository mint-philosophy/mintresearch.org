import type Phaser from 'phaser';
import type { CourseContext, CourseRuntime } from './course';
import { arc, lettering, line, oval, rect, shape, texture } from './satireSky';
import { droneKey, portraitKey, type Portrait } from './satireSprites';

type Sprite=Phaser.Physics.Arcade.Sprite;
const font='"JetBrains Mono", monospace';
export function label(ctx:CourseContext,x:number,y:number,text:string,color='#fff2ce',size=10):Phaser.GameObjects.Text{
  return ctx.scene.add.text(x,y,text,{fontFamily:font,fontSize:size+'px',fontStyle:'bold',color,stroke:'#242738',strokeThickness:3,align:'center'})
    .setOrigin(.5).setDepth(4);
}
export function placard(ctx:CourseContext,x:number,y:number,title:string,tip:string,color='#ffd49a'):void{
  const t=ctx.scene.add.text(x,y,title+'\n'+tip,{fontFamily:font,fontSize:'11px',fontStyle:'bold',color,
    backgroundColor:'#29333d',padding:{x:7,y:5},align:'left',lineSpacing:2});
  t.setOrigin(0,1).setDepth(1);
  const g=ctx.scene.add.graphics().setDepth(0);g.fillStyle(0x7f8076,1).fillRect(x+8,y,4,14);
}
export function gleam(ctx:CourseContext,x:number,y:number,color:number):void{
  for(let i=0;i<6;i++){
    const a=(i-2.5)*.49;
    const point=ctx.scene.add.rectangle(x,y,3+i%2,4,color).setDepth(5);
    ctx.scene.tweens.add({targets:point,x:x+Math.sin(a)*24,y:y-Math.cos(a)*30-6,alpha:0,duration:370+i*32,
      onComplete:()=>point.destroy()});
  }
}
export function fit(sprite:Sprite,key:string,width:number,height:number,hit=.84):void{
  sprite.setTexture(key).setDisplaySize(width,height);
  const b=sprite.body as Phaser.Physics.Arcade.Body;
  if(b)b.setSize(sprite.width*hit,sprite.height*.9,true);
}
export function spring(ctx:CourseContext,power:number):void{
  const b=ctx.player.body as Phaser.Physics.Arcade.Body;
  b.setVelocityY(-power); b.blocked.down=false;b.touching.down=false;
}
export function hintOnApproach(ctx:CourseContext,x:number,y:number,key:string,display:()=>void,seen:Set<string>,dx=115,dy=130):void{
  if(!seen.has(key)&&Math.abs(ctx.player.x-x)<dx&&Math.abs(ctx.player.y-y)<dy){seen.add(key);display();}
}

function microphone(ctx:CourseContext){
  return texture(ctx.scene,'floor-mic',36,58,g=>{
    line(g,'#abb0a9',[[17,53],[17,25],[24,17]],3);arc(g,'#c2b9a4',24,14,5,0,3,2);
    oval(g,'#333e4b',24,13,4,7);line(g,'#c8d0c2',[[22,9],[23,16]],1);
    rect(g,'#736353',3,51,29,5);rect(g,'#e1b471',3,50,29,2);rect(g,'#e8bd88',7,38,19,8);
    lettering(g,'ON',17,43,6,'#57495b','center');
  });
}
export function washington(ctx:CourseContext):CourseRuntime{
  const key=microphone(ctx);
  const microphones=[640,2580,4480,6460].map(x=>{
    ctx.scene.add.image(x,480,key).setOrigin(.5,1).setDepth(1); return {x,used:false};
  });
  placard(ctx,52,394,'THE SPEAKING CLOCK','Touch a mic to yield the floor.');
  return {update:()=>{
    for(const mic of microphones){
      if(mic.used||Math.abs(ctx.player.x-mic.x)>37||ctx.player.y<403)continue;
      mic.used=true;gleam(ctx,mic.x,437,0xf1c971);
      // Only witnesses in earshot stop, other hearings keep going.
      for(const item of ctx.enemies.getChildren()){
        const e=item as Sprite;
        if(!e.active||e.getData('isBoss')||Math.abs(e.x-mic.x)>400)continue;
        e.setData('frozen',true); e.setVelocityX(0); e.setTint(0xf6d58e);
        ctx.scene.time.delayedCall(3300,()=>{if(e.active){e.setData('frozen',false);e.clearTint();}});
      }
      ctx.banner('THE WITNESSES YIELD THE FLOOR', '#ffdb8f');
    }
  },advice:()=> 'Touch a brass microphone. Nearby witnesses have to yield the floor for three seconds.'};
}
export function brussels(ctx:CourseContext):CourseRuntime{
  const stamp=texture(ctx.scene,'stamp-booth',64,53,g=>{
    rect(g,'#386183',0,29,64,22);rect(g,'#dfbd7b',0,28,64,3);rect(g,'#acc3bf',5,33,24,13);
    lettering(g,'STAMP',17,40,6,'#426078','center');rect(g,'#314359',38,21,17,7);rect(g,'#b89568',40,18,13,4);
    rect(g,'#754e4e',43,14,8,6);oval(g,'#b97360',47,12,8,5);
    for(let i=0;i<6;i++){const a=i*Math.PI/3;rect(g,'#f5cb79',15+Math.cos(a)*6,13+Math.sin(a)*5,2,2);}
  });
  const gates=[1140,2940,4820,6690].map((x,i)=>{
    const desk=ctx.scene.add.image(x-235,484,stamp).setOrigin(.5,1).setDepth(1);
    label(ctx,x-235,410,['FORM A','FORM B','FORM C','FORM D'][i]);
    const pole=ctx.scene.add.rectangle(x+28,453,7,64,0x394858).setDepth(1);
    const rail=ctx.scene.add.rectangle(x-3,447,69,10,0xf1cc78).setDepth(1);
    const zone=ctx.scene.add.rectangle(x,458,22,52,0,0);
    ctx.scene.physics.add.existing(zone,true);ctx.scene.physics.add.collider(ctx.player,zone);
    return {x,desk,pole,rail,zone,stamped:false,prompted:false};
  });
  placard(ctx,58,395,'BRUSSELS AI OFFICE','Stamp a form at the blue counter.');
  return {update:()=>{
    for(const gate of gates){
      if(gate.stamped)continue;
      if(Math.abs(ctx.player.x-gate.desk.x)<48&&ctx.player.y>390){
        gate.stamped=true; (gate.zone.body as Phaser.Physics.Arcade.StaticBody).enable=false;
        ctx.scene.tweens.add({targets:gate.rail,angle:-76,x:gate.x+20,y:420,duration:300});
        gleam(ctx,gate.desk.x,443,0x9ee4bc);ctx.banner('RUBBER-STAMPED • THE BARRIER IS OPEN','#c0edca');
      }else if(!gate.prompted&&Math.abs(ctx.player.x-gate.x)<60&&ctx.player.y>410){
        gate.prompted=true;ctx.banner('THE BLUE STAMP COUNTER IS JUST TO THE LEFT','#ffdc88');
      }
    }
  },advice:()=> 'Drop to the blue stamp counter before a yellow barrier, or jump the queue on the upper ledges.'};
}
export function droneArcade(ctx:CourseContext):CourseRuntime{
  const lit=droneKey(ctx.scene,true),dim=droneKey(ctx.scene,false);
  const toys=Array.from({length:16},()=>ctx.scene.add.image(0,0,lit).setDisplaySize(36,29).setDepth(2).setVisible(false));
  const burstUntil=new Map<number,number>();let nextBump=0;
  placard(ctx,55,395,'WAR CLAUDE’S PARADE','Jump on a copper drone to bounce.');
  return {update:(time)=>{
    const middle=Math.max(0,Math.floor((ctx.player.x+120)/620));let used=0;
    for(let wave=Math.max(0,middle-1);wave<=middle+1;wave++){
      const origin=460+wave*620;
      for(let j=0;j<7&&used<toys.length;j++){
        const id=wave*7+j;
        const x=origin+j*42+Math.sin(time*.0016+wave)*63;
        if(Math.abs(ctx.player.x-x)>485||(burstUntil.get(id)??0)>time)continue;
        const dangerous=j%3!==0, y=310+(wave%2)*24+Math.sin(time*.0023+j*.68+wave)*37+(j%2)*22;
        const toy=toys[used++];toy.setTexture(dangerous?lit:dim).setDisplaySize(36,29).setPosition(x,y).setVisible(true);
        if(!dangerous||Math.abs(ctx.player.x-x)>26||Math.abs(ctx.player.y-y)>29)continue;
        const b=ctx.player.body as Phaser.Physics.Arcade.Body;
        if(b.velocity.y>=0&&ctx.player.y<y-4){burstUntil.set(id,time+10000);toy.setVisible(false);spring(ctx,325);gleam(ctx,x,y,0xffc176);}
        else if(time>nextBump){ctx.hurt(8);nextBump=time+1450;}
      }
    }
    for(let i=used;i<toys.length;i++)toys[i].setVisible(false);
  },advice:()=> 'The copper drones fly low in waves. Drop onto one from above for a springboard.'};
}

const roleNames:Record<string,string>={jensen:'Jensen Huang',dario:'Dario Amodei',trump:'Donald Trump',clerk:'AI Office clerk',founder:'One-GPU founder'};
export function reskinCivicMob(ctx:CourseContext,e:Sprite):string|undefined{
  const kind=e.getData('type') as string;
  if(ctx.level===13){
    const who:Portrait=kind==='critic'?'jensen':kind==='troll'?'dario':kind==='octopus'?'trump':'clerk';
    fit(e,portraitKey(ctx.scene,who),41,52);return roleNames[who];
  }
  if(ctx.level===14){
    const who:Portrait=kind==='paperFlood'||kind==='octopus'?'founder':'clerk';
    fit(e,portraitKey(ctx.scene,who),40,51);
    return who==='founder'?(Math.round(e.x)%2?'One-GPU SAS':'Tiny Inference BV'):'AI Office clerk';
  }
  if(ctx.level===20)fit(e,droneKey(ctx.scene,kind==='meanComment'||kind==='parrot'),47,38);
  return undefined;
}
