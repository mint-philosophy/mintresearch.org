import type Phaser from 'phaser';

export type ParkBeat = 'waiting' | 'tell' | 'strike' | 'reply' | 'open';
export type MoveResult = 'running' | 'open' | 'repeat';
export interface ParkArena {
  ink: Phaser.GameObjects.Graphics;
  player: Phaser.Physics.Arcade.Sprite;
  boss: Phaser.Physics.Arcade.Sprite;
  left: number;
  right: number;
  home: number;
  floor: number;
  tell(beat: ParkBeat, words: string): void;
  moveBoss(x: number): void;
  hurt(damage: number): void;
  tone(hz: number, seconds?: number): void;
}
export interface ParkMove {
  start(round: number, late: boolean): void;
  tick(elapsed: number, dt: number): MoveResult;
}

const chalk = 0xffefe0;
const amber = 0xffc362;
const hot = 0xff765e;
const mint = 0x9cf1bd;
const dark = 0x26343b;
const bound = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const bodyOf = (a: ParkArena) => a.player.body as Phaser.Physics.Arcade.Body;

function arrow(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number, up: boolean) {
  const d = up ? -1 : 1;
  g.lineStyle(3, color, .98).lineBetween(x, y - 6*d, x, y + 5*d);
  g.lineBetween(x, y + 5*d, x - 5, y).lineBetween(x, y + 5*d, x + 5, y);
}

function frame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number) {
  const l=x-w/2, r=x+w/2, t=y-h/2, b=y+h/2;
  g.lineStyle(1,color,.52).strokeRect(l,t,w,h).lineStyle(4,color,1);
  for(const [xx,sx] of [[l,1],[r,-1]]) for(const [yy,sy] of [[t,1],[b,-1]]) {
    g.lineBetween(xx,yy,xx+sx*13,yy).lineBetween(xx,yy,xx,yy+sy*12);
  }
}

// The classifier fires on the recorded rectangle, even if the subject has left it.
function lookout(a: ParkArena): ParkMove {
  let late=false, round=0, shot=-1, px=0, py=0, locked=false, flashed=false, caught=false, emptyFrame=false;
  const guesses=['Mule deer','Black bear','Peregrine'];
  return {
    start(n, hard) { round=n;late=hard;shot=-1;emptyFrame=false; },
    tick(t) {
      const span=1800, index=Math.floor(t/span), clock=t%span;
      if(index >= (late ? 2 : 1)) return emptyFrame ? 'open' : 'repeat';
      if(index!==shot) { shot=index;locked=false;flashed=false; }
      const p=bodyOf(a), w=138, h=108;
      if(!locked) {
        px=bound(p.center.x,a.left+w/2,a.right-w/2);
        py=bound(p.center.y,155,a.floor-h/2);
        if(clock>=440) {locked=true;a.tone(698,.055);}
      }
      const print=clock>=1400;
      if (print && !flashed) {
        flashed=true;
        a.tone(156,.09);
        caught=p.right>px-w/2 && p.left<px+w/2 && p.bottom>py-h/2 && p.top<py+h/2;
        if (caught) a.hurt(26);
        else emptyFrame=true;
      }
      a.tell(print?'strike':'tell', print ? (caught?'Caught on film! Move after it locks.':'EMPTY FRAME! Iris jammed.') :
        locked ? guesses[(round+shot-1)%3]+'? 99% sure!  Leave the box.' : 'Camera tracking… keep moving.');
      frame(a.ink,px,py,w,h,print?hot:locked?amber:chalk);
      a.ink.lineStyle(1,locked?amber:chalk,.72).lineBetween(a.boss.x,a.boss.y-10,px,py);
      if(locked&&!print){
        const wash=bound((clock-440)/960,0,1);
        a.ink.fillStyle(amber,.12).fillRect(px-w/2,py-h/2,w,h*wash);
        a.ink.lineStyle(2,amber,.9).lineBetween(px-w/2,py-h/2+h*wash,px+w/2,py-h/2+h*wash);
      }
      if(print) {
        a.ink.fillStyle(chalk,clock<1520?.36:.13).fillRect(px-w/2,py-h/2,w,h);
      }
      return 'running';
    },
  };
}

function turbine(g: Phaser.GameObjects.Graphics,x:number,y:number,hotValve:boolean,progress:number) {
  const c=hotValve?amber:mint;
  g.fillStyle(dark,1).fillRoundedRect(x-26,y-9,52,9,3);
  g.lineStyle(2,c,1).strokeEllipse(x,y-7,46,10);
  g.strokeCircle(x,y-19,10);
  const angle=(hotValve?-.75:.75)*Math.PI+progress*.58*Math.PI;
  g.lineBetween(x,y-19,x+Math.cos(angle)*8,y-19+Math.sin(angle)*8);
  if(hotValve) g.fillStyle(amber,.93).fillTriangle(x-4,y-34,x+4,y-34,x,y-40);
  else g.lineStyle(2,mint,1).lineBetween(x-5,y-36,x-1,y-32).lineBetween(x-1,y-32,x+6,y-40);
}

function peakDemand(a: ParkArena): ParkMove {
  const laneWidth=(a.right-a.left)/4;
  const lanes=Array.from({length:4},(_,i)=>a.left+laneWidth*(i+.5));
  let valves:number[]=[],relief=0,launched=false,vented=false,started:number[]=[],damaged:number[]=[];
  return {
    start(round,late) {
      const nearest=bound(Math.floor((a.player.x-a.left)/laneWidth),0,3);
      valves=[nearest];
      if(late) valves.push((nearest+(round%2?1:3))%4);
      // One real relief valve can boost a jump towards the opened radiator.
      relief=lanes.reduce((best,x,i)=>valves.includes(i)?best:
        best<0||Math.abs(x-a.home)<Math.abs(lanes[best]-a.home)?i:best,-1);
      launched=false;vented=false;started=[];damaged=[];
    },
    tick(t) {
      const p=bodyOf(a),end=valves.length===2?2960:2490;
      if(t>=end && vented)return 'open';
      if(t>=end+2200)return 'repeat';
      a.tell(t<1250?'tell':t>=end?'reply':'strike',t<1250?
        (valves.length===2?'Two hot valves! Find a check mark.':'Cooling overload! Find a checked valve.'):
        vented?'Pressure falling! The radiator will open.':'Stand over a check mark to vent the rack.');
      for(const [i,x] of lanes.entries()){
        const index=valves.indexOf(i);
        const start=1250+Math.max(0,index)*440;
        const age=t-start,live=index>=0&&age>=0&&age<880;
        const half=laneWidth*.44;
        turbine(a.ink,x,a.floor,index>=0,Math.min(1,t/start));
        if(index<0 && t>=1050 && Math.abs(p.center.x-x)<laneWidth*.46 && p.bottom>a.floor-108) {
          if(!vented)a.tone(554,.1);
          vented=true;
        }
        if(index>=0&&t<start){
          a.ink.fillStyle(amber,.15).fillRect(x-half,a.floor-14,half*2,13);
          for(let k=-1;k<=1;k++)arrow(a.ink,x+k*half*.6,a.floor-42-(t%400)/26,amber,true);
        }
        if(live){
          if(!started.includes(i)){started.push(i);a.tone(147+index*42,.14);}
          const h=60+Math.sin(age/880*Math.PI)*160;
          a.ink.fillStyle(hot,.25).fillRect(x-half,a.floor-h,2*half,h);
          for(let k=0;k<7;k++){
            const lift=((age*.17+k*37)%h);
            a.ink.fillStyle(k%2?chalk:amber,.43).fillEllipse(x+Math.sin(k*2.3+age*.009)*half*.39,a.floor-lift,half*(.48+lift/390),15);
          }
          if(!damaged.includes(i)&&p.right>x-half&&p.left<x+half&&p.bottom>a.floor-h&&p.top<a.floor){
            damaged.push(i);a.hurt(26);
          }
        }else if(i===relief&&t>=1050){
          a.ink.lineStyle(2,mint,.6).strokeEllipse(x,a.floor-14,65,11);
          arrow(a.ink,x,a.floor-45-((t-1050)%450)/36,mint,true);
          if(!launched&&Math.abs(p.center.x-x)<42&&p.bottom>a.floor-70&&p.velocity.y< -225){
            a.player.setVelocityY(-444);launched=true;a.tone(493,.1);
          }
        }
      }
      return 'running';
    },
  };
}

// A floating reed and its wired copy can both look wet. Only the reed moves
// with the water; pressing it fools the pump into shutting itself down.
function buoy(g: Phaser.GameObjects.Graphics,x:number,y:number,real:boolean,progress:number,t:number) {
  const c=real?mint:amber;
  g.fillStyle(dark,.96).fillEllipse(x,y,82,13);
  g.lineStyle(2,c,.95).strokeEllipse(x,y-2,81,13);
  g.fillStyle(c,.2+.4*progress).fillRoundedRect(x-32,y-9,64,7,2);
  g.fillStyle(c,.95).fillRect(x-31,y-8,62*progress,4);
  if(real){
    const sway=Math.sin(t*.004)*2;
    g.lineStyle(3,c,1).lineBetween(x-20,y-6,x-23+sway,y-31).lineBetween(x-20,y-9,x-12+sway,y-23);
    g.fillStyle(c,1).fillEllipse(x-23+sway,y-31,4,13);
    arrow(g,x+6,y-26,c,false);
  }else{
    g.lineStyle(2,c,1).strokeRect(x-7,y-25,14,12).lineBetween(x,y-13,x,y-5);
    g.lineBetween(x-4,y-21,x+4,y-17).lineBetween(x-4,y-17,x+4,y-21);
  }
}

function proxyPump(a: ParkArena): ParkMove {
  // Both gauge centres leave room for Minty to stand beyond the armored body's reach.
  const gauges=[a.home-225,a.home-113];
  let gauge=0,late=false,charge=0,tripped=-1,hit=false,bossStart=0;
  return {
    start(round,hard) {
      gauge=(round-1)%2;late=hard;charge=0;tripped=-1;hit=false;bossStart=a.boss.x;
      a.boss.setData('parkGaugeX',gauges[gauge]);
    },
    tick(t,dt) {
      const p=bodyOf(a),realX=gauges[gauge],fakeX=gauges[1-gauge];
      const onReed=Math.abs(p.center.x-realX)<43&&p.bottom>a.floor-19;
      if(onReed && tripped<0)charge=Math.min(1,charge+dt/340);
      else if(tripped<0)charge=Math.max(0,charge-dt/380);
      const waveStart=1440,waveDuration=1850;
      const position=bound((t-waveStart)/waveDuration,0,1);
      const wx=a.right+24-(a.right-a.left+48)*position;
      const high=late?51:35;
      a.ink.fillStyle(0x438c93,.24).fillRect(a.left,a.floor-8-(1-position)*8,a.right-a.left,18);
      buoy(a.ink,realX,a.floor-5+Math.sin(t*.005)*2,true,charge,t);
      if(late)buoy(a.ink,fakeX,a.floor-5,false,0,t);
      if(!late||tripped>=0)a.ink.lineStyle(1,mint,.5).lineBetween(realX+30,a.floor-4,a.boss.x,a.boss.y+15);
      if(tripped<0 && charge>=1) {
        tripped=t;bossStart=a.boss.x;a.tone(349,.1);
      }
      if(tripped>=0){
        const done=Math.min(1,(t-tripped)/540);
        // Park just beside the pad, close enough to jump on without touching it from the side.
        const target=Math.min(a.home+28,realX+101);
        a.moveBoss(bossStart+(target-bossStart)*done);
        a.tell('reply','Sensor says FULL! The pump is shutting down.');
        return done>=1?'open':'running';
      }
      a.moveBoss(bossStart+(a.home-bossStart)*Math.min(1,t/950));
      if(t<waveStart){
        a.tell('tell',late?'Two gauges. Stand on the one with a reed.':'Stand on the reed gauge to fool the pump.');
        a.ink.lineStyle(2,amber,.8).lineBetween(a.right-7,a.floor-high,a.right-7,a.floor);
        for(let j=0;j<3;j++)a.ink.fillStyle(amber,.6).fillTriangle(a.right-j*11-6,a.floor-20,a.right-j*11+1,a.floor-25,a.right-j*11+1,a.floor-15);
      }else if(t<waveStart+waveDuration){
        a.tell('strike','Hop the drain surge or stand on the reed gauge.');
        a.ink.fillStyle(0x49a5aa,.88).fillTriangle(wx-18,a.floor,wx+6,a.floor-high,wx+23,a.floor);
        a.ink.lineStyle(3,0xdaf5cf,1).lineBetween(wx-18,a.floor,wx+6,a.floor-high).lineBetween(wx+6,a.floor-high,wx+12,a.floor-high+6);
        if(!hit&&!onReed&&Math.abs(p.center.x-wx)<31&&p.bottom>a.floor-high+3){
          hit=true;a.hurt(25);
        }
      }else{
        a.tell('reply','The pump is priming. Weigh down the reed gauge.');
      }
      return t>4540?'repeat':'running';
    },
  };
}

function echoChamber(a: ParkArena): ParkMove {
  let lows:boolean[]=[],played:number[]=[],hits:number[]=[],lastVy=0;
  return {
    start(round,late){
      const firstLow=round%2===1;
      lows=late?[firstLow,!firstLow]:[firstLow];played=[];hits=[];
      lastVy=bodyOf(a).velocity.y;
    },
    tick(t){
      const p=bodyOf(a),travel=(a.right-a.left+72)/.33;
      const replyAt=1100+(lows.length-1)*1280+travel+100;
      const justJumped=p.velocity.y< -180&&lastVy-p.velocity.y>90;
      lastVy=p.velocity.y;
      if(t>=replyAt){
        a.tell('reply','YOUR NOTE!  Jump in the quiet.');
        const radius=21+((t-replyAt)%700)/21;
        a.ink.lineStyle(3,mint,.88).strokeCircle(a.boss.x,a.boss.y-9,radius);
        arrow(a.ink,a.boss.x-45,a.boss.y-62,mint,true);
        if(justJumped) {a.tone(659,.13);return 'open';}
        return t>replyAt+2650?'repeat':'running';
      }
      const phrase=lows.map(low=>low?'LOW':'HIGH').join('  →  ');
      a.tell(t<1100?'tell':'strike',phrase+'   ·   Hop LOW / stay under HIGH.');
      for(const [i,low] of lows.entries()){
        const age=t-1100-i*1280;
        const y=low?a.floor-21:a.floor-97;
        if(age<0){
          const x=a.right-18-i*28;
          a.ink.lineStyle(2,amber,.95).strokeRoundedRect(x-10,y-13,20,25,3);
          arrow(a.ink,x,y,amber,low);
        }else if(age<=travel){
          if(!played.includes(i)){played.push(i);a.tone(low?262:622,.17);}
          const x=a.right+36-age*.33, half=low?20:17;
          a.ink.fillStyle(low?0xe79364:0x99bde7,.30).fillEllipse(x,y,36,half*2+5);
          for(let j=0;j<3;j++)a.ink.lineStyle(3,j===1?chalk:hot,.92).strokeEllipse(x+j*7-5,y,10+4*j,half*2-4*j);
          arrow(a.ink,x,y, chalk,low);
          if(!hits.includes(i)&&p.right>x-12&&p.left<x+15&&p.bottom>y-half&&p.top<y+half){
            hits.push(i);a.hurt(23);
          }
        }
      }
      return 'running';
    },
  };
}

export function parkMove(level:number,arena:ParkArena):ParkMove {
  switch(level) {
    case 22:return lookout(arena);
    case 23:return peakDemand(arena);
    case 24:return proxyPump(arena);
    case 25:return echoChamber(arena);
    default:throw new RangeError('No park boss for level '+level);
  }
}
