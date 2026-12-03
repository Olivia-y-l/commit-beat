# 🎵 commit-beat

**Your git history, but it sounds like a song.**

Every commit becomes a note. Bigger commits climb a pentatonic scale, deletions set how long the note rings, and the quiet days between commits become rests. One command turns any repository into a WAV file you can actually listen to.

![commit-beat demo](docs/demo.svg)

![commit-beat landing page](docs/landing.png)

The visual landing page is `index.html`. It includes a real audio player and three WAV tracks generated from local repositories in `docs/tracks/`.

No dependencies. No build step. Node 18+.

## Quick start

```bash
git clone https://github.com/Olivia-y-l/commit-beat.git
cd commit-beat
node bin/commit-beat.js /path/to/your/repo
```

It writes `commit-beat.wav` in the current directory and prints the melody:

```
commit-beat · my-saas
36 commits · 2026-10-29 → 2026-11-15 · 0:44 of music
C4 A4 G5 E6 G5 G5 E6 G5 D5 C6 D5 D5 C6 D5 A4 G5 E6 …
wrote commit-beat.wav (3.7 MB)
```

To get the `commit-beat` command globally:

```bash
npm link          # from the project directory
commit-beat --since="1 year ago"
```

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `[repo]` | `.` | any path inside a git repository |
| `--since <when>` | `30 days ago` | git date filter (`1 year ago`, `2026-01-01`, …) |
| `--until <when>` | – | end of the range |
| `--bpm <n>` | `96` | tempo, 30–240 |
| `--limit <n>` | `200` | most recent N commits |
| `-o, --out <file>` | `commit-beat.wav` | output path |
| `--text` | off | print the notes only, no audio |
| `--json` | off | print events as JSON, no audio |
| `-h, --help` | – | usage |

Examples:

```bash
commit-beat . --since="1 year ago" --bpm=120 -o history.wav
commit-beat ../my-app --since=2026-01-01 --text
commit-beat . --since="90 days ago" --json > beats.json
```

## How a commit becomes a note

- **Pitch**: commits are ranked by total changed lines (log-scaled) and mapped across C4–A6 in the C major pentatonic scale. Rank mapping means your quiet weeks and giant refactors are guaranteed to land in different registers, and a smoothing pass keeps the melody from jumping octaves.
- **Length**: deletions stretch the note; a commit that deletes 100 lines rings nearly twice as long as a small one.
- **Rests**: same-day bursts flow at a fraction of a beat, a gap of more than six hours adds a breath, and more than two days adds a full pause.
- **Shaker**: deletions and touched files drive a short filtered-noise hit, deterministically seeded from the commit hash — the same repo always produces the same song.
- **Bass**: every fourth commit gets a low root note (C2 / G2 alternating) to anchor the phrase.
- **Timbre**: a sine with two soft harmonics, short attack, exponential decay, peak-normalised to −1 dBFS.

Everything is rendered in-process at 44.1 kHz mono and written as 16-bit PCM WAV. No audio libraries, no network, no ffmpeg.

## Why WAV?

It is the only format every machine opens without a codec. A 200-commit history at 96 bpm lands around three to four minutes, roughly 20–30 MB. Use `--limit 80` for a smaller file, or `--json` if you want to remix the notes in a DAW or a web synth.

## What it is not

- Not a MIDI exporter (yet).
- Not a real composer: the mapping is deterministic and deliberately simple, so the output is more "ambient data melody" than a produced track.
- Not a hosted service — the point is that your commit data never leaves your machine.

## Development

```bash
npm test     # node --test, no dev dependencies
```

The tests cover log parsing (including binary numstat), pitch mapping, rank smoothing, deterministic synthesis, and the WAV header.

## License

MIT.
