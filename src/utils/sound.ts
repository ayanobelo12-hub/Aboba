// Synthesized cozy dark-cottagecore Web Audio foley, realistic raven vocalizations ("КРУ!" / caw),
// and optional ambient rain + attic wind nature soundscape (zero external audio files, 100% offline-ready).

let audioCtx: AudioContext | null = null;
let soundEnabledFlag = true;
let ravenVoicePitch = 1.0;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabledFlag = enabled;
  if (!enabled) {
    stopAmbientSoundscape();
  }
}

export function setRavenVoicePitch(pitch: number): void {
  if (Number.isFinite(pitch)) {
    ravenVoicePitch = Math.max(0.85, Math.min(1.2, pitch));
  }
}

function getCtx(): AudioContext | null {
  if (!soundEnabledFlag || typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  options?: {
    type?: OscillatorType;
    gain?: number;
    endFreq?: number;
    delay?: number;
  }
) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + (options?.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options?.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (options?.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(options.endFreq, now + duration);
  }

  const peak = options?.gain ?? 0.06;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Formant-filtered resonant raven voice ("КРУ-У!" / "КАР!").
 * Uses a raspy low-mid fundamental passed through dual vocal-tract bandpass formants
 * + subtle throat flutter modulation so it sounds authentically like a gentle raven,
 * modulated by each generation's individual `ravenVoicePitch`.
 */
function playRavenVocal(options: {
  startFreq: number;
  midFreq: number;
  endFreq: number;
  duration: number;
  formant1: number;
  formant2: number;
  gain: number;
  rasp?: number;
  delay?: number;
}): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + (options.delay ?? 0);
  const dur = options.duration;
  const p = ravenVoicePitch;

  // Core raspy glottal oscillator (sawtooth) + warm sub-body (triangle)
  const oscMain = ctx.createOscillator();
  oscMain.type = 'sawtooth';
  oscMain.frequency.setValueAtTime(options.startFreq * p, now);
  oscMain.frequency.exponentialRampToValueAtTime(options.midFreq * p, now + dur * 0.38);
  oscMain.frequency.exponentialRampToValueAtTime(options.endFreq * p, now + dur);

  const oscSub = ctx.createOscillator();
  oscSub.type = 'triangle';
  oscSub.frequency.setValueAtTime(options.startFreq * p * 0.99, now);
  oscSub.frequency.exponentialRampToValueAtTime(options.endFreq * p * 0.98, now + dur);

  // Subtle throat vibrato / guttural roll ("р-р-р" in "кру-у")
  const flutter = ctx.createOscillator();
  const flutterGain = ctx.createGain();
  flutter.type = 'sine';
  flutter.frequency.value = 34 + (options.rasp ?? 1) * 14;
  flutterGain.gain.value = 12 * (options.rasp ?? 1);
  flutter.connect(flutterGain);
  flutterGain.connect(oscMain.frequency);

  // Dual formant vocal-tract bandpass filters ("У" / "О" / "А" raven timbre)
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.frequency.setValueAtTime(options.formant1 * p, now);
  f1.frequency.exponentialRampToValueAtTime(options.formant1 * 0.88 * p, now + dur);
  f1.Q.value = 3.2;

  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass';
  f2.frequency.setValueAtTime(options.formant2 * p, now);
  f2.Q.value = 4.2;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(options.gain, now + Math.min(0.032, dur * 0.22));
  master.gain.setValueAtTime(options.gain * 0.88, now + dur * 0.58);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const f2Gain = ctx.createGain();
  f2Gain.gain.value = 0.52;

  oscMain.connect(f1);
  oscMain.connect(f2);
  oscSub.connect(f1);
  f1.connect(master);
  f2.connect(f2Gain);
  f2Gain.connect(master);

  // Tiny soft breathy consonant attack ("К-" before "-РУ")
  const breathSize = Math.floor(ctx.sampleRate * 0.035);
  const breathBuf = ctx.createBuffer(1, breathSize, ctx.sampleRate);
  const bData = breathBuf.getChannelData(0);
  for (let i = 0; i < breathSize; i++) {
    bData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / breathSize, 2.0);
  }
  const breathSrc = ctx.createBufferSource();
  breathSrc.buffer = breathBuf;
  const breathFilter = ctx.createBiquadFilter();
  breathFilter.type = 'bandpass';
  breathFilter.frequency.value = 1400 * p;
  breathFilter.Q.value = 1.8;
  const breathGain = ctx.createGain();
  breathGain.gain.value = options.gain * 0.65;
  breathSrc.connect(breathFilter);
  breathFilter.connect(breathGain);
  breathGain.connect(ctx.destination);

  master.connect(ctx.destination);

  oscMain.start(now);
  oscSub.start(now);
  flutter.start(now);
  breathSrc.start(now);

  oscMain.stop(now + dur + 0.03);
  oscSub.stop(now + dur + 0.03);
  flutter.stop(now + dur + 0.03);
}

/** Resonant signature raven "КРУ-У!" call */
export function playRavenKru(pitchMultiplier = 1): void {
  const m = Math.max(0.75, Math.min(1.45, pitchMultiplier));
  playRavenVocal({
    startFreq: 225 * m,
    midFreq: 255 * m,
    endFreq: 175 * m,
    duration: 0.24,
    formant1: 520 * m,
    formant2: 1120 * m,
    gain: 0.082,
    rasp: 1.0,
  });
}

/** Playful double raven "Кар-кру!" */
export function playRavenCaw(): void {
  playRavenVocal({
    startFreq: 265,
    midFreq: 295,
    endFreq: 210,
    duration: 0.22,
    formant1: 720,
    formant2: 1450,
    gain: 0.078,
    rasp: 1.35,
  });
}

export function playSoftTap(): void {
  playTone(320, 0.06, { type: 'triangle', gain: 0.035, endFreq: 210 });
}

export function playWarmEgg(): void {
  playTone(293.66, 0.18, { type: 'sine', gain: 0.045, endFreq: 329.63 });
  playTone(440, 0.22, { type: 'sine', gain: 0.03, delay: 0.07 });
}

export function playChirp(pitchMultiplier = 1): void {
  // Hatchlings sound slightly higher/softer, young & adult ravens give a warm authentic "КРУ-У!"
  if (pitchMultiplier >= 1.25) {
    playRavenVocal({
      startFreq: 310,
      midFreq: 365,
      endFreq: 270,
      duration: 0.18,
      formant1: 680,
      formant2: 1480,
      gain: 0.065,
      rasp: 0.7,
    });
    return;
  }
  playRavenKru(pitchMultiplier);
}

export function playMimicChirp(): void {
  // Expressive two-syllable raven "кру-кру!" when speaking a mimicry word
  playRavenVocal({
    startFreq: 215,
    midFreq: 250,
    endFreq: 195,
    duration: 0.15,
    formant1: 540,
    formant2: 1180,
    gain: 0.065,
    rasp: 0.9,
  });
  playRavenVocal({
    startFreq: 235,
    midFreq: 275,
    endFreq: 185,
    duration: 0.19,
    formant1: 590,
    formant2: 1260,
    gain: 0.072,
    rasp: 1.0,
    delay: 0.16,
  });
}

export function playHeartPurr(): void {
  // Warm affectionate low raven coo + soft harmonic
  playRavenVocal({
    startFreq: 185,
    midFreq: 215,
    endFreq: 170,
    duration: 0.22,
    formant1: 460,
    formant2: 920,
    gain: 0.055,
    rasp: 0.65,
  });
  const p = ravenVoicePitch;
  playTone(523.25 * p, 0.16, { type: 'sine', gain: 0.022, delay: 0.09 });
}

export function playSoftStroke(): void {
  const p = ravenVoicePitch;
  playTone(330 * p, 0.11, { type: 'sine', gain: 0.026, endFreq: 392 * p });
}

export function playBeakClack(): void {
  const p = ravenVoicePitch;
  playTone(980 * p, 0.035, { type: 'triangle', gain: 0.055, endFreq: 420 * p });
  playTone(740 * p, 0.04, { type: 'triangle', gain: 0.04, endFreq: 340 * p, delay: 0.055 });
}

export function playIndignantCaw(): void {
  playRavenVocal({
    startFreq: 295,
    midFreq: 325,
    endFreq: 215,
    duration: 0.22,
    formant1: 790,
    formant2: 1580,
    gain: 0.08,
    rasp: 1.5,
  });
}

export function playPoliteRefuse(): void {
  // Soft questioning "кру?"
  playRavenVocal({
    startFreq: 205,
    midFreq: 230,
    endFreq: 250,
    duration: 0.18,
    formant1: 510,
    formant2: 1050,
    gain: 0.055,
    rasp: 0.7,
  });
}

/** Crisp mechanical camera shutter click for Memory Album snapshots */
export function playCameraShutter(): void {
  const ctx = getCtx();
  if (!ctx) return;

  const makeClick = (delay: number, freq: number, gainPeak: number) => {
    const now = ctx.currentTime + delay;
    const size = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / size, 3.0);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.value = gainPeak;
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  };

  makeClick(0, 2100, 0.11);
  makeClick(0.055, 1450, 0.08);
  playTone(580, 0.04, { type: 'triangle', gain: 0.022, endFreq: 340, delay: 0.045 });
}

/** Soft warm parchment unfold rustle for raven notes & whispers */
export function playPaperRustle(): void {
  const ctx = getCtx();
  if (!ctx) return;

  const size = Math.floor(ctx.sampleRate * 0.18);
  const buf = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < size; i++) {
    const t = i / size;
    const env = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * Math.PI * 5));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2200;
  bp.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.value = 0.055;
  src.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  src.start();
}

export function playSliceSound(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const bufferSize = Math.floor(ctx.sampleRate * 0.11);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.sin((i / bufferSize) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.45;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.value = 0.06;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
  playTone(620, 0.06, { type: 'triangle', gain: 0.025, endFreq: 920 });
}

export function playTeaSteepDone(): void {
  playTone(440, 0.22, { type: 'sine', gain: 0.035, endFreq: 523.25 });
  playTone(659.25, 0.28, { type: 'sine', gain: 0.035, delay: 0.11 });
  playTone(783.99, 0.34, { type: 'sine', gain: 0.028, delay: 0.22 });
}

export function playWalnutCrack(finalCrack = false): void {
  const ctx = getCtx();
  if (!ctx) return;

  const bufferSize = Math.floor(ctx.sampleRate * (finalCrack ? 0.09 : 0.045));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const decay = Math.pow(1 - i / bufferSize, 2.2);
    data[i] = (Math.random() * 2 - 1) * decay;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = finalCrack ? 1100 : 1600;
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.value = finalCrack ? 0.13 : 0.07;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();

  if (finalCrack) {
    playTone(260, 0.1, { type: 'triangle', gain: 0.045, endFreq: 180 });
  }
}

export function playWaterSplash(): void {
  const ctx = getCtx();
  if (!ctx) return;

  for (let k = 0; k < 2; k++) {
    const delay = k * 0.11;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.6;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + k * 300, ctx.currentTime + delay);
    filter.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + delay + 0.14);

    const gain = ctx.createGain();
    gain.gain.value = 0.07;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(ctx.currentTime + delay);
  }
}

export function playBrushFeather(): void {
  const ctx = getCtx();
  if (!ctx) return;

  const bufferSize = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.sin((i / bufferSize) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.35;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;

  const gain = ctx.createGain();
  gain.gain.value = 0.055;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
}

export function playLullabyChime(): void {
  const notes = [392.0, 493.88, 587.33, 523.25, 440.0];
  notes.forEach((freq, idx) => {
    playTone(freq, 0.38, {
      type: 'sine',
      gain: 0.036,
      delay: idx * 0.18,
    });
  });
}

export function playDiscoveryChime(rarity: 'common' | 'rare' | 'mystical'): void {
  const chord =
    rarity === 'mystical'
      ? [329.63, 440.0, 554.37, 659.25, 880.0]
      : rarity === 'rare'
        ? [349.23, 440.0, 523.25, 659.25]
        : [329.63, 392.0, 493.88];
  chord.forEach((freq, idx) => {
    playTone(freq, 0.34, {
      type: 'triangle',
      gain: 0.042,
      delay: idx * 0.09,
    });
  });
}

export function playGameSuccess(): void {
  playTone(440, 0.14, { type: 'sine', gain: 0.045 });
  playTone(554.37, 0.16, { type: 'sine', gain: 0.045, delay: 0.09 });
  playTone(659.25, 0.24, { type: 'sine', gain: 0.05, delay: 0.18 });
}

export function playGameMiss(): void {
  playTone(310, 0.16, { type: 'sine', gain: 0.035, endFreq: 245 });
}

/** Crisp metallic crinkle for unwrapping the 3 foil layers */
export function playFoilCrinkle(layer: 1 | 2 | 3 = 1): void {
  const ctx = getCtx();
  if (!ctx) return;

  const duration = layer === 3 ? 0.17 : 0.11;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    const t = i / bufferSize;
    const env = Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.sin(t * Math.PI * (7 + layer * 3)));
    const spike = Math.random() > 0.84 ? 1.45 : 0.72;
    data[i] = (Math.random() * 2 - 1) * env * spike;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = layer === 1 ? 2600 : layer === 2 ? 3600 : 4800;
  hp.Q.value = 1.15;

  const gain = ctx.createGain();
  gain.gain.value = layer === 3 ? 0.1 : 0.075;

  noise.connect(hp);
  hp.connect(gain);
  gain.connect(ctx.destination);
  noise.start();

  if (layer === 3) {
    playTone(880, 0.14, { type: 'triangle', gain: 0.03, endFreq: 1320, delay: 0.04 });
  } else {
    playTone(540 + layer * 180, 0.045, { type: 'triangle', gain: 0.02, endFreq: 760 + layer * 160 });
  }
}

/** Warm hollow wood beak-on-windowsill knock for the Rhythm game */
export function playWoodTap(pitch = 1): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const baseFreq = 245 * pitch;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq * 1.42, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.095, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);

  const bufferSize = Math.floor(ctx.sampleRate * 0.022);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.5);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1150 * pitch;
  bp.Q.value = 2.0;
  const nGain = ctx.createGain();
  nGain.gain.value = 0.065;
  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

/** Gentle crystalline glint chime when collecting a shiny trinket in Magpie Eye */
export function playShinyPickup(combo = 1): void {
  const step = Math.min(6, Math.max(0, combo - 1));
  const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
  const f = scale[step] ?? 880;
  playTone(f, 0.13, { type: 'sine', gain: 0.042, endFreq: f * 1.12 });
  playTone(f * 1.5, 0.12, { type: 'triangle', gain: 0.022, delay: 0.04 });
}

/** Soft muted twig thud for dull non-shiny items in Magpie Eye */
export function playDullTap(): void {
  playTone(170, 0.07, { type: 'triangle', gain: 0.032, endFreq: 118 });
}

// ==================== AMBIENT RAIN, WIND & NATURE SOUNDSCAPE ====================

interface AmbientEngine {
  masterGain: GainNode;
  rainGain: GainNode;
  windGain: GainNode;
  rainSource: AudioBufferSourceNode;
  windSource: AudioBufferSourceNode;
  windLfo: OscillatorNode;
  natureTimer: number;
}

let ambient: AmbientEngine | null = null;
let currentAmbientOptions = {
  enabled: false,
  raining: false,
  sky: 'night' as 'dawn' | 'day' | 'sunset' | 'night',
  volume: 0.45,
};

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Paul Kellet's warm pink noise filter
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, pink));
  }
  return buffer;
}

function scheduleSubtleNatureAccent(): void {
  if (!ambient || !currentAmbientOptions.enabled || !soundEnabledFlag) return;
  const ctx = getCtx();
  if (!ctx) return;

  const { raining, sky, volume } = currentAmbientOptions;
  const v = Math.max(0.05, Math.min(1, volume));

  if (raining) {
    // Gentle single windowpane raindrop pat
    playTone(980 + Math.random() * 520, 0.045, {
      type: 'sine',
      gain: 0.014 * v,
      endFreq: 640 + Math.random() * 220,
    });
  } else if (sky === 'night' || sky === 'sunset') {
    // Very distant soft night owl / evening breeze hush
    if (Math.random() < 0.38) {
      playTone(392, 0.28, { type: 'sine', gain: 0.014 * v, endFreq: 356 });
      playTone(350, 0.38, { type: 'sine', gain: 0.012 * v, endFreq: 332, delay: 0.34 });
    }
  } else {
    // Soft distant dawn/daytime outdoor bird note outside the attic window
    if (Math.random() < 0.42) {
      const f = 1120 + Math.random() * 420;
      playTone(f, 0.09, { type: 'sine', gain: 0.012 * v, endFreq: f * 1.18 });
      playTone(f * 1.15, 0.11, { type: 'sine', gain: 0.01 * v, endFreq: f * 0.96, delay: 0.11 });
    }
  }
}

export function stopAmbientSoundscape(): void {
  currentAmbientOptions.enabled = false;
  if (!ambient) return;
  try {
    window.clearInterval(ambient.natureTimer);
    ambient.rainSource.stop();
    ambient.windSource.stop();
    ambient.windLfo.stop();
    ambient.masterGain.disconnect();
  } catch {
    // ignore already stopped audio nodes
  }
  ambient = null;
}

export function updateAmbientSoundscape(opts: {
  enabled: boolean;
  raining: boolean;
  sky: 'dawn' | 'day' | 'sunset' | 'night';
  volume?: number;
}): void {
  const nextVolume = opts.volume ?? currentAmbientOptions.volume;
  currentAmbientOptions = {
    enabled: opts.enabled,
    raining: opts.raining,
    sky: opts.sky,
    volume: Math.max(0, Math.min(1, nextVolume)),
  };

  if (!opts.enabled || !soundEnabledFlag) {
    stopAmbientSoundscape();
    return;
  }

  const ctx = getCtx();
  if (!ctx) return;

  if (!ambient) {
    const pinkBuf = createPinkNoiseBuffer(ctx, 4);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // Rain layer: soft warm pink noise filtered like gentle steady rain on glass/shingles
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = pinkBuf;
    rainSource.loop = true;
    const rainBp = ctx.createBiquadFilter();
    rainBp.type = 'bandpass';
    rainBp.frequency.value = 1150;
    rainBp.Q.value = 0.55;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 3400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.001;
    rainSource.connect(rainBp);
    rainBp.connect(rainLp);
    rainLp.connect(rainGain);
    rainGain.connect(masterGain);

    // Attic Wind layer: warm low breeze gently swelling via slow LFO
    const windSource = ctx.createBufferSource();
    windSource.buffer = pinkBuf;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.4;

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.14; // calm 7-second breath cycle
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 110;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.001;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    rainSource.start();
    windSource.start();
    windLfo.start();

    const natureTimer = window.setInterval(() => {
      scheduleSubtleNatureAccent();
    }, 3400);

    ambient = {
      masterGain,
      rainGain,
      windGain,
      rainSource,
      windSource,
      windLfo,
      natureTimer,
    };
  }

  // Smoothly crossfade levels according to rain state and user volume
  const now = ctx.currentTime;
  const vol = currentAmbientOptions.volume;
  ambient.masterGain.gain.setTargetAtTime(vol * 0.55, now, 0.25);
  ambient.rainGain.gain.setTargetAtTime(opts.raining ? 0.58 : 0.14, now, 0.45);
  ambient.windGain.gain.setTargetAtTime(opts.raining ? 0.28 : 0.42, now, 0.45);
}
