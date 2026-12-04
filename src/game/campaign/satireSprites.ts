import type Phaser from 'phaser';
import { arc, lettering, line, oval, rect, shape, texture, type Ink } from './satireSky';

export type Portrait = 'jensen'|'dario'|'trump'|'clerk'|'founder'|'tao'|'maryna'|'gowers';

function portrait(g:Ink,who:Portrait):void {
  const dark='#252732';
  const skin=who==='trump'?'#e9a36f':who==='jensen'||who==='tao'?'#deb68e':'#e5bc9d';
  const shadow=who==='trump'?'#cb795c':'#bc8b77';
  const hair:Record<Portrait,string>={jensen:'#a7a7ac',dario:'#594e4d',trump:'#eac176',clerk:'#796969',founder:'#723f37',tao:'#3c3740',maryna:'#846349',gowers:'#beb0a0'};
  const coats:Record<Portrait,string>={jensen:'#323741',dario:'#6b6277',trump:'#273e61',clerk:'#3d5685',founder:'#537c76',tao:'#536274',maryna:'#3c7775',gowers:'#77687d'};
  const jacket=coats[who];
  g.save();g.translate(2,1);
  // Distinct poses and wardrobe silhouettes.
  if(who==='maryna')shape(g,hair[who],[[13,17],[18,8],[36,7],[44,19],[46,40],[12,43]]);
  rect(g,dark,15,57,11,11);rect(g,dark,32,57,10,11);
  rect(g,'#4c4c58',13,65,13,4);rect(g,'#4c4c58',32,65,14,4);
  shape(g,dark,[[15,37],[24,33],[37,34],[44,40],[49,54],[41,60],[15,59],[7,52]]);
  shape(g,jacket,[[17,37],[23,34],[36,35],[41,38],[44,47],[36,52],[40,58],[16,58],[18,47],[12,52],[8,49]]);
  shape(g,who==='jensen'?'#22272f':'#dfd8c7',[[23,36],[34,36],[31,50],[26,48]]);
  if(who==='jensen'){line(g,'#9da6a6',[[19,39],[25,44],[20,46],[28,53]],1);line(g,'#a6adc0',[[37,39],[31,44],[35,46],[27,56]],1);}
  if(who==='trump'||who==='clerk'){shape(g,who==='trump'?'#d04642':'#e0b66d',[[27,38],[31,38],[31,50],[28,53],[26,49]]);}
  rect(g,shadow,24,30,10,7);
  oval(g,shadow,13,23,4,5);oval(g,shadow,43,23,4,5);
  shape(g,shadow,[[14,15],[22,8],[36,9],[43,16],[42,28],[36,34],[24,35],[16,29]]);
  shape(g,skin,[[16,15],[22,9],[35,10],[41,16],[40,26],[35,31],[25,33],[17,27]]);
  if(who==='jensen'){
    shape(g,hair[who],[[13,22],[12,15],[16,10],[14,8],[22,9],[24,5],[33,8],[36,6],[42,11],[43,18],[39,17],[36,13],[29,14],[24,12],[19,17],[16,16],[16,23]]);
    rect(g,dark,16,19,10,6);rect(g,dark,30,19,10,6);rect(g,'#9ba5a8',18,20,6,3);rect(g,'#9ba5a8',32,20,6,3);rect(g,dark,26,20,4,2);
    line(g,'#995f50',[[24,28],[29,30],[35,27]],1);
  }else if(who==='dario'){
    for(const [x,y,r] of [[15,18,5],[16,13,6],[21,10,6],[26,9,6],[31,9,5],[36,9,5],[40,13,5],[42,17,4]]){oval(g,hair[who],x,y,r,r*.9);arc(g,'#73655c',x,y,r*.65,3.4,5.1,.8);}
    rect(g,dark,20,20,3,2);rect(g,dark,32,20,3,2);line(g,'#945e54',[[25,28],[32,28]],1);
  }else if(who==='trump'){
    shape(g,hair[who],[[12,19],[12,13],[17,9],[14,8],[24,7],[37,6],[44,10],[45,15],[40,12],[34,14],[23,13],[17,15],[16,20]]);
    line(g,'#fff0ab',[[16,12],[26,10],[39,9]],1);
    line(g,'#967357',[[18,19],[25,20]],2);line(g,'#967357',[[31,20],[38,18]],2);
    rect(g,'#454b52',21,21,3,1);rect(g,'#454b52',33,21,3,1);oval(g,'#aa6354',30,28,3,1.4);
  }else{
    if(who==='tao')shape(g,hair[who],[[12,20],[13,13],[19,9],[22,6],[27,8],[32,6],[36,9],[41,10],[42,16],[37,14],[31,15],[25,12],[20,16],[16,15],[16,20]]);
    else if(who==='maryna')shape(g,hair[who],[[13,24],[13,15],[19,8],[34,7],[42,14],[43,26],[38,19],[36,13],[27,11],[22,16],[17,18],[16,26]]);
    else if(who==='gowers'){shape(g,hair[who],[[13,23],[12,16],[17,11],[21,11],[17,17],[16,24]]);shape(g,hair[who],[[35,10],[41,12],[43,17],[42,24],[39,21],[38,15]]);}
    else shape(g,hair[who],[[12,20],[12,14],[20,8],[30,6],[38,9],[44,13],[42,21],[38,18],[36,13],[28,14],[23,13],[18,17],[16,21]]);
    if(who==='clerk'||who==='tao'){g.strokeStyle='#454550';g.lineWidth=1;g.strokeRect(17,19,9,5);g.strokeRect(30,19,9,5);rect(g,'#454550',26,20,4,1);}
    rect(g,dark,20,21,2,2);rect(g,dark,32,21,2,2);line(g,'#9e6f60',[[25,28],[29,29],[33,27]],1);
  }
  if(who==='jensen'){
    shape(g,'#4d7958',[[31,45],[43,42],[45,50],[34,53]]);rect(g,'#8bc87b',35,45,5,4);oval(g,skin,32,51,3,2);
  }else if(who==='dario'){rect(g,'#dbbfa0',33,43,10,10);lettering(g,'A',38,49,7,'#8e6451','center');
  }else if(who==='clerk'){rect(g,'#b29a7e',30,45,17,10);rect(g,'#eac361',34,42,9,4);}
  else if(who==='founder'){rect(g,'#344b5b',29,43,19,10);rect(g,'#95ccb5',32,45,13,5);}
  else if(who==='tao'||who==='maryna'||who==='gowers'){rect(g,'#465c58',30,42,17,13);lettering(g,who==='tao'?'Σ':who==='maryna'?'○':'△',39,48,10,'#d0d79a','center');}
  g.restore();
}
export const portraitKey=(s:Phaser.Scene,who:Portrait)=>texture(s,'portrait-'+who,56,72,g=>portrait(g,who));

function trumpHead(g:Ink){
  oval(g,'#332f40',65,71,51,49); oval(g,'#bb7356',19,67,8,13);oval(g,'#c98260',111,67,7,13);
  shape(g,'#bc795d',[[19,43],[30,24],[56,17],[91,21],[106,33],[112,52],[109,79],[98,94],[93,105],[77,116],[57,118],[33,104],[22,87]]);
  shape(g,'#e5a474',[[22,44],[37,29],[59,23],[90,27],[104,40],[107,62],[101,81],[91,94],[86,103],[72,111],[57,110],[38,98],[28,82]]);
  oval(g,'#eeb88a',40,64,15,8);oval(g,'#edb68c',88,62,15,9);
  shape(g,'#a7775e',[[26,56],[39,53],[56,59],[56,62],[38,58],[28,59]]);
  shape(g,'#99745e',[[77,58],[93,50],[102,52],[102,55],[91,55],[78,63]]);
  rect(g,'#f7debd',33,63,15,2);rect(g,'#4b5962',39,62,5,4);rect(g,'#f7debd',82,61,14,2);rect(g,'#4b5962',87,60,5,4);
  line(g,'#c08c6b',[[31,69],[42,72],[51,69]],1.5);line(g,'#bf896b',[[77,68],[89,71],[99,65]],1.5);
  shape(g,'#cc8666',[[63,59],[70,71],[75,77],[69,80],[58,78],[58,75],[63,74]]);
  oval(g,'#d08469',65,91,13,5);oval(g,'#854f4c',67,91,8,2.7);line(g,'#e99f84',[[59,94],[66,96],[73,93]],1.5);
  line(g,'#c58969',[[35,79],[41,86],[48,89]],2);line(g,'#bc8165',[[92,77],[87,84],[83,87]],2);
  line(g,'#f1bc8e',[[47,99],[62,105],[76,104]],2);
  shape(g,'#d0a362',[[12,58],[14,43],[21,33],[14,34],[21,23],[34,18],[29,16],[44,10],[65,9],[87,8],[98,13],[105,13],[113,24],[116,34],[111,46],[105,52],[100,40],[92,33],[71,38],[56,37],[34,43],[25,43],[20,56]]);
  shape(g,'#f1ce86',[[16,42],[26,30],[24,30],[35,22],[51,18],[44,17],[60,13],[86,12],[100,17],[108,26],[86,25],[72,29],[56,33],[34,36],[24,41]]);
  for(let i=0;i<4;i++)line(g,i%2?'#ffe6a4':'#b68a52',[[22+i*3,36-i*3],[45+i*3,26-i*2],[69+i*2,22-i*2],[91+i,19+i]],1);
  rect(g,'#283d55',31,112,65,7);shape(g,'#475c6b',[[27,120],[99,120],[90,113],[34,111]]);rect(g,'#32516c',24,118,80,8);
  for(let x=29;x<100;x+=7)rect(g,'#d7af70',x,120,3,2);
}
export function drone(g:Ink,red=false):void{
  const body=red?'#a86057':'#548187',trim=red?'#ffc784':'#a9e2cf',eye=red?'#ffb376':'#82ece7';
  line(g,'#303d50',[[14,26],[6,14],[4,14]],4);line(g,'#303d50',[[37,26],[46,14],[49,14]],4);
  for(const x of [8,44]){oval(g,'#374254',x,14,8,5);oval(g,trim,x,12,8,2);rect(g,'#273b47',x-2,11,4,4);}
  shape(g,'#293744',[[10,24],[18,19],[33,19],[41,23],[39,31],[31,35],[20,34],[13,30]]);
  shape(g,body,[[13,24],[19,21],[32,21],[38,24],[36,29],[17,29]]);
  oval(g,'#293a48',26,27,7,5);oval(g,eye,26,26,4,3);rect(g,'#faedbd',25,24,2,2);
  line(g,'#72898a',[[18,32],[16,36],[12,36]],2);line(g,'#72898a',[[34,32],[37,36],[41,36]],2);
  rect(g,'#f2d395',24,16,4,3);
}
function skull(g:Ink):void{
  const edge='#273647',shade='#566576',mid='#91a3ac',light='#d6d9ce';
  shape(g,edge,[[29,113],[41,103],[44,88],[34,78],[31,66],[24,59],[24,39],[39,21],[51,14],[78,13],[93,19],[106,35],[108,53],[100,67],[92,71],[91,87],[83,96],[81,106],[102,114],[110,126],[19,126]]);
  shape(g,mid,[[28,52],[28,40],[39,23],[56,17],[77,16],[91,23],[102,36],[104,50],[92,54],[76,52],[65,58],[55,51],[38,55]]);
  shape(g,light,[[33,40],[41,28],[56,21],[75,20],[82,23],[56,25],[44,33],[40,40]]);
  shape(g,shade,[[93,28],[100,40],[99,47],[85,46],[76,49],[73,46],[89,40]]);
  line(g,'#526473',[[54,22],[51,36],[57,44],[71,44],[78,32]],2);
  for(const x of [45,83]){
    oval(g,edge,x,58,13,9);oval(g,'#722f40',x,58,9,6);oval(g,'#ff625a',x,57,5,4);rect(g,'#ffcca0',x-2,55,3,2);
  }
  shape(g,mid,[[57,55],[62,50],[68,51],[72,61],[78,70],[72,72],[64,67],[58,73],[52,70]]);
  for(let i=0;i<2;i++){const x=i?79:34;
    shape(g,shade,[[x,67],[x+11,64],[x+16,72],[x+11,80],[x+9,93],[x+4,90],[x+5,76]]);
    line(g,light,[[x,68],[x+9,66],[x+12,70]],2);}
  shape(g,mid,[[45,80],[56,77],[75,77],[86,81],[82,95],[75,100],[54,100],[46,94]]);
  rect(g,edge,50,83,30,9);for(let i=0;i<7;i++){rect(g,i%2?mid:light,51+i*4,82,3,4);rect(g,mid,51+i*4,88,3,3);}
  for(let i=0;i<3;i++)rect(g,i%2?shade:mid,52,100+i*4,26,2);
  shape(g,'#454c5a',[[18,126],[29,113],[49,105],[53,116],[73,123],[79,105],[101,112],[112,126]]);
  line(g,light,[[31,116],[44,112],[53,124]],2);line(g,mid,[[96,116],[87,112],[78,125]],2);
}
function grin(g:Ink):void{
  oval(g,'#41324d',65,65,48,49);oval(g,'#c58042',63,62,46,47);oval(g,'#ffc953',63,58,43,42);
  oval(g,'#ffda72',58,51,37,32);arc(g,'#5b4142',48,50,7,Math.PI+.12,2*Math.PI-.12,4);
  arc(g,'#5b4142',77,50,7,Math.PI+.12,2*Math.PI-.12,4);
  shape(g,'#77464a',[[42,66],[55,69],[70,69],[85,65],[81,74],[72,80],[62,82],[52,79],[46,74]]);
  shape(g,'#fff0c3',[[45,67],[61,70],[81,67],[76,72],[55,73]]);
  for(const hand of [0,1]){g.save();if(hand){g.translate(128,0);g.scale(-1,1);}
    for(const [x,y,rx,ry] of [[19,87,9,15],[17,77,4,10],[23,72,4,11],[30,76,4,10],[36,81,4,8],[32,92,10,5]]){
      oval(g,'#c68645',x,y+2,rx,ry);oval(g,'#ffcd72',x,y,rx,ry);}
    g.restore();}
}
function proof(g:Ink,slop:boolean):void{
  oval(g,'#293d3d',65,117,52,6);
  for(let i=0;i<23;i++){
    const y=109-i*3.7,x=17+Math.round(Math.sin(i*1.71)*4+i*.18);
    const paper=i%3===0?'#d4cfae':i%3===1?'#efe7c5':'#b6b69c';
    shape(g,'#62736b',[[x,y],[x+68,y-7],[x+90,y-3],[x+88,y],[x+22,y+8],[x,y+4]]);
    shape(g,paper,[[x,y],[x+68,y-7],[x+90,y-3],[x+20,y+5]]);rect(g,'#929b86',x+8,y+2,8+(i%4)*3,1);
  }
  const cover=slop?'#778d64':'#345956';
  shape(g,cover,[[20,25],[86,17],[111,23],[43,32]]);
  shape(g,slop?'#557258':'#30514f',[[27,31],[65,35],[64,91],[28,86]]);
  rect(g,'#c2b57c',32,39,27,2);rect(g,'#a99d72',32,74,27,1);
  lettering(g,slop?'PAPER':'PROOF',46,48,7,'#f0dba0','center');
  lettering(g,slop?'MILL':'200,000',46,60,6,'#f0dba0','center');
  if(slop){
    line(g,'#495e50',[[85,47],[101,45],[112,55],[112,75]],10);line(g,'#8d9a73',[[85,45],[101,43],[115,54]],3);
    for(let i=0;i<3;i++)oval(g,'#a5a75c',108+i*4,75+(i%2)*6,3,6);
  }else{g.save();g.translate(83,72);g.rotate(-.08);rect(g,'#c7836e',-13,-9,26,17);lettering(g,'ζ(s)',0,0,10,'#fff2c7','center','serif');g.restore();}
}
function monitor(g:Ink){
  for(let i=0;i<3;i++) {const s=1-i*.22;
    g.save();g.translate(8+i*23,11+i*18);g.scale(s,s);
    shape(g,'#3a495a',[[0,8],[11,0],[88,0],[104,13],[100,82],[88,91],[7,89],[0,79]]);
    rect(g,'#9aa2a6',5,6,85,74);rect(g,'#263d44',12,13,72,55);rect(g,'#3a5d54',15,16,66,49);
    for(let j=0;j<5;j++)rect(g,j%2?'#93c799':'#6eaf94',20+(j%3)*5,22+j*7,15+(j*7+i)%19,2);
    rect(g,'#d7c88f',73,73,6,2);rect(g,'#626d78',14,80,60,4);g.restore();}
}
export function bossSkin(scene:Phaser.Scene,level:number):string|undefined{
  const painters:Record<number,(g:Ink)=>void>={13:trumpHead,28:grin,29:g=>proof(g,true),30:g=>proof(g,false),31:monitor,32:skull};
  return painters[level]?texture(scene,'boss-'+level,128,128,painters[level]):undefined;
}

export function faceKey(scene:Phaser.Scene):string {return texture(scene,'hugpad',64,28,g=>{
  oval(g,'#603e57',32,17,29,10);oval(g,'#e59a50',32,15,29,10);oval(g,'#ffd778',32,12,27,9);
  for(const x of [21,42])arc(g,'#765345',x,12,3,Math.PI,2*Math.PI,2);
  arc(g,'#815444',32,13,5,0,Math.PI,1.8);
  for(const x of [3,59]){oval(g,'#ffcc68',x,12,4,7);rect(g,'#ffe39f',x-1,6,2,5);}
});}
export function droneKey(scene:Phaser.Scene,red=false):string{return texture(scene,'drone-'+red,52,40,g=>drone(g,red));}
export function metalKey(scene:Phaser.Scene):string{return texture(scene,'chrome-runner',48,58,g=>{
  g.save();g.translate(3,0);g.scale(.32,.32);skull(g);g.restore();
  shape(g,'#354759',[[12,37],[22,41],[32,37],[37,46],[32,50],[29,44],[28,54],[33,56],[25,57],[22,48],[19,55],[12,56],[14,51],[16,44],[13,48],[9,45]]);
  line(g,'#abbabe',[[15,44],[20,46],[18,51]],2);line(g,'#abbabe',[[29,44],[26,48],[27,53]],2);
});}
export function stageTile(scene:Phaser.Scene,level:number):string{
  const palettes:Record<number,string[]>={28:['#654756','#af7172','#ffe198','#d79768'],29:['#425553','#698075','#c9be8b','#83917b'],
    30:['#355853','#708579','#f2d9a4','#929c86'],31:['#32424e','#4e7265','#98e8a8','#679189'],
    32:['#3a4654','#656b75','#edac90','#8e9597'],33:['#533e68','#856291','#eab6d5','#ae8fa2']};
  const c=palettes[level];
  return texture(scene,'tile-'+level,64,16,g=>{
    rect(g,c[0],0,0,64,16);rect(g,c[1],0,3,64,9);rect(g,c[2],0,0,64,3);rect(g,c[3],0,4,64,1);
    if(level===28){for(let x=7;x<64;x+=16){oval(g,c[3],x,9,5,4);rect(g,c[0],x-2,8,1,1);rect(g,c[0],x+2,8,1,1);arc(g,c[0],x,9,2,0,Math.PI,1);}}
    if(level===29||level===32){for(let x=2;x<64;x+=17){rect(g,c[0],x,7,4,3);rect(g,c[2],x,7,2,1);}rect(g,c[0],60,3,2,10);}
    if(level===30){for(let i=0;i<3;i++)rect(g,c[2],(i*11)%23,7+i*2,41,1);rect(g,c[0],53,4,4,9);}
    if(level===31||level===33){for(let x=4;x<64;x+=21)line(g,c[3],[[x,9],[x+6,9],[x+9,6],[x+16,6]],1);}
  });
}
