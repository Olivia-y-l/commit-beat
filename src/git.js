import { execFileSync } from 'node:child_process';

const FIELD = '\x1f';
const RECORD = '\x1e';

export function isGitRepo(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() === 'true';
  } catch {
    return false;
  }
}

export function readCommits({ cwd = process.cwd(), since = '30 days ago', until, limit = 500 } = {}) {
  const args = ['log', '--no-merges', `--since=${since}`];
  if (until) args.push(`--until=${until}`);
  args.push(
    `--pretty=format:${RECORD}%H${FIELD}%at${FIELD}%aI${FIELD}%an${FIELD}%s`,
    '--numstat',
  );

  const raw = execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  return parseLog(raw).slice(-limit);
}

export function parseLog(raw) {
  return raw
    .split(RECORD)
    .map((chunk) => chunk.replace(/^\r?\n/, ''))
    .filter((chunk) => chunk.trim().length > 0)
    .map((chunk) => {
      const lines = chunk.split(/\r?\n/);
      const header = lines.shift() || '';
      const [hash, timestamp, iso, author, ...subjectParts] = header.split(FIELD);
      let additions = 0;
      let deletions = 0;
      let files = 0;

      for (const line of lines) {
        const [added, removed, file] = line.split('\t');
        if (!file) continue;
        files += 1;
        if (added !== '-') additions += Number(added) || 0;
        if (removed !== '-') deletions += Number(removed) || 0;
      }

      return {
        hash,
        timestamp: Number(timestamp) * 1000,
        iso,
        author,
        subject: subjectParts.join(FIELD),
        additions,
        deletions,
        files,
      };
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function shortHash(hash) {
  return (hash || '').slice(0, 7);
}
