import type { EnemySpawn, LevelConfig, PlatformData } from '../constants';

export const SUMMIT_WIDTH = 4760;
const SUMMIT_RUN = 4440;
export function summitSurface(x: number): number {
  const u = Math.max(0, Math.min(1, x / SUMMIT_RUN));
  return 478 - 140 * u - 1480 * Math.pow(u, 2.85);
}

type Ledge = [number, number, number];
interface Stage {
  name: string;
  sky: string;
  color: number;
  width: number;
  boss: string;
  hp: number;
  ledges: Ledge[];
  patrols: EnemySpawn['type'][];
}

// Each tuple marks the first tile centre, deck height and run length.
// The low decks offer a forgiving through route, the high decks carry gold.
const stages: Record<number, Stage> = {
  28: {
    name: 'Hugging Face', sky: '#333558', color: 0xffc958, width: 5030, boss: 'engagementKing', hp: 16,
    ledges: [
      [215,401,192],[493,326,192],[740,243,128],[914,373,256],[1170,286,128],
      [1385,201,192],[1620,340,192],[1895,395,128],[2100,306,256],[2420,221,192],
      [2664,368,192],[2920,282,128],[3096,194,192],[3340,330,256],[3640,405,128],
      [3860,309,192],[4110,218,192],[4370,338,192],[4590,404,128],
    ],
    patrols: ['troll','influencer','parrot','octopus'],
  },
  29: {
    name: 'Manuscript High Tide', sky: '#3c4444', color: 0xd4c870, width: 5440, boss: 'paperMill', hp: 19,
    ledges: [
      [204,410,256],[515,354,256],[810,308,192],[1060,358,192],[1300,301,192],
      [1540,255,256],[1855,308,256],[2150,267,192],[2395,216,192],[2640,276,256],
      [2950,232,256],[3250,189,192],[3500,243,256],[3800,198,256],[4090,152,256],
      [4400,192,256],[4710,218,192],[4960,307,128],
    ],
    patrols: ['paperFlood','critic','macII'],
  },
  30: {
    name: 'The 200,000-Page Proof', sky: '#153b38', color: 0xf9dea4, width: 5380, boss: 'aiActBinder', hp: 23,
    ledges: [
      [196,397,192],[445,325,192],[700,250,128],[917,323,256],[1230,398,128],
      [1430,310,256],[1740,230,192],[2000,160,128],[2200,279,256],[2490,387,128],
      [2690,303,192],[2938,227,192],[3185,150,128],[3390,258,256],[3700,335,128],
      [3910,254,192],[4170,181,192],[4410,290,256],[4730,374,192],[4960,307,128],
    ],
    patrols: ['macII','critic','paperFlood'],
  },
  31: {
    name: 'Recursive Self-Improvement', sky: '#172038', color: 0x8cf5ae, width: 5570, boss: 'mirrorTower', hp: 21,
    ledges: [
      [196,404,192],[454,335,192],[720,259,128],[952,346,128],[1392,305,192],
      [1630,230,128],[1840,348,192],[2100,404,128],[2330,285,128],[2750,235,192],
      [3000,320,192],[3240,393,128],[3460,282,128],[3900,196,192],[4150,289,192],
      [4394,376,128],[4600,270,192],[4880,196,192],[5150,354,192],
    ],
    patrols: ['macII','meanComment','troll'],
  },
  32: {
    name: 'Judgment Day', sky: '#202239', color: 0xff8972, width: 5260, boss: 'robotaxi', hp: 22,
    ledges: [
      [212,398,256],[520,309,192],[765,228,192],[995,356,128],[1198,284,256],
      [1510,365,192],[1750,281,192],[2010,207,128],[2215,330,256],[2520,406,128],
      [2720,324,192],[2970,247,192],[3210,181,128],[3425,293,256],[3740,380,192],
      [3984,291,192],[4230,214,192],[4475,310,192],[4725,383,192],
    ],
    patrols: ['zuckerberg','macII','meanComment'],
  },
  33: {
    name: 'The Singularity', sky: '#16112c', color: 0xf6aeff, width: SUMMIT_WIDTH, boss: 'weightsCore', hp: 1,
    ledges: [], patrols: [],
  },
};

export function makeSatireLevel(level: number): LevelConfig {
  const stage = stages[level];
  if (!stage) throw new Error('Missing satire course ' + level);
  const platforms: PlatformData[] = stage.ledges.map(([x,y,width]) => ({x,y,width}));
  const papers = platforms.map((p,i) => ({ x: p.x + 45, y: p.y - 38, isGold: i % 5 === 2 }));
  const enemies: EnemySpawn[] = platforms.flatMap((p,i) => {
    if (i % 2 === 0) return [];
    return [{ type: stage.patrols[(i >> 1) % stage.patrols.length], x: p.x + 83, y: p.y - 40,
      tier: i % 6 === 3 ? 'red' : 'peach', patrolRange: 64 }];
  });
  const checkpoints = platforms.flatMap((p,i) => i % 5 === 3 ? [{x:p.x + 72,y:p.y - 32}] : []);
  const powerUps: LevelConfig['powerUps'] = platforms.flatMap((p,i) => i % 5 === 1
    ? [{type:'shield',x:p.x + 100,y:p.y - 47}] : []);
  // Ground-route ammunition is available both before the first obstacle and in the boss arena.
  if (level !== 33) {
    for (const x of [118, 423, stage.width - 615, stage.width - 460, stage.width - 340]) {
      papers.push({ x, y: 437, isGold: false });
    }
  } else {
    for (let x = 270, i = 0; x < SUMMIT_RUN; x += 184, i++) {
      papers.push({ x, y: summitSurface(x) - (i % 4 === 3 ? 84 : 40), isGold: i % 4 === 3 });
      if (i % 5 === 2) checkpoints.push({x, y: summitSurface(x) - 30});
    }
  }
  return {
    number: level as LevelConfig['number'], name:stage.name, width:stage.width, background:stage.sky,
    themeColor:stage.color, music:'level' + level, platforms, enemies, papers, checkpoints, powerUps, npcs:[],
    playerStart:{x:80,y:434}, boss:{type:stage.boss,x:stage.width - 183,y:410,phases:3,hp:stage.hp},
  };
}
