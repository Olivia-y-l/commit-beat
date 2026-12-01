const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PENTATONIC = [0, 2, 4, 7, 9];

export function midiToName(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function weightFor(commit) {
  return (
    Math.log2(1 + commit.additions + commit.deletions) * 2 +
    Math.min(commit.files || 0, 10) * 0.55
  );
}

export function pitchForStep(step) {
  const safe = Math.max(0, Math.min(14, Math.round(step)));
  const octave = Math.floor(safe / 5);
  const semitone = PENTATONIC[safe % 5];
  const midi = 60 + octave * 12 + semitone;
  return { midi, step: safe, octave };
}

/**
 * Bigger commits climb the pentatonic scale; the number of touched files adds
 * a small nudge. Range: C4 .. A6, so even a huge commit stays listenable.
 */
export function pitchFor(commit) {
  const step = Math.min(14, Math.round(weightFor(commit)));
  return pitchForStep(step);
}

export function eventFor(commit, index, start, beat, step) {
  const pitch = step === undefined ? pitchFor(commit) : pitchForStep(step);
  const { midi } = pitch;
  const duration = beat * (0.62 + Math.min(commit.deletions || 0, 100) / 100 * 0.78);
  return {
    index,
    midi,
    step: pitch.step,
    note: midiToName(midi),
    freq: midiToFreq(midi),
    start,
    duration,
    amplitude: 0.2 + Math.min(commit.additions || 0, 300) / 300 * 0.14,
    commit: {
      hash: commit.hash,
      shortHash: (commit.hash || '').slice(0, 7),
      subject: commit.subject,
      author: commit.author,
      iso: commit.iso,
      timestamp: commit.timestamp,
      additions: commit.additions,
      deletions: commit.deletions,
      files: commit.files,
    },
  };
}

/**
 * Compresses real commit gaps into musical rests: a same-day burst flows,
 * a quiet week leaves a breath, then the next commit lands. Pitches are
 * rank-mapped over the whole range, then nudged so the melody steps instead
 * of jumping octaves.
 */
export function commitsToEvents(commits, { bpm = 96 } = {}) {
  const beat = 60 / bpm;
  const ranked = commits
    .map((commit, index) => ({ index, weight: weightFor(commit) }))
    .sort((a, b) => a.weight - b.weight || a.index - b.index);
  const stepByIndex = new Map();
  ranked.forEach((entry, rank) => {
    const step = commits.length === 1 ? 7 : Math.round((rank / (commits.length - 1)) * 14);
    stepByIndex.set(entry.index, step);
  });

  const events = [];
  let cursor = beat * 0.5;
  let previousStep = null;

  commits.forEach((commit, index) => {
    if (index > 0) {
      const gapHours = Math.max(0, commit.timestamp - commits[index - 1].timestamp) / 3_600_000;
      const restBeats = gapHours > 48 ? 3 : gapHours > 6 ? 1.5 : 0.35;
      cursor += restBeats * beat;
    }

    let step = stepByIndex.get(index) ?? 7;
    if (previousStep !== null) {
      step = Math.max(previousStep - 4, Math.min(previousStep + 4, step));
    }
    step = Math.max(0, Math.min(14, step));
    previousStep = step;

    const event = eventFor(commit, index, cursor, beat, step);
    events.push(event);
    cursor = event.start + event.duration;
  });

  return events;
}

export function eventsDuration(events, beat) {
  if (events.length === 0) return 0;
  const last = events[events.length - 1];
  return last.start + last.duration + beat * 0.6;
}
