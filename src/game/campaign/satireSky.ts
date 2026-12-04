import type Phaser from 'phaser';

export type Ink = CanvasRenderingContext2D;
export type Points = [number, number][];

export function rect(g:Ink, color:string, x:number, y:number, w:number, h:number):void {
  g.fillStyle=color; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
}
export function oval(g:Ink, color:string, x:number, y:number, rx:number, ry:number):void {
  g.fillStyle=color; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,Math.PI*2); g.fill();
}
export function shape(g:Ink, color:string, points:Points):void {
  g.fillStyle=color; g.beginPath(); points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y)); g.closePath(); g.fill();
}
export function line(g:Ink,color:string,points:Points,width=1):void {
  g.strokeStyle=color; g.lineWidth=width; g.lineJoin='round'; g.lineCap='round'; g.beginPath();
  points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y)); g.stroke();
}
export function arc(g:Ink,color:string,x:number,y:number,r:number,a:number,b:number,width=1):void {
  g.strokeStyle=color; g.lineWidth=width; g.beginPath();g.arc(x,y,r,a,b);g.stroke();
}
export function lettering(g:Ink,str:string,x:number,y:number,size:number,color:string,align:CanvasTextAlign='left',face='monospace'):void {
  g.fillStyle=color; g.font='bold '+size+'px '+face; g.textBaseline='middle';g.textAlign=align;g.fillText(str,x,y);
}
export function texture(scene:Phaser.Scene,key:string,width:number,height:number,paint:(g:Ink)=>void):string {
  const name='campaign-'+key;
  if (!scene.textures.exists(name)) {
    const canvas=scene.textures.createCanvas(name,width,height);
    if (!canvas) return name;
    const g=canvas.getContext(); g.save(); paint(g); g.restore(); canvas.refresh();
  }
  return name;
}

function rng(seed:number):()=>number {
  let a=seed;
  return ()=>{ a=(Math.imul(a,1664525)+1013904223)>>>0; return a/4294967296; };
}

function smile(g:Ink,x:number,y:number,r:number,light:string,shade:string,expression:number):void {
  oval(g,shade,x,y+r*.12,r,r); oval(g,light,x,y,r,r*.96);
  if (expression%3===1) {
    arc(g,shade,x-r*.32,y-r*.12,r*.13,Math.PI,Math.PI*2,Math.max(1,r*.12));
    arc(g,shade,x+r*.32,y-r*.12,r*.13,Math.PI,Math.PI*2,Math.max(1,r*.12));
  } else {
    oval(g,shade,x-r*.31,y-r*.13,r*.09,r*.13); oval(g,shade,x+r*.31,y-r*.13,r*.09,r*.13);
  }
  arc(g,shade,x,y+r*.02,r*.42,.16,Math.PI-.16,Math.max(.8,r*.11));
  if(expression%2===1) { oval(g,shade,x-r*.72,y+r*.72,r*.32,r*.18); oval(g,shade,x+r*.72,y+r*.72,r*.32,r*.18); }
}

const mountainLine=(g:Ink, color:string, y:number, height:number, step:number, seed:number):void=>{
  const random=rng(seed);const pts:Points=[[-4,252],[-4,y]];
  for(let x=-4;x<528;x+=step)pts.push([x, y-random()*height]);
  pts.push([528,y],[528,252]);shape(g,color,pts);
};
function stripeSky(g:Ink,top:string,bottom:string):void {
  const gradient=g.createLinearGradient(0,0,0,250);gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);
  g.fillStyle=gradient;g.fillRect(0,0,512,250);
}

function hub(g:Ink,near:boolean):void {
  const random=rng(825);
  if(!near){
    stripeSky(g,'#342f59','#e19888');
    oval(g,'#f4bd82',397,72,34,34); oval(g,'#f4cd93',396,68,31,27);
    for(let i=0;i<30;i++){const x=random()*530,y=30+random()*125,r=4+random()*9;
      smile(g,x,y,r,y<80?'#bc8f9a':'#dba490','#946980',i);}
    mountainLine(g,'#9c7490',173,32,24,21);mountainLine(g,'#725882',189,46,23,82);
    return;
  }
  for(const [cx,cy,r] of [[104,137,51],[389,127,60]]){
    line(g,'#604755',[[cx-r*.55,228],[cx,cy-5],[cx+r*.55,228]],5);
    arc(g,'#7e5d6b',cx,cy,r,0,7,2);arc(g,'#e2a77c',cx,cy,r-2,0,7,1);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,dx=cx+Math.cos(a)*r,dy=cy+Math.sin(a)*r;
      line(g,'#8d6a73',[[cx,cy],[dx,dy]],1); smile(g,dx,dy+4,6,'#f3bd69','#8f5b59',i);}
    smile(g,cx,cy,10,'#e4ac6a','#764e62',2);
  }
  for(let x=-12,i=0;x<530;x+=36,i++){
    const h=13+random()*17;rect(g,'#6a4b61',x,226-h,28,h+17);
    shape(g,'#c47977',[[x-3,228-h],[x+13,217-h],[x+31,228-h]]);
    for(let j=0;j<4;j++)rect(g,j%2?'#e5ae83':'#aa6c76',x+j*7,227-h,7,4);
    rect(g,'#e5af7f',x+5,233-h,16,4);
  }
}
function presses(g:Ink,x:number,y:number,s:number):void{
  g.save();g.translate(x,y);g.scale(s,s);
  rect(g,'#465552',0,0,86,48);rect(g,'#80917b',-4,-3,95,5);
  for(let i=0;i<6;i++){rect(g,'#9eaa82',6+i*13,5,8,11);rect(g,'#647763',7+i*13,8,6,2);}
  for(let i=0;i<3;i++){rect(g,'#54605c',10+i*26,-34-i*4,7,35+i*4);rect(g,'#99a28a',8+i*26,-35-i*4,11,3);}
  g.restore();
}
function tide(g:Ink,near:boolean):void{
  if(!near){
    stripeSky(g,'#354751','#b5a779');
    oval(g,'#b8aa85',370,73,27,27); const random=rng(17);
    for(let i=0;i<70;i++){const x=random()*525,y=52+random()*89;rect(g,'rgba(197,186,151,.23)',x,y,10+random()*35,1+random()*3);}
    mountainLine(g,'#849381',172,29,20,75);for(let i=0;i<7;i++)presses(g,i*90-20,166+(i%3)*7,.72);
    return;
  }
  for(let i=0;i<5;i++) {
    const x=i*112-25, y=184+(i%2)*16;
    oval(g,'#424e49',x+30,y-7,24,19);rect(g,'#4c5850',x+6,y-7,49,46);
    arc(g,'#8d9579',x+30,y-7,24,Math.PI,2*Math.PI,2);
    for(let j=0;j<5;j++)rect(g,'#65725f',x+4,y+2+j*8,53,1);
    line(g,'#8c927c',[[x+38,250],[x+38,y-20],[x+33,y-26]],1);
    for(let j=0;j<9;j++)rect(g,'#90967d',x+35,y-16+j*6,6,1);
    line(g,'#3a4945',[[x+56,y+2],[x+88,y+2],[x+96,y+12],[x+96,247]],11);
    line(g,'#74816c',[[x+56,y],[x+88,y],[x+98,y+12]],2);
  }
  rect(g,'#49594d',0,232,512,25);for(let x=0;x<512;x+=16){rect(g,'#80866d',x,225,2,14);rect(g,'#6c7864',x,226,16,1);}
}
function chalk(g:Ink,near:boolean):void{
  if(!near){
    stripeSky(g,'#153237','#386052');const random=rng(339);
    for(let i=0;i<1700;i++){const x=random()*512,y=random()*250;rect(g,'rgba(182,210,171,.06)',x,y,1+random()*6,1);}
    for(let x=18;x<512;x+=125){line(g,'#47685f',[[x,45],[x,197]],1);line(g,'#47685f',[[x-12,159],[x+99,159]],1);
      for(let t=0;t<90;t+=8)rect(g,'#628273',x+t,157,1,4);}
    const pts:Points=[];for(let x=0;x<=512;x+=3)pts.push([x,133+Math.sin(x*.059)*23+Math.cos(x*.11)*9]);line(g,'#aaab84',pts,1);
    lettering(g,'ζ(s) = 0',35,67,15,'#9eb8a0','left','serif');lettering(g,'Re(s) = 1/2',178,96,12,'#93af98','left','serif');
    lettering(g,'Σ  1/nˢ',378,65,15,'#a8b5a2','left','serif');lettering(g,'2, 3, 5, 7, 11, 13, …',294,178,8,'#8ca894');
    return;
  }
  for(let x=0;x<512;x+=126){
    rect(g,'#283e3b',x,204,122,34);rect(g,'#a39776',x+2,203,121,2);
    for(let i=0;i<16;i++){const h=8+(i*7%18);rect(g,['#6c7661','#9b8e73','#567569','#7d6f67'][i%4],x+4+i*7,235-h,5,h);}
    rect(g,'#37463e',x,236,122,5);
  }
}
function circuit(g:Ink,near:boolean):void{
  const random=rng(15);
  if(!near){
    stripeSky(g,'#151a33','#545074');
    for(let i=0;i<35;i++){const x=random()*512,y=38+random()*162,w=12+random()*48;
      line(g,'#465166',[[x,y],[x+w,y],[x+w+10,y-10],[x+w+32,y-10]],1);
      rect(g,'#7a9089',x-1,y-1,3,3);}
  } else {
    for(let i=0;i<7;i++){
      const x=i*83-8,y=138+(i%3)*15,w=68,h=44;
      rect(g,'#25383e',x,y,w,h);rect(g,'#5b6973',x,y,w,2);rect(g,'#89959b',x+2,y+3,w-4,5);
      for(let j=0;j<5;j++){rect(g,j===i%5?'#89c9a0':'#5e8284',x+6+(j%3)*4,y+13+j*5,8+(i*11+j*8)%32,1);}
      line(g,'#465d61',[[x+34,y+h],[x+34,y+h+9],[x+67,y+h+9],[x+67,249]],3);
    }
    rect(g,'#26383e',0,236,512,14);
  }
}
function foundry(g:Ink,near:boolean):void{
  if(!near){
    stripeSky(g,'#202843','#c27873');oval(g,'#d8a388',384,73,26,26);
    for(let j=0;j<6;j++)rect(g,'#ae8085',353,71+j*4,64,1+j*.23);
    const random=rng(2049);for(let i=0;i<100;i++)rect(g,'#a1a6b5',random()*512,random()*89,1,1);
    for(let x=-9,i=0;x<525;x+=22,i++){const h=14+random()*76,y=185-h;rect(g,'#655e74',x,y,17+(i%7),h);
      for(let dy=5;dy<h-5;dy+=7)for(let dx=3;dx<15;dx+=6)if(random()>.4)rect(g,'#bc9491',x+dx,y+dy,2,2);}
  } else {
    for(let x=-4,i=0;x<529;x+=86,i++){const y=156+(i%3)*9;
      shape(g,'#414a5c',[[x,250],[x,y+9],[x+10,y],[x+26,y+9],[x+30,y+5],[x+52,y+26],[x+65,y+23],[x+82,y+40],[x+86,250]]);
      for(let j=0;j<9;j++){const dy=Math.floor(j/3)*11;rect(g,'#887e82',x+7+j%3*13,y+22+dy,5,6);}
      line(g,'#56606f',[[x+52,y+13],[x+64,y-1],[x+71,y+5],[x+79,y-19]],2);
    }
    for(let x=0;x<512;x+=16){line(g,'#3a4351',[[x,248],[x+20,211],[x+37,248]],1);}
    rect(g,'#414858',0,227,512,4);
  }
}
function horizon(g:Ink,near:boolean):void{
  const random=rng(121);
  if(!near){
    stripeSky(g,'#19162e','#564872');
    for(let i=0;i<170;i++){const x=random()*512,y=random()*222;rect(g,i%9?'#ac96bb':'#f3d2c7',x,y,i%9?1:2,1);}
    oval(g,'#655783',368,91,46,46);oval(g,'#a989a1',368,91,31,31);oval(g,'#241f38',368,91,27,27);
    g.save();g.translate(368,91);g.rotate(-.23);g.scale(1,.26);
    for(let r=34;r<80;r+=3)arc(g,r%2?'#daaeaa':'#82698b',0,0,r,0,Math.PI*2,1.3);g.restore();
  }else{
    for(let i=0;i<14;i++){const x=36*i+7,y=145+random()*53,h=12+random()*49;
      shape(g,'#5f506e',[[x-11,y+h],[x+4,y-h],[x+12,y-4],[x+9,y+h]]);
      shape(g,'#8e7895',[[x-10,y+h],[x+4,y-h],[x+1,y+12]]);
      line(g,'#aa93a6',[[x-10,y+h+3],[x+4,y+h+6],[x+15,y+h]],1);}
  }
}
function civic(g:Ink,level:number,near:boolean):void{
  if(level===13){
    if(!near){
      stripeSky(g,'#343950','#cf926f');oval(g,'#d3a47f',407,81,22,22);
      mountainLine(g,'#897b7f',172,12,18,13);
      shape(g,'#baa899',[[394,172],[398,88],[400,82],[402,88],[407,172]]);
    } else {
      for(const [cx,y,s] of [[138,191,1.2],[426,207,.62]]){
        g.save();g.translate(cx,y);g.scale(s,s);
        rect(g,'#776c74',-83,-14,166,52);rect(g,'#c7b5a5',-81,-16,162,4);
        for(let i=-75;i<83;i+=9){rect(g,'#a99a96',i,-10,4,33);rect(g,'#645f6a',i+4,-6,2,20);}
        rect(g,'#ac9b96',-20,-32,40,20);oval(g,'#b5a9a3',0,-33,20,24);rect(g,'#9b8e8e',-20,-33,40,4);
        for(let j=-12;j<=12;j+=4)line(g,'#877e83',[[j/4,-55],[j,-42],[j*1.24,-35]],.8);
        rect(g,'#b8a89f',-3,-60,6,6);rect(g,'#766d75',-1,-68,2,8);
        shape(g,'#c1b0a1',[[-31,-16],[0,-31],[31,-16]]);g.restore();
      }
      rect(g,'#6a6b66',0,227,512,23);for(let i=0;i<23;i++)oval(g,'#766d68',i*24,224,17,5);
    }
  }else if(level===14) {
    if(!near){
      stripeSky(g,'#293950','#b8a09a');oval(g,'#cfc7a2',102,73,25,25);
      const edges:Points=[[0,181],[0,155],[42,144],[80,156],[112,111],[135,150],[171,134],[216,149],[258,130],[302,151],[376,117],[420,152],[477,127],[518,150],[518,181]];
      shape(g,'#747b89',edges);
    }else{
      for(let i=0;i<9;i++){const x=i*65-10,y=155+(i%3)*9;
        const colors=['#8d7d7d','#a18b80','#7c7c87'];rect(g,colors[i%3],x,y,60,83);
        shape(g,'#686a79',[[x-2,y],[x+28,y-22-i%2*9],[x+61,y]]);
        for(let j=0;j<9;j++){rect(g,'#586978',x+8+j%3*17,y+8+Math.floor(j/3)*17,8,12);rect(g,'#c0ab91',x+8+j%3*17,y+9+Math.floor(j/3)*17,2,10);}
        rect(g,'#8e8583',x-2,y+1,64,3);
      }
      for(let x=27;x<520;x+=115){rect(g,'#676b72',x,199,2,47);rect(g,'#374c76',x+2,199,22,13);for(let i=0;i<12;i++){const a=i*Math.PI/6;rect(g,'#e1bd72',x+13+Math.cos(a)*5,205+Math.sin(a)*4,1,1);}}
    }
  }else{
    if(!near){
      stripeSky(g,'#202735','#836c68');oval(g,'#9e8380',351,79,25,25);
      mountainLine(g,'#646976',188,42,15,20);mountainLine(g,'#555766',208,40,21,300);
      for(let i=0;i<6;i++)for(let j=0;j<7;j++){
        const x=105*i+8*j-26, y=77+(i%3)*25+Math.abs(3-j)*4;
        line(g,'#9c9992',[[x-3,y],[x,y+1],[x+3,y]],1);
      }
    }else{
      for(let i=0;i<6;i++){const x=i*96-18,y=197+(i%2)*10;
        oval(g,'#555b65',x+22,y,25,17);rect(g,'#52545d',x-3,y,50,38);rect(g,'#a5907f',x+4,y+4,36,2);
        line(g,'#6c7377',[[x+54,y+37],[x+71,y-43],[x+87,y+37],[x+62,y+5],[x+82,y+5],[x+66,y-18],[x+76,y-18]],2);
        line(g,'#a4a09a',[[x+71,y-43],[x+71,y-56]],1);oval(g,'#db8b75',x+71,y-57,1.5,1.5);}
    }
  }
}

function paintSky(g:Ink,level:number,near:boolean):void {
  switch(level){case 28:hub(g,near);break;case 29:tide(g,near);break;case 30:chalk(g,near);break;
    case 31:circuit(g,near);break;case 32:foundry(g,near);break;case 33:horizon(g,near);break;
    default:civic(g,level,near);}
}
export function makeSatireSky(scene:Phaser.Scene,level:number):()=>void{
  // Move the previous static backdrops behind the richer skyline on the three returning stages.
  if(level<22)for(const child of scene.children.list){
    const bg=child as Phaser.GameObjects.Image;
    if(bg.depth===0 && bg.scrollFactorX<1 && bg.scrollFactorX>0 && !bg.body)bg.setDepth(-10);
  }
  const painted=[false,true].map(near=>{
    const key=texture(scene,'sky-'+level+(near?'-near':'-far'),512,250,g=>paintSky(g,level,near));
    const layer=scene.add.tileSprite(0,0,800,500,key).setOrigin(0).setScrollFactor(0).setDepth(near?-7:-8);
    layer.setTileScale(2,2);return layer;
  });
  return ()=>{const scroll=scene.cameras.main.scrollX;
    painted[0].tilePositionX=scroll*.09; painted[1].tilePositionX=scroll*.24;};
}
