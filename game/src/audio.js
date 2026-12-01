// Every sound is a short WebAudio oscillator beep, made on the spot — no
// audio files, no network. One small helper, one mute flag. The context is
// created lazily on the first sound, because browsers only allow audio after
// the player has interacted with the page.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** Play one beep: `freq` Hz, `seconds` long, `type` waveform, `gain` loudness. */
  function beep(freq, seconds, type = 'sine', gain = 0.12) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  /** Two beeps in a row, the second a little later and higher. */
  function chirp(first, second) {
    beep(first, 0.09, 'sine', 0.12);
    window.setTimeout(() => beep(second, 0.12, 'sine', 0.12), 90);
  }

  return {
    pickup() { chirp(620, 880); },
    eat() { chirp(440, 660); },
    build() { beep(330, 0.12, 'triangle', 0.14); window.setTimeout(() => beep(495, 0.18, 'triangle', 0.14), 110); },
    hit() { beep(140, 0.25, 'sawtooth', 0.16); },
    day() { chirp(523, 784); },
    win() { [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => beep(f, 0.22, 'triangle', 0.14), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => window.setTimeout(() => beep(f, 0.28, 'sawtooth', 0.1), i * 170)); },
    toggleMute() { muted = !muted; return muted; },
  };
}
