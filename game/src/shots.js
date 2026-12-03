// The screenshot scenes behind ?shot=title|play|upgrade|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (submit the longest valid word it can spell, type the
// next one and leave it on the tray), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE } from './world.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const OVER_LIMIT_SECONDS = 900;

/** Submit the longest valid word on the rack, if there is one. */
function playOneWord(world) {
  const words = world.validWords();
  if (words.length === 0) {
    world.redrawRack();
    return false;
  }
  if (!world.typeWord(words[0])) return false;
  world.submitWord();
  return true;
}

/**
 * Set `world` to the named scene (title, play, upgrade or over; any other name
 * is title) and return the screen to draw and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'upgrade' && name !== 'over') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'over') {
    // Play a real night first, then idle: the lamp drains, flames go out one
    // by one, and the game-over screen carries a real run behind it.
    world.startGame();
    let lastSubmitAt = 0;
    for (let i = 0; i < 300 / STEP; i += 1) {
      const t = i * STEP;
      if (world.state.screen === SCREEN_PLAY && t - lastSubmitAt >= 2) {
        playOneWord(world);
        lastSubmitAt = t;
      }
      if (world.state.screen === SCREEN_UPGRADE) {
        world.chooseUpgrade(0);
        break;
      }
      if (world.step(STEP, false) & EVENT_OVER) break;
    }
    for (let i = 0; i < OVER_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // Play and upgrade both start a real game and spell real words. The play
  // scene stops after two words: the third is typed and left on the tray,
  // unsubmitted, with the last good word's feedback still showing.
  world.startGame();
  const limit = name === 'upgrade' ? 300 : PLAY_SECONDS;
  const targetSubmits = name === 'play' ? 2 : 99;
  let lastSubmitAt = 0;
  for (let i = 0; i < limit / STEP; i += 1) {
    const t = i * STEP;
    if (world.state.screen === SCREEN_PLAY && t - lastSubmitAt >= 2) {
      if (world.state.submitted < targetSubmits) {
        playOneWord(world);
        lastSubmitAt = t;
      } else {
        // The third word is typed and left on the tray. If the rack is spent,
        // the storm deals a fresh one first (free when no word is left).
        let words = world.validWords();
        if (words.length === 0) {
          world.redrawRack();
          words = world.validWords();
        }
        if (words.length > 0) world.typeWord(words[0]);
        break;
      }
    }
    if (world.state.screen === SCREEN_UPGRADE) break;
    if (world.step(STEP, false) & EVENT_OVER) break;
  }
  if (name === 'upgrade') {
    return { screen: world.state.screen === SCREEN_UPGRADE ? SCREEN_UPGRADE : SCREEN_PLAY, best: world.state.score };
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
