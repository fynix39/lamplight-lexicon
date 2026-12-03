// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, play, upgrade, victory,
// paused and game over.
//
// ?seed=N fixes the night's racks. ?shot=title|play|upgrade|over (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_LIFE_LOST, EVENT_NIGHT_DONE, EVENT_OVER, EVENT_SUBMIT_BAD, EVENT_SUBMIT_OK, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE, SCREEN_VICTORY } from './world.js';
import { ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_REDRAW, createInput } from './input.js';
import { createRenderer, hitAt } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.startGame();
    screen = SCREEN_PLAY;
    announce(`Playing. Night 1 of 7. Lamp has ${world.state.lives} flames.`);
  }

  function endGame(over) {
    screen = over ? SCREEN_OVER : SCREEN_VICTORY;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(over ? `Game over. Score ${world.state.score}. Best ${best}.` : `Dawn breaks. Score ${world.state.score}. Best ${best}.`);
  }

  /** Feed one typed letter into the current word through the rack. */
  function typeLetter(letter) {
    const lower = letter.toLowerCase();
    const tiles = world.state.tiles;
    let idx = tiles.findIndex((t, i) => !t.used && !t.wild && t.letter === lower && !world.state.current.includes(i));
    if (idx < 0) idx = tiles.findIndex((t, i) => !t.used && t.wild && !world.state.current.includes(i));
    if (idx >= 0) {
      world.tapTile(idx);
      audio.pickup();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const letters = input.takeLetters();
    if (screen === SCREEN_PLAY) {
      for (const letter of letters) typeLetter(letter);
      if (actions & ACTION_CONFIRM) {
        const events = world.submitWord();
        if (events & EVENT_SUBMIT_OK) audio.correct();
        else if (events & EVENT_SUBMIT_BAD) audio.wrong();
        if (events & EVENT_NIGHT_DONE) {
          audio.nightDone();
          screen = SCREEN_UPGRADE;
          announce(`Night ${world.state.nightIndex + 1} complete. Choose an upgrade.`);
        }
      } else if (actions & ACTION_BACKSPACE) {
        world.backspace();
      } else if (actions & ACTION_CLEAR) {
        world.clearWord();
      } else if (actions & ACTION_REDRAW) {
        world.redrawRack();
      }
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_UPGRADE) {
      for (const letter of letters) {
        const pick = Number.parseInt(letter, 10);
        if (pick >= 1 && pick <= world.state.upgradeChoices.length) {
          audio.unlock();
          world.chooseUpgrade(pick - 1);
          screen = world.state.screen;
          announce(`Upgrade taken. Night ${world.state.nightIndex + 1} of 7.`);
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) {
      if (actions & ACTION_CONFIRM) startGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, false);
    if (events & EVENT_OVER) {
      audio.gameOver();
      endGame(true);
    } else if (events & EVENT_LIFE_LOST) {
      audio.wrong();
      announce('The lamp went out. A flame is lost.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Clicks: tiles, buttons and upgrade cards, through the renderer's regions.
  canvas.addEventListener('pointerdown', (event) => {
    audio.unlock();
    const pos = renderer.toLogical(event.clientX, event.clientY);
    const hit = hitAt(world.state, screen, pos.x, pos.y);
    if (!hit) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) startGame();
      return;
    }
    if (hit.type === 'tile') {
      if (screen === SCREEN_PLAY) {
        world.tapTile(hit.index);
        audio.pickup();
      }
    } else if (hit.type === 'submit') {
      const events = world.submitWord();
      if (events & EVENT_SUBMIT_OK) audio.correct();
      else if (events & EVENT_SUBMIT_BAD) audio.wrong();
      if (events & EVENT_NIGHT_DONE) {
        audio.nightDone();
        screen = SCREEN_UPGRADE;
      }
    } else if (hit.type === 'clear') {
      world.clearWord();
    } else if (hit.type === 'redraw') {
      world.redrawRack();
    } else if (hit.type === 'upgrade') {
      world.chooseUpgrade(hit.index);
      screen = world.state.screen;
    }
  });

  // Leaving the tab pauses a running game rather than letting the lamp drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lamplight Lexicon. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
