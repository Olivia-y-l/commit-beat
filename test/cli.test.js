import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/cli.js';

test('parseArgs fills sensible defaults', () => {
  const options = parseArgs([]);
  assert.equal(options.repo, '.');
  assert.equal(options.since, '30 days ago');
  assert.equal(options.bpm, 96);
  assert.equal(options.limit, 200);
  assert.equal(options.out, 'commit-beat.wav');
  assert.equal(options.text, false);
  assert.equal(options.json, false);
});

test('parseArgs accepts positional repo and both flag styles', () => {
  const options = parseArgs(['../app', '--since=1 year ago', '--bpm', '120', '-o', 'x.wav', '--text']);
  assert.equal(options.repo, '../app');
  assert.equal(options.since, '1 year ago');
  assert.equal(options.bpm, 120);
  assert.equal(options.out, 'x.wav');
  assert.equal(options.text, true);
});

test('parseArgs rejects impossible values', () => {
  assert.throws(() => parseArgs(['--bpm=10']), /between 30 and 240/);
  assert.throws(() => parseArgs(['--limit=0']), /positive/);
  assert.throws(() => parseArgs(['--nope']), /unknown option/);
  assert.throws(() => parseArgs(['--out']), /needs a value/);
});

test('parseArgs keeps until and json', () => {
  const options = parseArgs(['--until=2026-01-01', '--json']);
  assert.equal(options.until, '2026-01-01');
  assert.equal(options.json, true);
});
