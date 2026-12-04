// ═══════════════════════════════════════════════════
// Data Dash — localStorage Persistence
// ═══════════════════════════════════════════════════

const STORAGE_KEY = 'data-dash-state';

export const CAMPAIGN_END = 33;
export const PARK_ENTRANCE = 22;
export const ARCADE_ENTRANCE = 28;
export const isNationalPark = (level: number): boolean => level >= PARK_ENTRANCE && level <= 25;
export const tourRoute = [...Array.from({ length: 10 }, (_, i) => i + 1), 0,
  ...Array.from({ length: CAMPAIGN_END - 10 }, (_, i) => i + 11)];
export type Outfit = 'classic' | 'bush' | 'crocodile' | 'demon' | 'hippie';
export interface TourProgress {
  leg: number;
  health: number;
  lives: number;
  ammo: number;
  score: number;
  papers: number;
}

export interface GameSaveData {
  highScore: number;
  maxLevelUnlocked: number;
  totalPapersCollected: number;
  muted: boolean;
  invincibleMinty: boolean;
  parkPractice: boolean;
  /** RUN! bonus cleared at least once: unlocks the wren companion and Outback Minty. */
  runCleared: boolean;
  /** Best full RUN! time in milliseconds (0 = none yet). */
  runBestMs: number;
  courseWins: number[];
  tour: TourProgress | null;
  tourWon: boolean;
  wardrobe: Outfit[];
  outfit: Outfit;
  courseOutfits: Record<number,Outfit>;
}

const DEFAULT_STATE: GameSaveData = {
  highScore: 0,
  maxLevelUnlocked: 1,
  totalPapersCollected: 0,
  muted: false,
  invincibleMinty: true,
  parkPractice: false,
  runCleared: false,
  runBestMs: 0,
  courseWins: [], tour: null, tourWon: false, wardrobe: [], outfit: 'classic', courseOutfits: {},
};

export class GameStateManager {
  private data: GameSaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): GameSaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const data = { ...DEFAULT_STATE, ...parsed };
        if (!Array.isArray(data.courseWins)) data.courseWins = [];
        if (!Array.isArray(data.wardrobe)) data.wardrobe = [];
        if (!data.courseOutfits || typeof data.courseOutfits !== 'object') data.courseOutfits = {};
        if (data.tour && (!Number.isInteger(data.tour.leg) || data.tour.leg < 0 || data.tour.leg >= tourRoute.length)) data.tour = null;
        return data;
      }
    } catch (_) {}
    return { ...DEFAULT_STATE };
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  get highScore(): number { return this.data.highScore; }
  get maxLevelUnlocked(): number { return this.data.maxLevelUnlocked; }
  get totalPapersCollected(): number { return this.data.totalPapersCollected; }
  get muted(): boolean { return this.data.muted; }
  get invincibleMinty(): boolean { return this.data.invincibleMinty !== false; }

  get parkPractice(): boolean { return this.data.parkPractice === true; }

  invincibleIn(level: number): boolean {
    return isNationalPark(level) ? this.parkPractice : this.invincibleMinty;
  }

  toggleParkPractice(): boolean {
    this.data.parkPractice = !this.parkPractice;
    this.save();
    return this.parkPractice;
  }

  canEnter(level: number): boolean {
    if (level < 1 || level > CAMPAIGN_END) return false;
    return level <= this.maxLevelUnlocked || level === PARK_ENTRANCE || level === ARCADE_ENTRANCE ||
      this.data.courseWins.includes(level) || this.data.courseWins.includes(level - 1);
  }

  recordClear(level: number): void {
    if (!this.data.courseWins.includes(level)) this.data.courseWins = [...this.data.courseWins, level];
    if (level < PARK_ENTRANCE) this.data.maxLevelUnlocked = Math.max(this.maxLevelUnlocked, level + 1);
    if (level === 26 && !this.ownsOutfit('bush')) this.data.wardrobe = [...this.data.wardrobe, 'bush'];
    this.save();
  }

  get tourAvailable(): boolean { return this.data.courseWins.includes(CAMPAIGN_END); }
  get tourWon(): boolean { return this.data.tourWon; }
  get tour(): TourProgress | null { return this.tourAvailable ? this.data.tour : null; }

  beginTour(): TourProgress | null {
    if (!this.tourAvailable) return null;
    if (!this.tour) this.setTour({ leg: 0, health: 200, lives: 5, ammo: 0, score: 0, papers: 0 });
    return this.tour;
  }

  setTour(progress: TourProgress | null): void { this.data.tour = progress; this.save(); }
  finishTour(): void {
    this.data.tourWon = true;
    this.setTour(null);
    window.dispatchEvent(new Event('data-dash-tour-won'));
  }

  get outfit(): Outfit { return this.data.outfit; }
  get hasOutfits(): boolean { return this.data.wardrobe.length > 0; }
  outfitFor(level: number): Outfit { return this.data.courseOutfits[level] || this.outfit; }
  cycleOutfit(level: number): Outfit {
    const options = [...new Set<Outfit>(['classic', ...this.data.wardrobe])];
    const selected = options[(options.indexOf(this.outfitFor(level))+1) % options.length];
    this.data.courseOutfits = {...this.data.courseOutfits, [level]:selected};
    this.save();
    return selected;
  }
  ownsOutfit(outfit: Outfit): boolean { return outfit === 'classic' || this.data.wardrobe.includes(outfit); }
  equip(outfit: Outfit): void { if (this.ownsOutfit(outfit)) { this.data.outfit = outfit; this.save(); } }
  winOutfit(outfit: Outfit): void {
    if (!this.ownsOutfit(outfit)) this.data.wardrobe = [...this.data.wardrobe, outfit];
    this.equip(outfit);
  }

  get runCleared(): boolean { return this.data.runCleared === true; }
  get runBestMs(): number { return Number(this.data.runBestMs) || 0; }

  /** Record a RUN! win; returns true when this run set a new best time. */
  recordRunWin(ms: number): boolean {
    this.data.runCleared = true;
    const best = !this.runBestMs || ms < this.runBestMs;
    if (best) this.data.runBestMs = Math.round(ms);
    this.save();
    return best;
  }

  toggleInvincibleMinty(): boolean {
    this.data.invincibleMinty = !this.invincibleMinty;
    this.save();
    return this.data.invincibleMinty;
  }

  updateHighScore(score: number): void {
    if (score > this.data.highScore) {
      this.data.highScore = score;
      this.save();
    }
  }

  unlockLevel(level: number): void {
    if (level > this.data.maxLevelUnlocked) {
      this.data.maxLevelUnlocked = level;
      this.save();
    }
  }

  addPapers(count: number): void {
    this.data.totalPapersCollected += count;
    this.save();
  }

  toggleMute(): boolean {
    this.data.muted = !this.data.muted;
    this.save();
    return this.data.muted;
  }

  setMuted(muted: boolean): void {
    this.data.muted = muted;
    this.save();
  }

  reset(): void {
    this.data = { ...DEFAULT_STATE };
    this.save();
  }
}
