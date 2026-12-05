// All sound is synthesised with WebAudio — no audio files, no network. A filtered noise
// loop hums while the engine burns, short oscillators ping the scan, chime a discovery and
// zap the laser, and a quiet pad drifts under the title screen. Everything starts only
// after the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustGain = null;
  let thrustSource = null;
  let padNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (!muted) this.thrust(false);
      return muted;
    },
    /** The engine hum follows the thrust: on while burning, off otherwise. */
    thrust(on) {
      if (!ensure() || muted) {
        if (thrustGain) thrustGain.gain.value = 0;
        return;
      }
      if (!thrustSource) {
        const len = ctx.sampleRate * 1;
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        thrustSource = ctx.createBufferSource();
        thrustSource.buffer = buffer;
        thrustSource.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        thrustGain = ctx.createGain();
        thrustGain.gain.value = 0;
        thrustSource.connect(filter);
        filter.connect(thrustGain);
        thrustGain.connect(master);
        thrustSource.start();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      thrustGain.gain.linearRampToValueAtTime(on ? 0.16 : 0, ctx.currentTime + 0.08);
    },
    laser() {
      tone(880, 0.14, 'square', 0.08, 0, 220);
    },
    scanTick() {
      tone(1200, 0.06, 'sine', 0.05);
    },
    discovery() {
      tone(523.25, 0.18, 'sine', 0.12);
      tone(659.25, 0.18, 'sine', 0.12, 0.09);
      tone(783.99, 0.3, 'sine', 0.14, 0.18);
      tone(1046.5, 0.4, 'sine', 0.1, 0.3);
    },
    ore() {
      tone(1567.98, 0.08, 'triangle', 0.06);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 0.16, 0, 60);
    },
    dock() {
      tone(392, 0.15, 'sine', 0.08);
      tone(523.25, 0.2, 'sine', 0.08, 0.1);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => tone(n, 0.35, 'sine', 0.12, i * 0.13));
    },
    lose() {
      tone(392, 0.4, 'sawtooth', 0.1, 0, 180);
      tone(261.63, 0.7, 'sawtooth', 0.1, 0.3, 130);
    },
    /** A slow two-note pad under the title screen. */
    pad(on) {
      if (!ensure() || muted) return;
      if (on && !padNodes) {
        padNodes = [];
        for (const freq of [110, 164.81]) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.value = 0.035;
          osc.connect(gain);
          gain.connect(master);
          osc.start();
          padNodes.push({ osc, gain });
        }
      } else if (!on && padNodes) {
        for (const n of padNodes) {
          try {
            n.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
            n.osc.stop(ctx.currentTime + 0.5);
          } catch {
            // Already stopped: nothing to do.
          }
        }
        padNodes = null;
      }
    },
  };
}

/** A one-line summary of what the audio system needs from the page: nothing but a gesture. */
export const AUDIO_NOTE = 'Sound is synthesised in the browser; it starts after the first key or click.';
