import type Phaser from 'phaser';
import { drawParkBoss, type ParkBossKind } from './parksMachineBossArt';

export type ParkMachineKind = 'labeler' | 'scraper' | 'thermal' | 'crawler'
  | 'proxy' | 'skimmer' | 'echo' | 'relay' | ParkBossKind;

const ink = '#202737', iron = '#475769', edge = '#9daeb0', cream = '#ffe8b2';
const amber = '#ffa650', red = '#cc5845', mint = '#84f3c7', glass = '#346777';

// Rasterise at the native game resolution. Thin rods and the warning markings
// keep solid one-pixel edges when Phaser draws a sprite on a moving camera.
export class PixelBrush {
  constructor(private ctx: CanvasRenderingContext2D) {}

  box(color: string, x: number, y: number, width: number, height: number): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, width, height);
  }

  poly(color: string, ...points: number[]): void {
    const ys = points.filter((_, index) => index % 2 === 1);
    this.ctx.fillStyle = color;
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const row = y + .5;
      const intersections: number[] = [];
      for (let a = points.length - 2, b = 0; b < points.length; a = b, b += 2) {
        const ay = points[a + 1], by = points[b + 1];
        if ((ay > row) === (by > row)) continue;
        intersections.push(points[a] + (row - ay) * (points[b] - points[a]) / (by - ay));
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const left = Math.ceil(intersections[i] - .5);
        this.ctx.fillRect(left, y, Math.ceil(intersections[i + 1] - .5) - left, 1);
      }
    }
  }

  line(color: string, width: number, ...points: number[]): void {
    this.ctx.fillStyle = color;
    const half = Math.floor(width / 2);
    for (let i = 0; i + 3 < points.length; i += 2) {
      const x = points[i], y = points[i + 1], dx = points[i + 2] - x, dy = points[i + 3] - y;
      const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let n = 0; n <= steps; n++) {
        this.ctx.fillRect(Math.round(x + dx * n / steps) - half, Math.round(y + dy * n / steps) - half, width, width);
      }
    }
  }

  oval(color: string, cx: number, cy: number, rx: number, ry = rx): void {
    this.ctx.fillStyle = color;
    for (let y = -ry; y <= ry; y++) {
      const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - y * y / (ry * ry))));
      this.ctx.fillRect(cx - dx, cy + y, dx * 2 + 1, 1);
    }
  }

  bolt(x: number, y: number): void {
    this.box(ink, x, y, 3, 3);
    this.box(cream, x, y, 2, 1);
  }

  wheel(x: number, y: number, radius: number, color: string, turn = 0): void {
    this.oval(ink, x, y, radius);
    this.oval(color, x, y, radius - 2);
    this.oval(iron, x, y, Math.max(1, radius - 4));
    this.box(edge, x - 1 + turn, y - 1, 2, 2);
  }

  gauge(x: number, y: number, radius: number, frame: number): void {
    this.oval(ink, x, y, radius);
    this.oval('#c8a26a', x, y - 1, radius - 2);
    this.oval('#ffe2a5', x, y - 1, radius - 3);
    this.line(iron, 1, x - radius + 3, y - 2, x - radius + 4, y - 2);
    this.line(iron, 1, x, y - radius + 2, x, y - radius + 4);
    this.line(red, 2, x, y, x + (frame === 1 ? radius - 4 : frame === 2 ? 0 : 4 - radius), y - (frame === 2 ? radius - 4 : 2));
    this.box(ink, x - 1, y, 3, 2);
  }
}

function labeler(p: PixelBrush, frame: number): void {
  const step = frame === 1 ? 3 : 0;
  // A brass field camera with a separate sight, an accordion lens and three chalk shoes.
  p.line(ink, 5, 30,29, 24,36, 18+step,43, 12+step,43);
  p.line('#8d7061',2, 30,30, 23,36, 18+step,41);
  p.line(ink, 4, 34,30, 32,43, 36,43);
  p.line(ink, 5, 38,29, 43,35, 48-step,44, 54-step,44);
  p.line('#c5986d',2, 38,29, 44,36, 49-step,42);
  p.box(ink,26,25,17,7); p.box('#98765b',28,27,13,3);
  p.poly(ink, 7,12, 12,8, 19,8, 20,4, 34,4, 36,8, 42,8, 44,12, 44,25, 39,29, 12,29, 7,24);
  p.poly('#cda575', 9,13, 14,10, 40,10, 41,13, 37,16, 10,16);
  p.poly('#ab6750', 10,16, 39,15, 38,25, 14,27, 10,23);
  p.box('#7e514a',13,17,12,7); p.box('#ecd5a2',20,6,11,3);
  p.box(ink,40,11,13,13);
  for (let x=41;x<51;x+=3) p.box('#ad927d',x,12,1,10);
  p.oval(ink,52,17,8,10); p.oval('#aa8b68',52,17,6,8);
  p.oval(glass,53,17,5,6); p.oval(frame===1?amber:mint,54,16,3,4);
  p.box('#ffffdc',53,13,2,3);
  if(frame===2){
    p.oval(cream,53,17,5,7);p.box('#fffbea',51,13,5,4);
    p.line('#eac577',2,59,9,61,7);p.line('#eac577',2,60,24,62,26);
  }
  p.box(ink,12,11,6,4); p.box(frame===1?amber:cream,13,12,3,1);
  p.poly('#fff1bf', 14,24, 21,24, 20,30, 15,33, 15,29, 12,29);
  p.box('#8c6050',15,26,4,1);
}

function scraper(p: PixelBrush, frame: number): void {
  const arm = frame === 1 ? -3 : frame === 2 ? 2 : 0;
  p.wheel(18,36,9,'#936749',frame%2); p.wheel(40,37,8,'#936749',frame%2);
  p.poly(ink, 3,14, 9,10, 22,11, 29,17, 37,17, 41,23, 47,25, 46,35, 11,38, 5,32);
  p.poly('#cb8754', 7,14, 12,13, 23,15, 29,20, 39,20, 42,26, 15,29, 8,25);
  p.poly('#9d5c40', 9,27, 43,23, 43,31, 14,35);
  p.box('#643e3c',14,22,13,3); p.box('#fae1a4',17,23,12,2);
  // Training labels travel down the toothed feeder, visibly separated from its tread.
  p.poly(ink, 8,14, 7,5, 12,4, 18,9, 18,3, 23,4, 27,15, 25,18);
  p.poly('#f6dfad', 9,13, 9,7, 15,9, 19,16); p.poly('#fff0c4', 19,5, 22,6, 25,14, 20,14);
  p.box('#a97c61',10,9,3,1); p.box('#a97c61',21,9,2,1);
  p.line(ink,5, 31,24, 39,17, 48,19+arm, 53,28+arm);
  p.line('#edc47f',2, 31,23, 39,17, 48,19+arm, 53,27+arm);
  p.oval(ink,40,18,4); p.oval('#efbb68',40,18,2);
  p.poly(ink, 49,24+arm, 54,23+arm, 58,33+arm, 63,34+arm, 63,39+arm, 54,39+arm, 47,34+arm);
  p.poly('#babea3', 51,26+arm, 53,25+arm, 56,34+arm, 62,36+arm, 55,37+arm, 50,33+arm);
  p.line('#f3dfaa',2, 53,35+arm, 61,37+arm);
  p.oval(ink,31,19,4); p.box(frame===1?amber:mint,30,17,3,3);
}

function thermal(p: PixelBrush, frame: number): void {
  const up=frame===1?2:frame===2?3:0;
  p.line(ink,5, 23,34, 17,39, 13,44, 8,44);
  p.line(ink,5, 41,34, 46,37, 49,44, 55,44);
  p.line('#aa8b66',2, 24,34,17,39,13,42); p.line('#aa8b66',2,41,34,46,37,50,42);
  // Two bent pipes bracket a tall cooling stack. The hot element is visible behind its grille.
  p.line(ink,6, 16,28, 8,27, 8,15, 13,15); p.line('#c39471',3,16,28,8,27,8,15,13,15);
  p.line(ink,6, 47,29, 56,29, 56,17, 53,17); p.line('#bb8970',3,47,29,56,29,56,17,53,17);
  p.poly(ink, 14,17, 18,12, 46,12, 50,17, 50,32, 44,38, 22,38, 14,32);
  p.poly('#528080', 17,17, 21,14, 44,14, 47,18, 44,21, 17,21);
  p.poly('#35616c', 17,21, 46,18, 46,32, 42,35, 24,35, 17,31);
  p.box(ink,23,19,19,14); p.box('#984947',25,21,15,10);
  for(let y=21;y<=29;y+=4) p.box(frame===1?'#fff0ac':'#ec965e',25,y,15,2);
  p.box(ink,23,5-up,18,10+up); p.box('#7f9f99',26,7-up,12,6+up);
  p.box(ink,19,4-up,26,5); p.box('#e4c197',21,4-up,22,2);
  if(frame===2){
    p.poly('#b2dfcc',4,15,2,11,4,8,3,6,6,6,8,9,7,11,9,14);
    p.poly('#fff2c4',53,16,52,13,55,11,54,7,57,7,59,11,57,15);
    p.box('#ffce77',24,26,17,3);
  }
  p.bolt(18,28); p.bolt(43,24);
}

function crawler(p: PixelBrush, frame: number): void {
  p.poly(ink, 4,34, 10,29, 51,29, 59,33, 60,39, 54,45, 11,45, 4,40);
  p.poly('#757c72', 7,35, 12,32, 50,32, 56,35, 56,39, 52,42, 12,42, 7,39);
  for(const x of [15,30,46]) p.wheel(x,37,5,'#bd9c6e',frame%2);
  // Staggered server racks, horizontal drive bays and a folding cooling fan.
  p.poly(ink, 10,13, 16,10, 22,10, 22,5, 30,3, 47,4, 51,8, 51,17, 55,20, 55,31, 13,34, 9,30);
  p.poly('#89a8a0', 13,14, 22,12, 26,14, 25,25, 13,27);
  p.poly('#5d7978', 24,9, 30,6, 46,7, 48,10, 27,12);
  p.poly('#385661', 26,12, 49,10, 49,28, 26,31);
  for(const y of [14,20,26]) {
    p.box('#a2b5a1',28,y,16,2); p.box(ink,29,y+2,12,2);
    p.box(frame===1?amber:mint,45,y,2,2);
  }
  p.oval(ink,16,21,7); p.oval('#748f85',16,21,5);
  p.line('#ddd1a2',2,13,20+(frame%2),19,23-(frame%2));
  p.line('#ddd1a2',2,16,17,15,24);
  p.box(ink,51,21,8,8); p.box(frame===1?amber:'#e2c49a',53,22,5,4);
  if(frame===2){
    p.poly(ink,45,13,54,11,58,14,56,19,46,21);
    p.poly('#e9b582',48,14,54,13,56,15,54,17,48,18);
    p.box('#ee996c',53,22,7,4);p.box(cream,56,22,3,2);
  }
}

function proxy(p: PixelBrush, frame: number): void {
  const foot=frame===1?2:0;
  p.line(ink,4, 26,32, 19,38, 17+foot,44, 11+foot,44);
  p.line(ink,4, 38,32, 44,38, 47-foot,44, 54-foot,44);
  p.line('#c99b65',2,26,33,20,39,18+foot,42); p.line('#c99b65',2,38,34,44,39,47-foot,42);
  p.poly(ink, 15,24, 20,17, 43,17, 49,22, 47,32, 42,37, 23,37, 16,32);
  p.poly('#328b83',18,25,23,20,42,20,46,24,44,31,40,34,24,34,18,30);
  p.gauge(32,18,15,frame);
  // The blunt sampling rod makes this remote meter easy to tell from a bird.
  p.line(ink,3,47,29,53,28,55,13); p.line('#d5b477',1,48,29,53,27,55,14);
  p.box(ink,52,8,8,6); p.box(frame===1?amber:mint,54,9,4,3);
  p.box(ink,22,32,17,3); p.box('#f7c17c',24,32,8,1);
}

function skimmer(p: PixelBrush, frame: number): void {
  const probe=frame===1?0:frame===2?8:3;
  // Flat hull and an asymmetrical sampling boom, nose to the right.
  p.line(ink,3, 9,32, 9,23, 14,18);
  p.poly(ink, 3,29, 13,30, 23,28, 53,28, 61,25, 60,31, 51,39, 17,41, 7,37);
  p.poly('#c0d0ad', 7,31, 15,32, 55,29, 58,28, 51,33, 16,36, 9,34);
  p.poly('#3b7a7d', 10,35, 52,32, 48,37, 19,39);
  p.line('#f39d66',2,14,36,49,33);
  p.poly(ink, 17,28, 18,16, 23,12, 39,12, 45,17, 42,29);
  p.poly('#5c918a', 20,18, 24,15, 38,15, 41,18, 39,26, 20,27);
  p.oval(ink,31,20,7,4); p.line(frame===1?amber:mint,2,27,20,35,20);
  p.line(ink,3,29,13,28,6,34,5); p.box('#f3ae6e',33,3,4,4);
  p.line(ink,4,40,20,50,14,58,17,58,23+probe);
  p.line('#c5a269',2,40,20,50,14,57,17,57,22+probe);
  p.box(ink,54,22+probe,7,6); p.box('#72d8c3',56,23+probe,3,3);
  if(frame===2) p.line('#e6f6cd',1,50,38,53,37,61,37,63,38);
  p.line('#69b5af',1,5,42,18,43,26,42); p.line('#b2ddc3',1,43,40,53,39);
}

function echo(p: PixelBrush, frame: number): void {
  const shift=frame===1?2:0;
  p.line(ink,4, 23,34, 19,40, 15+shift,44, 9+shift,44);
  p.line(ink,4, 38,34, 44,38, 47-shift,44, 53-shift,44);
  p.line('#cc996e',2,22,35,19,40,15+shift,42); p.line('#cc996e',2,39,35,44,38,47-shift,42);
  p.poly(ink, 8,16, 11,12, 20,12, 21,6, 35,6, 37,12, 44,12, 48,17, 48,31, 43,37, 13,37, 7,32);
  p.box('#c8ae89',23,8,10,2);
  p.poly('#b88e9d',10,17,14,14,40,14,44,17,42,20,10,20);
  p.poly('#865e82',10,20,44,18,44,31,40,34,14,34,10,30);
  p.box(ink,13,22,22,9); p.box('#e3c7a1',15,23,18,5);
  for(const x of [20,29]) {p.oval(ink,x,26,3);p.box(cream,x-1+(frame%2),25,2,1);}
  p.box('#e6a56d',15,31,6,1);
  // Horn with a visible dark mouth and a bright rolled lip.
  p.poly(ink,39,19,47,17,58,8,61,9,61,30,58,31,47,24,39,24);
  p.poly('#d49272',41,20,48,19,56,14,56,26,48,23,41,23);
  p.oval('#efd3a0',58,20,3,10); p.oval(frame===1?amber:'#6b546e',59,20,1,7);
  if(frame===2){
    p.oval('#ffd89e',58,20,4,12);p.oval('#c36566',60,20,2,8);
    p.box('#fff0c4',58,15,2,6);p.box('#fff0c4',58,23,2,2);
  }
}

function relay(p: PixelBrush, frame: number): void {
  p.line(ink,4, 30,32, 20,43, 13,43); p.line(ink,4,34,32,44,44,51,44);
  p.line('#c29886',2,30,33,21,41); p.line('#c29886',2,34,33,44,42);
  p.poly(ink, 21,23, 39,21, 44,26, 44,35, 38,38, 19,35, 18,28);
  p.poly('#8e6d89',21,27,26,24,39,24,41,27,40,32,22,33);
  p.box(ink,25,28,13,3); p.box(frame===1?amber:mint,26,28,8,1);
  p.line(ink,4, 29,26, 28,20, 39,11);
  p.line('#b8a28d',2,29,25,28,20,39,11);
  // The oval radio dish tips between two poses; the receiver at the focus is separate.
  const lift = frame===1 ? -2 : 0;
  p.poly(ink, 7,7+lift, 11,6+lift, 21,12+lift, 34,16+lift, 44,15+lift, 48,18+lift,
    43,23+lift, 35,26+lift, 26,25+lift, 16,20+lift, 10,15+lift);
  p.poly('#b9b0b9',10,9+lift,21,14+lift,34,18+lift,44,17+lift,40,21+lift,33,23+lift,23,20+lift,15,16+lift);
  p.line('#fbd7b0',2,10,8+lift,22,14+lift,34,17+lift,45,16+lift);
  p.line(ink,2,18,13+lift,35,6+lift,40,16+lift); p.oval(ink,35,6+lift,4,3);
  p.box(frame===1?amber:'#df9e98',34,5+lift,3,2);
  if(frame===2){
    p.line('#fbc792',2,12,11,22,16,33,19,43,18);
    p.oval('#ef927c',35,6,4,3); p.box('#fff2bc',34,4,3,2);
    p.line('#ffd79f',1,39,6,44,4,49,4);
  }
}

const fields = { labeler, scraper, thermal, crawler, proxy, skimmer, echo, relay };

export function parkMachineTexture(scene: Phaser.Scene, kind: ParkMachineKind, frame = 0): string {
  const pose = frame === 1 || frame === 2 ? frame : 0;
  const key = `park-machine-${kind}-${pose}`;
  if (scene.textures.exists(key)) return key;
  const boss = kind.endsWith('-boss');
  const canvas = scene.textures.createCanvas(key, boss ? 104 : 64, boss ? 82 : 48);
  if (!canvas) return key;
  const pen = new PixelBrush(canvas.getContext());
  if (kind in fields) fields[kind as keyof typeof fields](pen, pose);
  else drawParkBoss(pen, kind as ParkBossKind, pose);
  canvas.refresh();
  return key;
}
