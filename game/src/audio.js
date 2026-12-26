// Ember Isles — Lantern Courier: every sound is synthesized with WebAudio,
// so the game ships no audio files and makes no network request. A soft
// chime for a delivery, a blip for mounting, a low wind bed underneath.
export function createAudio() {
  let ctx = null;
  let wind = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }
  function tone(freq, dur, type, gain, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }
  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume();
    },
    startWind() {
      const ac = ensure();
      if (!ac || wind) return;
      const len = ac.sampleRate * 2;
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
        data[i] = last * 2.2;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const g = ac.createGain();
      g.gain.value = 0.05;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
      wind = { src, g };
    },
    chime() {
      tone(660, 0.5, 'sine', 0.16);
      tone(880, 0.6, 'sine', 0.14, 0.09);
      tone(1320, 0.7, 'sine', 0.08, 0.18);
    },
    mount() {
      tone(330, 0.12, 'triangle', 0.12);
      tone(495, 0.16, 'triangle', 0.12, 0.07);
    },
    click() {
      tone(520, 0.08, 'square', 0.05);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.14, i * 0.12));
    },
    toggleMute() {
      muted = !muted;
      if (wind) wind.g.gain.value = muted ? 0 : 0.05;
      return muted;
    },
  };
}
