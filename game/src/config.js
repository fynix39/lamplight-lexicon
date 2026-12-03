// Every tuning number, colour and night rule in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LAMP = {
  max: 100,
  start: 70,
  restart: 60,
  lives: 3,
  /** Fuel a valid word adds: base + per-letter. */
  wordBase: 8,
  wordPerLetter: 2,
  /** Fuel a storm redraw costs (free when no word is left in the rack). */
  redrawCost: 10,
};

export const SCORE = {
  perLetter: 10,
  kindledBonus: 15,
  longBonus: 25,
  longMinLen: 6,
  nightBonus: 50,
};

/** One night's rules. kindled = the letter every word must carry. */
export const NIGHTS = [
  { kindled: 'L', minLen: 3, startWith: false, drain: 1.6, wordsNeeded: 3, challenge: 'Any word, 3+ letters' },
  { kindled: 'A', minLen: 3, startWith: false, drain: 1.9, wordsNeeded: 3, challenge: 'Any word, 3+ letters' },
  { kindled: 'E', minLen: 4, startWith: false, drain: 2.2, wordsNeeded: 3, challenge: 'Words of 4+ letters' },
  { kindled: 'S', minLen: 4, startWith: true, drain: 2.5, wordsNeeded: 3, challenge: 'Words starting with S' },
  { kindled: 'R', minLen: 5, startWith: false, drain: 2.8, wordsNeeded: 3, challenge: 'Words of 5+ letters' },
  { kindled: 'T', minLen: 5, startWith: true, drain: 3.1, wordsNeeded: 3, challenge: 'Words starting with T, 5+ letters' },
  { kindled: 'O', minLen: 6, startWith: false, drain: 3.4, wordsNeeded: 3, challenge: 'Words of 6+ letters' },
];

export const NIGHT_COUNT = NIGHTS.length;

/** Rack size before upgrades; the rack upgrade adds RACK_BONUS tiles. */
export const RACK_BASE = 7;
export const RACK_BONUS = 2;

/** Upgrades offered at the end of a night. id, name, blurb. */
export const UPGRADES = [
  { id: 'rack', name: 'Bigger rack', blurb: '+2 letter tiles every night' },
  { id: 'wild', name: 'Extra wild tile', blurb: '+1 wild tile (★) every night' },
  { id: 'long', name: 'Long-word lamp', blurb: 'Words of 6+ letters score double long bonus' },
  { id: 'fuel', name: 'Lamp oil', blurb: '+30 lamp fuel right now' },
  { id: 'life', name: 'Spare flame', blurb: '+1 lamp life (max 5)' },
  { id: 'bonus', name: "Keeper's bonus", blurb: '+100 score right now' },
];

/** How many of each once-only upgrade can be held. */
export const UPGRADE_ONCE = { rack: 1, wild: 1, long: 1 };

export const PALETTE = {
  backdrop: '#0b1020',
  skyTop: '#131a33',
  skyBottom: '#0b1020',
  sea: '#0e1a2e',
  seaLine: '#274b73',
  cliff: '#232a3d',
  cliffTop: '#2f3850',
  tower: '#e8dcc8',
  towerDark: '#b8a98c',
  lampGlow: '#ffd76a',
  beam: '#ffe9a8',
  tile: '#f4ead2',
  tileUsed: '#3a4157',
  tileWild: '#ffd76a',
  tileText: '#1c2438',
  panel: '#1a2138',
  panelEdge: '#33405f',
  text: '#f2ead8',
  muted: '#9aa5bd',
  good: '#7ee787',
  bad: '#ff7b72',
  kindled: '#ffd76a',
  button: '#2c4a7c',
  buttonEdge: '#5b8dd9',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lamplight-lexicon.best';
