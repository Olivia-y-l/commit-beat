export const SAMPLE_RATE = 44100;

function seedFrom(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function random(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function addTone(buffer, sampleRate, { freq, start, duration, amplitude, harmonics = true }) {
  const from = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  const attack = Math.max(1, Math.floor(sampleRate * 0.012));
  const release = Math.max(1, Math.floor(sampleRate * 0.15));

  for (let i = 0; i < length; i += 1) {
    const index = from + i;
    if (index >= buffer.length) break;

    const t = i / sampleRate;
    const env =
      Math.min(1, i / attack) *
      Math.min(1, (length - i) / release) *
      Math.exp(-t * 0.9);

    const phase = 2 * Math.PI * freq * t;
    let sample = Math.sin(phase);
    if (harmonics) {
      sample += 0.3 * Math.sin(phase * 2);
      sample += 0.1 * Math.sin(phase * 3);
    }

    buffer[index] += sample * env * amplitude;
  }
}

function addShaker(buffer, sampleRate, event) {
  const strength = Math.min((event.commit.deletions || 0) + (event.commit.files || 0) * 3, 90) / 90;
  if (strength <= 0) return;

  const from = Math.floor(event.start * sampleRate);
  const length = Math.floor(sampleRate * 0.055);
  const rand = random(seedFrom(`${event.commit.hash}:${event.index}`));
  let previous = 0;

  for (let i = 0; i < length; i += 1) {
    const index = from + i;
    if (index >= buffer.length) break;
    const noise = rand() * 2 - 1;
    const highPassed = noise - previous;
    previous = noise;
    const env = Math.exp(-(i / sampleRate) * 90);
    buffer[index] += highPassed * env * (0.02 + strength * 0.05);
  }
}

function addBass(buffer, sampleRate, event, beat) {
  const root = event.index % 8 === 0 ? 36 : 43;
  addTone(buffer, sampleRate, {
    freq: 440 * 2 ** ((root - 69) / 12),
    start: event.start,
    duration: beat * 1.7,
    amplitude: 0.075,
    harmonics: false,
  });
}

/**
 * Stereo-less, 44.1 kHz float samples. Commits are the melody, deletions are
 * the shaker, and every fourth commit gets a low root to anchor the phrase.
 */
export function renderEvents(events, { bpm = 96, sampleRate = SAMPLE_RATE } = {}) {
  if (events.length === 0) return new Float32Array(0);
  const beat = 60 / bpm;
  const last = events[events.length - 1];
  const total = last.start + last.duration + beat * 0.8;
  const buffer = new Float32Array(Math.ceil(total * sampleRate));

  for (const event of events) {
    addTone(buffer, sampleRate, event);
    addShaker(buffer, sampleRate, event);
    if (event.index % 4 === 0) addBass(buffer, sampleRate, event, beat);
  }

  let peak = 0;
  for (let i = 0; i < buffer.length; i += 1) peak = Math.max(peak, Math.abs(buffer[i]));
  if (peak > 0.88) {
    const gain = 0.88 / peak;
    for (let i = 0; i < buffer.length; i += 1) buffer[i] *= gain;
  }

  return buffer;
}
