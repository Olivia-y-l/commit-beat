import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLog } from '../src/git.js';
import { pitchFor, midiToName, midiToFreq, commitsToEvents, eventsDuration } from '../src/compose.js';
import { renderEvents } from '../src/synth.js';
import { encodeWav } from '../src/wav.js';

const FIELD = '\x1f';
const RECORD = '\x1e';

function commit(hash, ts, subject, added, removed, file) {
  return `${RECORD}${hash}${FIELD}${ts}${FIELD}2026-11-0${ts % 9 + 1}T10:00:00+08:00${FIELD}Olivia${FIELD}${subject}\n${added}\t${removed}\t${file}`;
}

const FIXTURE =
  commit('a'.repeat(40), 1000, 'feat: start', 10, 2, 'src/a.js') +
  commit('b'.repeat(40), 2000, 'fix: typo', 1, 0, 'README.md') +
  '\n' +
  commit('c'.repeat(40), 3000, 'feat: big', 400, 120, 'src/b.js');

test('parseLog reads hashes, timestamps, subjects and numstat', () => {
  const commits = parseLog(FIXTURE);
  assert.equal(commits.length, 3);
  assert.equal(commits[0].subject, 'feat: start');
  assert.equal(commits[0].additions, 10);
  assert.equal(commits[0].deletions, 2);
  assert.equal(commits[0].files, 1);
  assert.equal(commits[2].additions, 400);
  assert.equal(commits[2].deletions, 120);
  assert.ok(commits[0].timestamp < commits[2].timestamp);
});

test('parseLog tolerates binary files (dash numstat)', () => {
  const raw = `${RECORD}${'d'.repeat(40)}${FIELD}1700000000${FIELD}2026-11-29T10:00:00+08:00${FIELD}Olivia${FIELD}add image\n-\t-\tlogo.png`;
  const [entry] = parseLog(raw);
  assert.equal(entry.files, 1);
  assert.equal(entry.additions, 0);
  assert.equal(entry.deletions, 0);
});

test('pitchFor climbs with commit size and stays in range', () => {
  const small = pitchFor({ additions: 1, deletions: 0, files: 1 });
  const large = pitchFor({ additions: 5000, deletions: 900, files: 30 });
  assert.ok(small.midi >= 60 && small.midi <= 93);
  assert.ok(large.midi >= 60 && large.midi <= 93);
  assert.ok(large.midi >= small.midi);
  assert.equal(midiToName(60), 'C4');
  assert.equal(midiToName(69), 'A4');
  assert.equal(midiToFreq(69), 440);
});

test('commitsToEvents spacing grows with real gaps', () => {
  const commits = parseLog(FIXTURE);
  const events = commitsToEvents(commits, { bpm: 120 });
  assert.equal(events.length, 3);
  assert.ok(events[0].start > 0);
  for (let i = 1; i < events.length; i += 1) {
    assert.ok(events[i].start > events[i - 1].start + events[i - 1].duration - 1e-9);
  }
  assert.ok(eventsDuration(events, 0.5) > events.at(-1).start);
  assert.equal(events[0].commit.shortHash.length, 7);
});

test('renderEvents is deterministic and bounded', () => {
  const events = commitsToEvents(parseLog(FIXTURE), { bpm: 120 });
  const first = renderEvents(events, { bpm: 120, sampleRate: 8000 });
  const second = renderEvents(events, { bpm: 120, sampleRate: 8000 });
  assert.ok(first.length > 8000);
  assert.deepEqual(Array.from(first.slice(0, 200)), Array.from(second.slice(0, 200)));
  let peak = 0;
  for (const sample of first) peak = Math.max(peak, Math.abs(sample));
  assert.ok(peak <= 0.8801);
  assert.ok(peak > 0);
});

test('rank mapping spreads pitches and smooths the melody', () => {
  const commits = Array.from({ length: 12 }, (_, i) => ({
    hash: String(i).repeat(40),
    timestamp: 1_700_000_000_000 + i * 3_600_000,
    iso: '2026-11-20T10:00:00+08:00',
    author: 'Olivia',
    subject: `commit ${i}`,
    additions: (i + 1) * 9,
    deletions: i % 3,
    files: 1,
  }));
  const events = commitsToEvents(commits, { bpm: 120 });
  const notes = new Set(events.map((event) => event.note));
  assert.ok(notes.size >= 5);
  const steps = events.map((event) => event.step);
  for (let i = 1; i < steps.length; i += 1) {
    assert.ok(Math.abs(steps[i] - steps[i - 1]) <= 4);
  }
});

test('encodeWav writes a valid 16-bit mono header', () => {
  const samples = new Float32Array(100).fill(0.5);
  const wav = encodeWav(samples, 44100);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.toString('ascii', 12, 16), 'fmt ');
  assert.equal(wav.toString('ascii', 36, 40), 'data');
  assert.equal(wav.readUInt16LE(20), 1);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 44100);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), 200);
  assert.equal(wav.length, 44 + 200);
  assert.equal(wav.readInt16LE(44), 16384);
});
