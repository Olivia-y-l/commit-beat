import { writeFileSync, statSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { isGitRepo, readCommits } from './git.js';
import { commitsToEvents, eventsDuration } from './compose.js';
import { renderEvents } from './synth.js';
import { encodeWav } from './wav.js';

const VERSION = '0.1.0';

const HELP = `commit-beat ${VERSION} — turn your git history into music

Usage
  commit-beat [repo] [options]

Options
  --since <when>   git date filter (default: "30 days ago")
  --until <when>   upper bound of the range
  --bpm <number>   tempo (default: 96)
  --limit <n>      most recent commits to sonify (default: 200)
  -o, --out <file> output wav (default: commit-beat.wav)
  --text           print the note sequence, write no audio
  --json           print events as JSON, write no audio
  -h, --help       show this help
  -v, --version    print version

Examples
  commit-beat
  commit-beat . --since="1 year ago" --bpm=120 -o history.wav
  commit-beat ../my-app --since=2026-01-01 --text
`;

export function parseArgs(argv) {
  const options = {
    repo: '.',
    since: '30 days ago',
    until: undefined,
    bpm: 96,
    limit: 200,
    out: 'commit-beat.wav',
    text: false,
    json: false,
    help: false,
    version: false,
  };

  const takeValue = (flag, inline, index) => {
    if (inline !== undefined) return { value: inline, index };
    const value = argv[index + 1];
    if (value === undefined) throw new Error(`${flag} needs a value`);
    return { value, index: index + 1 };
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const [flag, inline] = arg.startsWith('--') ? arg.split(/=(.*)/s) : [arg];

    switch (flag) {
      case '-h':
      case '--help':
        options.help = true;
        break;
      case '-v':
      case '--version':
        options.version = true;
        break;
      case '--text':
        options.text = true;
        break;
      case '--json':
        options.json = true;
        break;
      case '--since': {
        const result = takeValue('--since', inline, i);
        options.since = result.value;
        i = result.index;
        break;
      }
      case '--until': {
        const result = takeValue('--until', inline, i);
        options.until = result.value;
        i = result.index;
        break;
      }
      case '--bpm': {
        const result = takeValue('--bpm', inline, i);
        options.bpm = Number(result.value);
        i = result.index;
        break;
      }
      case '--limit': {
        const result = takeValue('--limit', inline, i);
        options.limit = Number(result.value);
        i = result.index;
        break;
      }
      case '-o':
      case '--out': {
        const result = takeValue(flag, inline, i);
        options.out = result.value;
        i = result.index;
        break;
      }
      default:
        if (arg.startsWith('-')) throw new Error(`unknown option ${arg}`);
        options.repo = arg;
    }
  }

  if (!Number.isFinite(options.bpm) || options.bpm < 30 || options.bpm > 240) {
    throw new Error('--bpm must be between 30 and 240');
  }
  if (!Number.isFinite(options.limit) || options.limit < 1) {
    throw new Error('--limit must be a positive number');
  }

  return options;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function rangeLabel(events) {
  if (events.length === 0) return '';
  const first = events[0].commit.iso.slice(0, 10);
  const last = events[events.length - 1].commit.iso.slice(0, 10);
  return first === last ? first : `${first} → ${last}`;
}

function printSummary(label, events, beat) {
  const notes = events.slice(0, 32).map((event) => event.note);
  if (events.length > 32) notes.push('…');
  console.log(`commit-beat · ${label}`);
  console.log(
    `${events.length} commits · ${rangeLabel(events)} · ${formatDuration(eventsDuration(events, beat))} of music`,
  );
  console.log(notes.join(' '));
}

export async function main(argv) {
  const options = parseArgs(argv);

  if (options.help) {
    console.log(HELP);
    return;
  }
  if (options.version) {
    console.log(VERSION);
    return;
  }

  const cwd = resolve(options.repo);
  if (!isGitRepo(cwd)) {
    throw new Error(`${cwd} is not a git repository`);
  }

  const commits = readCommits({
    cwd,
    since: options.since,
    until: options.until,
    limit: options.limit,
  });

  if (commits.length === 0) {
    throw new Error(`no commits found since "${options.since}"`);
  }

  const events = commitsToEvents(commits, { bpm: options.bpm });
  const beat = 60 / options.bpm;

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          repo: cwd,
          since: options.since,
          until: options.until ?? null,
          bpm: options.bpm,
          duration: eventsDuration(events, beat),
          events,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (options.text) {
    printSummary(basename(cwd), events, beat);
    return;
  }

  const samples = renderEvents(events, { bpm: options.bpm });
  const wav = encodeWav(samples);
  writeFileSync(options.out, wav);

  printSummary(basename(cwd), events, beat);
  console.log(`wrote ${options.out} (${formatBytes(statSync(options.out).size)})`);
  console.log('play it with your usual audio player, or drag it into a DAW');
}
