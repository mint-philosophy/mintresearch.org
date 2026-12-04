import { at, feather, fmt, foldedWing, ink, is, legs, mix, openWing, oval, paintDefs,
  path, pen, random, rotated, scale, seedFor, tail, wash } from './art-feathers.mjs';
import { faceArt, profile } from './art-faces.mjs';

const standard=['idle','display','forage','puffed','doting','fly-up','fly-mid','fly-down','egg','egg-hatching',
  'chick-walking','chick-preening','chick-puffed'];
export const posesFor=b=>[...new Set([...standard,...b.poses.map(p=>p.id)])];

function belly(b,sh,seed,downy=false,puffed=false) {
  const c=b.colors,rng=random(seed),{rx,ry}=sh,m=b.markings.join(' ').toLowerCase();
  const feathering=puffed||downy;
  const back=downy?mix(c.chick,c.back,.48):wash('back');
  const bellyTone=downy?mix(c.chick,c.breast,.53):c.breast;
  const edge=mix(c.back,ink,.65);
  let shell='';
  if(feathering) {
    const n=downy?58:42,points=[];
    for(let i=0;i<n;i++) {
      const a=2*Math.PI*i/n,t=1+(rng()*.048+.022)*(i%3===0?1:0);
      const xx=Math.cos(a)*rx*t-(Math.sin(a)+.22)*3.4,yy=Math.sin(a)*ry*t;
      points.push(fmt(xx)+' '+fmt(yy));
    }
    shell='M'+points.join(' L')+'Z';
  } else {
    shell=`M${fmt(-rx*.85)} ${fmt(ry*.54)} Q${fmt(-rx*1.16)} ${fmt(ry*.30)} ${fmt(-rx*.85)} ${fmt(-ry*.28)}
      Q${fmt(-rx*.76)} ${fmt(-ry*.75)} ${fmt(-rx*.22)} ${fmt(-ry*.91)} Q${fmt(rx*.52)} ${fmt(-ry*1.25)} ${fmt(rx*.89)} ${fmt(-ry*.58)}
      Q${fmt(rx*1.27)} ${fmt(ry*.01)} ${fmt(rx*.67)} ${fmt(ry*.65)} Q${fmt(rx*.32)} ${fmt(ry*1.23)} ${fmt(-rx*.43)} ${fmt(ry*.88)}
      Q${fmt(-rx*.65)} ${fmt(ry*.85)} ${fmt(-rx*.85)} ${fmt(ry*.54)}Z`;
  }
  let a=path(shell,back,edge,1.3);
  const clip=downy?'fluffClip':'torsoClip';
  a+=`<clipPath id="${clip}"><path d="${shell}"/></clipPath><g clip-path="url(#${clip})">`;
  const bibbed=/^Ramphastos/.test(b.scientific)||b.family==='kingfisher';
  a+=path(`M${fmt(-rx*.65)} ${fmt(ry*.83)} Q${fmt(rx*.12)} ${fmt(ry*.77)} ${fmt(rx*.25)} ${fmt(-ry*.47)}
    Q${fmt(rx*.44)} ${fmt(-ry*1.22)} ${fmt(rx*1.26)} ${fmt(-ry*1.17)} V${fmt(ry*1.5)} H${fmt(-rx*1.12)}Z`,
    bibbed?(b.family==='kingfisher'?mix(c.head,c.breast,.13):mix(c.back,bellyTone,.07)):bellyTone,'none');
  if(is(m,'throat-bib','throat-patch','white-throat','throat-link','bib','gorget')) {
    const bib=bibbed||b.family==='hornbill'?c.breast:is(m,'white-throat','white-bib')?'#f4edda':mix(c.accent,c.breast,.15);
    a+=path(`M${fmt(rx*.25)} ${fmt(-ry*.96)} Q${fmt(rx*.78)} ${fmt(-ry*.80)} ${fmt(rx*1.25)} ${fmt(-ry*.79)}
      L${fmt(rx*1.28)} ${fmt(ry*.08)} Q${fmt(rx*.79)} ${fmt(ry*.30)} ${fmt(rx*.40)} ${fmt(-ry*.04)}Z`,downy?mix(bib,c.chick,.27):bib,'none');
  }
  if(is(m,'chest-band','belly-band','breast-band','collar','neck-ring')) {
    a+=pen(`M${fmt(rx*.17)} ${fmt(ry*.02)} Q${fmt(rx*.62)} ${fmt(ry*.20)} ${fmt(rx*1.15)} ${fmt(-ry*.06)}`,
      downy?mix(c.accent,c.chick,.30):c.accent,downy?3.6:5.5);
  }
  if(is(m,'belly-spot','flank-patch','vent','rump')) {
    a+=oval(is(m,'belly-spot')?rx*.62:-rx*.65,ry*(is(m,'belly-spot')?.45:.64),rx*.29,ry*.14,
      downy?mix(c.accent,c.chick,.37):c.accent);
  }
  if(is(m,'bar','mottle','speck','streak','scale','scallop','spots')||b.family==='kakapo'||b.family==='kea') {
    for(let i=0;i<(downy?20:38);i++) {
      const x=(rng()*1.85-.87)*rx,y=(rng()*1.85-.84)*ry;
      a+=pen(`M${fmt(x)} ${fmt(y)} q2 2 4 .2`,mix(bellyTone,edge,.27+(i%3)*.055),downy?.9:1.05);
    }
  }
  if(downy||puffed) {
    const pale=mix(bellyTone,'#fff4d7',.50),shade=mix(c.chick,edge,.25);
    for(let i=0;i<(downy?170:49);i++) {
      const x=(rng()*2-1)*rx,y=(rng()*2-1)*ry;
      if(x*x/(rx*rx)+y*y/(ry*ry)>.97)continue;
      const dx=(x/rx)*2.2-1.1,dy=.7+rng()*2.2;
      a+=pen(`M${fmt(x)} ${fmt(y)} q${fmt(dx*.7)} .7 ${fmt(dx)} ${fmt(dy)}`,i%3===0?shade:mix(pale,bellyTone,.4),.38+rng()*.32);
    }
  }
  a+='</g>';
  if(downy) for(let i=0;i<43;i++) {
    const th=(i*8.2+rng()*5)*Math.PI/180,xx=Math.cos(th),yy=Math.sin(th);
    const x=xx*rx-(yy+.22)*3.4,y=yy*ry;
    a+=pen(`M${fmt(x-xx*1.1)} ${fmt(y-yy*1.2)} q${fmt(xx*1.1-1)} ${fmt(yy*1.75)} ${fmt(xx*(2+rng()*1.8)-1)} ${fmt(yy*(2+rng()*2))}`,
      i%4===0?mix(c.chick,edge,.39):mix(c.chick,'#fff1da',.38),.48+rng()*.19);
  }
  return a;
}

function egg(b,seed,hatch) {
  const rng=random(seed); const white=['macaw','parakeet','toucan','hornbill','kingfisher','hoopoe','kea','kakapo'].includes(b.family);
  const shell=white?'#efe6d0':mix('#d7c7a6',b.colors.chick,.12);
  const e='M0 -30 C12 -30 23 -4 23 11 C23 37 -22 37 -22 12 C-22 -3 -13 -30 0 -30Z';
  let art=path(e,shell,'#75665a',1.2);
  art+=path('M-10 -19 Q-18 -3 -16 13 Q-13 22 -10 23 Q-19 19 -19 12 Q-20 -3 -10 -19Z',mix(shell,'#c1aaa2',.43),'none');
  art+=pen('M4 -22 Q12 -15 15 -5',mix(shell,'#fffbee',.83),2.3);
  if(!white)for(let i=0;i<22;i++){const y=rng()*42-18,x=(rng()-.5)*(34-Math.abs(y)*.25);art+=oval(x,y,1.2+rng()*1.2,.6+rng(),mix(shell,'#776459',.31));}
  if(!hatch)return rotated(-8+seed%16,art);
  const sh=profile(b,seed);
  const peek=at(-2,-11,scale(.81,.83,faceArt(chickPalette(b),{...sh,hr:15.7,hv:14.6},{chick:true,tilt:-5})));
  return rotated(-11,art)+peek+path('M-22 1 L-17 5 L-12 1 L-6 9 L-1 3 L5 8 L10 0 L16 5 L22 0 Q25 30 2 30 Q-21 31 -22 1Z',shell,'#74635a',1.3)
    +pen('M-16 10 q-1 11 6 13',mix(shell,'#fffaf1',.7),1.6)
    +rotated(11,at(-10,-28,path('M-12 6 Q-13 -5 -4 -10 Q7 -15 15 -4 L11 -3 L8 -5 L4 1 L-1 -2 L-5 4 L-9 2Z',shell,'#796b5c',1.1)));
}

const chickPigments={
  cream:'#efe2c1',ivory:'#e7d5ae',chalk:'#eee6d9',white:'#eee9dc',butter:'#e7c565',yellow:'#ddbd5c',
  gold:'#d4a342',ochre:'#ba8c4d',apricot:'#e5ac72',peach:'#e6aa89',tan:'#bd9c77',
  rust:'#ae7153',russet:'#96614d',chestnut:'#8d5a4c',cinnamon:'#bb8465',red:'#bd695c',cranberry:'#983e52',
  chocolate:'#704d3d',brown:'#826d5a',sooty:'#4d4b49',smoky:'#7a7272',dusky:'#686569',black:'#39363b',coal:'#454045',
  silver:'#b7b6b4',grey:'#8c9191',gray:'#8c9191',charcoal:'#525255',olive:'#858753',moss:'#9a9e62',
  mint:'#8eb994',green:'#7b9a6c',blue:'#739ab0',turquoise:'#78a5a2',plum:'#977482',pink:'#c99385',
};
function chickPalette(b) {
  const note=b.chickMark.toLowerCase(), palette={...b.colors};
  const read=(nouns,fallback)=>{
    const match=new RegExp('('+Object.keys(chickPigments).join('|')+')[- ]+(?:(?:little|tiny|short|baby|soft|coloured|colored|downy) )?(?:'+nouns+')').exec(note);
    return match?chickPigments[match[1]]:fallback;
  };
  palette.head=read('head|hood|cap|crown',palette.head);
  palette.chick=read('down|tummy|belly|fluff|coat',palette.chick);
  palette.bill=read('bill|beak|mandible',mix(palette.bill,palette.chick,.11));
  palette.billTip=read('tip',palette.billTip);
  palette.face=read('cheek|chin|eye patch|eyebrow|face',palette.face);
  return {...b,colors:palette};
}

function juvenile(adult,pose,seed,feetOnly=false) {
  const b=chickPalette(adult);
  const c=b.colors,s=profile(b,seed), puff=pose==='chick-puffed',preen=pose==='chick-preening';
  const sh={...s,rx:s.rx*.69+6+(puff?3:0),ry:s.ry*.42+9+(puff?3:0),hr:s.hr*.58+7.5,hv:s.hv*.54+7.5,tail:s.tail*.30,tw:s.tw*.49+1,drop:s.drop*.23,wing:s.wing*.40+3,ww:s.ww*.55};
  const faceX=sh.rx*.49+(preen?-6:0),faceY=-sh.ry*.62-(puff?3:1);
  const fluffy=mix(c.chick,c.head,.38);
  const tid=at(-sh.rx*.58,sh.ry*.22,tail(b,sh,puff?'fan':pose,seed,true));
  const feet=at(0,sh.ry*.82,legs(c.feet,sh.rx*.28,Math.max(5,s.leg*.52),!puff&&!preen?'step':'idle',b.family==='raptor'));
  if(feetOnly)return feet;
  let plumage=belly(b,sh,seed+31,true,true);
  const wingColor={...c,wing:mix(c.wing,c.chick,.43),wingtip:mix(c.wingtip,c.chick,.49)};
  const cover={...b,colors:wingColor};
  plumage+=at(-sh.rx*.13,sh.ry*.04,scale(.85,.80,rotated(preen?-55:puff?-11:12,foldedWing(cover,sh,pose))));
  const hd=faceArt(b,sh,{chick:true,pose,seed,tilt:preen?43:puff?-6:-10+(seed%13)});
  let frizz='';const rnd=random(seed+97);
  for(let i=0;i<27;i++) {
    const t=(-168+rnd()*130)*Math.PI/180;
    const x=faceX+Math.cos(t)*sh.hr*.95,y=faceY+Math.sin(t)*sh.hv*.94;
    frizz+=pen(`M${fmt(x)} ${fmt(y+1)} q${fmt(-.4-rnd()*1.6)} -2 ${fmt(-.4-rnd()*2)} ${fmt(-1.4-rnd()*2.1)}`,i%3===0?mix(fluffy,ink,.20):mix(fluffy,'#fff3d8',.5),.59);
  }
  let a=tid+feet+plumage+at(faceX,faceY,hd)+frizz;
  if(preen) for(let i=0;i<3;i++)a+=feather(-5+i*2,-1,faceX+1-i*3,faceY+12-i*2,2.5,wingColor.wingtip);
  return a;
}

const poseStyle={
  idle:[0,0,0],display:[-5,-10,-3],forage:[26,33,5],puffed:[-6,-3,0],doting:[8,22,4],
  crouch:[20,26,7],reach:[-14,-25,0],toss:[-18,-34,-3],pry:[28,35,6],raise:[-11,-31,-3],
  fan:[-5,-10,0],turn:[-9,-27,0],balance:[-14,9,-4],bow:[26,35,8],listen:[-5,-21,-5],
  stride:[8,0,-2],hang:[139,16,-3],glide:[-24,5,-7],shake:[-8,18,0],dig:[38,44,4],
};

function smallProp(b,kind,x,y) {
  if(!['pry','toss','dig','balance'].includes(kind))return '';
  if(kind==='balance')return at(x,y,rotated(-17,path('M-29 -1 Q-14 -4 6 -2 L25 -7 L11 -1 L22 1 Q-6 0 -28 3Z','#9b7950','#615246',1)));
  if(kind==='dig')return at(x,y,pen('M-8 2 q4 -3 7 .5 m3 -4 3 -2 m4 5 3 -1','#aa9066',1.6));
  const food=b.family==='raptor'?'#c5ae8c':b.family==='toucan'||b.family==='hornbill'?'#bd6553':'#b38b53';
  return at(x,y,oval(0,0,3.8,3.2,food,mix(food,ink,.61),.7)+pen('M-1 -3 q.2 -2 1 -2','#786342',.8));
}

export function illustrate(b,pose,feetOnly=false) {
  const seed=seedFor(b.id),poseSeed=seedFor(b.id+'/'+pose),c=b.colors,s=profile(b,seed);
  let art='';
  if(pose.startsWith('egg')) {
    if(feetOnly)return null;
    art=egg(b,seed,pose==='egg-hatching');
  } else if(pose.startsWith('chick-'))art=juvenile(b,pose,seed,feetOnly);
  else {
    const custom=b.poses.find(v=>v.id===pose);
    const kind=custom?.kind||pose,[angle,headTilt,lean]=poseStyle[kind]||poseStyle.idle;
    const flight=pose.startsWith('fly-')||kind==='glide';
    if(feetOnly&&flight)return null;
    const attitude=kind==='glide'?'fly-mid':pose;
    const puff=pose==='puffed'||kind==='shake',spread=kind==='fan'||pose==='display';
    const sh={...s,rx:s.rx*(puff?1.31:1),ry:s.ry*(puff?1.06:kind==='crouch'?.86:1),
      wing:s.wing*(flight&&b.family==='kakapo'?.55:1)};
    const longStride=kind==='stride'||kind==='balance'||kind==='dig';
    const restTilt=b.family==='kakapo'?9:b.family==='kingfisher'?-6:b.family==='raptor'?-6:b.family==='cuckoo'?10:0;
    // A travelling bird stretches forwards, compensating at the neck so its
    // eye and bill stay level as the shoulders turn through the wingbeat.
    const bodyAngle=flight?(attitude==='fly-up'?23:attitude==='fly-down'?35:30):angle+restTilt+(custom?(poseSeed%11)-5:0);
    const headY=sh.hy+(puff?8:0)+lean+(flight?10:kind==='reach'?-3:kind==='turn'?4:0);
    const headX=sh.hx+(puff?-2:0)+(flight?10:kind==='reach'?4:kind==='turn'?-9:0);
    const feet=at(-1,sh.ry*.80,legs(c.feet,sh.rx*.32,sh.leg,flight?'flight':longStride?'step':'idle',b.family==='raptor'));
    const tailArt=at(-sh.rx*.57,sh.ry*.35,tail(b,sh,spread?'fan':kind,seed));
    const far=flight?at(-7,-8,openWing(b,sh,attitude,true)):'';
    let grown=far+tailArt+(flight?'':feet)+belly(b,sh,seed,false,puff);
    if(pose==='display')grown+=at(-sh.rx*.28,-6,scale(.75,.81,openWing(b,sh,'fly-up',true)));
    grown+=flight?at(-sh.rx*.08,-7,openWing(b,sh,attitude)):at(-sh.rx*.05,-4,foldedWing(b,sh,spread?'spread':kind));
    if(flight)grown+=at(-6,sh.ry*.51,legs(c.feet,sh.rx*.17,7,'flight',b.family==='raptor'));
    const head=faceArt(b,sh,{pose:kind,seed,tilt:flight?-bodyAngle+(attitude==='fly-down'?5:attitude==='fly-up'?-4:0):headTilt+(custom?(poseSeed%7)-3:0)});
    grown+=at(headX,headY,kind==='turn'?scale(-1,1,head):head);
    if(kind==='hang')grown+=at(3,sh.ry*.80+sh.leg,rotated(-37,
      path('M-20 0 Q1 -4 23 0 L29 -3 L25 1 Q-1 -1 -21 3Z','#997951','#69533d',.9)));
    grown+=smallProp(b,kind,kind==='balance'?0:headX+sh.hr+12,kind==='balance'?sh.ry+sh.leg*.70:headY+(kind==='toss'?-36:22));
    art=rotated(bodyAngle,grown);
    if(pose==='doting')art+=at(sh.rx+24,sh.ry+3,scale(.48,.48,juvenile(b,'chick-puffed',seed)));
    // Registration uses the parent's own toes, including when its chick is in the picture.
    if(feetOnly)art=rotated(bodyAngle,feet);
  }
  // A narrow warm outline keeps the little silhouettes readable on both the
  // dark site and the light aviary backgrounds, including the thin crest tips.
  const keyline='<filter id="rim" x="-15%" y="-15%" width="130%" height="130%"><feMorphology in="SourceAlpha" operator="dilate" radius=".7" result="edge"/><feFlood flood-color="#efdfc1" flood-opacity=".83" result="tint"/><feComposite in="tint" in2="edge" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="476" height="408" viewBox="-178 -152 350 300"><defs>${paintDefs(c)}${keyline}</defs><g filter="url(#rim)">${art}</g></svg>`;
}
