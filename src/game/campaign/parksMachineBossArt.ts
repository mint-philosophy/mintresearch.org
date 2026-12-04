import type { PixelBrush } from './parksMachineArt';

export type ParkBossKind = 'yosemite-boss' | 'yellowstone-boss' | 'kakadu-boss' | 'blue-boss';

const ink='#202737', iron='#4b5968', cream='#ffebb8', amber='#ffac4b';
const green='#83f0be', deepGreen='#377f75', whiteGreen='#d9ffe0';

function tripod(p:PixelBrush, x:number, knee:number, foot:number, rear=false): void {
  const color=rear?'#756863':'#b98e67';
  p.line(ink,7, x,48, knee,62, foot,75, foot+4,75);
  p.line(color,4, x,49, knee,62, foot,74);
  p.line(rear?'#a38b70':'#e1bd86',2, knee,63, foot,73);
  p.oval(ink,knee,62,5); p.oval(color,knee,62,3); p.box(cream,knee-1,60,2,1);
  p.poly(ink, foot-4,73, foot+4,73, foot+8,76, foot+8,79, foot-6,79, foot-6,76);
  p.box(iron,foot-3,75,7,2);
}

function specimenPrint(p:PixelBrush,x:number,y:number):void {
  p.poly(ink,x,y+2,x+16,y,x+17,y+14,x+2,y+16);
  p.poly('#f9eac5',x+1,y+3,x+14,y+2,x+15,y+13,x+3,y+14);
  p.box('#aeb6a0',x+4,y+4,8,6);
  p.line('#ce694a',1,x+3,y+6,x+3,y+4,x+5,y+4);
  p.line('#ce694a',1,x+12,y+7,x+12,y+10,x+10,y+10);
  p.box('#726f68',x+5,y+11,5,1);
}

function lookout(p:PixelBrush,f:number):void {
  tripod(p,49,44,40,true); tripod(p,40,30,18); tripod(p,62,70,83);
  // The side printer unspools three field labels independently of the iris.
  p.poly(ink, 12,28, 26,27, 27,45, 20,50, 15,50, 13,55, 8,55, 8,48, 13,42);
  p.poly('#a16e52', 15,30,24,30,24,42,19,47,13,47,17,40);
  p.poly('#fff0c8', 16,41,22,39,19,48,13,51,13,56,7,55,8,49,14,46);
  if(f===1){specimenPrint(p,1,52);p.box('#c96f57',3,67,7,1);}
  else specimenPrint(p,3,f===2?55:50);
  // Viewfinder, carry handle and angled range-finder cap.
  p.poly(ink, 26,14, 29,9, 34,9, 36,3, 54,3, 59,7, 59,13, 63,13, 64,19, 25,20);
  p.poly('#b07854',28,15,31,11,36,11,38,6,52,6,55,8,55,14,60,15,60,17);
  p.box('#f3d4a1',39,5,14,2);p.box(ink,41,8,11,5);p.box('#74aeb0',43,9,6,2);
  p.poly(ink, 14,20,24,13,53,13,65,18,68,27,66,46,58,53,26,54,15,47);
  p.poly('#dbb782', 17,21,27,16,52,16,62,20,57,24,21,25);
  p.poly('#b57754', 18,25,58,22,61,44,54,49,28,51,18,45);
  p.poly('#855a51', 18,28,29,26,30,46,25,48,19,44);
  for(const y of [29,33,37,41]) p.line('#d59d69',1,20,y,26,y-1);
  // Embossed crop marks on the case match the box this machine draws around its subject.
  p.line('#e8bf89',1,33,32,33,29,36,29); p.line('#82514d',1,41,35,41,38,38,38);
  p.box(ink,25,18,9,5);p.box(f===1?amber:'#badaac',27,19,4,2);
  if(f===1){
    p.line(ink,3,31,16,27,11,23,10);
    p.poly(ink,13,4,17,2,28,3,29,6,26,12,16,12,13,9);
    p.poly(cream,16,5,26,5,25,9,17,10);
    p.box(amber,16,7,9,2);
  }
  p.bolt(33,43);p.bolt(49,46);
  p.poly(ink, 43,22,63,18,74,20,78,26,76,42,60,48,45,44);
  for(let i=0;i<5;i++){
    const x=45+i*4;
    p.poly(i%2?'#756965':'#b6a084',x,24-i,x+2,22-i,x+4,42-i,x+2,44-i);
  }
  const x=73, y=32;
  p.oval(ink,x,y,21,24); p.oval('#ac815e',x,y,18,21);
  p.oval('#e5c998',x+1,y-1,16,19); p.oval('#514955',x+1,y,14,17);
  if(f===2){
    // Iris leaves retract past the outside rim, opening a square lens carrier.
    p.poly(ink, 56,23,55,17,63,12,66,16,64,22);
    p.poly('#c49770',57,19,63,15,64,18,61,21);
    p.poly(ink, 82,48,88,43,94,48,90,54,84,54);
    p.poly('#c49770',85,48,89,46,92,48,89,51);
    p.oval(deepGreen,x+1,y,12,14); p.oval(green,x+1,y-1,9,10);
    p.oval('#4cbda8',x+3,y+1,6,7); p.box(whiteGreen,x-4,y-7,5,3);
    p.line(cream,1,x+5,y+7,x+8,y+4);
  } else {
    const rim=f===1?amber:'#69999b', field=f===1?'#a4624b':'#376a79';
    p.oval(rim,x+1,y,12,15); p.oval(field,x+1,y,10,12);
    // Six angled, overlapping shutter blades leave a pinhole when it takes a photograph.
    p.line('#405263',2,64,25,72,26,79,31);
    p.line('#435565',2,78,21,77,29,75,35);
    p.line('#334659',2,84,36,77,35,70,37);
    p.line('#afbb9d',1,65,28,70,28,74,30);
    p.oval(ink,x+1,y,f===1?2:4,f===1?2:5);
    p.box(f===1?'#fff1a6':'#b8f4d5',x,y-2,2,2);
  }
  p.line('#f7d395',2,87,21,90,27,91,31);
}

function vent(p:PixelBrush,x:number,y:number,w:number,f:number):void {
  p.box(ink,x,y,w,8);p.box('#a8aaa0',x+2,y+1,w-4,3);p.box('#596771',x+2,y+4,w-4,2);
  if(f===1) p.box(amber,x+4,y+2,w-8,2);
}

function peakDemand(p:PixelBrush,f:number):void {
  // The tower's two opposite elbows and the weight of its four feet distinguish it from the small stack.
  for(const [x,knee,foot] of [[31,22,15],[40,37,33],[68,77,87],[62,66,72]]){
    p.line(ink,7,x,57,knee,68,foot,75);
    p.line('#77847a',4,x,58,knee,68,foot,73);
    p.poly(ink,foot-5,73,foot+4,73,foot+8,76,foot+7,80,foot-8,80,foot-8,77);
    p.box('#aaa98f',foot-5,75,9,2);
  }
  p.line(ink,10, 29,48, 16,48, 11,43, 11,25);
  p.line('#a07862',6, 29,48,16,48,11,43,11,25);p.line('#dfab7d',2,9,41,9,28);
  p.line(ink,10, 66,46, 83,46, 91,40, 91,20);
  p.line('#9e7561',6, 66,46,83,46,91,40,91,20);p.line('#dfa878',2,89,36,89,26);
  vent(p,4,20,17,f);vent(p,81,15,18,f);
  if(f===1){
    p.poly('#818d83',7,19,4,15,6,13,5,10,9,8,11,11,10,13,14,15,13,19);
    p.poly('#fae1ac',8,18,7,15,9,12,9,10,11,11,10,14,12,16,11,18);
    p.poly('#aab5a3',86,14,85,11,87,8,85,6,87,3,92,1,95,3,93,7,96,9,94,13);
    p.poly('#fff0bb',89,13,88,11,91,8,88,6,90,4,93,3,91,7,94,9,92,12);
  }
  p.poly(ink,22,27,31,19,38,19,37,8,41,4,64,4,68,8,67,19,75,21,82,29,79,55,70,64,32,66,21,57);
  p.poly('#527b7d',25,28,34,22,70,22,78,28,73,33,29,34);
  p.poly('#446575',25,34,76,30,75,52,68,60,34,62,25,55);
  p.poly('#354754',27,51,35,55,70,53,74,50,70,60,35,64,27,57);
  p.poly('#70948c',40,9,44,7,61,7,65,9,63,18,59,22,45,22,40,18);
  p.box(ink,35,4,34,5);p.box('#b1bea8',38,4,28,2);
  for(let x=42;x<63;x+=5){p.line('#374e5b',2,x,10,x+1,17);p.box('#d0ae84',x+1,10,1,3);}
  p.box(ink,31,25,42,4);p.box('#abb7a1',34,25,36,1);
  p.poly(ink,31,35,36,30,68,28,73,32,73,50,69,54,35,57,30,52);
  if(f===2){
    p.poly(ink,30,36,24,31,21,32,19,46,25,50,30,48);
    p.poly('#dd8b58',25,33,28,36,27,46,23,47,22,44);
    p.poly(ink,72,33,80,27,84,31,84,44,77,49,72,46);
    p.poly('#d27a4f',76,33,80,30,81,33,81,42,76,45);
    p.poly(deepGreen,34,36,38,33,68,31,69,48,66,51,34,53);
    for(let i=0;i<5;i++){
      const x=37+i*6;
      p.box(ink,x,36-Math.floor(i/2),4,14);
      p.box(green,x,36-Math.floor(i/2),2,11);p.box(whiteGreen,x,36-Math.floor(i/2),2,3);
    }
    p.line('#8df4cb',2,38,50,66,48);
  }else{
    p.poly('#8b584b',33,36,37,32,67,30,70,33,69,48,65,52,34,54);
    for(let i=0;i<4;i++){
      const y=36+i*4;
      p.line(f===1?'#ffe095':'#ed965d',3,35,y+1,66,y-2);
      p.line(f===1?'#fff2b2':'#ffbb76',1,35,y,66,y-3);
    }
  }
  p.bolt(26,37);p.bolt(72,53);
  p.box(ink,37,57,19,3);p.box(f===1?amber:'#abc8ac',40,57,8,1);
  p.gauge(76,21,7,f);
}

function proxyPump(p:PixelBrush,f:number):void {
  // A floating pump built around a volute casing. The gauge cantilevers in
  // the opposite direction from the tethered float.
  p.poly(ink,4,62,17,61,28,64,73,63,93,56,100,56,99,63,90,72,69,78,23,80,10,76,4,69);
  p.poly('#e8c78d',8,64,19,64,32,67,74,66,93,60,96,60,90,65,70,72,23,74,11,70);
  p.poly('#39777b',10,71,24,75,70,73,91,67,86,71,67,76,25,78,12,75);
  p.box('#c68c58',19,72,22,2);p.line('#8bd2bd',2,63,75,78,72);
  // Heavy intake with dark corrugations and a foot strainer.
  p.line(ink,11, 40,49, 28,50, 22,58, 17,60, 10,57, 9,48);
  p.line('#538e86',7, 40,49,28,50,22,58,17,60,10,57,9,48);
  for(const [x,y] of [[30,50],[25,54],[20,58],[10,54]]) p.line('#d1b682',2,x-2,y-2,x+2,y+2);
  p.box(ink,3,40,14,12);p.box('#899f94',5,42,10,7);
  for(const x of [6,10,14]) p.box(iron,x,44,1,6);
  // Boom and an actual ball float with a painted water line.
  p.line(ink,5, 57,45, 70,21, 84,16, 90,19);
  p.line('#ceaa71',2,57,45,71,22,84,17,90,19);
  p.line(ink,2,88,19,90,24,91,f===1?32:41);
  const bob=f===1?34:43;
  p.oval(ink,91,bob,8,7);p.oval('#d97a55',91,bob-1,6,5);
  p.box('#ffbf84',87,bob-4,5,1);p.box('#ead4a1',85,bob,13,2);
  p.poly(ink,29,39,35,33,54,30,65,34,73,42,77,53,75,62,64,68,45,69,33,61,28,51);
  p.poly('#dfab67',31,40,36,36,53,34,62,37,70,44,71,51,66,59,43,62,33,55);
  p.poly('#9d7053',33,53,43,59,68,55,73,50,73,59,62,65,45,66,35,60);
  // Old field meter on a raised neck at the rear left.
  p.line(ink,7,39,40,35,28,30,24);p.line('#c99263',4,39,39,35,28,30,24);
  p.gauge(27,20,15,f);
  if(f===1){
    // The high-water flag snaps upright above the gauge.
    p.line(ink,3,32,15,40,11,45,3);
    p.poly(ink,43,2,53,4,50,9,42,9);
    p.poly(amber,45,4,51,5,49,7,44,7);
  }
  p.oval(ink,53,49,17,16);p.oval('#c79164',53,48,15,14);p.oval(iron,53,49,12,12);
  if(f===2){
    p.poly(ink,62,40,68,32,79,31,86,37,84,42,72,46,66,46);
    p.poly('#e1b67e',66,40,70,35,78,34,82,37,81,40,70,43);
    p.oval(deepGreen,53,49,11);p.oval('#5ed7ab',53,49,9);
    for(const points of [[53,48,53,40,59,42],[54,50,61,52,57,57],[51,50,45,56,44,49]]){
      p.poly(whiteGreen,...points);
    }
    p.oval(ink,53,49,3);p.oval('#cae8be',53,48,2);
  }else{
    p.oval('#739a91',53,49,10);
    for(const y of [43,48,53]) p.line(ink,2,46,y+2,59,y);
    p.box(f===1?amber:'#d6c38f',51,41,6,2);
  }
  for(const [x,y] of [[52,34],[67,50],[52,61],[36,50]]) p.bolt(x,y);
  p.line('#4f8880',1,6,78,19,80);p.line('#b7dbc1',1,81,75,94,71);
}

function echoChamber(p:PixelBrush,f:number):void {
  // The incoming and outgoing gramophone bells have different mouths.
  const lift=f===1?4:0;
  p.line(ink,7, 36,60, 30,70, 18,76, 10,76);p.line('#ab827c',3,36,61,30,68,18,74,12,74);
  p.line(ink,7, 67,60, 75,70, 84,75, 94,75);p.line('#ab827c',3,67,60,75,68,84,73,93,73);
  p.box(ink,8,75,16,5);p.box(iron,11,75,10,2);p.box(ink,83,74,14,5);p.box(iron,85,74,10,2);
  p.line(ink,10, 38,42, 30,42, 23,36, 24,26);p.line('#ad8066',6,38,42,30,42,24,36,24,25);
  p.line(ink,10, 65,43, 75,40, 79,33, 77,26);p.line('#b68270',6,65,43,75,40,79,33,77,26);
  // The wide intake faces to the upper left: its dark opening stays visible above the tape deck.
  p.poly(ink, 28,30,22,33,17,26,9,23,4,20,2,13,5,8,11,8,20,10,25,16,29,23);
  p.poly('#d0a56f',25,29,22,30,16,23,7,18,6,12,10,10,18,13,24,19);
  p.poly('#f7d9a1',4,13,6,9,12,9,20,13,21,17,17,19,11,18);
  p.poly('#47576b',6,13,8,11,12,11,17,14,18,16,15,17,10,16);
  p.line('#90a8a2',1,6,12,11,12,16,15);
  // A separate folding trumpet has a fluted copper lip and coral throat.
  p.poly(ink, 73,27,75,18,82,13-lift,91,6-lift,95,5-lift,100,8-lift,103,14-lift,100,21-lift,93,25,82,27,77,32);
  p.poly('#af767d',76,27,77,20,84,15-lift,94,8-lift,99,12-lift,98,19-lift,91,23,81,25);
  p.poly('#edbc89',84,14-lift,91,8-lift,96,7-lift,100,11-lift,100,17-lift,95,23-lift,89,24-lift,84,20-lift);
  p.poly('#935970',87,15-lift,92,10-lift,96,10-lift,98,13-lift,97,17-lift,93,21-lift,89,20-lift);
  p.line(f===1?amber:'#e49b89',2,89,15-lift,92,13-lift,95,15-lift);
  if(f===1){
    // Two equaliser bars rise at the record head. The active speaker mouth
    // turns bright while the other one keeps its blue-black lining.
    p.poly(amber,87,15-lift,92,10-lift,96,10-lift,98,13-lift,96,17-lift,92,20-lift,88,19-lift);
    p.line('#854f59',2,90,15-lift,92,13-lift,94,16-lift);
    p.line(ink,4,46,21,46,12);p.line(ink,4,55,21,55,7);
    p.line('#ffc481',2,45,17,45,12);p.line(amber,2,54,16,54,7);
    p.box(cream,54,7,2,3);
  }
  // Two reels and their tape bridge make the copying mechanism visible from either side.
  p.poly(ink,25,34,31,28,38,26,39,20,43,17,60,17,65,21,65,26,74,28,80,34,79,57,73,65,32,66,23,59);
  p.poly('#d0abb0',28,35,34,30,45,28,66,28,74,31,76,35,69,38,28,39);
  p.poly('#866681',27,40,76,36,75,55,71,61,33,63,27,57);
  p.poly('#624f6f',28,54,34,58,72,57,73,61,35,64,29,59);
  p.box('#ba9193',42,21,19,6);p.box(ink,45,20,13,4);
  p.poly(ink,33,37,68,34,73,38,71,54,34,58,30,54);
  if(f===2){
    p.poly(ink,32,36,32,29,38,25,67,23,73,26,71,33);
    p.poly('#b8a9aa',35,33,35,30,39,27,66,25,69,27,68,31);
    p.poly(deepGreen,34,40,67,37,69,39,68,51,34,55);
  }else{
    p.poly('#d4b6a6',34,40,66,37,69,39,67,51,34,55);
  }
  for(const [cx,cy] of [[42,46],[60,44]]){
    p.oval(ink,cx,cy,7);p.oval(f===2?green:'#8c7c8f',cx,cy,5);
    const spoke=f===1?2:0;
    p.line(f===2?whiteGreen:'#ead9bd',2,cx-3,cy+spoke,cx+3,cy-spoke);
    p.line(iron,2,cx-spoke,cy-3,cx+spoke,cy+3);p.box(ink,cx-1,cy-1,3,3);
  }
  p.line(f===2?green:'#715e6a',1,41,52,50,52,60,50);
  p.box(ink,46,57,15,3);p.box(f===1?amber:'#c4b68f',47,57,f===1?12:5,1);
  p.bolt(27,43);p.bolt(72,42);
}

const bosses: Record<ParkBossKind, (p:PixelBrush, frame:number)=>void> = {
  'yosemite-boss':lookout, 'yellowstone-boss':peakDemand,
  'kakadu-boss':proxyPump, 'blue-boss':echoChamber,
};

export function drawParkBoss(p:PixelBrush, kind:ParkBossKind, frame:number):void {
  bosses[kind](p,frame);
}
