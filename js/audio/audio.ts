type WindowWithWebkitAudio = Window & {
  webkitAudioContext: typeof AudioContext;
};

const audioCtx: AudioContext = new (
  window.AudioContext || (window as unknown as WindowWithWebkitAudio).webkitAudioContext
)();

export function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  volume: number = 0.15,
  decay: boolean = true,
): void {
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  if (decay) {
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  }
  osc.start(now);
  osc.stop(now + duration);
}

export function playNoise(
  duration: number,
  volume: number = 0.15,
  filterFreq: number = 1000,
): void {
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  const bufferSize = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = audioCtx.createGain();
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start();
  source.stop(audioCtx.currentTime + duration);
}

export interface GunshotOptions {
  /** Length of the noise tail in seconds. */
  tail: number;
  /** Overall loudness. */
  volume: number;
  /** Starting cutoff of the body noise (Hz); sweeps down over the tail. */
  bodyFreq: number;
  /** Start / end frequency of the low "thump" (Hz). */
  thumpStart: number;
  thumpEnd: number;
  /** Amount of the sharp high-frequency crack (0..1). */
  crack: number;
  /** Add a delayed echo (for loud, long-range weapons). */
  echo?: boolean;
}

let noiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(): AudioBuffer {
  if (!noiseBuffer) {
    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** Synthesized gunshot: crack + noise body with sweeping filter + pitch-dropping thump. */
export function playGunshot(o: GunshotOptions): void {
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  const now = audioCtx.currentTime;
  const out = audioCtx.createGain();
  out.gain.value = o.volume;

  if (o.echo) {
    const delay = audioCtx.createDelay(1);
    delay.delayTime.value = 0.13;
    const fb = audioCtx.createGain();
    fb.gain.value = 0.35;
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    out.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(audioCtx.destination);
  }
  out.connect(audioCtx.destination);

  const noise = (offset: number, dur: number): AudioBufferSourceNode => {
    const src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer();
    src.start(now, offset, dur + 0.05);
    src.stop(now + dur + 0.05);
    return src;
  };

  // Body: noise with fast attack, exponential decay, and a downward filter sweep.
  const body = noise(Math.random() * 0.9, o.tail);
  const bodyFilter = audioCtx.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(o.bodyFreq, now);
  bodyFilter.frequency.exponentialRampToValueAtTime(250, now + o.tail);
  const bodyGain = audioCtx.createGain();
  bodyGain.gain.setValueAtTime(1, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + o.tail);
  body.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(out);

  // Crack: very short bright noise burst.
  const crackDur = 0.025;
  const crack = noise(Math.random() * 0.9, crackDur);
  const crackFilter = audioCtx.createBiquadFilter();
  crackFilter.type = 'highpass';
  crackFilter.frequency.value = 2500;
  const crackGain = audioCtx.createGain();
  crackGain.gain.setValueAtTime(o.crack, now);
  crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);
  crack.connect(crackFilter);
  crackFilter.connect(crackGain);
  crackGain.connect(out);

  // Thump: sine with rapid pitch drop for punch.
  const thumpDur = Math.min(o.tail, 0.18);
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(o.thumpStart, now);
  osc.frequency.exponentialRampToValueAtTime(o.thumpEnd, now + thumpDur);
  const thumpGain = audioCtx.createGain();
  thumpGain.gain.setValueAtTime(0.9, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + thumpDur);
  osc.connect(thumpGain);
  thumpGain.connect(out);
  osc.start(now);
  osc.stop(now + thumpDur);
}
