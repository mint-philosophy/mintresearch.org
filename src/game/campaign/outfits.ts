import type Phaser from 'phaser';
import type { Outfit } from '../state/GameStateManager';

export const outfitNames: Record<Outfit, string> = {
  classic: 'Classic Minty', bush: 'Bush hat', crocodile: 'Crocodile', demon: 'Little Demon', hippie: 'Flower Child',
};

export function dress(scene: Phaser.Scene, outfit: Outfit): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const oval = (x: number, y: number, w: number, h: number, color: number) => g.fillStyle(color).fillEllipse(x, y, w, h);
  const tri = (a: number, b: number, c: number, d: number, e: number, f: number, color: number) =>
    g.fillStyle(color).fillTriangle(a,b,c,d,e,f);
  if (outfit === 'bush') {
    oval(0,0,39,7,0x48301f); oval(1,-2,38,7,0xc59450);
    g.fillStyle(0x765035).fillRoundedRect(-11,-13,21,12,4);
    oval(-2,-13,16,4,0xb88a58);
    g.fillStyle(0x413826).fillRect(-11,-5,22,4);
    for (let x=-8; x<=7; x+=5) tri(x,-5,x+4,-5,x+2,-2,0xf6deac);
  } else if (outfit === 'crocodile') {
    oval(-2,0,32,15,0x32664e); oval(10,2,29,11,0x5b9357); oval(13,6,22,4,0xc0cc8b);
    for (let x=3; x<24; x+=6) tri(x,5,x+4,5,x+2,9,0xfff5ca);
    for (let x=-17; x<0; x+=6) tri(x,-3,x+4,-11,x+7,-2,0x96b36c);
    oval(2,-5,8,7,0x88aa64); oval(3,-6,3,4,0x273d35); oval(21,0,3,2,0x263a31);
    tri(-13,18,-29,12,-13,9,0x44765a); tri(-24,14,-23,10,-19,13,0xa6b579);
  } else if (outfit === 'demon') {
    for (const side of [-1,1]) {
      tri(side*5,-1,side*14,-15,side*15,1,0x77364d);
      tri(side*9,-4,side*14,-15,side*13,-4,0xf6b477);
      tri(side*10,9,side*27,1,side*22,19,0x532f54);
      tri(side*14,10,side*25,4,side*22,14,0xbb5468);
    }
  } else if (outfit === 'hippie') {
    g.fillStyle(0xc9704d).fillRect(-14,-1,29,4);
    for (const [x,y,col] of [[-10,-1,0xf2b64b],[-2,-3,0xe787bc],[7,-1,0xffcf5c],[12,0,0xe8edf0]]) {
      for (let a=0; a<5; a++) oval(x+2.6*Math.cos(a*1.26),y+2.6*Math.sin(a*1.26),4,4,col);
      oval(x,y,3,3,0x87552d);
    }
    g.lineStyle(1,0xd6ad62).strokeCircle(-5,7,4).strokeCircle(6,7,4).lineBetween(-1,7,2,7);
  }
  return g;
}
