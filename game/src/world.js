// The game's rules and state, with no drawing and no browser in it: nights,
// the lamp, lives, the rack, scoring and upgrades. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the small arrays a night deals.

import { LAMP, NIGHT_COUNT, NIGHTS, RACK_BASE, RACK_BONUS, SCORE, STEP, UPGRADES, UPGRADE_ONCE } from './config.js';
import { buildRack, canForm, consumeTiles, findValidWords } from './rack.js';
import { validateWord } from './validate.js';
import { pick, shuffled } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_UPGRADE = 2;
export const SCREEN_VICTORY = 3;
export const SCREEN_OVER = 4;
export const SCREEN_PAUSED = 5;

export const EVENT_NONE = 0;
export const EVENT_SUBMIT_OK = 1;
export const EVENT_SUBMIT_BAD = 2;
export const EVENT_NIGHT_DONE = 4;
export const EVENT_LIFE_LOST = 8;
export const EVENT_OVER = 16;
export const EVENT_UPGRADE = 32;

export function createWorld(random) {
  const state = {
    screen: SCREEN_TITLE,
    nightIndex: 0,
    score: 0,
    lives: LAMP.lives,
    lamp: LAMP.start,
    tiles: [],
    current: [],
    submitted: 0,
    totalWords: 0,
    bestWord: '',
    feedback: { text: 'Spell a word from the rack. Every word must carry the kindled letter.', good: true },
    upgradeChoices: [],
    upgrades: new Set(),
    rackSize: RACK_BASE,
    wildCount: 1,
    elapsed: 0,
    best: 0,
  };

  function night() {
    return { ...NIGHTS[state.nightIndex], index: state.nightIndex };
  }

  /** Deal a fresh rack for the current night. The night's progress is untouched. */
  function dealRack() {
    const n = night();
    const dealt = buildRack(random, n, state.rackSize, state.wildCount);
    state.tiles = dealt.tiles;
    state.current = [];
  }

  /** Start (or restart) the current night: fresh rack, word count back to zero. */
  function dealNight() {
    state.submitted = 0;
    dealRack();
    const n = night();
    state.feedback = {
      text: `Night ${n.index + 1} — kindled letter ${n.kindled}. ${n.challenge}.`,
      good: true,
    };
  }

  function reset() {
    state.screen = SCREEN_TITLE;
    state.nightIndex = 0;
    state.score = 0;
    state.lives = LAMP.lives;
    state.lamp = LAMP.start;
    state.tiles = [];
    state.current = [];
    state.submitted = 0;
    state.totalWords = 0;
    state.bestWord = '';
    state.upgrades = new Set();
    state.rackSize = RACK_BASE;
    state.wildCount = 1;
    state.upgradeChoices = [];
    state.feedback = { text: 'Spell a word from the rack. Every word must carry the kindled letter.', good: true };
  }

  function startGame() {
    reset();
    state.screen = SCREEN_PLAY;
    dealNight();
  }

  /** Tap a rack tile: add its letter to the word, or take it back out. */
  function tapTile(index) {
    const tile = state.tiles[index];
    if (!tile || tile.used) return;
    const at = state.current.indexOf(index);
    if (at >= 0) state.current.splice(at, 1);
    else state.current.push(index);
  }

  function backspace() {
    state.current.pop();
  }

  function clearWord() {
    state.current = [];
  }

  function currentWord() {
    return state.current.map((i) => state.tiles[i].letter).join('');
  }

  /** Type a whole word through the rack (used by the screenshot autopilot). */
  function typeWord(word) {
    clearWord();
    for (const letter of word) {
      let idx = state.tiles.findIndex((t, i) => !t.used && !t.wild && t.letter === letter && !state.current.includes(i));
      if (idx < 0) idx = state.tiles.findIndex((t, i) => !t.used && t.wild && !state.current.includes(i));
      if (idx < 0) return false;
      state.current.push(idx);
    }
    return true;
  }

  function offerUpgrades() {
    const pool = [];
    for (const up of UPGRADES) {
      if (UPGRADE_ONCE[up.id] && state.upgrades.has(up.id)) continue;
      if (up.id === 'life' && state.lives >= 5) continue;
      pool.push(up);
    }
    state.upgradeChoices = shuffled(random, pool).slice(0, 3);
  }

  function chooseUpgrade(index) {
    const up = state.upgradeChoices[index];
    if (!up) return EVENT_NONE;
    if (up.id === 'rack') state.rackSize += RACK_BONUS;
    else if (up.id === 'wild') state.wildCount += 1;
    else if (up.id === 'long') state.upgrades.add('long');
    else if (up.id === 'fuel') state.lamp = Math.min(LAMP.max, state.lamp + 30);
    else if (up.id === 'life') state.lives = Math.min(5, state.lives + 1);
    else if (up.id === 'bonus') state.score += 100;
    if (UPGRADE_ONCE[up.id]) state.upgrades.add(up.id);
    state.upgradeChoices = [];
    if (state.nightIndex + 1 >= NIGHT_COUNT) {
      state.screen = SCREEN_VICTORY;
      return EVENT_UPGRADE;
    }
    state.nightIndex += 1;
    state.lamp = Math.max(state.lamp, 40);
    state.screen = SCREEN_PLAY;
    dealNight();
    return EVENT_UPGRADE;
  }

  function submitWord() {
    if (state.screen !== SCREEN_PLAY) return EVENT_NONE;
    const word = currentWord();
    const n = night();
    const result = validateWord(word, n, state.tiles, state.upgrades);
    if (!result.ok) {
      state.feedback = { text: result.reason, good: false };
      return EVENT_SUBMIT_BAD;
    }
    consumeTiles(word, state.tiles);
    state.score += result.score;
    state.lamp = Math.min(LAMP.max, state.lamp + result.fuel);
    state.submitted += 1;
    state.totalWords += 1;
    if (result.word.length > state.bestWord.length) state.bestWord = result.word;
    state.current = [];
    state.feedback = { text: result.reason, good: true };
    if (state.submitted >= n.wordsNeeded) {
      state.score += SCORE.nightBonus;
      offerUpgrades();
      state.screen = SCREEN_UPGRADE;
      return EVENT_SUBMIT_OK | EVENT_NIGHT_DONE;
    }
    return EVENT_SUBMIT_OK;
  }

  /** A fresh rack from the storm. Free when no word is left, else 10 fuel. */
  function redrawRack() {
    if (state.screen !== SCREEN_PLAY) return EVENT_NONE;
    const stuck = findValidWords(state.tiles, night()).length === 0;
    if (!stuck && state.lamp <= LAMP.redrawCost) {
      state.feedback = { text: 'Not enough lamp fuel to call the storm.', good: false };
      return EVENT_SUBMIT_BAD;
    }
    if (!stuck) state.lamp -= LAMP.redrawCost;
    dealRack();
    state.feedback = {
      text: stuck ? 'No words left — the storm dealt a fresh rack, free.' : 'The storm dealt a fresh rack. −10 fuel.',
      good: true,
    };
    return EVENT_SUBMIT_OK;
  }

  function loseLife() {
    state.lives -= 1;
    state.current = [];
    if (state.lives <= 0) {
      state.screen = SCREEN_OVER;
      return EVENT_LIFE_LOST | EVENT_OVER;
    }
    state.lamp = LAMP.restart;
    dealNight();
    state.feedback = { text: 'The lamp went out. A flame is lost — the night begins again.', good: false };
    return EVENT_LIFE_LOST;
  }

  /**
   * One fixed step. The lamp drains while playing; when it empties a flame is
   * lost. `harmless` is the title screen's backdrop: the lamp never drains.
   */
  function step(dt, harmless) {
    let events = EVENT_NONE;
    state.elapsed += dt;
    if (state.screen === SCREEN_PLAY && !harmless) {
      state.lamp -= night().drain * dt;
      if (state.lamp <= 0) {
        state.lamp = 0;
        events |= loseLife();
      }
    }
    return events;
  }

  reset();
  return {
    state, reset, startGame, dealNight, tapTile, backspace, clearWord, currentWord,
    typeWord, submitWord, chooseUpgrade, redrawRack, step, night,
    validWords: () => findValidWords(state.tiles, night()),
    canFormNow: (word) => canForm(word.toLowerCase(), state.tiles),
  };
}
