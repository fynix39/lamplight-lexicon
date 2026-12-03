// The letter rack: how a night's tiles are dealt, and how words are checked
// against them. A rack is always built around one target word from the lexicon
// (so at least one valid word exists), plus distractor letters to fill it.
// A tile is { letter, wild, used }. A wild tile (★) stands for any one letter.

import { pick, shuffled } from './random.js';
import { WORDS, WORD_SET } from './words.js';

/** Letters used as distractors, weighted toward common ones. */
const DISTRACTORS = 'etaoinshrdlcumwfgypbvkjxqz'.split('');

/** Words of a length the night can use, containing the kindled letter — and starting with it on startWith nights. */
export function targetWordsFor(night) {
  const kindled = night.kindled.toLowerCase();
  return WORDS.filter(
    (w) => w.length >= night.minLen && w.length <= 7 && w.includes(kindled)
      && (!night.startWith || w.startsWith(kindled)),
  );
}

/**
 * Deal a night's rack: the target word's letters, one wild tile, then
 * distractors up to `size`. Returns tiles in a shuffled order.
 */
export function buildRack(random, night, size, wildCount) {
  const targets = targetWordsFor(night);
  const target = targets.length > 0 ? pick(random, targets) : 'light';
  const tiles = [];
  for (const letter of target) tiles.push({ letter, wild: false, used: false });
  for (let i = 0; i < wildCount; i += 1) tiles.push({ letter: '★', wild: true, used: false });
  while (tiles.length < size) {
    tiles.push({ letter: pick(random, DISTRACTORS), wild: false, used: false });
  }
  return { tiles: shuffled(random, tiles), target };
}

/** Letters on the rack that are not used up yet, as plain letters (wild = ★). */
export function freeLetters(tiles) {
  return tiles.filter((t) => !t.used).map((t) => (t.wild ? '★' : t.letter));
}

/**
 * Can `word` be spelled from the free tiles? A wild tile covers any one
 * letter. Does not mutate the rack.
 */
export function canForm(word, tiles) {
  const free = freeLetters(tiles);
  let wilds = 0;
  const counts = new Map();
  for (const letter of free) {
    if (letter === '★') wilds += 1;
    else counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  for (const letter of word) {
    const have = counts.get(letter) ?? 0;
    if (have > 0) counts.set(letter, have - 1);
    else if (wilds > 0) wilds -= 1;
    else return false;
  }
  return true;
}

/** Mark the tiles a word uses as used (wild covers the first uncovered letter). */
export function consumeTiles(word, tiles) {
  const usedTiles = [];
  for (const letter of word) {
    let tile = tiles.find((t) => !t.used && !t.wild && t.letter === letter);
    if (!tile) tile = tiles.find((t) => !t.used && t.wild);
    if (!tile) return false;
    tile.used = true;
    usedTiles.push(tile);
  }
  return true;
}

/**
 * Every lexicon word the rack can still spell that also satisfies the night's
 * rules. Sorted longest first — the autopilot and the stuck check both use it.
 */
export function findValidWords(tiles, night) {
  const kindled = night.kindled.toLowerCase();
  const out = [];
  for (const word of WORDS) {
    if (word.length < night.minLen) continue;
    if (!word.includes(kindled)) continue;
    if (night.startWith && !word.startsWith(kindled)) continue;
    if (canForm(word, tiles)) out.push(word);
  }
  out.sort((a, b) => b.length - a.length || a.localeCompare(b));
  return out;
}

export function isWord(word) {
  return WORD_SET.has(word);
}
