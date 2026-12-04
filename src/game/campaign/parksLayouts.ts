import type { LevelConfig, PlatformData } from '../constants';
import { parkBosses } from './parksSurvey';
import { fieldEnemySpawns } from './parksPatrols';

type Shelf = [x:number, y:number, width:number];

interface Walk {
  name:string;
  plate:string;
  width:number;
  sky:string;
  accent:number;
  shelves:Shelf[];
  checkpoints:number[];
}

// Platform x is the centre of its first 64px tile. Each route also has a walkable lower trail.
export const walks: Record<number,Walk> = {
  // Landmarks and wildlife reference: https://www.nps.gov/yose/planyourvisit/valleylooptrail.htm
  22: {
    name:'Yosemite Valley',plate:'yosemite',width:4256,sky:'#8db8bb',accent:0xb8dd90,
    shelves:[[206,423,128],[392,370,128],[604,312,192],[882,366,128],[1094,424,192],
      [1434,412,128],[1610,343,192],[1870,276,192],[2142,341,128],[2348,414,128],
      [2600,432,128],[2794,376,128],[2984,308,192],[3220,257,192],[3512,329,192],
      [3782,390,128],[3890,414,128]],
    checkpoints:[1240,2496,3620],
  },
  // https://www.nps.gov/yell/planyourvisit/exploreoldfaithful.htm
  23: {
    name:'Yellowstone Geyser Run',plate:'yellowstone',width:4672,sky:'#8fbcc6',accent:0x87ead6,
    shelves:[[186,422,128],[396,376,192],[764,255,192],[1050,316,192],[1320,394,192],
      [1584,425,128],[1818,371,128],[2170,243,192],[2452,310,128],[2650,377,192],
      [2920,414,192],[3236,392,128],[3612,230,192],[3892,289,192],[4144,351,128],[4260,403,128]],
    checkpoints:[1210,2704,4210],
  },
  // https://kakadu.gov.au/discover/regions/yellow-water-ngurrungurrudjba/
  // https://kakadu.gov.au/discover/nature/birds/black-necked-stork-jabiru/
  24: {
    name:'Kakadu Billabong',plate:'kakadu',width:4480,sky:'#d2af82',accent:0xf2c78a,
    shelves:[[186,421,192],[502,408,128],[786,376,128],[1008,342,192],[1272,397,128],
      [1528,421,192],[1828,380,128],[2090,346,128],[2320,308,192],[2580,382,192],
      [2850,419,128],[3100,399,128],[3372,369,128],[3624,332,192],[3820,389,128],[3942,412,128]],
    checkpoints:[1280,2580,3980],
  },
  // https://www.nationalparks.nsw.gov.au/things-to-do/walking-tracks/three-sisters-walk
  25: {
    name:'Blue Mountains Echo',plate:'blue-mountains',width:4416,sky:'#8facc1',accent:0xf1b186,
    shelves:[[168,427,128],[356,377,128],[542,322,128],[744,267,192],[1024,333,128],
      [1210,398,128],[1456,423,192],[1720,379,128],[1902,318,128],[2088,263,192],
      [2360,309,128],[2544,368,192],[2804,430,128],[3004,390,128],[3208,336,128],
      [3386,276,128],[3582,218,192],[3860,291,128],[3992,357,128]],
    checkpoints:[1250,2610,3870],
  },
  26: {
    name:'Backyard Roo Rally',plate:'backyard',width:6048,sky:'#c78f75',accent:0xffb56c,
    shelves:[[414,411,128],[736,352,192],[1050,404,128],[1322,335,128],[1012,235,192],
      [1630,403,192],[1992,344,192],[2270,275,192],[2584,360,128],[2902,403,192],
      [3240,326,192],[3508,252,128],[3752,315,192],[4054,389,192],[4418,343,128],
      [4656,275,192],[4936,339,128],[5220,410,192],[5500,352,192],[5750,406,128]],
    checkpoints:[1490,3040,4590],
  },
  27: {
    name:'Person of Interest',plate:'person-of-interest',width:5184,sky:'#172a41',accent:0xf0c95a,
    shelves:[[204,422,128],[388,365,192],[692,300,128],[902,359,192],[1220,421,192],
      [1482,385,128],[1696,319,192],[1960,251,192],[2262,309,128],[2454,377,192],
      [2736,427,192],[3040,368,128],[3250,307,192],[3530,249,192],[3834,317,128],
      [4052,373,192],[4330,417,192],[4628,352,192],[4892,407,128]],
    checkpoints:[1320,2700,4210],
  },
};

export const parkObjectives: Record<number,ReadonlyArray<[number,number,string]>> = {
  22:[[660,312,'Peregrine lookout'],[1928,276,'Black bear meadow'],[3288,257,'Mule deer crossing']],
  23:[[822,255,'Upper Basin'],[2228,243,'Prismatic overlook'],[3670,230,'Old Faithful']],
  24:[[1058,342,'Paperbark pier'],[2378,308,'Lotus lagoon'],[3682,332,'Jabiru hide']],
  25:[[794,267,'Echo Point'],[2146,263,'Jamison Valley'],[3638,218,'Giant Stairway']],
  27:[[854,480,'The night librarian'],[2260,480,'The tram driver'],[3900,480,'The music teacher']],
};

export const parkArenaStart = (width:number):number => width-510;

export function getParkLevel(level:number):LevelConfig {
  const spec=walks[level];
  if(!spec) throw new RangeError(`No park course ${level}`);
  const platforms:PlatformData[]=spec.shelves.map(([x,y,width])=>({x,y,width}));
  const papers=platforms.map((p,i)=>({x:p.x+30,y:p.y-40,isGold:i%5===2}));
  for(let x=148;x<spec.width-128;x+=341) papers.push({x,y:445,isGold:false});
  const chase=level===26, city=level===27;
  const finale=parkBosses[level];
  if(finale) papers.push({x:parkArenaStart(spec.width)+60,y:448,isGold:false});
  return {
    number:level as LevelConfig['number'], name:spec.name, background:spec.sky,
    themeColor:spec.accent, music:`level${level}`, width:spec.width,
    playerStart:{x:82,y:434}, platforms, papers, npcs:[],
    enemies:chase||city ? (chase ? [405,1160,1732,2432,3230,3972,4774,5540] :
      [640,1500,1940,2820,3320,4180,4610]).map((x,i)=>({
        type:chase?'zuckerberg':'paperFlood',x,y:city?320:452,tier:i%3===0?'red':'peach',patrolRange:100,
      })) : fieldEnemySpawns(level),
    checkpoints:spec.checkpoints.map(x=>({x,y:454})),
    powerUps:spec.shelves.filter((_,i)=>i%6===4).map(([x,y],i)=>({
      type:i%2?'shield':'speedBolt',x:x+38,y:y-50,
    })),
    boss:finale ? {type:finale.kind,hp:finale.hp,phases:2,x:spec.width-175,y:438} :
      {type:'algorithmVortex',hp:1,phases:1,x:spec.width+1600,y:438},
  };
}
