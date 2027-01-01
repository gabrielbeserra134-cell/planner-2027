export type SoftToneKind = 'check' | 'chime' | 'celebrate';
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

/**
 * Reproduz tons suaves via Web Audio API (100% offline, sem arquivos externos).
 */
export function playSoftTone(kind: SoftToneKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (kind === 'check') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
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
    // Pink-ish noise suave para textura de chuva leve
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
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
