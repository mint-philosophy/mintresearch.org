import { taxonomy } from './taxonomy.mjs';
import { portraits } from './portraits.mjs';
import { accounts } from './accounts.mjs';
import { dialogue } from './dialogue.mjs';
import { habitatFor } from './habitats.mjs';

const paint = {
  ink:'20212a',coal:'34353b',slate:'546477',grey:'899399',silver:'b8c3c1',white:'f4efe0',ivory:'ead9ac',ice:'d1e3e7',
  sand:'d9c28b',buff:'cbab76',cream:'eed49f',lime:'a6c742',moss:'82984f',olive:'718342',leaf:'518d47',
  fern:'347943',pine:'235944',emerald:'219861',sage:'9eac77',gold:'edb332',yellow:'f6d74a',amber:'ce852d',
  rust:'9f5932',chestnut:'884b36',sienna:'ac6b48',ochre:'b58d4d',cocoa:'624836',umber:'493a31',
  red:'cd4141',scarlet:'e34231',wine:'943942',claret:'783446',rose:'d6939d',pink:'eda9a1',orange:'f18a33',
  aqua:'4db3b8',cyan:'4aaac7',teal:'317f84',blue:'388bc3',cobalt:'3462ab',indigo:'384785',navy:'2b3c62',
  lilac:'b18bc4',violet:'86669e',plum:'934978',silverblue:'9fb7c4',smoke:'85837c',saffron:'e0ab40',
};
const pigments = s => s.split(' ').map(v => '#' + (paint[v] || v));
const colorKeys = ['back', 'breast', 'wing', 'head', 'face', 'bill', 'billTip', 'accent', 'tail', 'chick'];
const familyBody = {
  macaw:[68,'hook','long-taper','none'], toucan:[63,'oversized','rounded','none'], hornbill:[70,'casque','long-square','none'],
  raptor:[72,'hook','rounded','none'], roller:[51,'straight','square','none'], kingfisher:[49,'dagger','short-square','none'],
  parakeet:[54,'small-hook','long-taper','none'], treepie:[54,'slight-hook','long-taper','none'], hoopoe:[50,'curved-probe','square','fan'],
  cuckoo:[48,'slender','long-rounded','none'], siskin:[37,'conical','forked','none'], flycatcher:[49,'insect','streamers','pointed'],
  kakapo:[59,'hook','short-rounded','none'], kea:[61,'long-hook','square','none'],
};
const habitatArt = {
  rainforest:'australian-rainforest', cloudforest:'australian-rainforest', woodland:'eastern-woodland-edge',
  dryforest:'western-pinyon-juniper', savanna:'australian-grassy-savanna', valley:'western-canyon', alpine:'western-alpine',
  montane:'western-montane-forest', island:'australian-rainforest', wetland:'western-freshwater-marsh', river:'eastern-river',
  grassland:'western-prairie', garden:'neighborhood-garden', coast:'atlantic-shore', swamp:'eastern-wooded-swamp', boreal:'western-montane-forest',
};
const events = ['hello','plump','trust','food','egg','trick','aside','cross','retort','boast'];
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const overrides = {
  lammer1:{ id:'lammergeier',name:'Bearded Vulture (Lammergeier)',source:'https://4vultures.org/vultures/bearded-vulture/' }, kakapo2:{ id:'kakapo',name:'Kākāpō',source:'https://www.doc.govt.nz/nature/native-animals/birds/birds-a-z/kakapo/' },
  kea1:{ source:'https://www.doc.govt.nz/nature/native-animals/birds/birds-a-z/kea/' },
  whtkin2:{ id:'whitebreastedkingfisher',name:'White-breasted Kingfisher' }, hoopoe:{ id:'hoopoe',name:'Eurasian Hoopoe' },
  aspfly1:{ name:'Indian Paradise-Flycatcher' },
  toctou1:{ extra:'https://doi.org/10.1126/science.1175553' },
  comcuc:{ extra:'https://www.bto.org/learn/about-birds/birdfacts/cuckoo' },
  spimac1:{ source:'https://parrots.org/projects/spixs-macaw-finding-the-last-wild-bird/', extra:'https://www.gov.br/agricultura/pt-br/assuntos/noticias/2025/araras-azuis-chegam-ao-brasil-sob-fiscalizacao-do-mapa-para-reintroducao-da-especie' },
  eursis:{ extra:'https://indianbirds.in/wp-content/uploads/2024/12/IB_20_6_KannanETAL_EurasianSiskin.pdf' },
};

export const worldBirds = Object.entries(portraits).map(([code, design]) => {
  const [family, plumage, markings, shape, chickMark, height, weight = 6] = design;
  const [common,scientific] = taxonomy[code];
  const details = overrides[code] || {};
  const name = details.name || common;
  const id = details.id || slug(name).replaceAll('-','');
  const [defaultHeight, ...defaultShape] = familyBody[family];
  const [bill,tail,crest] = shape.split(' ').map((part,i) => part === '=' ? defaultShape[i] : part);
  const palette = pigments(plumage);
  const colors = Object.fromEntries(colorKeys.map((key,i) => [key,palette[i]]));
  colors.wingtip = ['raptor','hornbill','cuckoo'].includes(family) ? '#35373e' : '#384655';
  colors.feet = ['raptor','siskin','hoopoe'].includes(family) ? '#c3a15d' : '#827773';
  colors.iris = markings.includes('pale-eye') ? '#ddcd9d' : '#573a2d';
  const [nativeRegion, biome, place, habitatFact, behavior, significance, motif, song, treat, ...actions] = accounts[code] || [];
  const poses = actions.map(action => {
    const [kind,label] = action.split('~');
    return { id:slug(label), label, kind };
  });
  const facts = [
    {kind:'habitat', motif: ['alpine','valley','montane','cloudforest'].includes(biome) ? 'mountain' : ['wetland','river','coast','swamp'].includes(biome) ? 'water' : ['savanna','grassland'].includes(biome) ? 'grass' : 'canopy', text:habitatFact},
    {kind:'behavior', motif, text:behavior, pose:poses[0]?.id},
    {kind:'significance', motif:family==='raptor'?'flight':family==='toucan'||family==='hornbill'?'berry':'feather', text:significance},
  ];
  const voices = Object.fromEntries((dialogue[code]||'').split('|').map((line,i)=>[events[i], line]));
  const speciesAccount = 'https://ebird.org/species/' + code;
  const source = details.source || speciesAccount;
  const sources = [speciesAccount, details.extra].filter(s => s && s !== source);
  let snack = treat;
  if (family === 'toucan' || (family === 'hornbill' && treat === 'seed')) snack = 'fruit';
  if (family === 'raptor' && code !== 'swtkit' && code !== 'secret2') snack = ['whteag','stseag'].includes(code) ? 'fish' : 'meat';
  if (code === 'whtkin2') snack = 'fish';
  const movement = family === 'kakapo' ? 'ground' : family === 'raptor' ? 'soar' : undefined;
  const habitat = habitatFor({ id, code, family, nativeRegion, biome, place }, habitatArt[biome]);
  return {id,code,name,scientific,family,region:'World',nativeRegion,weight,height:height||defaultHeight,
    colors, markings:markings.split(' '),silhouette:{bill,tail,crest},chickMark,poses,voices,song,snack,habitat,
    place,facts,source,sources,movement,biome};
});
