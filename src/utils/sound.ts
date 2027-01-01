export type SoftToneKind =
  | 'nav'
  | 'toggle-on'
  | 'toggle-off'
  | 'check'
  | 'uncheck'
  | 'water'
  | 'chime'
  | 'celebrate';

export type FocusNoiseMode = 'off' | 'brown' | 'rain';

let sharedCtx: AudioContext | null = null;
let activeNoiseSource: AudioBufferSourceNode | null = null;
let activeNoiseGain: GainNode | null = null;
let activeNoiseMode: FocusNoiseMode = 'off';

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {
        // Ignora bloqueio de autoplay se ocorrer antes de gesto do usuário
      });
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playSweep(
  ctx: AudioContext,
  startFreq: number,
  endFreq: number,
  duration: number,
  peakGain: number,
  delay = 0
): void {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, start);
  osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(0.0008, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.012, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0006, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Reproduz micro-sons suaves via Web Audio API (100% offline, sem arquivos externos).
 */
export function playSoftTone(kind: SoftToneKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (kind === 'nav') {
      playSweep(ctx, 320, 290, 0.028, 0.024);
      return;
    }

    if (kind === 'toggle-on') {
      playSweep(ctx, 440, 560, 0.038, 0.032);
      return;
    }

    if (kind === 'toggle-off') {
      playSweep(ctx, 520, 400, 0.038, 0.028);
      return;
    }

    if (kind === 'uncheck') {
      playSweep(ctx, 430, 330, 0.048, 0.026);
      return;
    }

    if (kind === 'water') {
      playSweep(ctx, 420, 880, 0.08, 0.042);
      return;
    }

    if (kind === 'check') {
      // Marimba curta e satisfatória em dois harmônicos
      playSweep(ctx, 523.25, 783.99, 0.095, 0.055);
      playSweep(ctx, 1046.5, 1046.5, 0.11, 0.022, 0.022);
      return;
    }

    if (kind === 'chime') {
      const freqs = [432, 648];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.085 : 0.045, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.5);
      });
      return;
    }

    // celebrate: arpejo suave ascendente (C5, E5, G5)
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // fallback silencioso
  }
}

function createNoiseBuffer(ctx: AudioContext, mode: 'brown' | 'rain'): AudioBuffer {
  const durationSeconds = 3;
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);

  if (mode === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }
  } else {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.16) * 0.8));
    }
  }

  return buffer;
}

export function stopFocusNoise(): void {
  const source = activeNoiseSource;
  const gain = activeNoiseGain;
  activeNoiseSource = null;
  activeNoiseGain = null;
  activeNoiseMode = 'off';

  if (!source) return;

  try {
    const ctx = sharedCtx;
    if (ctx && gain && ctx.state === 'running') {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      window.setTimeout(() => {
        try {
          source.stop();
          source.disconnect();
          gain.disconnect();
        } catch {
          // ignore already stopped
        }
      }, 210);
      return;
    }
    source.stop();
    source.disconnect();
    gain?.disconnect();
  } catch {
    // fallback silencioso
  }
}

export function startFocusNoise(mode: FocusNoiseMode): void {
  if (mode === 'off') {
    stopFocusNoise();
    return;
  }
  if (activeNoiseMode === mode && activeNoiseSource) {
    return;
  }

  stopFocusNoise();
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx, mode);
    source.loop = true;

    const gain = ctx.createGain();
    const targetGain = mode === 'brown' ? 0.1 : 0.07;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(targetGain, now + 0.4);

    if (mode === 'brown') {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(260, now);
      source.connect(lowpass);
      lowpass.connect(gain);
    } else {
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1100, now);
      bandpass.Q.setValueAtTime(0.7, now);

      const lowshelf = ctx.createBiquadFilter();
      lowshelf.type = 'lowshelf';
      lowshelf.frequency.setValueAtTime(320, now);
      lowshelf.gain.setValueAtTime(-5, now);

      source.connect(bandpass);
      bandpass.connect(lowshelf);
      lowshelf.connect(gain);
    }

    gain.connect(ctx.destination);
    source.start(now);

    activeNoiseSource = source;
    activeNoiseGain = gain;
    activeNoiseMode = mode;
  } catch {
    stopFocusNoise();
  }
}
