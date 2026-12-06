/**
 * Zero-dependency Web Audio API Retro-Tactical Synthesizer (`src/shared/sfx.ts`).
 * Usable cleanly by both `desktop` and `ui` Electron renderers.
 * Gracefully no-ops in Node, Electron Main, headless tests, or when sound is disabled/muted.
 */

export type SfxKind =
  | 'click'
  | 'pet'
  | 'buy'
  | 'thaw'
  | 'defrost5'
  | 'evolve'
  | 'crate'
  | 'merge'
  | 'fever'
  | 'parry'
  | 'bonfire'
  | 'enemy_felled'
  | 'honey_lost'
  | 'estus'
  | 'treat'
  | 'mission'
  | 'carlton';

export interface SfxSettings {
  soundEnabled?: boolean;
  soundVolume?: number;
  muted?: boolean;
}

const MIN_INTERVAL_MS: Partial<Record<SfxKind, number>> = {
  click: 30,
  pet: 65,
  thaw: 70,
  parry: 55,
  treat: 90,
  buy: 60,
  carlton: 150,
};

let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
const lastPlayedAt = new Map<SfxKind, number>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    type: OscillatorType;
    freq: number;
    endFreq?: number;
    start: number;
    dur: number;
    gain: number;
    attack?: number;
    filterHz?: number;
  },
): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.endFreq != null && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), opts.start + opts.dur);
  }

  const attack = Math.min(opts.attack ?? 0.008, opts.dur * 0.45);
  env.gain.setValueAtTime(0.0001, opts.start);
  env.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), opts.start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

  if (opts.filterHz != null) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterHz, opts.start);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(dest);

  osc.start(opts.start);
  osc.stop(opts.start + opts.dur + 0.02);
}

function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    start: number;
    dur: number;
    gain: number;
    filterType: BiquadFilterType;
    freq: number;
    endFreq?: number;
    q?: number;
    attack?: number;
  },
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.endFreq != null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endFreq), opts.start + opts.dur);
  }
  if (opts.q != null) filter.Q.setValueAtTime(opts.q, opts.start);

  const env = ctx.createGain();
  const attack = Math.min(opts.attack ?? 0.006, opts.dur * 0.4);
  env.gain.setValueAtTime(0.0001, opts.start);
  env.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), opts.start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);

  src.start(opts.start);
  src.stop(opts.start + opts.dur + 0.02);
}

export function playSfx(kind: SfxKind, settings?: SfxSettings): void {
  if (settings?.muted === true) return;
  if (settings?.soundEnabled === false) return;

  const vol = clamp(settings?.soundVolume ?? 0.45, 0, 1);
  if (vol <= 0.001) return;

  const nowMs = Date.now();
  const minGap = MIN_INTERVAL_MS[kind] ?? 45;
  const prevMs = lastPlayedAt.get(kind) ?? 0;
  if (nowMs - prevMs < minGap) return;
  lastPlayedAt.set(kind, nowMs);

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol * 0.55, ctx.currentTime);
    master.connect(ctx.destination);

    const t = ctx.currentTime + 0.004;

    switch (kind) {
      case 'click': {
        tone(ctx, master, { type: 'triangle', freq: 940, endFreq: 1320, start: t, dur: 0.036, gain: 0.24, attack: 0.003 });
        tone(ctx, master, { type: 'sine', freq: 1880, start: t, dur: 0.022, gain: 0.1, attack: 0.002 });
        break;
      }

      case 'pet': {
        tone(ctx, master, { type: 'sine', freq: 620, endFreq: 980, start: t, dur: 0.085, gain: 0.32, attack: 0.006 });
        tone(ctx, master, { type: 'triangle', freq: 1240, endFreq: 1480, start: t + 0.04, dur: 0.075, gain: 0.16, attack: 0.005 });
        break;
      }

      case 'buy': {
        tone(ctx, master, { type: 'triangle', freq: 659.25, start: t, dur: 0.09, gain: 0.28 }); // E5
        tone(ctx, master, { type: 'sine', freq: 987.77, start: t + 0.065, dur: 0.16, gain: 0.3 }); // B5
        tone(ctx, master, { type: 'sine', freq: 1318.5, start: t + 0.065, dur: 0.14, gain: 0.12 }); // E6
        break;
      }

      case 'thaw': {
        noiseBurst(ctx, master, { start: t, dur: 0.07, gain: 0.22, filterType: 'highpass', freq: 2400 });
        tone(ctx, master, { type: 'sine', freq: 1480, endFreq: 1046.5, start: t + 0.01, dur: 0.12, gain: 0.24 });
        tone(ctx, master, { type: 'triangle', freq: 1760, start: t + 0.03, dur: 0.11, gain: 0.16 });
        break;
      }

      case 'defrost5': {
        noiseBurst(ctx, master, { start: t, dur: 0.24, gain: 0.22, filterType: 'bandpass', freq: 520, endFreq: 1850, q: 1.4, attack: 0.03 });
        const notes = [587.33, 739.99, 880, 1174.66, 1479.98]; // D5 F#5 A5 D6 F#6
        notes.forEach((f, idx) => {
          tone(ctx, master, { type: 'sine', freq: f, start: t + idx * 0.045, dur: 0.18, gain: 0.22 });
        });
        break;
      }

      case 'evolve': {
        const chord = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
        chord.forEach((f, i) => {
          tone(ctx, master, { type: 'triangle', freq: f, start: t + i * 0.065, dur: 0.34, gain: 0.28, filterHz: 3200 });
          tone(ctx, master, { type: 'sine', freq: f * 2, start: t + i * 0.065 + 0.015, dur: 0.26, gain: 0.1 });
        });
        break;
      }

      case 'crate': {
        noiseBurst(ctx, master, { start: t, dur: 0.05, gain: 0.18, filterType: 'bandpass', freq: 1600, q: 2 });
        tone(ctx, master, { type: 'triangle', freq: 440, endFreq: 880, start: t + 0.03, dur: 0.14, gain: 0.24 });
        tone(ctx, master, { type: 'sine', freq: 1108.73, start: t + 0.1, dur: 0.24, gain: 0.24 });
        tone(ctx, master, { type: 'sine', freq: 1318.51, start: t + 0.14, dur: 0.26, gain: 0.22 });
        break;
      }

      case 'merge': {
        // Anvil ring + harmonic power chord
        tone(ctx, master, { type: 'triangle', freq: 1080, start: t, dur: 0.16, gain: 0.28, attack: 0.002 });
        tone(ctx, master, { type: 'sine', freq: 1620, start: t, dur: 0.14, gain: 0.18, attack: 0.002 });
        [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
          tone(ctx, master, { type: 'triangle', freq: f, start: t + 0.09 + i * 0.04, dur: 0.32, gain: 0.22, filterHz: 3400 });
        });
        break;
      }

      case 'fever': {
        // Ave Mujica Gothic D harmonic minor piano arpeggio: D4 F4 A4 C#5 D5 F5 A5
        const arp = [293.66, 349.23, 440.0, 554.37, 587.33, 698.46, 880.0];
        arp.forEach((f, i) => {
          const st = t + i * 0.055;
          tone(ctx, master, { type: 'sawtooth', freq: f, start: st, dur: 0.36, gain: 0.14, attack: 0.005, filterHz: 1900 });
          tone(ctx, master, { type: 'triangle', freq: f, start: st, dur: 0.42, gain: 0.22, attack: 0.004 });
        });
        // Deep gothic octave bass hit (D3)
        tone(ctx, master, { type: 'triangle', freq: 146.83, start: t, dur: 0.55, gain: 0.28, filterHz: 700 });
        break;
      }

      case 'parry': {
        // Sekiro crisp metallic clang ("铛!")
        noiseBurst(ctx, master, { start: t, dur: 0.045, gain: 0.36, filterType: 'highpass', freq: 2600, attack: 0.001 });
        const partials = [
          { f: 1180, g: 0.3, d: 0.24 },
          { f: 1795, g: 0.26, d: 0.22 },
          { f: 2640, g: 0.22, d: 0.19 },
          { f: 3820, g: 0.15, d: 0.14 },
        ];
        for (const p of partials) {
          tone(ctx, master, { type: 'sine', freq: p.f, endFreq: p.f * 0.985, start: t, dur: p.d, gain: p.g, attack: 0.001 });
        }
        break;
      }

      case 'bonfire': {
        // Warm fire whoosh + resonant Soulsborne sanctuary bell
        noiseBurst(ctx, master, { start: t, dur: 0.42, gain: 0.26, filterType: 'bandpass', freq: 260, endFreq: 980, q: 1.1, attack: 0.06 });
        tone(ctx, master, { type: 'sine', freq: 196.0, start: t + 0.04, dur: 0.65, gain: 0.28, attack: 0.02 }); // G3
        tone(ctx, master, { type: 'triangle', freq: 293.66, start: t + 0.07, dur: 0.58, gain: 0.22, attack: 0.02, filterHz: 1400 }); // D4
        tone(ctx, master, { type: 'sine', freq: 587.33, start: t + 0.1, dur: 0.52, gain: 0.16, attack: 0.02 }); // D5
        break;
      }

      case 'enemy_felled': {
        // Epic Soulsborne victory brass/bell chord (D3 + A3 + D4 + F#4)
        noiseBurst(ctx, master, { start: t, dur: 0.35, gain: 0.16, filterType: 'lowpass', freq: 1100, attack: 0.05 });
        const chord = [146.83, 220.0, 293.66, 369.99, 587.33];
        chord.forEach((f, i) => {
          tone(ctx, master, {
            type: i < 2 ? 'sawtooth' : 'triangle',
            freq: f,
            start: t + i * 0.025,
            dur: 0.85,
            gain: i < 2 ? 0.14 : 0.22,
            attack: 0.05,
            filterHz: 1500,
          });
        });
        break;
      }

      case 'honey_lost': {
        // Low ominous Soulsborne toll (E2 + Bb2 + E3)
        tone(ctx, master, { type: 'sawtooth', freq: 82.41, endFreq: 76, start: t, dur: 0.78, gain: 0.2, attack: 0.04, filterHz: 420 });
        tone(ctx, master, { type: 'triangle', freq: 116.54, endFreq: 110, start: t + 0.04, dur: 0.72, gain: 0.22, attack: 0.04, filterHz: 600 });
        tone(ctx, master, { type: 'sine', freq: 164.81, endFreq: 155, start: t + 0.08, dur: 0.65, gain: 0.16, attack: 0.03 });
        break;
      }

      case 'estus': {
        // Sparkling flask glug + rising emerald heal shimmer
        tone(ctx, master, { type: 'sine', freq: 340, endFreq: 520, start: t, dur: 0.075, gain: 0.24 });
        tone(ctx, master, { type: 'sine', freq: 440, endFreq: 680, start: t + 0.08, dur: 0.085, gain: 0.26 });
        [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
          tone(ctx, master, { type: 'sine', freq: f, start: t + 0.14 + i * 0.04, dur: 0.24, gain: 0.18 });
        });
        break;
      }

      case 'treat': {
        // Happy sparkling candy triad (G5 B5 D6 G6)
        [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
          tone(ctx, master, { type: 'triangle', freq: f, start: t + i * 0.042, dur: 0.16, gain: 0.22 });
        });
        break;
      }

      case 'mission': {
        // Crisp PRTS tactical achievement fanfare (A5 C#6 E6 A6)
        [880.0, 1108.73, 1318.51, 1760.0].forEach((f, i) => {
          tone(ctx, master, { type: 'triangle', freq: f, start: t + i * 0.055, dur: 0.26, gain: 0.24 });
          tone(ctx, master, { type: 'sine', freq: f * 1.5, start: t + i * 0.055, dur: 0.18, gain: 0.08 });
        });
        break;
      }

      case 'carlton': {
        // Ethereal Morpheus dream celesta chime (Ab5 Eb6 G6 Bb6)
        [830.61, 1244.51, 1567.98, 1864.66].forEach((f, i) => {
          tone(ctx, master, { type: 'sine', freq: f, start: t + i * 0.07, dur: 0.48, gain: 0.19, attack: 0.015 });
          tone(ctx, master, { type: 'triangle', freq: f * 0.5, start: t + i * 0.07, dur: 0.42, gain: 0.09, attack: 0.02, filterHz: 1800 });
        });
        break;
      }
    }
  } catch {
    // Gracefully swallow audio context restrictions or headless failures
  }
}
