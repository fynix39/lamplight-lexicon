// Word validation and scoring: the one place that decides whether a submitted
// word burns. Returns { ok, reason, score, fuel } — reason is the exact line
// the game shows the player, so a rejection always teaches the rule.

import { SCORE } from './config.js';
import { WORDS } from './words.js';
import { canForm, isWord } from './rack.js';

/**
 * A word with a ★ in it is a pattern, not a word: the wild tile stands for
 * one letter, and the lexicon decides which. The first match wins — longest
 * first, then alphabetical — so a ★ always resolves the same way.
 */
export function resolveWild(word, night, tiles) {
  if (!word.includes('★')) return word;
  const kindled = night.kindled.toLowerCase();
  const candidates = [];
  for (const candidate of WORDS) {
    if (candidate.length !== word.length) continue;
    let matches = true;
    for (let i = 0; i < word.length; i += 1) {
      if (word[i] !== '★' && word[i] !== candidate[i]) { matches = false; break; }
    }
    if (!matches) continue;
    if (candidate.length < night.minLen) continue;
    if (!candidate.includes(kindled)) continue;
    if (night.startWith && !candidate.startsWith(kindled)) continue;
    if (!canForm(candidate, tiles)) continue;
    candidates.push(candidate);
  }
  candidates.sort((a, b) => b.length - a.length || a.localeCompare(b));
  return candidates.length > 0 ? candidates[0] : null;
}

/**
 * Check a submitted word against the night's rules and the rack.
 * `upgrades` is a Set of held upgrade ids (long-word doubling lives here).
 */
export function validateWord(word, night, tiles, upgrades) {
  const lower = word.toLowerCase();
  const kindled = night.kindled.toLowerCase();
  if (lower.length === 0) return { ok: false, reason: 'Type a word first.', score: 0, fuel: 0 };
  if (lower.length < night.minLen) {
    return { ok: false, reason: `Too short — Night ${night.index + 1} needs ${night.minLen}+ letters.`, score: 0, fuel: 0 };
  }
  // A ★ is the wild tile: the lexicon picks the word it stands for.
  const resolved = resolveWild(lower, night, tiles);
  if (resolved === null) {
    return { ok: false, reason: `No word fits '${word.toUpperCase()}' — the ★ cannot stand for any letter here.`, score: 0, fuel: 0 };
  }
  const finalWord = resolved;
  if (!finalWord.includes(kindled)) {
    return { ok: false, reason: `Every word must carry the kindled letter ${night.kindled}.`, score: 0, fuel: 0 };
  }
  if (night.startWith && !finalWord.startsWith(kindled)) {
    return { ok: false, reason: `Night ${night.index + 1} words must start with ${night.kindled}.`, score: 0, fuel: 0 };
  }
  if (!isWord(finalWord)) {
    return { ok: false, reason: `'${word.toUpperCase()}' is not in the keeper's lexicon.`, score: 0, fuel: 0 };
  }
  if (!canForm(finalWord, tiles)) {
    return { ok: false, reason: 'Those letters are not on the rack.', score: 0, fuel: 0 };
  }
  let score = finalWord.length * SCORE.perLetter + SCORE.kindledBonus;
  let longBonus = 0;
  if (finalWord.length >= SCORE.longMinLen) {
    longBonus = SCORE.longBonus * (upgrades.has('long') ? 2 : 1);
    score += longBonus;
  }
  return {
    ok: true,
    reason: `+${score} — '${finalWord.toUpperCase()}' burns bright!`,
    score,
    fuel: 8 + finalWord.length * 2,
    longBonus,
    word: finalWord,
  };
}
