// Sound, synthesized only: no audio files, no network. Every effect is a
// short WebAudio oscillator or noise burst, built fresh on each call, so
// nothing is allocated until a sound actually plays. The context is created
// on the first user gesture; until then every call is a silent no-op.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  /** Create (or wake) the context. Call from a user gesture. */
  function ensure() {
    try {
      if (!context) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        context = new Ctor();
        master = context.createGain();
        master.gain.value = 0.5;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') void context.resume();
    } catch {
      context = null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!context || muted) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // A sound that fails to play must never break the game.
    }
  }

  function noise(dur, vol, low) {
    if (!context || muted) return;
    try {
      const now = context.currentTime;
      const len = Math.max(1, Math.floor(context.sampleRate * dur));
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = context.createBufferSource();
      src.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low || 1200;
      const gain = context.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(now);
    } catch {
      // Silence on failure, never a crash.
    }
  }

  /** Two quick gobble clucks: the pickup sound. */
  function gobble() {
    tone(520, 0.09, 'square', 0.16, 340);
    window.setTimeout(() => tone(640, 0.1, 'square', 0.16, 380), 70);
  }

  function jump() {
    noise(0.18, 0.12, 2400);
    tone(280, 0.18, 'sine', 0.14, 620);
  }

  function slide() {
    noise(0.22, 0.14, 900);
  }

  function dash() {
    noise(0.25, 0.16, 3200);
    tone(180, 0.22, 'sawtooth', 0.1, 520);
  }

  function step() {
    tone(140, 0.05, 'triangle', 0.05, 90);
  }

  function hit() {
    tone(220, 0.25, 'sawtooth', 0.22, 70);
    noise(0.2, 0.2, 700);
  }

  /** A rising sting when the farmer closes in. */
  function sting() {
    tone(196, 0.16, 'sawtooth', 0.14, 196);
    window.setTimeout(() => tone(233, 0.16, 'sawtooth', 0.14, 233), 130);
    window.setTimeout(() => tone(311, 0.3, 'sawtooth', 0.16, 311), 260);
  }

  function knife() {
    noise(0.16, 0.15, 4200);
  }

  function oven() {
    noise(0.5, 0.2, 500);
    tone(90, 0.45, 'sawtooth', 0.1, 60);
  }

  function shield() {
    tone(880, 0.12, 'sine', 0.14, 1320);
  }

  function win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      window.setTimeout(() => tone(freq, 0.28, 'triangle', 0.18, freq), i * 140);
    });
    window.setTimeout(() => gobble(), 560);
  }

  /** A sad trombone for the caught screen. */
  function lose() {
    const notes = [392, 370, 349, 311];
    notes.forEach((freq, i) => {
      window.setTimeout(() => tone(freq, 0.32, 'sawtooth', 0.12, freq * 0.94), i * 300);
    });
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    ensure, gobble, jump, slide, dash, step, hit, sting, knife, oven,
    shield, win, lose, toggleMute,
    isMuted() { return muted; },
  };
}
