import { execa } from 'execa'

/**
 * Name of the checked out branch, undefined on a detached HEAD or outside a
 * git repository
 */
export async function getCurrentBranch() {
  const { stdout, exitCode } = await execa(
    'git',
    ['symbolic-ref', '--quiet', '--short', 'HEAD'],
    { reject: false },
  )
  return exitCode === 0 ? stdout.trim() : undefined
}

/**
 * First issue key (e.g. ABC-123) found in a branch name, uppercased
 */
export function parseIssueKey(branch: string) {
  return branch
    .match(/(?<![a-z0-9])[a-z][a-z0-9]+-\d+(?![a-z0-9])/i)?.[0]
    .toUpperCase()
}
