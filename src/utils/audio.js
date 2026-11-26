import { playBookRecording } from './bookRecordings.js';

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playPaperRustle(intensity = .5) {
  playBookRecording('thin', intensity * .60);
}

export function playBookOpenSound() {
  playBookRecording('open', .49);
}

export function playBookCloseSound() {
  playBookRecording('close', .43);
}

export function playLampClickSound(toDark = false) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sharp mechanical rotary switch micro-transient
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(toDark ? 820 : 1150, now);
    osc.frequency.exponentialRampToValueAtTime(toDark ? 220 : 360, now + 0.045);

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.exponentialRampToValueAtTime(0.18, now + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);

    // 2. Warm resonant brass body click
    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(toDark ? 280 : 360, now + 0.008);
    osc2.frequency.exponentialRampToValueAtTime(110, now + 0.07);

    osc2Gain.gain.setValueAtTime(0.001, now + 0.008);
    osc2Gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
    osc2Gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc2.connect(osc2Gain);
    osc2Gain.connect(ctx.destination);
    osc2.start(now + 0.008);
    osc2.stop(now + 0.08);
  } catch (e) {}
}
