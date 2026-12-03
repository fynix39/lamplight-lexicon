// Canvas drawing for every screen. One logical playfield, 1280x720; the canvas
// scales it to the window with letterboxing. Nothing here reads the clock:
// rain, stars and the beam all move on the world's own elapsed time, so a
// staged screenshot is the same every time it runs.

import { FIELD, FONT, LAMP, NIGHT_COUNT, PALETTE, SCORE } from './config.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE, SCREEN_VICTORY,
} from './world.js';

const W = FIELD.width;
const H = FIELD.height;

/** Layout shared by the play screen, so clicks land where the tiles are. */
export const LAYOUT = {
  rackY: 520,
  tile: 64,
  tileGap: 10,
  buttonsY: 604,
  buttonH: 44,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function flame(ctx, x, y, s, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(10, -2, 8, 6);
  ctx.quadraticCurveTo(4, 12, 0, 12);
  ctx.quadraticCurveTo(-4, 12, -8, 6);
  ctx.quadraticCurveTo(-10, -2, 0, -14);
  ctx.fillStyle = lit ? PALETTE.lampGlow : '#3a4157';
  ctx.fill();
  ctx.restore();
}

/** The night backdrop: sky, stars, rain, sea, cliff and lighthouse. */
function drawBackdrop(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars, twinkling on the world's own clock.
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 137.5) % W;
    const y = (i * 89.3) % 300;
    const a = 0.25 + 0.55 * Math.abs(Math.sin(state.elapsed * 0.7 + i));
    ctx.fillStyle = `rgba(242, 234, 216, ${a.toFixed(2)})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rain, falling on the world's own clock.
  ctx.strokeStyle = 'rgba(154, 165, 189, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 97.3 + state.elapsed * 260) % (W + 40) - 20;
    const y = (i * 173.7 + state.elapsed * 520) % (H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();

  // Sea.
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, 600, W, 120);
  ctx.strokeStyle = PALETTE.seaLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 40) {
    const y = 622 + Math.sin(x * 0.02 + state.elapsed * 1.2) * 3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Cliff and lighthouse.
  ctx.fillStyle = PALETTE.cliff;
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(0, 560);
  ctx.lineTo(120, 520);
  ctx.lineTo(260, 560);
  ctx.lineTo(300, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cliffTop;
  ctx.fillRect(110, 516, 150, 10);

  const lampX = 180;
  const lampY = 330;
  // Tower.
  ctx.fillStyle = PALETTE.tower;
  ctx.beginPath();
  ctx.moveTo(150, 560);
  ctx.lineTo(165, 360);
  ctx.lineTo(195, 360);
  ctx.lineTo(210, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.towerDark;
  ctx.fillRect(158, 470, 44, 8);
  ctx.fillRect(162, 410, 36, 8);
  // Lamp room.
  ctx.fillStyle = '#2c3550';
  ctx.fillRect(158, 322, 44, 40);
  const glow = 0.25 + 0.75 * (state.lamp / LAMP.max);
  ctx.fillStyle = `rgba(255, 215, 106, ${glow.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(lampX, lampY + 18, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.towerDark;
  ctx.beginPath();
  ctx.moveTo(152, 322);
  ctx.lineTo(180, 306);
  ctx.lineTo(208, 322);
  ctx.closePath();
  ctx.fill();
  // Beam, sweeping slowly, its reach set by the lamp's fuel.
  const angle = Math.sin(state.elapsed * 0.4) * 0.35 - 0.15;
  const beamLen = 240 + 480 * (state.lamp / LAMP.max);
  ctx.save();
  ctx.translate(lampX, lampY + 18);
  ctx.rotate(angle);
  const beam = ctx.createLinearGradient(0, 0, beamLen, 0);
  beam.addColorStop(0, `rgba(255, 233, 168, ${(0.5 * glow).toFixed(2)})`);
  beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(beamLen, -70);
  ctx.lineTo(beamLen, 70);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Top bar: night, kindled letter, lamp meter, score, lives. */
function drawHud(ctx, state, best) {
  const n = state.nightIndex + 1;
  ctx.fillStyle = 'rgba(11, 16, 32, 0.72)';
  ctx.fillRect(0, 0, W, 64);
  text(ctx, `NIGHT ${n} / ${NIGHT_COUNT}`, 24, 32, 22, PALETTE.text, 'left', '700');
  const night = state.nightIndex < NIGHT_COUNT ? state : null;
  if (night) {
    const kindled = ['L', 'A', 'E', 'S', 'R', 'T', 'O'][state.nightIndex];
    text(ctx, `KINDLED  ${kindled}`, 640, 22, 20, PALETTE.kindled, 'center', '800');
    // Lamp meter.
    ctx.fillStyle = '#2a3040';
    roundRect(ctx, 510, 40, 260, 14, 7);
    ctx.fill();
    const fillW = Math.max(0, 260 * (state.lamp / LAMP.max));
    ctx.fillStyle = state.lamp > 30 ? PALETTE.lampGlow : PALETTE.bad;
    if (fillW > 0) {
      roundRect(ctx, 510, 40, fillW, 14, 7);
      ctx.fill();
    }
    text(ctx, 'LAMP', 500, 47, 13, PALETTE.muted, 'right');
    text(ctx, `${Math.ceil(state.lamp)}`, 780, 47, 13, PALETTE.text, 'left');
  }
  text(ctx, `SCORE ${state.score}`, 1256, 22, 20, PALETTE.text, 'right', '700');
  text(ctx, `BEST ${Math.max(best, state.score)}`, 1256, 46, 13, PALETTE.muted, 'right');
  for (let i = 0; i < state.lives; i += 1) flame(ctx, 980 + i * 26, 24, 1, true);
  for (let i = state.lives; i < 3; i += 1) flame(ctx, 980 + i * 26, 24, 1, false);
}

function drawTiles(ctx, state) {
  const { tile, tileGap, rackY } = LAYOUT;
  const total = state.tiles.length * (tile + tileGap) - tileGap;
  const x0 = (W - total) / 2;
  state.tiles.forEach((t, i) => {
    const x = x0 + i * (tile + tileGap);
    const inWord = state.current.includes(i);
    ctx.fillStyle = t.wild ? PALETTE.tileWild : inWord ? '#5b8dd9' : PALETTE.tile;
    roundRect(ctx, x, rackY, tile, tile, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(11, 16, 32, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const letter = t.wild ? '★' : t.letter.toUpperCase();
    text(ctx, letter, x + tile / 2, rackY + tile / 2 + 2, t.wild ? 34 : 40, PALETTE.tileText, 'center', '800');
    if (t.used) {
      ctx.fillStyle = 'rgba(11, 16, 32, 0.55)';
      roundRect(ctx, x, rackY, tile, tile, 10);
      ctx.fill();
    }
  });
}

function drawButtons(ctx) {
  const { buttonsY, buttonH } = LAYOUT;
  const defs = [
    { id: 'submit', label: 'SUBMIT  (Enter)', x: 440, w: 200 },
    { id: 'clear', label: 'CLEAR  (C)', x: 660, w: 150 },
    { id: 'redraw', label: 'STORM RACK  (R)', x: 830, w: 210 },
  ];
  for (const b of defs) {
    ctx.fillStyle = b.id === 'submit' ? PALETTE.button : PALETTE.panel;
    roundRect(ctx, b.x, buttonsY, b.w, buttonH, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.buttonEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, buttonsY + buttonH / 2, 18, PALETTE.text, 'center', '700');
  }
  return defs;
}

function drawWordTray(ctx, state) {
  const word = state.current.map((i) => state.tiles[i].letter).join('').toUpperCase();
  const y = 330;
  if (word.length === 0) {
    text(ctx, 'Click tiles or type to spell a word…', 640, y, 26, PALETTE.muted, 'center', '500');
    return;
  }
  const size = 64;
  const total = word.length * (size + 6) - 6;
  let x = (W - total) / 2;
  for (const letter of word) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y - size / 2, size, size, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, letter, x + size / 2, y + 2, 40, PALETTE.text, 'center', '800');
    x += size + 6;
  }
}

function drawPlay(ctx, state, best) {
  drawBackdrop(ctx, state);
  drawHud(ctx, state, best);
  const n = state.nightIndex + 1;
  const kinds = ['L', 'A', 'E', 'S', 'R', 'T', 'O'];
  const challenges = [
    'Any word, 3+ letters', 'Any word, 3+ letters', 'Words of 4+ letters',
    'Words starting with S', 'Words of 5+ letters', 'Words starting with T, 5+ letters',
    'Words of 6+ letters',
  ];
  text(ctx, `Night ${n} — ${challenges[state.nightIndex]}  •  ${state.submitted} / 3 words lit`, 640, 88, 18, PALETTE.muted);
  drawWordTray(ctx, state);
  text(ctx, state.feedback.text, 640, 420, 22, state.feedback.good ? PALETTE.good : PALETTE.bad, 'center', '600');
  drawTiles(ctx, state);
  drawButtons(ctx);
  text(ctx, 'Click a tile to use it, click again to take it back  •  Enter submits  •  R redraws the rack', 640, 680, 15, PALETTE.muted);
}

function drawTitle(ctx, state, best) {
  drawBackdrop(ctx, state);
  text(ctx, 'LAMPLIGHT', 640, 130, 72, PALETTE.text, 'center', '800');
  text(ctx, 'LEXICON', 640, 200, 72, PALETTE.lampGlow, 'center', '800');
  text(ctx, 'Keep the last lighthouse burning, one word at a time.', 640, 252, 22, PALETTE.muted);
  text(ctx, '7 NIGHTS  •  7 KINDLED LETTERS  •  3 LAMP UPGRADES  •  1 WILD TILE A NIGHT', 640, 292, 18, PALETTE.kindled, 'center', '700');
  ctx.fillStyle = 'rgba(26, 33, 56, 0.92)';
  roundRect(ctx, 290, 320, 700, 210, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 348, 20, PALETTE.text, 'center', '800');
  const lines = [
    'Click tiles (or type) to spell a word — the ★ wild tile stands for any letter.',
    'Every word must carry the kindled letter, meet the night rule, and be in the lexicon.',
    'A good word feeds the lamp. The lamp always drains — if it dies, a flame is lost.',
    'Spell 3 words to finish the night, then pick a lamp upgrade.',
    'R calls the storm for a fresh rack (−10 fuel, free when no word is left).',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 382 + i * 28, 17, PALETTE.muted, 'center', '500'));
  // The prompt is steady, never blinking: a staged screenshot must show it.
  text(ctx, 'PRESS SPACE OR CLICK TO BEGIN', 640, 590, 24, PALETTE.text, 'center', '800');
  if (best > 0) text(ctx, `Best score: ${best}`, 640, 630, 16, PALETTE.muted);
}

function drawUpgrade(ctx, state) {
  drawBackdrop(ctx, state);
  ctx.fillStyle = 'rgba(11, 16, 32, 0.78)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, `NIGHT ${state.nightIndex + 1} COMPLETE`, 640, 110, 44, PALETTE.lampGlow, 'center', '800');
  text(ctx, `+${SCORE.nightBonus} night bonus  •  Score ${state.score}`, 640, 160, 20, PALETTE.text);
  text(ctx, 'Choose a lamp upgrade:', 640, 210, 22, PALETTE.muted);
  const cardW = 300;
  const cardH = 190;
  const gap = 30;
  const x0 = (W - (3 * cardW + 2 * gap)) / 2;
  state.upgradeChoices.forEach((up, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 250;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.buttonEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${i + 1}`, x + cardW / 2, y + 36, 26, PALETTE.kindled, 'center', '800');
    text(ctx, up.name, x + cardW / 2, y + 82, 24, PALETTE.text, 'center', '700');
    // Blurb, wrapped by hand into two lines at most.
    const words = up.blurb.split(' ');
    let line = '';
    const lines = [];
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 26) {
        lines.push(line.trim());
        line = w;
      } else line += ' ' + w;
    }
    lines.push(line.trim());
    lines.slice(0, 2).forEach((l, j) => text(ctx, l, x + cardW / 2, y + 128 + j * 26, 17, PALETTE.muted, 'center', '500'));
  });
  text(ctx, 'Press 1, 2 or 3 — or click a card', 640, 500, 18, PALETTE.muted);
  if (state.nightIndex + 1 < NIGHT_COUNT) text(ctx, `Next: Night ${state.nightIndex + 2}`, 640, 540, 18, PALETTE.text);
}

function drawVictory(ctx, state, best) {
  drawBackdrop(ctx, state);
  ctx.fillStyle = 'rgba(11, 16, 32, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'DAWN BREAKS', 640, 240, 64, PALETTE.lampGlow, 'center', '800');
  text(ctx, 'The lighthouse stands. Seven nights survived, one word at a time.', 640, 310, 22, PALETTE.text);
  text(ctx, `Final score: ${state.score}  •  Best: ${Math.max(best, state.score)}`, 640, 360, 20, PALETTE.muted);
  text(ctx, `${state.totalWords} words spelled  •  Longest word: ${state.bestWord.toUpperCase() || '—'}`, 640, 396, 18, PALETTE.muted);
  text(ctx, 'PRESS SPACE TO PLAY AGAIN', 640, 480, 24, PALETTE.text, 'center', '800');
}

function drawOver(ctx, state, best) {
  drawBackdrop(ctx, state);
  ctx.fillStyle = 'rgba(11, 16, 32, 0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'THE LIGHT WENT OUT', 640, 240, 56, PALETTE.bad, 'center', '800');
  text(ctx, 'The storm took the last flame. The ships will have to wait.', 640, 310, 22, PALETTE.text);
  text(ctx, `Score: ${state.score}  •  Best: ${Math.max(best, state.score)}  •  Reached Night ${state.nightIndex + 1}`, 640, 360, 20, PALETTE.muted);
  text(ctx, `${state.totalWords} words spelled  •  Longest word: ${state.bestWord.toUpperCase() || '—'}`, 640, 396, 18, PALETTE.muted);
  text(ctx, 'PRESS SPACE TO TRY AGAIN', 640, 480, 24, PALETTE.text, 'center', '800');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    scale = Math.min(canvas.width / W, canvas.height / H) * 1;
    // Scale in device pixels: draw in logical units, then scale.
    scale = Math.min(canvas.width / W, canvas.height / H);
    offsetX = (canvas.width - W * scale) / 2;
    offsetY = (canvas.height - H * scale) / 2;
  }

  function draw(state, screen, best) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_UPGRADE) drawUpgrade(ctx, state);
    else if (screen === SCREEN_VICTORY) drawVictory(ctx, state, best);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    else if (screen === SCREEN_PAUSED) {
      drawPlay(ctx, state, best);
      ctx.fillStyle = 'rgba(11, 16, 32, 0.7)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, 'PAUSED', 640, 330, 48, PALETTE.text, 'center', '800');
      text(ctx, 'Press P to continue', 640, 390, 20, PALETTE.muted);
    } else drawPlay(ctx, state, best);
  }

  /** Map a pointer event's client coords to logical playfield coords. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width) / scale - offsetX / scale,
      y: (clientY - rect.top) * (canvas.height / rect.height) / scale - offsetY / scale,
    };
  }

  return { draw, toLogical };
}

/** Hit regions for a screen: { x, y, w, h, action } in logical coords. */
export function hitRegions(state, screen) {
  const regions = [];
  if (screen === SCREEN_PLAY) {
    const { tile, tileGap, rackY, buttonsY, buttonH } = LAYOUT;
    const total = state.tiles.length * (tile + tileGap) - tileGap;
    const x0 = (W - total) / 2;
    state.tiles.forEach((t, i) => {
      regions.push({ x: x0 + i * (tile + tileGap), y: rackY, w: tile, h: tile, action: { type: 'tile', index: i } });
    });
    regions.push({ x: 440, y: buttonsY, w: 200, h: buttonH, action: { type: 'submit' } });
    regions.push({ x: 660, y: buttonsY, w: 150, h: buttonH, action: { type: 'clear' } });
    regions.push({ x: 830, y: buttonsY, w: 210, h: buttonH, action: { type: 'redraw' } });
  } else if (screen === SCREEN_UPGRADE) {
    const cardW = 300;
    const cardH = 190;
    const gap = 30;
    const x0 = (W - (3 * cardW + 2 * gap)) / 2;
    state.upgradeChoices.forEach((up, i) => {
      regions.push({ x: x0 + i * (cardW + gap), y: 250, w: cardW, h: cardH, action: { type: 'upgrade', index: i } });
    });
  }
  return regions;
}

export function hitAt(state, screen, x, y) {
  for (const r of hitRegions(state, screen)) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.action;
  }
  return null;
}
