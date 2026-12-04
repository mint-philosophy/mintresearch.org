import type Phaser from 'phaser';
import type { CourseContext, CourseRuntime } from './course';
import { gleam, hintOnApproach, label, placard, spring } from './satireCivic';
import { arc, lettering, line, oval, rect, shape, texture } from './satireSky';
import { faceKey, portraitKey, stageTile, type Portrait } from './satireSprites';

export function hugPark(ctx:CourseContext):CourseRuntime{
  const key=faceKey(ctx.scene);
  const spots=[[356,393],[1070,365],[1720,332],[2005,475],[2792,360],[3450,322],[3700,397],[4490,330]];
  const pads=spots.map(([x,y])=>({x,y,art:ctx.scene.add.image(x,y+3,key).setOrigin(.5,.74).setDepth(1),ready:0}));
  placard(ctx,58,387,'HUGGING FACE • MODEL FAIR','Land on open hands for a big hug.');
  return {update:(time)=>{
    const body=ctx.player.body as Phaser.Physics.Arcade.Body;
    for(const pad of pads){
      if(time<pad.ready||Math.abs(ctx.player.x-pad.x)>32||body.velocity.y<0||body.bottom<pad.y-8||body.bottom>pad.y+15)continue;
      pad.ready=time+780;spring(ctx,465);gleam(ctx,pad.x,pad.y-5,0xffce69);
      pad.art.setScale(1.18,.62);ctx.scene.tweens.add({targets:pad.art,scaleX:1,scaleY:1,duration:340,ease:'Back.Out'});
    }
  },advice:()=> 'Land on a golden pair of hands and they will toss you up to the gold papers.'};
}

const titles=[
  ['Towards a Holistic','Taxonomy of Taxonomies'], ['Unpacking the Tapestry','of Multi-Agent Bread'],
  ['Attention Is All','Your Toaster Needs'], ['Delving Deeper into','Deep Delving'],
  ['Emergent Synergies','in Citation Pudding'], ['A Comprehensive Survey','of This Survey'],
];
export function risingSlop(ctx:CourseContext):CourseRuntime{
  const gfx=ctx.scene.add.graphics().setScrollFactor(0).setDepth(2);
  const sheets=titles.map(([a,b],i)=>{
    const key=texture(ctx.scene,'flotsam-'+i,136,32,g=>{
      shape(g,'#675e49',[[0,3],[123,0],[135,7],[135,29],[3,32]]);
      shape(g,'#e1d7ae',[[1,3],[123,1],[134,8],[133,27],[2,30]]);
      shape(g,'#b6a887',[[123,1],[134,8],[122,9]]);
      rect(g,'#8b9274',6,6,3,16);lettering(g,a,12,11,7,'#435454');lettering(g,b,12,21,7,'#435454');
    });
    return ctx.scene.add.image(0,0,key).setScrollFactor(0).setDepth(3).setAlpha(.93);
  });
  placard(ctx,55,389,'MANUSCRIPT HIGH TIDE','Climb the catwalks above the outfall.');
  let elapsed=0,lastBump=0,announced=false,water=506;
  return {update:(time,dt)=>{
    elapsed+=Math.min(90,dt)/1000;
    const x=ctx.player.x,scroll=ctx.scene.cameras.main.scrollX;
    const rise=Math.min(1,Math.max(0,x/(ctx.config.width-990)));
    const drain=Math.min(1,Math.max(0,(x-(ctx.config.width-890))/340));
    const target=(501-160*rise-Math.min(60,elapsed*1.6))*(1-drain)+473*drain;
    water+=(target-water)*(1-Math.exp(-dt/420));
    const swell=(sx:number)=>water+Math.sin((sx+scroll)*.023+time*.0021)*3.1+Math.sin(sx*.059-time*.0029)*1.1;
    gfx.clear();gfx.fillStyle(0x4e5741,.97);gfx.beginPath();gfx.moveTo(-2,503);
    for(let sx=-4;sx<=804;sx+=8)gfx.lineTo(sx,swell(sx));
    gfx.lineTo(804,503);gfx.closePath();gfx.fillPath();
    for(let k=0;k<3;k++){
      gfx.lineStyle(k?2:3,[0xb9ad65,0x89995a,0x687a51][k],.94);
      gfx.beginPath();
      for(let sx=-4;sx<=805;sx+=6){const y=swell(sx)+k*4; if(sx===-4)gfx.moveTo(sx,y);else gfx.lineTo(sx,y);}
      gfx.strokePath();
    }
    for(let j=0;j<33;j++){
      const px=((j*83+time*.025-scroll*.7)%850+850)%850-15;
      const py=swell(px)+11+(j*17)%64;
      gfx.fillStyle(j%2?0x788357:0x374e43,.8).fillEllipse(px,py,9+j%10,2+j%4);
    }
    sheets.forEach((sheet,i)=>{
      const px=((i*198+time*.017-scroll*.85)%1188+1188)%1188-120;
      sheet.setPosition(px,swell(px)+(i%2?24:4)+Math.sin(time*.001+i)*3).setAngle(Math.sin(time*.001+i*2)*5);
    });
    if(!announced&&drain>.35){announced=true;ctx.banner('SLUICE OPEN • THE MILL IS EXPOSED','#ffde93');}
    const body=ctx.player.body as Phaser.Physics.Arcade.Body;
    if(body.allowGravity&&body.bottom>water+12&&time>lastBump&&drain<.96){
      lastBump=time+1300;ctx.hurt(11);spring(ctx,359);gleam(ctx,x,water,0xb8b76e);
    }
  },advice:()=> 'Look for the next riveted catwalk above the foam. The sluice drains the last pool before the mill.'};
}

const desks:{
  x:number;who:Portrait;name:string;question:string;choices:[string,string];correct:number;tip:string;
}[]=[
  {x:585,who:'tao',name:'Terence Tao',question:'Where is the critical line?',choices:['Re(s) = 1','Re(s) = ½'],correct:1,tip:'The nontrivial zeros are conjectured to sit on Re(s) = ½.'},
  {x:2110,who:'maryna',name:'Maryna Viazovska',question:'Which dimension fits E₈?',choices:['8','80'],correct:0,tip:'The E₈ packing is eight-dimensional.'},
  {x:3790,who:'gowers',name:'Timothy Gowers',question:'3, 7, 11 … which comes next?',choices:['13','15'],correct:1,tip:'Add four each time. The next term is fifteen.'},
];
export function proofHall(ctx:CourseContext):CourseRuntime{
  const seen=new Set<string>();
  const trials=desks.map(d=>{
    const author=ctx.scene.add.image(d.x,481,portraitKey(ctx.scene,d.who)).setOrigin(.5,1).setDisplaySize(46,60).setDepth(1);
    const name=label(ctx,d.x,412,d.name,'#f5e5bf',10);
    placard(ctx,d.x+37,438,d.question,'Jump into your answer.','#e9e5cc');
    const choices=d.choices.map((choice,i)=>ctx.scene.add.text(d.x+84+i*113,317,choice,{fontFamily:'monospace',fontStyle:'bold',fontSize:'14px',
      color:'#f3e1b5',backgroundColor:'#294840',padding:{x:7,y:5},stroke:'#364e47',strokeThickness:1}).setOrigin(.5).setDepth(2));
    return {...d,author,name,buttons:choices,done:false,retry:0};
  });
  placard(ctx,49,388,'THE PROOF CHECKERS','Find and check the loose lemmas.');
  let endorsed=0,applied=false;
  return {update:(time)=>{
    for(const trial of trials){
      trial.author.setX(trial.x+Math.sin(time*.0008+trial.x)*18);
      trial.name.setX(trial.author.x);
      for(let i=0;i<2&&!trial.done;i++){
        const chip=trial.buttons[i];
        if(time<trial.retry||Math.abs(ctx.player.x-chip.x)>37||Math.abs(ctx.player.y-chip.y)>26)continue;
        trial.retry=time+950;
        if(i===trial.correct){
          trial.done=true;endorsed++;chip.setText('✓ CHECKED').setColor('#b9f1be');trial.buttons[1-i].setAlpha(.35);
          ctx.banner(trial.tip,'#d4edb9');gleam(ctx,chip.x,chip.y,0xccebaa);spring(ctx,340);
        } else {ctx.banner(trial.tip,'#ffd09d');chip.setAlpha(.58);}
      }
    }
    if(!applied&&endorsed&&ctx.boss.active&&Math.abs(ctx.player.x-ctx.boss.x)<240){
      applied=true;ctx.damageEnemy(ctx.boss,endorsed*2);
      ctx.banner(endedPages(endorsed)+' PAGES CROSS-CHECKED','#d4edb9');
    }
    hintOnApproach(ctx,ctx.config.width-600,415,'proof',()=>ctx.banner('THE APPENDIX HAS ITS OWN APPENDIX','#f2d69b'),seen,95);
  },advice:()=> 'Jump into an answer at a mathematician’s desk. Every checked lemma takes a chunk out of the proof.'};
}
function endedPages(checked:number):string{return (checked*12500).toLocaleString('en-US');}

export function editLoop(ctx:CourseContext):CourseRuntime{
  const key=stageTile(ctx.scene,31);
  const specs=[
    {x:1040,y:336,to:'bridge',line:'+ bridge = solid',note:'v1.1 • THE GREEN OUTLINE NOW HOLDS WEIGHT'},
    {x:2390,y:288,to:'lift',line:'+ platform.lift()',note:'v1.2 • THE BRIDGE HAS LEARNED TO LIFT'},
    {x:3525,y:286,to:'spring',line:'+ jump.echo()',note:'v2.0 • THE BRIDGE CAN RETURN YOUR JUMP'},
  ];
  const editors=specs.map(edit=>{
    const monitor=label(ctx,edit.x+80,edit.y-94,'AWAITING PATCH','#a3c7be',11);
    const ghost=ctx.scene.add.graphics().setDepth(-1);ghost.lineStyle(2,0x8ad4ab,.7);
    for(let i=0;i<3;i++){const x=edit.x+85+i*62,y=edit.y-12-i*14;
      for(let k=0;k<4;k++)ghost.lineBetween(x-26+k*15,y,x-18+k*15,y);}
    return {...edit,monitor,ghost,patched:false};
  });
  placard(ctx,50,387,'SELF-EDITING BUILD 1.0','Cross each blinking patch to compile it.');
  const springs:Phaser.Physics.Arcade.Sprite[]=[];let boostAt=0;
  return {update:(time)=>{
    for(const edit of editors){
      if(edit.patched||ctx.player.x<edit.x)continue;
      edit.patched=true;edit.ghost.destroy();edit.monitor.setText(edit.line).setColor('#b1efb9');
      for(let i=0;i<3;i++){
        const x=edit.x+85+i*62,y=edit.y-12-i*14;
        const p=ctx.platforms.create(x,y,key) as Phaser.Physics.Arcade.Sprite;
        const b=p.body as Phaser.Physics.Arcade.StaticBody;b.checkCollision.down=false;
        b.checkCollision.left=false;b.checkCollision.right=false;p.setTint(0xb4ffd3);p.refreshBody();
        gleam(ctx,x,y,0x9ce6b5);
        if(edit.to==='lift')ctx.scene.tweens.add({targets:p,y:y-55,duration:1600+i*100,yoyo:true,repeat:-1,ease:'Sine.easeInOut',onUpdate:()=>p.refreshBody()});
        if(edit.to==='spring')springs.push(p);
      }
      ctx.banner(edit.note,'#bbf7c6');
    }
    const b=ctx.player.body as Phaser.Physics.Arcade.Body;
    if(time>boostAt&&b.velocity.y>=0&&springs.some(p=>Math.abs(p.x-ctx.player.x)<30&&Math.abs(b.bottom-(p.y-8))<12)){
      boostAt=time+700;spring(ctx,454);gleam(ctx,ctx.player.x,b.bottom,0xb5f5cf);
    }
  },advice:()=> 'Cross the blinking code. First it compiles a solid bridge, then a lift, then a bridge that returns your jump.'};
}

export function timeFoundry(ctx:CourseContext):CourseRuntime{
  const portal=texture(ctx.scene,'time-gate',72,110,g=>{
    for(const x of [7,65]){rect(g,'#384858',x-5,30,9,73);rect(g,'#91a2a7',x-5,33,3,60);rect(g,'#e8b288',x-7,99,13,7);}
    arc(g,'#525a6b',36,36,29,Math.PI,2*Math.PI,9);arc(g,'#a5afad',36,36,29,Math.PI,2*Math.PI,2);
    for(let i=0;i<=6;i++){const a=Math.PI+i*Math.PI/6;oval(g,'#ffbaa0',36+29*Math.cos(a),36+29*Math.sin(a),2,2);}
  });
  const gates=[780,1990,3260,4460].map((x,i)=>{
    ctx.scene.add.image(x,482,portal).setOrigin(.5,1).setDepth(1);label(ctx,x,366,i%2?'1984':'2029','#ffd0aa',12);
    return {x,entered:false};
  });
  const presses=[1035,1520,2320,2850,3615,4080,4680].map((x,i)=>{
    const box=ctx.scene.add.rectangle(x,345,66,18,0x52606c).setStrokeStyle(2,0xa3a7a5).setDepth(1);
    const piston=ctx.scene.add.rectangle(x,336,8,80,0x7e8792).setOrigin(.5,1).setDepth(0);
    const stripe=ctx.scene.add.rectangle(x,356,58,4,0xff9473).setDepth(2);
    const bulb=ctx.scene.add.circle(x-43,462,4,0xf7b898).setDepth(1);
    return {x,box,piston,stripe,bulb,offset:i*497};
  });
  placard(ctx,52,393,'TIME DISPLACEMENT WORKS','Red lamp? Wait for the press to lift.');
  let era=0,bump=0;const wash=ctx.scene.add.rectangle(0,0,800,500,0x476eaa,0).setOrigin(0).setScrollFactor(0).setDepth(-6);
  return {update:(time)=>{
    for(const gate of gates){
      if(gate.entered||ctx.player.x<gate.x)continue;
      gate.entered=true;era=1-era;
      wash.setFillStyle(era?0x5e86c5:0xf0ac83,era?.21:.1);
      ctx.banner(era?'2029 • THE PRESSES HAVE SPED UP':'1984 • THE FACTORY CLOCK SLOWS','#ffd2b4');
    }
    for(const press of presses){
      if(Math.abs(ctx.player.x-press.x)>550)continue;
      const t=((time+press.offset)%(era?2350:3200))/(era?2350:3200);
      const drop=t<.45?0:t<.6?(t-.45)/.15:t<.73?1:Math.max(0,1-(t-.73)/.24);
      const y=338+drop*118;press.box.y=y;press.piston.y=y-8;press.stripe.y=y+8;
      press.bulb.setFillStyle(t>.22&&t<.73?0xff715d:0x9ae1c2);
      if(drop>.5&&Math.abs(ctx.player.x-press.x)<43&&Math.abs(ctx.player.y-y)<26&&time>bump){ctx.hurt(15);bump=time+1500;}
    }
  },advice:()=> 'Watch each warning lamp. The presses run faster on the blue side of a time gate.'};
}
