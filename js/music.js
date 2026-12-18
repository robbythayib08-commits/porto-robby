/**
 * Dark Tech Ambient Synthesizer (Web Audio API)
 * Generates a chill futuristic chord progression with low-pass warmth and gentle pulse.
 * Zero external audio files required; plays cleanly after user interaction.
 */

const PortfolioMusic = (() => {
  let ctx = null;
  let masterGain = null;
  let filterNode = null;
  let isPlaying = false;
  let timerId = null;
  let stepIndex = 0;

  // Chill cyber-ambient progression: Am9 -> Fmaj7 -> Cmaj7 -> Em7
  const CHORDS = [
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [130.81, 196.0, 246.94, 293.66, 329.63],
    [164.81, 246.94, 293.66, 392.0, 493.88],
  ];

  function ensureContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    filterNode = ctx.createBiquadFilter();
    filterNode.type = "lowpass";
    filterNode.frequency.value = 950;
    filterNode.Q.value = 1.2;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    filterNode.connect(masterGain);
    masterGain.connect(ctx.destination);
  }

  function triggerPadChord(freqs, durationSec) {
    if (!ctx || !filterNode) return;
    const now = ctx.currentTime;

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 4, now);

      const peak = idx === 0 ? 0.11 : 0.055;
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.exponentialRampToValueAtTime(peak, now + 0.9);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(noteGain);
      noteGain.connect(filterNode);
      osc.start(now);
      osc.stop(now + durationSec + 0.08);
    });
  }

  function scheduleNext() {
    if (!isPlaying) return;
    const chord = CHORDS[stepIndex % CHORDS.length];
    stepIndex += 1;
    triggerPadChord(chord, 4.4);
    timerId = setTimeout(scheduleNext, 3800);
  }

  async function start() {
    ensureContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (isPlaying) return true;
    isPlaying = true;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.28, now + 1.0);
    scheduleNext();
    return true;
  }

  function stop() {
    isPlaying = false;
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    }
  }

  async function toggle() {
    if (isPlaying) {
      stop();
      return false;
    }
    return start();
  }

  function getState() {
    return isPlaying;
  }

  return {
    start,
    stop,
    toggle,
    getState,
  };
})();
