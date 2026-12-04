import Phaser from 'phaser';
import type { CourseContext } from './course';

export type VisitPoint = {x:number; y:number};
export interface VisitSpot extends VisitPoint { touch(species:string):void }

interface PageVisitor extends VisitPoint {
  species:string;
  move(x:number,y:number,ms:number,size:number):void;
  leave():void;
}
declare global {
  interface Window { MintWrens?: {flock?: {visitGame?(canvas:HTMLCanvasElement):PageVisitor|null}} }
}

// The flock lends its actual DOM bird. Phaser supplies a moving destination in world space.
export class PageBirdVisits {
  private bird?:PageVisitor;
  private age=0;
  private touched=false;
  private departAt=0;
  private wait:number;
  private fromScroll:VisitPoint={x:0,y:0};
  private position:VisitPoint={x:0,y:0};
  private canvasOrigin=new Phaser.Math.Vector2();
  private canvasRight=new Phaser.Math.Vector2();
  private canvasDown=new Phaser.Math.Vector2();
  private disposed=false;

  constructor(private scene:Phaser.Scene,private player:()=>VisitPoint,private choose:()=>VisitSpot|undefined,quick=false) {
    this.wait=quick?Phaser.Math.Between(2700,6500):Phaser.Math.Between(6500,15000);
    scene.events.on(Phaser.Scenes.Events.PAUSE,this.release,this);
    scene.events.on(Phaser.Scenes.Events.SLEEP,this.release,this);
    scene.game.events.on(Phaser.Core.Events.BLUR,this.release,this);
    scene.game.events.on(Phaser.Core.Events.HIDDEN,this.release,this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN,this.destroy,this);
  }

  private project(point:VisitPoint,rect:DOMRect):VisitPoint {
    const camera=this.scene.cameras.main;
    // Invert the camera’s two screen-pixel axes. This includes zoom, scrolling and shake.
    const origin=camera.getWorldPoint(0,0,this.canvasOrigin);
    const right=camera.getWorldPoint(1,0,this.canvasRight).subtract(origin);
    const down=camera.getWorldPoint(0,1,this.canvasDown).subtract(origin);
    const det=right.x*down.y-down.x*right.y;
    const dx=point.x-origin.x,dy=point.y-origin.y;
    const size=this.scene.scale.gameSize;
    return {x:rect.left+(dx*down.y-dy*down.x)/det*rect.width/size.width,
      y:rect.top+(dy*right.x-dx*right.y)/det*rect.height/size.height};
  }

  update(delta:number):void {
    if(this.disposed)return;
    const dt=Math.min(65,delta);
    if(!this.bird){
      this.wait-=dt;
      if(this.wait>0)return;
      const offer=this.choose();
      this.wait=Phaser.Math.Between(3200,6800);
      if(!offer||document.hidden)return;
      const guest=window.MintWrens?.flock?.visitGame?.(this.scene.game.canvas);
      if(!guest)return;
      this.bird=guest;this.age=0;this.touched=false;this.departAt=5900;
      this.fromScroll={x:window.scrollX,y:window.scrollY};
      this.position={x:guest.x,y:guest.y};
    }
    const guest=this.bird,rect=this.scene.game.canvas.getBoundingClientRect();
    if(document.hidden||rect.width<10||rect.height<10||rect.bottom<36||rect.top>innerHeight-36){this.release();return;}
    const age=this.age+=dt;
    if(age>=this.departAt){this.release();return;}
    const player=this.player(),spot=this.touched?undefined:this.choose();
    if(!spot&&!this.touched){this.release();return;}
    const unit=rect.width/this.scene.scale.gameSize.width;
    const touchAt=2350,enter=1120;
    const hover=this.touched?58+Math.sin(age*.007)*9:64*(1-Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp((age-1620)/(touchAt-1620),0,1)));
    const aim=spot??{x:player.x+47,y:player.y};
    const world={x:aim.x,y:aim.y-hover};
    const point=this.project(world,rect);
    if(age<enter){
      const f=Phaser.Math.Easing.Sine.InOut(age/enter);
      const start={x:guest.x+this.fromScroll.x-window.scrollX,y:guest.y+this.fromScroll.y-window.scrollY};
      this.position={x:start.x+(point.x-start.x)*f,y:start.y+(point.y-start.y)*f-Math.sin(f*Math.PI)*51*unit};
    }else{
      // The quick final approach keeps the beak close even on a fast moving platform.
      const weight=1-Math.exp(-dt/(age>1950&&!this.touched?24:115));
      this.position.x+=(point.x-this.position.x)*weight;this.position.y+=(point.y-this.position.y)*weight;
    }
    const scale=1-Math.min(1,age/enter)*.28;
    guest.move(this.position.x,this.position.y,age,scale);
    if(!spot||age<touchAt)return;
    const contact=this.project(spot,rect);
    const visible=contact.x>=Math.max(0,rect.left)+3&&contact.x<=Math.min(innerWidth,rect.right)-3&&
      contact.y>=Math.max(0,rect.top)+3&&contact.y<=Math.min(innerHeight,rect.bottom)-3;
    if(visible&&Math.hypot(this.position.x-contact.x,this.position.y-contact.y)<=Math.max(5,16*unit)){
      this.touched=true;this.departAt=age+1480;spot.touch(guest.species);
    }
  }

  release():void {
    if(!this.bird)return;
    this.bird.leave();this.bird=undefined;
    this.wait=Phaser.Math.Between(22000,48000);
  }

  destroy():void{
    if(this.disposed)return;
    this.disposed=true;this.release();
    const scene=this.scene;
    scene.events.off(Phaser.Scenes.Events.PAUSE,this.release,this);
    scene.events.off(Phaser.Scenes.Events.SLEEP,this.release,this);
    scene.game.events.off(Phaser.Core.Events.BLUR,this.release,this);
    scene.game.events.off(Phaser.Core.Events.HIDDEN,this.release,this);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN,this.destroy,this);
  }
}

export function courseVisits(ctx:CourseContext):PageBirdVisits{
  const {player,scene}=ctx;
  return new PageBirdVisits(scene,()=>player,()=>{
    let nearest:Phaser.Physics.Arcade.Sprite|undefined,best=224;
    for(const item of ctx.enemies.getChildren()){
      const e=item as Phaser.Physics.Arcade.Sprite;
      if(!e.active||!e.body?.enable||e.getData('isBoss'))continue;
      const dist=Math.hypot(e.x-player.x,e.y-player.y);
      if(dist<best){nearest=e;best=dist;}
    }
    if(nearest){
      const e=nearest;
      return {x:e.x,y:e.y-e.displayHeight*.24,touch(species){
        if(!e.active)return;
        ctx.damageEnemy(e,1);ctx.banner('A '+species+' swooped on the troublemaker.');
      }};
    }
    const b=player.body as Phaser.Physics.Arcade.Body;
    const x=Phaser.Math.Clamp(b.center.x+(player.flipX?-1:1)*(b.blocked.down?36:14),20,ctx.config.width-20);
    const y=b.center.y;
    return {x,y,touch(species){
      const gift=ctx.papers.create(x,y,'paper') as Phaser.Physics.Arcade.Sprite;
      (gift.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      gift.setData({isGold:false,origX:x,origY:y});
      ctx.banner('A '+species+' brought you a paper!');
    }};
  });
}
