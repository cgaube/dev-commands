import { existsSync } from 'fs'
import { homedir } from 'os'
import { basename } from 'path'
import { git, gitLines, gitOrNull } from './exec'

// One worktree of the repository, as `git worktree list` shows it.
export type Worktree = {
  path: string
  // The branch that is checked out. Null when HEAD is detached.
  branch: string | null
  // The first worktree, from `git clone` or `git init`. Git cannot remove it.
  main: boolean
  // The folder of the worktree does not exist. `git worktree prune` removes
  // its data.
  prunable: boolean
}

// The data of one local branch that one `git for-each-ref` call gives.
export type LocalBranch = {
  name: string
  sha: string
  // The upstream branch, for example `origin/feat`. Null when there is none.
  upstream: string | null
  // True when the upstream was set but the remote branch was deleted.
  upstreamGone: boolean
  // The commits to push and the commits to pull.
  unpushed: number
  unpulled: number
  // The commits that are not on the default branch, and the commits of the
  // default branch that this branch does not have.
  aheadOfMain: number
  behindMain: number
  // The time of the last commit, in seconds since the epoch.
  committedAt: number
  // Origin was force-pushed (for example after a rebase), and the branch has
  // no commit of its own: all its commits were on origin before. Then
  // `unpushed` counts old commits, and a push would remove the new ones.
  rewritten: boolean
  // The path of the other worktree that has this branch checked out. Null
  // when no other worktree has it. Git does not let this worktree check it
  // out.
  worktree: string | null
}

export type RebaseState = 'stack' | 'git' | null

export type Repo = {
  gitDir: string
  commonDir: string
  // The top folder of this worktree.
  worktree: string
  // All the worktrees, this one included. The first one is the main one.
  worktrees: Worktree[]
  defaultBranch: string
  currentBranch: string
  branches: Map<string, LocalBranch>
  // The files with changes that are not committed, as `git status --short`
  // shows them, and their count.
  changes: string[]
  changedFiles: number
  rebase: RebaseState
  conflicts: string[]
}

// gh stack writes this file while its rebase stops on a conflict.
export const STACK_REBASE_FILE = 'gh-stack-rebase-state'
export const GIT_REBASE_DIRS = ['rebase-merge', 'rebase-apply']

// Parse `%(upstream:track,nobracket)`, for example "ahead 2, behind 1" or
// "gone".
function parseTrack(track: string): [push: number, pull: number] {
  const ahead = Number(track.match(/ahead (\d+)/)?.[1] ?? 0)
  const behind = Number(track.match(/behind (\d+)/)?.[1] ?? 0)
  return [ahead, behind]
}

// The longest worktree name that the list and the messages show.
const MAX_WORKTREE_NAME = 20

// The name of a worktree, as the list and the messages show it: the name of
// its folder, cut when it is long.
export function worktreeName(path: string): string {
  const name = basename(path)
  return name.length > MAX_WORKTREE_NAME
    ? `${name.slice(0, MAX_WORKTREE_NAME - 1)}…`
    : name
}

// The path with `~` for the home folder.
export function shortPath(path: string): string {
  const home = homedir()
  return path === home || path.startsWith(`${home}/`)
    ? `~${path.slice(home.length)}`
    : path
}

// True when commit `a` is in the history of `b`.
export async function isAncestor(a: string, b: string): Promise<boolean> {
  return (await gitOrNull(['merge-base', '--is-ancestor', a, b])) !== null
}

// The values of the remote branch to look at in its reflog.
const REFLOG_DEPTH = 20

// True when the branch has no commit of its own after a force-push of
// `upstream`: the branch is an old value of `upstream`, or is behind one.
// The reflog of the remote-tracking branch keeps its old values.
export async function wasRewritten(
  name: string,
  upstream: string,
): Promise<boolean> {
  const old =
    (await gitOrNull([
      'rev-list',
      '--walk-reflogs',
      `--max-count=${REFLOG_DEPTH}`,
      upstream,
    ])) ?? ''
  for (const sha of old.split('\n').filter(Boolean)) {
    if (await isAncestor(name, sha)) return true
  }
  return false
}

// The message when a branch is checked out in another worktree.
export function inOtherWorktree(name: string, worktree: string): string {
  return `${name} is checked out in worktree ${worktreeName(worktree)}`
}

async function readWorktrees(): Promise<Worktree[]> {
  const out = await git(['worktree', 'list', '--porcelain'])
  return out
    .split('\n\n')
    .filter(Boolean)
    .map((block, i) => {
      const lines = block.split('\n')
      const value = (key: string) =>
        lines.find((l) => l.startsWith(`${key} `))?.slice(key.length + 1)
      return {
        path: value('worktree') ?? '',
        branch: value('branch')?.replace(/^refs\/heads\//, '') ?? null,
        main: i === 0,
        prunable: lines.some((l) => l.startsWith('prunable')),
      }
    })
}

async function readBranches(
  defaultBranch: string,
  here: string,
  worktrees: Worktree[],
): Promise<Map<string, LocalBranch>> {
  const elsewhere = new Map(
    worktrees
      .filter((w) => w.branch && w.path !== here)
      .map((w) => [w.branch!, w.path]),
  )
  // Compare with the local default branch. Use origin's copy when the local
  // branch does not exist.
  const base = (await gitOrNull([
    'rev-parse',
    '--verify',
    '--quiet',
    defaultBranch,
  ]))
    ? defaultBranch
    : `origin/${defaultBranch}`
  const out = await git([
    'for-each-ref',
    `--format=%(refname:short)|%(objectname)|%(upstream:short)|%(upstream:track,nobracket)|%(ahead-behind:${base})|%(committerdate:unix)`,
    'refs/heads',
  ])
  // The branches on origin. `gh stack push` does not set the upstream, so a
  // branch without an upstream can still be on origin.
  const remote = new Set(
    (
      await git([
        'for-each-ref',
        '--format=%(refname:short)',
        'refs/remotes/origin',
      ])
    )
      .split('\n')
      .map((r) => r.replace(/^origin\//, '')),
  )
  const branches = new Map<string, LocalBranch>()
  for (const line of out.split('\n').filter(Boolean)) {
    const [name, sha, rawUpstream, track, aheadBehind, date] = line.split('|')
    let upstream = rawUpstream
    let [unpushed, unpulled] = parseTrack(track)
    if (!upstream && remote.has(name)) {
      upstream = `origin/${name}`
      ;[unpushed, unpulled] = await leftRight(name, upstream)
    }
    const [ahead, behind] = aheadBehind.split(' ').map(Number)
    // Only a branch that has commits to push and to pull can be rewritten.
    const rewritten =
      !!upstream && unpushed > 0 && unpulled > 0
        ? await wasRewritten(name, upstream)
        : false
    branches.set(name, {
      name,
      sha,
      upstream: upstream || null,
      upstreamGone: track === 'gone',
      unpushed,
      unpulled,
      rewritten,
      aheadOfMain: ahead || 0,
      behindMain: behind || 0,
      committedAt: Number(date),
      worktree: elsewhere.get(name) ?? null,
    })
  }
  return branches
}

// The default branch, as origin/HEAD names it. Without origin/HEAD, use main,
// or master when only master exists.
async function readDefaultBranch(): Promise<string> {
  const ref = await gitOrNull([
    'symbolic-ref',
    '--quiet',
    '--short',
    'refs/remotes/origin/HEAD',
  ])
  if (ref) return ref.replace(/^origin\//, '')
  const hasMain = await gitOrNull(['rev-parse', '--verify', '--quiet', 'main'])
  return hasMain ? 'main' : 'master'
}

export async function readRepo(): Promise<Repo> {
  const [dirs, defaultBranch, head, status, worktrees] = await Promise.all([
    git([
      'rev-parse',
      '--path-format=absolute',
      '--git-dir',
      '--git-common-dir',
      '--show-toplevel',
    ]),
    readDefaultBranch(),
    gitOrNull(['symbolic-ref', '--quiet', '--short', 'HEAD']),
    gitLines(['status', '--porcelain']),
    readWorktrees(),
  ])
  const [gitDir, commonDir, worktree] = dirs.split('\n')
  const branches = await readBranches(defaultBranch, worktree, worktrees)
  const rebase: RebaseState = existsSync(`${gitDir}/${STACK_REBASE_FILE}`)
    ? 'stack'
    : GIT_REBASE_DIRS.some((d) => existsSync(`${gitDir}/${d}`))
      ? 'git'
      : null
  const conflicts = rebase
    ? (await git(['diff', '--name-only', '--diff-filter=U']))
        .split('\n')
        .filter(Boolean)
    : []
  return {
    gitDir,
    commonDir,
    worktree,
    worktrees,
    defaultBranch,
    // During a rebase, HEAD is detached, so there is no current branch.
    currentBranch: head ?? '',
    branches,
    changes: status,
    changedFiles: status.length,
    rebase,
    conflicts,
  }
}

// The commits that only `a` has and the commits that only `b` has.
export async function leftRight(
  a: string,
  b: string,
): Promise<[number, number]> {
  const out = await gitOrNull([
    'rev-list',
    '--left-right',
    '--count',
    `${a}...${b}`,
  ])
  const [left, right] = (out ?? '0 0').split(/\s+/).map(Number)
  return [left || 0, right || 0]
}

export type Commit = {
  sha: string
  subject: string
  // The commit time, in seconds since the epoch.
  committedAt: number
}

function parseCommits(out: string | null): Commit[] {
  return (out ?? '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, time, ...subject] = line.split('|')
      return { sha, committedAt: Number(time), subject: subject.join('|') }
    })
}

const COMMIT_FORMAT = '--format=%h|%ct|%s'

export type BranchCommits = {
  // The commits after the parent, newest first.
  commits: Commit[]
  // The commit of the parent that the branch starts from (the merge base).
  // When the parent has new commits, it is not the tip of the parent.
  base: Commit | null
}

export async function branchCommits(
  branch: string,
  parent: string,
  limit = 30,
): Promise<BranchCommits> {
  const [commits, baseSha] = await Promise.all([
    gitOrNull([
      'log',
      `--max-count=${limit}`,
      COMMIT_FORMAT,
      `${parent}..${branch}`,
    ]),
    gitOrNull(['merge-base', parent, branch]),
  ])
  const base = baseSha
    ? parseCommits(await gitOrNull(['log', '-1', COMMIT_FORMAT, baseSha]))[0]
    : undefined
  return { commits: parseCommits(commits), base: base ?? null }
}
