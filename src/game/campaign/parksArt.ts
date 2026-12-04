import type Phaser from 'phaser';

export type ParkActor = 'roo' | 'juglo' | 'dog' | 'suit' | 'civilian' | 'deer' | 'bear'
  | 'bison' | 'stork' | 'croc' | 'lyrebird' | 'rosella' | 'falcon' | 'raven' | 'lens';
type Brush = CanvasRenderingContext2D;

function poly(c: Brush, color: string, ...xy: number[]): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fill();
}

function oval(c: Brush, color: string, x: number, y: number, rx: number, ry: number, tilt = 0): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  c.fill();
}

function line(c: Brush, color: string, width: number, ...xy: number[]): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.stroke();
}

function kangaroo(c: Brush, stride: number, juglo: boolean): void {
  const ink = juglo ? '#25223e' : '#543a32';
  const back = juglo ? '#633780' : '#ad6748';
  const fur = juglo ? '#944baf' : '#cc8357';
  const cream = juglo ? '#6ce6c7' : '#efc493';
  // The tail tapers almost to the ground. The hind feet fold forward in flight.
  poly(c, ink, 36,24, 30,33, 23,36, 12,40, 1,41, 6,38, 18,33, 26,25);
  poly(c, back, 35,24, 28,32, 15,37, 4,40, 16,34, 26,25);
  line(c, ink, 4, 33,29, 29,37, 34 + stride,44, 43 + stride,44);
  line(c, back, 3, 34,28, 30,37, 35 + stride,42, 43 + stride,42);
  poly(c, ink, 25,24, 30,18, 40,17, 46,10, 48,6, 55,7, 58,10, 63,12,
    63,15, 57,16, 51,14, 48,23, 44,29, 38,33, 31,34, 24,31);
  poly(c, fur, 26,24, 31,19, 41,18, 46,11, 50,8, 55,8, 57,11, 62,12,
    61,14, 54,14, 50,13, 46,24, 41,28, 34,31, 27,31);
  poly(c, cream, 39,27, 45,20, 50,13, 55,14, 51,15, 47,24, 41,30, 35,32);
  poly(c, ink, 49,9, 45,4, 46,1, 48,2, 52,8, 51,0, 54,1, 55,9);
  poly(c, fur, 50,8, 47,3, 51,7, 53,2, 54,8);
  oval(c, '#201d25', 55,10,1.3,1.3);
  oval(c, ink, 33,27,8.6,6.8,-0.7);
  oval(c, fur, 33,26,7.8,6.3,-0.7);
  line(c, ink, 4.5, 33,25, 37,32, 31 - stride,40, 35 - stride,44, 46 - stride,44);
  line(c, fur, 3, 33,25, 36,32, 30 - stride,39, 35 - stride,43, 45 - stride,43);
  line(c, ink, 2.4, 46,20, 47,25, 51,26, 52,28);
  if (juglo) {
    // A little unruly radio imp with a cracked glass grin, flyback coil and forked aerial.
    poly(c, '#282b3f', 44,7, 49,4, 60,5, 63,8, 62,17, 48,17, 44,14);
    poly(c, '#448a99', 48,7, 60,7, 60,14, 48,14);
    line(c, '#ffe392', 1.8, 49,10, 51,11, 53,9);
    line(c, '#eeffff', 1.5, 54,12, 56,14, 59,11);
    line(c, '#4f2f4d', 1.6, 47,7, 45,2, 41,1);
    oval(c, '#ff8f77', 41,1,2,1.5);
    poly(c, '#ff936e', 28,19, 29,14, 32,17, 34,12, 35,17, 38,14, 39,18);
    for (let i = 0; i < 4; i++) line(c, '#c7eee4', 1, 29+i*2,23, 31+i*2,24);
    line(c, '#89e7c8', 1, 12,36, 15,34, 18,35, 22,31);
  }
}

function quadruped(c: Brush, animal: 'deer'|'bear'|'bison'|'dog', stride: number): void {
  const dog = animal === 'dog', deer = animal === 'deer', bison = animal === 'bison';
  const ink = dog ? '#322d31' : deer ? '#5c4435' : bison ? '#3a302c' : '#252c2d';
  const fur = dog ? '#b97b46' : deer ? '#b48258' : bison ? '#815c40' : '#42484a';
  const light = dog ? '#dfa55d' : deer ? '#e5c396' : bison ? '#b28b55' : '#777470';
  const shoulder = bison ? 21 : 25, leg = deer ? 3 : dog ? 4 : 5;
  for (const [x,step] of [[22,-stride],[44,stride],[16,stride],[40,-stride]]) {
    line(c, ink, leg, x,28, x-1,34, x+step,42, x+step+2,42);
  }
  oval(c, ink, 31,shoulder,20, bison ? 12.5 : deer ? 7.5 : dog ? 7 : 10, -0.05);
  oval(c, fur, 30,shoulder-1,19, bison ? 11.8 : deer ? 6.8 : dog ? 6.4 : 9, -0.05);
  if (deer || dog) {
    poly(c, fur, 39,23, 44,17, 47,10, 51,8, 54,10, 57,13, 62,14, 61,17,
      55,18, 52,17, 50,24, 45,28);
    poly(c, dog ? ink : fur, 47,10, 47,2, 51,5, 53,11, 53,4, 56,2, 55,12);
    if (dog) {
      poly(c, ink, 48,11, 52,10, 56,12, 57,14, 62,14, 61,17, 55,18, 50,16);
      poly(c, '#805e42', 17,21, 27,18, 37,18, 45,19, 41,22, 27,22);
      line(c, fur, 3.6, 15,24, 9,22, 5,15, 5,12);
      line(c, '#333039', 2, 6,16, 5,12);
      line(c, '#497c7c', 2.2, 46,18, 52,21);
    } else {
      poly(c, light, 45,24, 50,16, 54,17, 51,24, 45,30);
      poly(c, light, 13,23, 10,21, 9,18, 14,19, 17,22);
      line(c, '#665143', 1.6, 51,9, 49,5, 45,3, 42,0);
      line(c, '#665143', 1.4, 47,4, 46,0);
    }
    oval(c, '#1e2423', 54,12,1.2,1.1);
  } else if (bison) {
    oval(c, '#664a38', 40,18,12,12,-0.12);
    poly(c, ink, 43,12, 52,11, 58,15, 60,20, 59,26, 54,29, 53,35, 50,33,
      48,36, 46,29, 41,25);
    oval(c, '#584337', 50,18,8,6,-0.3);
    line(c, '#e9d9aa', 2, 55,16, 58,13, 59,10);
    line(c, ink, 1.6, 12,19, 8,22, 8,29);
    oval(c, ink, 8,30,1.5,2.6);
    for (let i=0;i<5;i++) line(c, '#987657', 1.1, 30+i*3,12+Math.abs(2-i), 32+i*3,12+Math.abs(2-i));
  } else {
    oval(c, ink, 48,22,10,7,-0.2);
    oval(c, fur, 49,21,8,6,-0.2);
    oval(c, fur, 46,15,3,3);
    oval(c, fur, 52,15,2.7,3);
    oval(c, light, 56,23,4.4,2.6);
    oval(c, ink, 59,22,1.6,1.4);
    oval(c, '#e8d7ae', 52,20,0.8,0.8);
  }
}

function bird(c: Brush, actor: 'stork'|'lyrebird'|'rosella'|'falcon'|'raven', stride: number): void {
  if (actor === 'stork') {
    line(c, '#9b6753', 1.6, 26,31, 25,38, 24+stride,45, 28+stride,45);
    line(c, '#e48670', 1.6, 31,31, 30,38, 33-stride,45, 36-stride,45);
    poly(c, '#202f36', 10,26, 19,21, 31,19, 37,21, 40,19, 39,9, 40,5,
      44,4, 47,6, 48,8, 62,10, 48,11, 44,10, 45,21, 41,26, 33,31, 20,33, 21,29);
    poly(c, '#efe8d2', 12,26, 21,22, 32,21, 38,23, 34,28, 27,31, 21,31, 23,27);
    poly(c, '#293b43', 18,26, 24,23, 30,22, 28,27, 22,28);
    line(c, '#4c8589', 1.4, 41,16, 40,8, 43,6, 46,7);
    oval(c, '#f6cc7e', 45,6,0.7,0.7);
  } else if (actor === 'lyrebird') {
    // Two curled outer lyrates and the gauzy central plumes, held above the back.
    for (let i=0;i<8;i++) line(c, i%2 ? '#cbc3a9' : '#a99076', 1, 28,32,
      18+i*1.2,15-i*0.5, 11+i*2,9-i%3);
    c.lineWidth=2;
    for (const [x,y,endX,endY] of [[6,8,12,13],[27,4,21,8]]) {
      c.strokeStyle='#d1b18a'; c.beginPath(); c.moveTo(29,32);
      c.bezierCurveTo(x,24,x-4,y-4,x+2,y-3); c.bezierCurveTo(x+7,y-5,endX+3,endY,endX,endY); c.stroke();
    }
    line(c, '#745141', 1.5, 33,36, 32+stride,42, 35+stride,43);
    line(c, '#745141', 1.5, 38,35, 38-stride,42, 41-stride,42);
    oval(c, '#5d4d42', 33,31,11,5.5,-0.25);
    oval(c, '#95806b', 33,29,8,4,-0.4);
    line(c, '#61544a', 4, 39,30, 43,23, 46,22);
    poly(c, '#463d38', 46,21, 52,22, 47,23);
    oval(c, '#201f21', 45,21,0.8,0.8);
  } else {
    const red = actor === 'rosella', dark = red ? '#ae3839' : actor === 'falcon' ? '#46515c' : '#303544';
    const wing = red ? '#4a73a5' : actor === 'falcon' ? '#727b83' : '#484d60';
    const up = stride>0;
    poly(c, dark, 13,27, 27,24, 34,21, 41,22, 45,21, 47,22, 52,23, 46,24, 43,26, 35,28, 28,28, 15,32);
    poly(c, wing, 27,25, up?19:22,up?12:30, up?10:14,up?5:35, up?22:28,up?10:31, 38,23, 34,26);
    poly(c, red?'#335884':dark, 35,23, up?42:46,up?11:28, up?52:55,up?4:33, up?46:43,up?14:31, 39,25);
    if (red) { oval(c,'#397aa6',43,24,1.7,1.5); poly(c,'#7ca8ca',13,28,27,25,23,28,12,31); }
  }
}

function crocodile(c:Brush):void {
  poly(c,'#414e37',1,32, 13,30, 22,28, 32,26, 40,27, 44,25, 48,25, 50,23,
    53,23, 54,26, 63,27, 63,30, 50,31, 42,32, 26,33, 15,32);
  poly(c,'#849162',12,30,23,28,37,27,46,27,53,25,55,27,61,28,47,28,35,30);
  for (let i=0;i<8;i++) poly(c,'#667c52',13+i*3,29,15+i*3,26-i%2,16+i*3,29);
  oval(c,'#f9d98b',52,25,1.2,1);
  line(c,'#d1e5b1',1,1,34,16,34,21,35); line(c,'#b3cba9',1,48,33,63,32);
}

function person(c:Brush, suit:boolean, stride:number):void {
  const coat=suit?'#323c4c':'#cf865b', ink='#202735';
  line(c,ink,3.8,32,29,32-stride,36,31-stride*1.6,44,34-stride*1.6,44);
  line(c,'#414956',3.3,35,29,33+stride,37,36+stride*1.6,44,39+stride*1.6,44);
  poly(c,ink,28,15,33,13,38,15,40,30,36,31,27,30);
  poly(c,coat,29,16,34,14,38,16,39,29,34,28,30,30,27,29);
  poly(c,suit?'#e5e2d0':'#78a3a0',31,15,35,16,34,23);
  if(suit) poly(c,'#5e7182',33,16,35,17,34,22,33,20);
  line(c,coat,3,29,17,26,23,26-stride,27);
  line(c,coat,3,37,17,40,22,41+stride,25);
  oval(c,'#ba8a6e',34,10,4.1,5);
  poly(c,suit?'#56565b':'#6b493d',30,11,29,6,31,4,36,4,39,7,35,7,32,9,32,12);
}

export function actorTexture(scene:Phaser.Scene, actor:ParkActor, step=0):string {
  const key = `parks-${actor}-${step}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key,64,48);
  if (!t) return key;
  const c=t.getContext(), stride=step ? 2.6 : -2.6;
  if(actor==='roo'||actor==='juglo') kangaroo(c,stride,actor==='juglo');
  else if(actor==='dog'||actor==='deer'||actor==='bear'||actor==='bison') quadruped(c,actor,stride);
  else if(actor==='stork'||actor==='lyrebird'||actor==='rosella'||actor==='falcon'||actor==='raven') bird(c,actor,stride);
  else if(actor==='croc') crocodile(c);
  else if(actor==='suit'||actor==='civilian') person(c,actor==='suit',stride);
  else {
    poly(c,'#222c39',8,18,16,12,42,12,53,18,53,30,44,34,18,32,14,27,8,25);
    poly(c,'#6e8390',12,18,18,14,41,14,50,19,48,22,16,21);
    oval(c,'#a43d40',48,25,7,7); oval(c,'#ff9a79',49,24,3.2,3.2);
    line(c,'#d0a449',2,15,25,7,29,3,27);
  }
  t.refresh();
  return key;
}
