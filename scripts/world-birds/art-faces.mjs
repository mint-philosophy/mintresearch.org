import { at, feather, fmt, group, ink, is, mix, oval, path, pen, rotated, scale, wash } from './art-feathers.mjs';

// Profile geometry: body half widths, head placement, wing chord, tail and foot.
const proportions={
  macaw:[28,41,17,-40,22,22,60,25,87,55,13,12],
  toucan:[35,33,21,-31,22,20,45,25,51,40,17,12],
  hornbill:[38,37,24,-37,23,23,56,28,69,40,18,15],
  raptor:[37,47,20,-44,21,21,62,31,58,42,22,15],
  roller:[30,32,20,-29,22,20,45,23,48,28,16,12],
  kingfisher:[29,30,18,-27,25,22,37,23,27,23,13,8],
  parakeet:[24,32,16,-32,19,19,41,20,76,57,10,9],
  treepie:[27,30,21,-29,18,17,42,22,80,28,13,15],
  hoopoe:[28,33,20,-25,18,16,43,23,42,30,16,14],
  cuckoo:[27,29,21,-28,17,17,48,20,62,25,13,10],
  siskin:[26,26,17,-24,18,17,33,19,32,19,11,10],
  flycatcher:[24,27,20,-24,17,17,35,19,61,34,12,12],
  kakapo:[40,39,17,-30,25,23,39,30,45,20,19,8],
  kea:[32,39,18,-35,21,21,56,26,59,38,16,12],
  wren:[28,26,17,-24,17,16,32,18,33,-31,12,13],
};

export function profile(b,seed) {
  let [rx,ry,hx,hy,hr,hv,wing,ww,tail,drop,tw,leg]=proportions[b.family]||proportions.flycatcher;
  if(b.scientific.startsWith('Anodorhynchus')) {ry+=4;tail+=11;hx-=2;}
  if(/^(Diopsittaca|Primolius|Orthopsittaca)/.test(b.scientific)){rx-=3;ry-=4;hr-=2;tail-=13;wing-=6;}
  if(/^Pteroglossus/.test(b.scientific)){rx-=2;ry-=5;tail+=10;hx+=2;hr-=3;}
  if(/^(Selenidera|Aulacorhynchus)/.test(b.scientific)){rx-=3;ry-=3;hr-=2;tail-=6;}
  if(/^Bucorvus/.test(b.scientific)){leg+=17;rx+=5;ry+=2;hx+=7;tail-=13;}
  if(/Sagittarius/.test(b.scientific)){leg+=31;ry-=4;hx+=4;hy-=7;drop+=9;}
  if(/Elanoides|Milvus/.test(b.scientific)){rx-=5;ry-=4;wing+=7;tail+=12;}
  if(/Vultur/.test(b.scientific)){hr-=5;hv-=4;hy-=8;rx+=3;}
  if(/Gypaetus/.test(b.scientific)){rx-=2;tail+=19;drop+=12;}
  if(/Pithecophaga|Harpia/.test(b.scientific)){hr+=4;hx-=3;}
  if(/Coracias/.test(b.scientific)&&/caudatus/.test(b.scientific)) {tail+=10;}
  if(/Terpsiphone/.test(b.scientific)){hy-=2;tail+=9;}
  rx*=.97+(seed%11)*.006;hx+=(seed%5)-2;
  return {rx,ry,hx,hy,hr,hv,wing,ww,tail,drop,tw,leg};
}

function beak(b,face,chick) {
  const c=b.colors, f=b.family, tags=(b.markings.join(' ')+' '+JSON.stringify(b.silhouette)).toLowerCase();
  const bg=chick?c.bill:wash('bill'),edge=mix(c.bill,'#332b32',.55),low=mix(c.bill,c.billTip,.39);
  const lit=mix(c.bill,'#fff4d4',.35),tip=c.billTip;
  const mini=chick?(f==='toucan'?.39:f==='hornbill'?.49:f==='kingfisher'?.55:.62):1;
  let art='',baseX=face.hr*(f==='kakapo'?.33:.72);
  if(f==='toucan') {
    const big=/^Ramphastos/.test(b.scientific),ara=/^Pteroglossus/.test(b.scientific),mount=/^Andigena/.test(b.scientific);
    const x=(big?68:ara?59:mount?53:/^Selenidera/.test(b.scientific)?38:43)*(is(tags,'short')?.91:1);
    const h=(big?27:ara?17:mount?21:15),fore=ara?.20:mount?.39:.32;
    const outline=`M-3 ${fmt(-h*.68)} Q${fmt(x*.18)} ${fmt(-h*1.03)} ${fmt(x*.49)} ${fmt(-h*.88)} Q${fmt(x*.83)} ${fmt(-h*.67)} ${fmt(x*.96)} ${fmt(-h*.16)} Q${fmt(x*1.04)} ${fmt(h*.20)} ${fmt(x*.95)} ${fmt(h*.55)}
      L${fmt(x*.88)} ${fmt(h*.70)} Q${fmt(x*.91)} ${fmt(h*.48)} ${fmt(x*.88)} ${fmt(h*fore)} Q${fmt(x*.51)} ${fmt(h*.53)} 0 ${fmt(h*.48)} Q-5 0 -3 ${fmt(-h*.68)}Z`;
    art+=path(outline,bg,edge,1.45);
    art+=`<clipPath id="bill-clip"><path d="${outline}"/></clipPath><g clip-path="url(#bill-clip)">`;
    art+=path(`M-2 3 Q${fmt(x*.58)} ${fmt(h*.15)} ${x+2} 0 l4 16 H-3Z`,low,'none');
    if(is(tags,'multicolor','rainbow','keel','orange-band','colourful','colorful')||/sulfuratus/.test(b.scientific)) {
      art+=path(`M2 2 Q13 -10 ${fmt(x*.38)} -8 L${fmt(x*.69)} -2 L${fmt(x*.35)} 2Z`,c.accent,'none');
      art+=path(`M1 7 L${fmt(x*.61)} 3 L${fmt(x*.72)} 7 L0 11Z`,c.face,'none');
    }
    if(is(tags,'ridg','groove','stripe','plate','band','saw','ivory')&&!/sulfuratus/.test(b.scientific))
      art+=pen(`M1 ${fmt(-h*.60)} Q${fmt(x*.45)} ${fmt(-h*.95)} ${fmt(x*.82)} ${fmt(-h*.38)}`,c.accent,2.8);
    if(is(tags,'plate')||/laminirostris/.test(b.scientific))
      art+=path('M1 -10 Q7 -13 15 -11 L14 -3 Q7 -2 2 -3Z','#f5d487',edge,.7);
    if(is(tags,'bill-spots','mottle')||/maculirostris/.test(b.scientific))
      for(let i=0;i<7;i++) art+=oval(5+i*x/10,-h*.37+(i%3)*3,1.5,2,tip);
    art+=path(`M${fmt(x*.83)} ${-h-2} Q${fmt(x*.78)} 0 ${fmt(x*.88)} ${h} L${x+7} ${h} V${-h-2}Z`,tip,'none');
    art+=pen(`M1 3 Q${fmt(x*.57)} ${fmt(h*.22)} ${fmt(x*.94)} ${fmt(h*.13)}`,edge,1.3);
    if(ara)for(let i=0;i<8;i++)art+=path(`M${fmt(3+i*x/10)} 2.4 l2 3 2 -3Z`,'#3b352f','none');
    art+='</g>';
  } else if(f==='hornbill') {
    const ground=/^Bucorvus/.test(b.scientific), t=/^(Tockus|Lophoceros|Horizocerus|Ocyceros)/.test(b.scientific);
    const len=ground?46:t?45:58,h=ground?13:t?11:17;
    art+=path(`M-4 ${-h/2} Q${fmt(len*.48)} ${-h*1.26} ${len} 12 Q${len-4} 18 ${len-12} 16 Q${fmt(len*.55)} 8 0 8 Q-6 5 -4 ${-h/2}Z`,bg,edge,1.4);
    art+=pen(`M-1 3 Q${fmt(len*.59)} -1 ${len-1} 13`,edge,1.15);
    art+=pen(`M3 ${fmt(-h*.51)} Q${fmt(len*.48)} ${-h*.8} ${len-10} 5`,lit,1.1);
    if(is(tags,'stripe','pied','black-tip','blacktip','black tip'))art+=path(`M${len-10} 4 Q${len-4} 7 ${len} 12 Q${len-3} 16 ${len-7} 16Z`,tip,'none');
    if(!chick&&!t&&!is(tags,'no-casque','casque-less')) {
      let casque=ground?'M0 -6 Q-1 -17 5 -18 L8 -8Z':
        /rhinoceros/.test(b.scientific)?'M-5 -7 Q-3 -19 8 -18 Q20 -15 29 -27 Q30 -10 17 -7 L7 -6Z':
        /vigil/.test(b.scientific)?'M-4 -7 L-4 -21 Q1 -24 10 -21 L16 -9Z':
        /bicornis/.test(b.scientific)?'M-6 -9 Q-5 -23 5 -25 L27 -23 Q35 -22 37 -18 L32 -14 L39 -12 Q21 -8 0 -8Z':
        'M-4 -7 Q0 -26 12 -23 Q24 -21 33 -12 Q21 -12 12 -8Z';
      art+=path(casque,c.accent,edge,1.25);
      art+=pen('M0 -11 Q4 -17 9 -17',mix(c.accent,'#fff2c7',.65),1.4);
    }
  } else if(['macaw','parakeet','kea','kakapo'].includes(f)) {
    const heavy=/^Anodorhynchus|^Ara /.test(b.scientific);
    const long=f==='kea',ln=heavy?29:long?28:f==='kakapo'?13:19,deep=heavy?24:long?17:15;
    art+=path(`M1 2 Q${fmt(ln*.62)} 1 ${fmt(ln*.62)} ${fmt(deep*.55)} Q9 ${deep} 1 ${fmt(deep*.54)} L-3 5Z`,low,edge,1.2);
    art+=path(`M-3 -5 Q0 ${-deep*.57} 7 ${-deep*.55} Q${ln+2} ${-deep*.46} ${ln} 5 Q${ln-1} ${deep} ${ln*.53} ${deep+1} Q${fmt(ln*.80)} ${fmt(deep*.44)} ${fmt(ln*.48)} 4 Q7 2 2 4Z`,bg,edge,1.35);
    art+=pen(`M3 -6 Q${fmt(ln*.57)} ${fmt(-deep*.58)} ${fmt(ln*.83)} -2`,lit,1.3);
    art+=oval(5,-4,1.8,.85,edge);
  } else if(f==='raptor') {
    art+=path('M-5 -5 Q3 -10 10 -8 Q22 -9 23 1 Q23 9 16 13 Q19 4 13 3 L0 5 L-4 2Z',bg,edge,1.35);
    art+=path('M7 -7 Q15 -8 18 -4 Q12 -3 7 0 L-3 2 L-3 -3Z',/Gypaetus/.test(b.scientific)?mix(c.bill,c.head,.23):c.face,edge,.75);
    art+=path('M18 -5 Q27 0 21 8 L16 13 Q19 6 17 3Z',tip,edge,.6);
    art+=oval(5,-3,1.7,1,edge);
  } else {
    const s=f==='kingfisher'?[65,8]:f==='hoopoe'?[52,3]:f==='siskin'?[15,7]:f==='roller'?[25,7]:
      f==='flycatcher'?[22,4]:f==='treepie'?[28,5]:[23,4];
    const [len,d]=s,curve=f==='hoopoe'?13:0;
    art+=path(`M-4 ${-d} Q${fmt(len*.44)} ${-d+curve*.2} ${len} ${curve} Q${fmt(len*.44)} ${d+curve*.18} -2 ${d+1}Z`,bg,edge,1.2);
    art+=pen(`M-1 1 Q${fmt(len*.54)} ${curve*.30} ${len-2} ${curve}`,edge,.95);
    art+=pen(`M1 ${-d+2} q${fmt(len*.22)} -1 ${fmt(len*.47)} 1`,lit,.9);
  }
  if(chick)art+=pen('M-4 4 Q0 7 5 5','#f1c27d',2.2);
  return at(baseX,2,scale(mini,mini,art));
}

function crest(b,sh,chick,pose) {
  const c=b.colors,f=b.family, raw=String(b.silhouette?.crest||'').toLowerCase();
  if(f==='hoopoe') {
    let plumes='';
    for(let i=0;i<9;i++){
      const open=pose==='display'||pose==='fan'||pose==='raise'||pose==='puffed'||chick;
      const angle=open?-170+i*16.5:-166+i*6.8,rad=angle*Math.PI/180;
      const len=(chick?18:36)*(1-Math.abs(i-4)*.035);
      const x=1+Math.cos(rad)*len,y=-sh.hv*.70+Math.sin(rad)*len;
      plumes+=feather(2,-sh.hv*.66,x,y,chick?3.3:4.3,c.head);
      plumes+=pen(`M${fmt(x+Math.cos(rad)*-4.2)} ${fmt(y+Math.sin(rad)*-4.2)} l${fmt(Math.cos(rad)*4.2)} ${fmt(Math.sin(rad)*4.2)}`,'#29272a',chick?2.2:3.7);
    } return plumes;
  }
  const crested=raw&&!is(raw,'none','smooth','plain','flat','no-crest');
  if(!crested&&!/Terpsiphone|Sagittarius|Harpia|Pithecophaga/.test(b.scientific))return '';
  let a='';const long=/Sagittarius|Pithecophaga/.test(b.scientific)||is(raw,'shag','quill','long','spike');
  for(let i=0;i<5;i++) {
    const x=-(i+1)*2.7,tipX=x-(long?13:9)-i%2*4,tipY=-sh.hv-(chick?2:long?9+i*2:4+i%3*3);
    a+=feather(x,-sh.hv*.58,tipX,tipY,chick?2.2:3.2,c.head);
  }return a;
}

export function faceArt(b,sh,{chick=false,pose='idle',tilt=0,seed=0}={}) {
  const c=b.colors,{hr,hv}=sh,marks=b.markings.join(' ').toLowerCase();
  const outline=mix(c.head,ink,.60),hf=chick?mix(c.chick,c.head,.42):wash('head');
  let a=crest(b,sh,chick,pose);
  const tuft=chick?2.5:1.2;
  const hd=`M${fmt(-hr*.79)} ${fmt(hv*.54)} Q${fmt(-hr*1.07)} ${fmt(hv*.11)} ${fmt(-hr*.96)} ${fmt(-hv*.22)}
    l${fmt(-tuft)} 1 q1 -4 4 -7 Q${fmt(-hr*.65)} ${fmt(-hv*1.05)} 0 ${fmt(-hv)}
    Q${fmt(hr*.75)} ${fmt(-hv*1.12)} ${fmt(hr*.96)} ${fmt(-hv*.25)}
    Q${fmt(hr*1.05)} ${fmt(hv*.38)} ${fmt(hr*.44)} ${fmt(hv*.83)}
    Q${fmt(hr*.09)} ${fmt(hv*1.05)} ${fmt(-hr*.22)} ${fmt(hv*.90)} Q${fmt(-hr*.65)} ${fmt(hv*.78)} ${fmt(-hr*.79)} ${fmt(hv*.54)}Z`;
  a+=path(hd,hf,outline,1.1);
  const ex=hr*.41,ey=-hv*.18;
  if(is(marks,'forehead-patch','pale-crown','blue-cap','black-cap','curled-crown')){
    a+=path(`M${fmt(-hr*.51)} ${fmt(-hv*.63)} Q0 ${fmt(-hv*1.14)} ${fmt(hr*.61)} ${fmt(-hv*.78)} L${fmt(hr*.78)} ${fmt(-hv*.50)} Q0 ${fmt(-hv*.68)} ${fmt(-hr*.51)} ${fmt(-hv*.63)}Z`,is(marks,'black-cap')?mix(c.head,ink,.46):mix(c.accent,c.head,chick?.50:.12),'none');
  }
  if(is(marks,'wattle','bare-neck','neck-ruff'))a+=path(`M-3 ${fmt(hv*.46)} Q7 ${fmt(hv*.51)} ${fmt(hr*.69)} ${fmt(hv*.39)} Q${fmt(hr*.49)} ${fmt(hv*1.24)} 1 ${fmt(hv*.92)}Z`,is(marks,'neck-ruff')?c.breast:c.accent,outline,.65);
  if(b.family==='kakapo') {
    const disc=mix(c.face,'#f4e4c2',chick?.49:.33);
    a+=path(`M${fmt(-hr*.72)} ${fmt(-hv*.25)} Q${fmt(-hr*.59)} ${fmt(-hv*.88)} 1 ${fmt(-hv*.66)}
      Q${fmt(hr*.48)} ${fmt(-hv*.94)} ${fmt(hr*.80)} ${fmt(-hv*.43)}
      Q${fmt(hr*1.00)} ${fmt(hv*.09)} ${fmt(hr*.58)} ${fmt(hv*.56)}
      Q${fmt(hr*.18)} ${fmt(hv*.94)} ${fmt(-hr*.17)} ${fmt(hv*.69)}
      Q${fmt(-hr*.79)} ${fmt(hv*.51)} ${fmt(-hr*.72)} ${fmt(-hv*.25)}Z`,disc,mix(c.face,outline,.48),1.1);
    for(let i=0;i<22;i++){const t=(82+i*12)*Math.PI/180;a+=pen(`M${fmt(2+Math.cos(t)*hr*.54)} ${fmt(1+Math.sin(t)*hv*.56)} l${fmt(Math.cos(t)*3.1)} ${fmt(Math.sin(t)*3.1)}`,mix(c.face,c.head,.38),.72);}
    const farEye=chick?2.7:2.3;
    a+=oval(-hr*.14,-hv*.16,farEye,farEye*1.15,'#3e352b',mix(disc,ink,.45),.65);
    a+=oval(-hr*.17,-hv*.19,.65,.68,'#fffbe3');
  } else if(b.family==='macaw'&&/^Ara |Primolius|Diopsittaca|Orthopsittaca/.test(b.scientific)) {
    a+=path(`M${fmt(ex-8)} ${fmt(ey-4)} Q${fmt(hr*.56)} ${fmt(-hv*.70)} ${fmt(hr*.84)} ${fmt(-hv*.35)} L${fmt(hr*.94)} 5
      Q${fmt(hr*.77)} ${fmt(hv*.56)} ${fmt(ex-4)} ${fmt(hv*.56)} Q${fmt(-hr*.20)} 7 ${fmt(ex-8)} ${fmt(ey-4)}Z`,
      mix(c.face,chick?c.chick:'#f5ecd7',chick?.24:.05),mix(c.face,outline,.40),.7);
    for(let i=0;i<(chick?2:4);i++) a+=pen(`M${fmt(hr*.12)} ${fmt(2+i*2.1)} q4 2 ${fmt(hr*.56)} ${fmt(-1+i*.36)}`,mix(c.head,c.face,chick?.49:.29),.8);
  } else if(b.family==='toucan'||/Bucorvus|Vultur/.test(b.scientific)) {
    a+=oval(ex+1,ey+1,hr*.42,hv*.33,chick?mix(c.face,c.chick,.28):c.face,mix(c.face,outline,.50),.75);
    if(/^(Ramphastos|Pteroglossus|Andigena)/.test(b.scientific))a+=path(`M${fmt(hr*.36)} 3 Q${fmt(hr*.62)} 0 ${fmt(hr*.89)} 1 Q${fmt(hr*.84)} ${fmt(hv*.74)} -1 ${fmt(hv*.82)} Q-2 ${fmt(hv*.50)} ${fmt(hr*.36)} 3Z`,mix(c.breast,chick?c.chick:'#fff2d1',chick?.32:.10),'none');
  } else if(!/Gypaetus/.test(b.scientific)&&is(marks,'mask','eye-stripe','eyeline','crown','cheek','face','bib','throat','ear')) {
    a+=path(`M${fmt(-hr*.63)} -2 Q0 -8 ${fmt(hr*.86)} -4 L${fmt(hr*.76)} 4 Q1 5 ${fmt(-hr*.63)} -2Z`,mix(c.face,chick?c.chick:c.head,chick?.38:.12),'none');
    if(is(marks,'brow','supercil','eyebrow','eye-stripe','white eye'))a+=pen(`M${fmt(-hr*.49)} -4 Q${fmt(ex-4)} ${fmt(ey-7)} ${fmt(hr*.72)} ${fmt(ey-4)}`,c.accent,2.4);
  }
  if(is(marks,'ear-patch','ear-tufts','cheek-patch'))a+=oval(-hr*.17,hv*.14,hr*.20,hv*.28,mix(c.accent,c.head,chick?.43:.10));
  if(is(marks,'chin-patch','dark-face','throat-patch'))a+=path(`M${fmt(hr*.27)} ${fmt(hv*.55)} Q${fmt(hr*.70)} ${fmt(hv*.54)} ${fmt(hr*.79)} ${fmt(hv*.33)} Q${fmt(hr*.70)} ${fmt(hv*.90)} ${fmt(hr*.33)} ${fmt(hv*.89)}Z`,mix(c.face,c.head,chick?.4:.1),'none');
  if(/Gypaetus/.test(b.scientific)) {
    a+=path(`M-12 -3 Q3 -9 ${fmt(hr*.93)} -4 L${fmt(hr*.67)} 2 L${fmt(hr*.24)} 1 L-7 0Z`,c.wingtip,'none');
    a+=path(`M${fmt(hr*.71)} 4 Q${fmt(hr*.86)} 12 ${fmt(hr*.74)} 17 L${fmt(hr*.59)} 11 L${fmt(hr*.57)} 15 L${fmt(hr*.40)} 7Z`,c.wingtip,'none');
  }
  if(b.family==='parakeet'&&is(marks,'ring','neck','collar')) a+=pen(`M${fmt(-hr*.57)} ${fmt(hv*.64)} Q2 ${fmt(hv*.93)} ${fmt(hr*.61)} ${fmt(hv*.58)}`,c.accent,chick?1.1:2.6);
  if(/Anodorhynchus/.test(b.scientific)) {
    a+=pen(`M${fmt(hr*.46)} 8 Q${fmt(hr*.69)} 11 ${fmt(hr*.90)} 6`,c.face,chick?2.1:3.8);
    a+=oval(ex,ey,4.7,4.5,c.face);
  }
  a+=beak(b,sh,chick);
  const radius=(chick?5.65:b.family==='raptor'?2.8:3.15)*(hr/21);
  if(chick){
    a+=oval(ex-4,ey+5.8,3.5,1.9,mix(hf.startsWith('#')?hf:c.chick,'#ebba9c',.37));
    for(let i=0;i<9;i++){const x=-hr*.66+(i%3)*2.8,y=hv*.2+(Math.floor(i/3)-1)*2.1;
      a+=pen(`M${fmt(x)} ${fmt(y)} q-1 1 -2 1.8`,mix(c.chick,'#fff2df',.57),.55);}
  }
  a+=oval(ex,ey,radius+1,radius+.85,/Gypaetus/.test(b.scientific)?c.face:mix(c.face,outline,.31),outline,.55);
  a+=oval(ex+.2,ey,radius,radius,c.iris);
  a+=oval(ex+.38,ey+.12,radius*.77,radius*.84,'#302523');
  a+=oval(ex-.38,ey-radius*.39,Math.max(.7,radius*.27),Math.max(.7,radius*.28),'#fff7e9');
  if(chick){a+=oval(ex+radius*.37,ey+radius*.42,.44,.44,'#e8c9a8');}
  if(b.family==='raptor'&&!chick)a+=pen(`M${fmt(ex-5)} ${fmt(ey-4)} Q${fmt(ex)} ${fmt(ey-4)} ${fmt(ex+4)} ${fmt(ey-2)}`,outline,2);
  return rotated(tilt,a);
}
