// ═══════════════════════════════════════════════════
// RUN! bonus — course layout
// Stage 1 (0–51%): moderate chase over file stacks, pits and slop monsters.
// 51%: the giant danger sign. Stage 2: hard parkour over the paper pit.
// 67%: the giant 67; the wave crashes and the sea rises under a climbing course.
// ═══════════════════════════════════════════════════

export const RUN_START = 200;
export const RUN_FINISH = 16160;
export const RUN_GROUND = 419;
export const PLATFORM_DEPTH = 18;

/** World x at a fraction of the course (progress is measured along x). */
export const atProgress = (fraction: number) => RUN_START + fraction * (RUN_FINISH - RUN_START);
export const DANGER_X = atProgress(0.51);
export const SIXTY_SEVEN_X = atProgress(0.67);

export type Solid = {
  x: number; y: number; w: number; h: number;
  kind: 'ground' | 'stack' | 'platform' | 'mover';
  rainbow?: boolean;
  /** Movers only: centre-left position and swing. */
  baseX?: number; baseY?: number; ax?: number; ay?: number; period?: number; phase?: number;
};

export type MonsterSpec = {
  x: number; surface: number; minX: number; maxX: number;
  speed: number; hop?: boolean; hopEvery?: number; hopDelay?: number;
};

export type Checkpoint = { x: number; y: number; label: string };

export type Course = {
  solids: Solid[];
  monsters: MonsterSpec[];
  checkpoints: Checkpoint[];
  stage2StartX: number;
  stage3StartX: number;
  ledge: Solid;
  finishPlatform: Solid;
};

type Step = {
  gap: number; dy: number; w: number;
  move?: 'h' | 'v'; amp?: number; period?: number; phase?: number;
  walker?: number; hopper?: boolean;
};

const GROUND_DEPTH = 320;

// The opaque bounds of the existing sign are 368 × 241. Trace the upper
// outlines of the 6 and 7 inside that frame so a foot follows the curved ink.
export const GLYPH_WIDTH = 368;
export const glyphCount = (s: Solid) => Math.max(1, Math.round(s.w / 124));
const CROWNS: [number, number][][] = [
  [[32, 35], [50, 18], [66, 8], [90, 1], [106, 0], [122, 2], [146, 11], [162, 28]],
  [[186, 28], [202, 14], [210, 12], [338, 12], [354, 18], [362, 28]],
];

export function landingY(s: Solid, x: number, halfWidth: number): number | null {
  if (x + halfWidth <= s.x + 1 || x - halfWidth >= s.x + s.w - 1) return null;
  if (!s.rainbow) return s.y;
  const count = glyphCount(s), width = s.w / count, scale = width / GLYPH_WIDTH;
  let top = Infinity;
  for (let i = 0; i < count; i++) {
    const left = s.x + i * width;
    const footLeft = (x - halfWidth * .75 - left) / scale;
    const footRight = (x + halfWidth * .75 - left) / scale;
    for (const crown of CROWNS) {
      for (let j = 1; j < crown.length; j++) {
        const [x0, y0] = crown[j - 1], [x1, y1] = crown[j];
        if (footRight < x0 || footLeft > x1) continue;
        const contact = y0 < y1 ? Math.max(x0, footLeft) : Math.min(x1, footRight);
        const down = y0 + (y1 - y0) * (contact - x0) / (x1 - x0);
        top = Math.min(top, s.y + down * scale);
      }
    }
  }
  return Number.isFinite(top) ? top : null;
}

export function buildCourse(): Course {
  const solids: Solid[] = [];
  const monsters: MonsterSpec[] = [];
  const ground = (x0: number, x1: number) =>
    solids.push({ x: x0, y: RUN_GROUND, w: x1 - x0, h: GROUND_DEPTH, kind: 'ground' });
  const stack = (x: number, height: number, w: number, base = RUN_GROUND) =>
    solids.push({ x, y: base - height, w, h: height, kind: 'stack' });
  const platform = (x: number, y: number, w: number) => {
    const s: Solid = { x, y, w, h: PLATFORM_DEPTH, kind: 'platform' };
    solids.push(s);
    return s;
  };
  const mover = (x: number, y: number, w: number, ax: number, ay: number, period: number, phase = 0) => {
    const s: Solid = { x, y, w, h: PLATFORM_DEPTH, kind: 'mover', baseX: x, baseY: y, ax, ay, period, phase };
    solids.push(s);
    return s;
  };
  const walker = (x: number, minX: number, maxX: number, speed: number, surface = RUN_GROUND) =>
    monsters.push({ x, surface, minX, maxX, speed });
  const hopper = (x: number, surface = RUN_GROUND, hopEvery = 1.5, hopDelay = 0) =>
    monsters.push({ x, surface, minX: x, maxX: x, speed: 0, hop: true, hopEvery, hopDelay });

  // ── Stage 1: moderate ──
  ground(-400, 1900);
  stack(675, 30, 43);
  stack(1000, 49, 45);
  stack(1395, 36, 60);
  stack(1770, 56, 39);
  ground(2010, 3000);
  stack(2300, 40, 50);
  walker(2600, 2450, 2850, 60);
  ground(3140, 4100);
  stack(3400, 52, 44);
  stack(3700, 30, 80);
  walker(3900, 3800, 4060, 70);
  platform(4200, RUN_GROUND - 60, 120);
  ground(4405, 5220);
  platform(4700, RUN_GROUND - 70, 110);
  platform(4880, RUN_GROUND - 140, 110);
  walker(5050, 4960, 5180, 70);
  ground(5400, 6420);
  stack(5650, 44, 48);
  stack(5800, 60, 40);
  walker(6150, 5880, 6380, 85);
  mover(6520, RUN_GROUND - 40, 124, 46, 0, 2.8);
  ground(6740, 7620);
  const shelf = platform(7000, RUN_GROUND - 80, 140);
  walker(7070, shelf.x, shelf.x + shelf.w, 50, shelf.y);
  stack(7300, 64, 46);
  ground(7800, 8450);
  hopper(8000, RUN_GROUND, 1.4);

  // ── Stage 2: hard parkour over the paper pit ──
  const stage2StartX = 8450;
  let cursor = { right: 8450, top: RUN_GROUND };
  const runSteps = (steps: Step[]) => {
    let last: Solid | null = null;
    for (const step of steps) {
      const x = cursor.right + step.gap;
      const y = cursor.top - step.dy;
      const s = step.move
        ? mover(x, y, step.w, step.move === 'h' ? step.amp ?? 80 : 0, step.move === 'v' ? step.amp ?? 60 : 0,
          step.period ?? 2.2, step.phase ?? 0)
        : platform(x, y, step.w);
      s.rainbow = true;
      if (step.walker) walker(x + step.w / 2, x, x + step.w, step.walker, y);
      if (step.hopper) hopper(x + step.w / 2, y, 1.35, (x % 7) / 10);
      cursor = { right: x + step.w, top: y };
      last = s;
    }
    return last!;
  };
  runSteps([
    { gap: 170, dy: 40, w: 120 },
    { gap: 183, dy: 50, w: 124 },
    { gap: 167, dy: -20, w: 122, move: 'h', amp: 38, period: 2.8 },
    { gap: 174, dy: 60, w: 150, walker: 50 },
    { gap: 227, dy: -60, w: 136 },
    { gap: 168, dy: -40, w: 128, move: 'v', amp: 32, period: 2.6 },
    { gap: 185, dy: 40, w: 162, hopper: true },
  ]);
  // The launch ledge under the giant 67.
  const ledge = runSteps([{ gap: 154, dy: -45, w: 320 }]);

  // ── Stage 3: climb while the sea rises ──
  const stage3StartX = ledge.x + ledge.w;
  runSteps([
    { gap: 216, dy: 55, w: 128 },
    { gap: 168, dy: 40, w: 126 },
    { gap: 161, dy: 20, w: 132, move: 'h', amp: 42, period: 2.8 },
    { gap: 195, dy: 60, w: 158, walker: 55 },
  ]);
  // Tower A: zig-zag up four storeys.
  runSteps([
    { gap: 28, dy: 76, w: 116 },
    { gap: -282, dy: 76, w: 108 },
    { gap: 61, dy: 76, w: 110 },
    { gap: -281, dy: 76, w: 112 },
  ]);
  const highShelf = runSteps([{ gap: 250, dy: -10, w: 161 }]);
  runSteps([
    { gap: 192, dy: 30, w: 132 },
    { gap: 168, dy: 20, w: 132, move: 'v', amp: 34, period: 2.8, phase: 1.2 },
    { gap: 197, dy: 50, w: 164, hopper: true },
    { gap: 124, dy: 60, w: 138 },
    { gap: 163, dy: 0, w: 136, move: 'h', amp: 46, period: 3 },
    { gap: 200, dy: 20, w: 164, walker: 60 },
  ]);
  // Tower B.
  runSteps([
    { gap: 44, dy: 74, w: 114 },
    { gap: -260, dy: 74, w: 106 },
    { gap: 51, dy: 72, w: 112 },
  ]);
  runSteps([
    { gap: 240, dy: -40, w: 142 },
    { gap: 175, dy: 0, w: 138, move: 'h', amp: 44, period: 2.9, phase: 2 },
    { gap: 203, dy: 40, w: 156, hopper: true },
  ]);
  const finishPlatform = runSteps([{ gap: RUN_FINISH - 30 - cursor.right, dy: 30, w: 520 }]);

  const checkpoints: Checkpoint[] = [
    { x: RUN_START, y: RUN_GROUND, label: 'START' },
    { x: 5500, y: RUN_GROUND, label: 'FILE STACKS' },
    { x: DANGER_X + 60, y: RUN_GROUND, label: 'DANGER ZONE' },
    { x: ledge.x + 50, y: ledge.y, label: '67' },
    { x: highShelf.x + 50, y: highShelf.y, label: 'HIGH SHELF' },
  ];
  return { solids, monsters, checkpoints, stage2StartX, stage3StartX, ledge, finishPlatform };
}
