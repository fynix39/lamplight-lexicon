// WebAudio synth: every sound is a few oscillators, no audio files and no
// network. The context is created on the first user gesture (browsers refuse
// sound before one), so the screenshot scenes — which never gesture — stay
// silent. All gains are kept quiet; the pad is a slow, barely-there swell.

export function createAudio() {
  let ctx = null;
  let padNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function startPad() {
    const c = ensure();
    if (!c || padNodes) return;
    const g = c.createGain();
    g.gain.value = 0.02;
    g.connect(c.destination);
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.value = 110;
    o2.frequency.value = 164.81;
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.008;
    lfo.connect(lfoGain).connect(g.gain);
    o1.connect(g);
    o2.connect(g);
    o1.start();
    o2.start();
    lfo.start();
    padNodes = { o1, o2, lfo };
  }

  return {
    /** Call on the first gesture so sound is allowed. */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
      startPad();
    },
    pickup() {
      tone(660, 0.08, 'sine', 0.06);
    },
    correct() {
      tone(523.25, 0.12, 'sine', 0.08);
      tone(783.99, 0.18, 'sine', 0.08, 0.09);
    },
    wrong() {
      tone(160, 0.18, 'sawtooth', 0.04);
      tone(110, 0.22, 'sawtooth', 0.04, 0.08);
    },
    nightDone() {
      tone(523.25, 0.14, 'sine', 0.08);
      tone(659.25, 0.14, 'sine', 0.08, 0.12);
      tone(783.99, 0.24, 'sine', 0.08, 0.24);
    },
    gameOver() {
      tone(392, 0.2, 'sine', 0.07);
      tone(311.13, 0.2, 'sine', 0.07, 0.18);
      tone(233.08, 0.4, 'sine', 0.07, 0.36);
    },
    victory() {
      tone(523.25, 0.16, 'sine', 0.08);
      tone(659.25, 0.16, 'sine', 0.08, 0.14);
      tone(783.99, 0.16, 'sine', 0.08, 0.28);
      tone(1046.5, 0.34, 'sine', 0.08, 0.42);
    },
  };
}
