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
  ground(4420, 5200);
  platform(4700, RUN_GROUND - 70, 110);
  platform(4880, RUN_GROUND - 140, 110);
  walker(5050, 4960, 5180, 70);
  ground(5420, 6400);
  stack(5650, 44, 48);
  stack(5800, 60, 40);
  walker(6150, 5880, 6380, 85);
  mover(6530, RUN_GROUND - 40, 100, 70, 0, 2.4);
  ground(6760, 7600);
  const shelf = platform(7000, RUN_GROUND - 80, 140);
  walker(7070, shelf.x, shelf.x + shelf.w, 50, shelf.y);
  stack(7300, 64, 46);
  ground(7820, 8450);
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
      if (step.walker) walker(x + step.w / 2, x, x + step.w, step.walker, y);
      if (step.hopper) hopper(x + step.w / 2, y, 1.35, (x % 7) / 10);
      cursor = { right: x + step.w, top: y };
      last = s;
    }
    return last!;
  };
  runSteps([
    { gap: 200, dy: 40, w: 60 },
    { gap: 250, dy: 50, w: 50 },
    { gap: 230, dy: -20, w: 70, move: 'h', amp: 70, period: 2.2 },
    { gap: 230, dy: 60, w: 90, walker: 55 },
    { gap: 300, dy: -60, w: 50 },
    { gap: 240, dy: -40, w: 70, move: 'v', amp: 70, period: 2.0 },
    { gap: 260, dy: 40, w: 70, hopper: true },
  ]);
  // The launch ledge under the giant 67.
  const ledge = runSteps([{ gap: 200, dy: -45, w: 320 }]);

  // ── Stage 3: climb while the sea rises ──
  const stage3StartX = ledge.x + ledge.w;
  runSteps([
    { gap: 250, dy: 60, w: 60 },
    { gap: 240, dy: 40, w: 50 },
    { gap: 230, dy: 20, w: 70, move: 'h', amp: 80, period: 2.3 },
    { gap: 250, dy: 70, w: 110, walker: 60 },
  ]);
  // Tower A: zig-zag up four storeys.
  runSteps([
    { gap: 80, dy: 90, w: 60 },
    { gap: -230, dy: 90, w: 60 },
    { gap: 110, dy: 90, w: 60 },
    { gap: -230, dy: 90, w: 60 },
  ]);
  runSteps([
    { gap: 330, dy: -10, w: 70 },
    { gap: 270, dy: 30, w: 50 },
    { gap: 240, dy: 20, w: 70, move: 'v', amp: 70, period: 2.1, phase: 1.2 },
    { gap: 250, dy: 50, w: 120, hopper: true },
    { gap: 190, dy: 70, w: 50 },
    { gap: 240, dy: 0, w: 70, move: 'h', amp: 100, period: 2.5 },
    { gap: 250, dy: 20, w: 130, walker: 70 },
  ]);
  // Tower B.
  runSteps([
    { gap: 90, dy: 85, w: 55 },
    { gap: -205, dy: 85, w: 55 },
    { gap: 105, dy: 80, w: 55 },
  ]);
  runSteps([
    { gap: 310, dy: -40, w: 60 },
    { gap: 250, dy: 0, w: 70, move: 'h', amp: 90, period: 2.4, phase: 2 },
    { gap: 280, dy: 40, w: 70, hopper: true },
  ]);
  const finishPlatform = runSteps([{ gap: RUN_FINISH - 30 - cursor.right, dy: 30, w: 520 }]);

  const checkpoints: Checkpoint[] = [
    { x: RUN_START, y: RUN_GROUND, label: 'START' },
    { x: DANGER_X + 60, y: RUN_GROUND, label: 'DANGER ZONE' },
    { x: ledge.x + 50, y: ledge.y, label: '67' },
  ];
  return { solids, monsters, checkpoints, stage2StartX, stage3StartX, ledge, finishPlatform };
}
