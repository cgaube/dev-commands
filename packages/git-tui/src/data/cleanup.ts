// Find the local branches whose work is in the default branch: merged, or
// squash-merged (for example a PR that GitHub merged with "Squash and
// merge"). The same checks as `git delete-merged-branches` and
// `git delete-squashed-branches` of git-extras, but these never touch a
// stack branch: only `gh stack` can delete those, or the stack breaks.

import { git, gitLines, gitOrNull } from './exec'
import type { Repo } from './git'

export type MergedBranch = {
  name: string
  // `merged`: git sees the merge (`git branch -d` works). `squashed`: the
  // changes are in the default branch, but not the commits (`-D` is needed).
  how: 'merged' | 'squashed'
  // The linked worktree that has the branch checked out. Git cannot delete
  // the branch before the worktree is removed.
  worktree: string | null
}

// True when the changes of the branch are in `main` as one commit. Make a
// commit with the tree of the branch on its merge base: it holds all the
// changes of the branch. `git cherry` marks it "-" when `main` has a commit
// with the same patch.
async function isSquashed(main: string, branch: string): Promise<boolean> {
  const base = await gitOrNull(['merge-base', main, branch])
  if (!base) return false
  const tree = await git(['rev-parse', `${branch}^{tree}`])
  const probe = await git(['commit-tree', tree, '-p', base, '-m', '_'])
  const cherry = await git(['cherry', main, probe])
  return cherry.startsWith('-')
}

// The branches to delete. `keep`: the branches that must stay, for example
// the stack branches and the current branch. A branch that a linked worktree
// has checked out can go with its worktree. A branch that the main worktree
// or this worktree has checked out stays: git cannot remove those worktrees
// here.
export async function findMergedBranches(
  repo: Repo,
  keep: Set<string>,
): Promise<MergedBranch[]> {
  const main = repo.defaultBranch
  const worktreeOf = new Map(
    repo.worktrees.filter((w) => w.branch).map((w) => [w.branch!, w]),
  )
  const canGo = (name: string) => {
    const worktree = worktreeOf.get(name)
    return !worktree || (!worktree.main && worktree.path !== repo.worktree)
  }
  const format = '--format=%(refname:short)'
  const parse = (lines: string[]) =>
    lines
      .map((line) => line.trim())
      .filter((name) => name !== main && !keep.has(name) && canGo(name))
  const all = parse(await gitLines(['branch', format]))
  const merged = new Set(
    parse(await gitLines(['branch', '--merged', main, format])),
  )
  const result: MergedBranch[] = []
  for (const name of all) {
    const worktree = worktreeOf.get(name)?.path ?? null
    if (merged.has(name)) result.push({ name, how: 'merged', worktree })
    else if (await isSquashed(main, name))
      result.push({ name, how: 'squashed', worktree })
  }
  return result
}
