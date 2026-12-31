import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function versionOf(pageBytes, repoRoot) {
  const git = (args, input) => execFileSync('git', args, { cwd: repoRoot, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();
  let commit = null;
  try {
    const blob = git(['hash-object', '--stdin'], pageBytes);
    commit = git(['log', '--reverse', '-m', `--find-object=${blob}`, '--format=%h', '--', 'sim/colony.html']).split('\n')[0] || null;
  } catch {
    // The hash still distinguishes page versions when git history is unavailable.
  }
  return { page: createHash('sha256').update(pageBytes).digest('hex').slice(0, 16), commit };
}

export function repositoryRoot(importMetaUrl) {
  return fileURLToPath(new URL('..', importMetaUrl));
}
