// Small, stroked and shaded pieces for the site's transparent bird illustrations.
// All drawing coordinates are artwork units, independent of either exported size.
export function mix(a,b,t) {
  const ac=parseInt(a.slice(1),16),bc=parseInt(b.slice(1),16);
  const ch=s=>Math.round(((ac>>s)&255)*(1-t)+((bc>>s)&255)*t).toString(16).padStart(2,'0');
  return '#'+ch(16)+ch(8)+ch(0);
}
export function seedFor(s) {return Array.from(s).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);}
export function random(seed) {let n=seed;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
export const fmt=n=>Number(n.toFixed(2));
export const ink='#3c3432';
export const path=(d,fill,stroke=ink,width=1.15)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
export const pen=(d,color,width=1)=>path(d,'none',color,width);
export const oval=(x,y,rx,ry,fill,stroke='none',w=1)=>`<ellipse cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
export const group=(transform,content)=>`<g transform="${transform}">${content}</g>`;
export const at=(x,y,content)=>group(`translate(${fmt(x)} ${fmt(y)})`,content);
export const rotated=(r,content)=>group(`rotate(${fmt(r)})`,content);
export const scale=(x,y,content)=>group(`scale(${fmt(x)} ${fmt(y)})`,content);
export const is=(s,...words)=>words.some(w=>s.includes(w));

export function paintDefs(c) {
  const colors={back:c.back,breast:c.breast,wing:c.wing,head:c.head,tail:c.tail,bill:c.bill,chick:c.chick};
  return Object.entries(colors).map(([key,c])=>`<linearGradient id="p-${key}" x1="0%" y1="0%" x2="67%" y2="100%"><stop offset="0" stop-color="${mix(c,'#fff3d5',.15)}"/><stop offset=".47" stop-color="${c}"/><stop offset="1" stop-color="${mix(c,'#343045',.15)}"/></linearGradient>`).join('');
}
export const wash=k=>'url(#p-'+k+')';

export function legs(color,span,leg,mode,predator=false) {
  const claw=mix(color,'#3a332c',.58),lit=mix(color,'#fff0c8',.37);
  const each=(sx,dy,step,far)=>{
    const k=far?.9:1,st=far?mix(color,'#484147',.32):color;
    const a=step,b=leg+dy;
    let v=pen(`M0 0 Q2 ${fmt(b*.44)} ${fmt(a)} ${fmt(b)}`,claw,predator?4.7:3.1);
    v+=pen(`M0 0 Q2 ${fmt(b*.44)} ${fmt(a)} ${fmt(b)}`,st,predator?3.1:2);
    for(const [i,dx] of [-6,4,9].entries()) {
      const ey=b+2+(i%2)*2;
      v+=pen(`M${fmt(a)} ${fmt(b-1)} Q${fmt(a+dx*.5)} ${fmt(b-2)} ${fmt(a+dx)} ${fmt(ey)} q1 1 1 2`,claw,predator?2.5:1.6);
      v+=pen(`M${fmt(a)} ${fmt(b-1)} Q${fmt(a+dx*.5)} ${fmt(b-2)} ${fmt(a+dx-1)} ${fmt(ey-1)}`,lit,predator?1.4:.85);
    }
    return at(sx,0,scale(k,k,v));
  };
  if(mode==='flight')return scale(1,.55,each(-span,-2,-6,true)+each(span,0,-8,false));
  return each(-span,mode==='step'?-3:0,mode==='step'?-9:0,true)+each(span,0,mode==='step'?5:1,false);
}

export function feather(x1,y1,x2,y2,breadth,fill,edge=ink) {
  const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
  const pt=(f,off)=>fmt(x1+dx*f+nx*off)+' '+fmt(y1+dy*f+ny*off);
  return path(`M${pt(0,0)} Q${pt(.32,breadth)} ${pt(.73,breadth*.56)} Q${pt(.97,breadth*.28)} ${pt(1,0)} Q${pt(.87,-breadth*.45)} ${pt(.48,-breadth*.64)} Q${pt(.17,-breadth*.77)} ${pt(0,0)}Z`,fill,edge,.85)
    +pen(`M${pt(.12,0)} Q${pt(.55,breadth*.10)} ${pt(.92,0)}`,mix(edge,'#c0abad',.34),.52);
}

export function tail(b,shape,pose,seed,juvenile=false) {
  const {colors:c}=b, field=(b.silhouette?.tail||'')+' '+b.scientific;
  const streamer=is(field.toLowerCase(),'stream','racket','terpsiphone');
  const billow=pose==='display'||pose==='fan', fan=billow?1.45:.62;
  let tailLen=shape.tail, width=shape.tw;
  if(is(field.toLowerCase(),'wedge','long','graduat')) tailLen*=1.08;
  if(is(field.toLowerCase(),'round','square','stub')) tailLen*=.91;
  const out=[];
  const fork=is(field.toLowerCase(),'fork','split')||/Elanoides|Milvus milvus/.test(b.scientific);
  const wedge=is(field.toLowerCase(),'wedge','diamond');
  for(let i=0;i<5;i++) {
    const index=Math.abs(i-2),len=tailLen*(fork?.67+index*(/Elanoides/.test(b.scientific)?.265:.17):
      1-index*(streamer?.13:wedge?.17:.055));
    const tipX=-len+index*3,tipY=shape.drop+((i-2)*width*(fork?.94:.54))*fan;
    const rounded=/round|square|spatulat/.test(field.toLowerCase())&&!streamer;
    const paint=mix(c.tail,c.wingtip,i*.085);
    if(rounded) {
      const base=-2+(i-2)*2;
      out.push(path(`M-6 ${fmt(base-2)} Q${fmt(tipX*.40)} ${fmt(tipY*.45-width*.26)} ${fmt(tipX+2)} ${fmt(tipY-width*.24)}
        Q${fmt(tipX-4)} ${fmt(tipY+width*.14)} ${fmt(tipX+1)} ${fmt(tipY+width*.32)}
        Q${fmt(tipX*.44)} ${fmt(tipY*.62+width*.23)} -5 ${fmt(base+2)}Z`,paint,ink,.78));
    } else out.push(feather(-6,-2+(i-2)*2,tipX,tipY,width*.47,paint));
    if(is(b.markings.join(' ').toLowerCase(),'tail-tip','tail-band','white-tip','banded-tail','white tail','tail-bar')) {
      out.push(pen(`M${fmt(tipX+5)} ${fmt(tipY-1.8)} l4 -1.9`,mix(c.accent,'#fff4d7',.5),2.1));
    }
  }
  if(streamer&&!juvenile) {
    out.push(pen(`M-32 5 Q-64 15 -85 35 T-122 64`,c.tail,3),pen('M-29 8 Q-58 28 -87 43 T-109 72',c.tail,2.4));
  }
  if(b.family==='raptor' && /lammergeier|beardedvulture/.test(b.id)) out.push(feather(-6,0,-tailLen*1.12,shape.drop+3,width*.35,c.wingtip));
  return rotated(pose==='forage'?-19:pose==='fan'?24:(seed%5)-2,out.join(''));
}

export function foldedWing(b,shape,pose) {
  const c=b.colors,wing=shape.wing,wide=shape.ww,marks=b.markings.join(' ').toLowerCase();
  const parrot=['macaw','parakeet','kea','kakapo'].includes(b.family);
  const pale=mix(c.wing,'#fff5cc',.28),shadow=mix(c.wingtip,'#463444',.15);
  let parts='';
  for(let i=0;i<5;i++) {
    const outer=parrot&&is(marks,'wing-panels','blue-wings')?c.accent:c.wingtip;
    parts+=feather(2,-3+i*1.25,-wing+i*2.8,wide*.78+i*2.1,wide*.27,
      mix(outer,c.wing,.05+i*.08),shadow);
  }
  parts+=path(`M4 -10 Q${fmt(-wing*.30)} ${fmt(-wide*.77)} ${fmt(-wing*.54)} ${fmt(-wide*.02)}
    Q${fmt(-wing*.74)} ${fmt(wide*.47)} ${fmt(-wing*.88)} ${fmt(wide*.85)}
    Q${fmt(-wing*.51)} ${fmt(wide*.92)} -8 ${fmt(wide*.54)} Q9 5 4 -10Z`,wash('wing'),shadow,1);
  for(let row=0;row<2;row++) for(let i=0;i<4;i++) {
    const sx=-4-i*wing*.115-row*2,sy=wide*(-.24+i*.105+row*.28);
    const tone=parrot&&row===1&&is(marks,'wing-band','tricolor','yellow-wing','red-wing','scarlet','shoulder','shoulder-patch')?c.accent:mix(c.wing,pale,.17+row*.1);
    parts+=path(`M${fmt(sx+4)} ${fmt(sy-3)} q-4 -2 -9 3 q-3 3 -5 5 q9 0 14 -8Z`,tone,mix(tone,shadow,.24),.5);
  }
  if(is(marks,'wing-panels','blue-wings')&&parrot) {
    // The lower third of a scarlet macaw's wing is genuinely blue, well past the yellow coverts.
    if(/Ara macao/.test(b.scientific))for(let i=0;i<4;i++)
      parts+=feather(-wing*.46-i*1.5,wide*.43+i*2,-wing+i*2,wide*.76+i*2.2,3.5,
        mix(c.accent,'#21476c',i*.12),mix(c.accent,ink,.55));
    parts+=feather(1,-6,-wing*.40,wide*.34,wide*.30,c.back,mix(c.back,ink,.32));
  }
  if(b.family==='kakapo'||b.family==='kea') {
    const fleck=mix(c.wing,ink,b.family==='kakapo'?.62:.45);
    for(let row=0;row<3;row++)for(let i=0;i<4;i++){
      const x=-7-i*wing*.12-row*2.4,y=-7+i*2.7+row*3.2;
      parts+=pen(`M${fmt(x)} ${fmt(y)} q-2 3 -4.5 2.7`,fleck,.96);
    }
  }
  if(is(marks,'wingbar','wing-bar','wing bar','wingstripe','wing-stripe','wing-patch','white wing','shoulder','wing band','barred-wing','spotted-wing')) {
    const bars=b.family==='hoopoe'?4:is(marks,'double','bars','two','barred')?2:1;
    for(let i=0;i<bars;i++)parts+=pen(`M${fmt(-5-i*wing*.11)} ${fmt(.5+i*2.25)} q${fmt(-wing*.14)} 5 ${fmt(-wing*.30)} 6`,c.accent,b.family==='hoopoe'?2.8:2.5);
  }
  if(b.family==='hoopoe') {
    const edge=mix(ink,'#141820',.55);
    for(let i=0;i<5;i++) {
      const x=-wing*(.20+i*.137),y=-wide*.31+i*wide*.22;
      parts+=pen(`M${fmt(x+3)} ${fmt(y)} q-1 4 6 8`,edge,4.45-i*.46);
      parts+=pen(`M${fmt(x+1)} ${fmt(y+1)} q-1 4 6 8`,'#f7e9d0',3.2-i*.33);
    }
  }
  return rotated(pose==='preen'?-48:pose==='spread'?20:0,parts);
}

export function openWing(b,shape,attitude,far=false) {
  const c=b.colors,under=b.family==='kea'&&!far?'#db7733':c.wing;
  const long=shape.wing*1.60, breadth=shape.ww*1.6;
  const p=far?mix(c.back,'#6b6470',.28):under, edge=mix(c.wingtip,'#4e3841',.25);
  let parts='';
  const extended = attitude==='fly-mid';
  for(let i=0;i<8;i++) {
    const f=i/7,tx=-long*(1-f*.36),ty=-breadth*(.86-f*1.68)-(extended?1:8);
    parts+=feather(-5-f*9,-3+f*8,tx,ty,7+f*2.2,mix(c.wingtip,p,.13+f*.44),edge);
  }
  parts+=path(`M4 -4 Q-12 -26 ${fmt(-long*.45)} -22 Q${fmt(-long*.69)} -18 ${fmt(-long*.83)} -8
    Q${fmt(-long*.53)} 15 -16 16 Q4 14 4 -4Z`,p,edge,1.2);
  for(let i=0;i<6;i++) parts+=feather(-9-i*2,-4+i*2,-long*(.66-.038*i),-15+i*5.0,5.4,mix(p,c.accent,.13+(i%3)*.06),mix(p,edge,.35));
  const angle=attitude==='fly-up'?69:attitude==='fly-down'?-51:7;
  return rotated(angle+(far?22:0),scale(far?.82:1,far?.90:1,parts));
}
