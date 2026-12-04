// Rebuild the transparent website/aviary sprites and intrinsic aspect ratios.
// Optional: --review <png> creates a contact sheet without changing the site.
// --perches-only measures existing art without rewriting any WebPs.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { worldBirds } from './catalog.mjs';
import { illustrate, posesFor } from './art-illustration.mjs';

const root=fileURLToPath(new URL('../../public/assets/birds/',import.meta.url));
const argv=process.argv.slice(2);
const arg=name=>argv.includes(name)?argv[argv.indexOf(name)+1]:null;
const digest=data=>createHash('sha256').update(data).digest('hex');
const sources=['art-feathers.mjs','art-faces.mjs','art-illustration.mjs','art-build.mjs'];
const version=digest(Buffer.concat(await Promise.all(sources.map(f=>readFile(new URL(f,import.meta.url))))));

const edge=2;
const trimmed=svg=>sharp(Buffer.from(svg),{density:108}).trim({background:'#00000000',threshold:3});
async function painted(b,pose,withBounds=false) {
  const svg=illustrate(b,pose);
  if(svg.includes('NaN')||svg.includes('undefined'))throw new Error(b.id+'/'+pose+' has an invalid colour or coordinate');
  return trimmed(svg).extend({top:edge,bottom:edge,left:edge,right:edge,background:'#0000'})
    .png().toBuffer({resolveWithObject:withBounds});
}

async function measurePerches(b) {
  const perches={};
  for(const pose of posesFor(b)) {
    const feet=illustrate(b,pose,true);
    if(!feet)continue;
    const [{data,info:mask},{info:frame}]=await Promise.all([
      trimmed(feet).ensureAlpha().raw().toBuffer({resolveWithObject:true}),painted(b,pose,true)
    ]);
    // Centre the pivot on the toes that actually touch down. A stepping or
    // leaning pose can have one lifted foot; the low band excludes that foot.
    let weight=0,offsetX=0;
    const band=Math.max(2,Math.round(mask.height*.10));
    for(let y=mask.height-band;y<mask.height;y++)for(let x=0;x<mask.width;x++) {
      const alpha=data[(y*mask.width+x)*mask.channels+mask.channels-1];
      weight+=alpha; offsetX+=(x+.5)*alpha;
    }
    if(!weight)throw new Error('No perch contact for '+b.id+'/'+pose);
    const x=(-mask.trimOffsetLeft+offsetX/weight+frame.trimOffsetLeft+edge)/frame.width;
    const y=(-mask.trimOffsetTop+mask.height+frame.trimOffsetTop+edge)/frame.height;
    if(x<0||x>1||y<0||y>1)throw new Error('Perch outside frame for '+b.id+'/'+pose);
    perches[pose]=[+x.toFixed(4),+y.toFixed(4)];
  }
  return perches;
}

async function renderSpecies(b,prior) {
  const design=[b.id,b.scientific,b.family,b.colors,b.markings,b.silhouette,b.poses,b.chickMark];
  const revision=digest(version+JSON.stringify(design));
  if(prior?.artRevision===revision)return prior;
  const dir=join(root,b.id);
  await mkdir(join(dir,'big'),{recursive:true});
  const result={small:{},big:{},imagesHash:'',artRevision:revision};
  const hash=createHash('sha256');
  for(const pose of posesFor(b)) {
    const raw=await painted(b,pose);
    const sizes=await Promise.all([['small',176,170,dir],['big',360,340,join(dir,'big')]].map(async ([key,width,height,out])=>{
      const {data,info}=await sharp(raw).resize({width,height,fit:'inside'}).webp({quality:key==='big'?83:79,alphaQuality:92,effort:3}).toBuffer({resolveWithObject:true});
      await writeFile(join(out,pose+'.webp'),data);
      return [key,+(info.width/info.height).toFixed(3),data];
    }));
    for(const [key,ratio,data] of sizes) {result[key][pose]=ratio;hash.update(data);}
  }
  result.imagesHash=hash.digest('hex');
  return result;
}

async function review(out) {
  const ids=['scarletmacaw','hyacinthmacaw','blueandyellowmacaw','keelbilledtoucan','tocotoucan','curlcrestedaracari','rhinoceroshornbill','great hornbill'.replaceAll(' ',''),
    'lammergeier','secretarybird','rufoustreepie','hoopoe','indianroller','whitebreastedkingfisher','kakapo','kea'];
  const selected=ids.map(id=>worldBirds.find(b=>b.id===id)).filter(Boolean);
  const cols=4,cellW=264,cellH=135,layers=[];
  for(const [i,b] of selected.entries()){
    const x=(i%cols)*cellW,y=Math.floor(i/cols)*cellH;
    for(const [j,pose] of ['idle','chick-walking'].entries()) {
      const raw=await painted(b,pose);
      const tile=await sharp(raw).resize(j===0?151:94,100,{fit:'contain',background:'#0000'}).png().toBuffer();
      layers.push({input:tile,left:x+(j===0?6:156),top:y+4});
    }
    const label=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cellW}" height="24"><text x="9" y="16" font-family="sans-serif" font-size="13" fill="#493f38">${b.name.replaceAll('&','&amp;')}</text></svg>`);
    layers.push({input:label,left:x,top:y+106});
  }
  await sharp({create:{width:cols*cellW,height:Math.ceil(selected.length/cols)*cellH,channels:4,background:'#eee6d7'}}).composite(layers).png().toFile(out);
  console.log('Reviewed pairs:',selected.map(b=>b.name).join(', '));
}

if(arg('--review')) {
  await review(arg('--review'));
} else {
  const path=join(root,'regional-manifest.json');
  const manifest=JSON.parse(await readFile(path,'utf8'));
  const selected=arg('--only')?worldBirds.filter(b=>b.id===arg('--only')):worldBirds;
  if(!selected.length)throw new Error('No species selected');
  let cursor=0,completed=0;
  const results=new Map();
  await Promise.all(Array.from({length:4},async()=>{
    while(cursor<selected.length) {
      const b=selected[cursor++];
      const perchesOnly=argv.includes('--perches-only');
      if(perchesOnly&&!manifest[b.id])throw new Error('Cannot register missing artwork for '+b.id);
      const result=perchesOnly?{...manifest[b.id]}:await renderSpecies(b,manifest[b.id]);
      if(perchesOnly||!result.perches)result.perches=await measurePerches(b);
      // Keep the registry's species order stable irrespective of render scheduling.
      results.set(b.id,result);
      if(++completed%15===0)console.log(perchesOnly?'Measured':'Painted',completed,'of',selected.length);
    }
  }));
  for(const b of selected)manifest[b.id]=results.get(b.id);
  const temporary=path+'.world-birds-tmp';
  // Ratios in the established atlas use a decimal even when they are whole.
  const json=JSON.stringify(manifest,null,1)
    .replace(/^(   "[^"]+": )(\d+)(,?)$/gm,'$1$2.0$3')
    .replace(/\[\n    ([\d.]+),\n    ([\d.]+)\n   \]/g,'[$1, $2]');
  await writeFile(temporary,json+'\n');
  await rename(temporary,path);
  console.log(argv.includes('--perches-only')?'Measured perch registration for':'Built artwork for',selected.length,'species');
}
