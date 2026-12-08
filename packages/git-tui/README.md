# @devcommands/git-tui

A full-screen TUI that shows your local branches, your `gh stack` stacks, what
each branch has committed, and the PR and CI status of each branch.

It uses [OpenTUI](https://github.com/anomalyco/opentui) for the screen and
[TanStack Query](https://tanstack.com/query) for the data cache.

## Requirements

- [GitHub CLI](https://cli.github.com/) (`gh`), logged in.
- The `gh stack` extension, for stacks:

  ```bash
  gh extension install github/gh-stack
  ```

- [Claude Code](https://claude.com/claude-code) (`claude`), only to fix
  conflicts with the `a` key.

## Install

```bash
dev packages install git-tui
```

## Usage

```bash
dev git-tui
```

## The list

The list shows the branches as `gh stack view` does: the newest work is on top,
and the default branch is at the bottom, because all work starts from it.

```text
╭─ stack #12
│ ● 3 c                       +2 ⇡2 #45 draft ●    5m
│ ○ 2 b                          +1 #44 review ✓   2h
╰ ✓ 1 a                              #43 merged    1d

╭─ standalone
╰ ○ fix-typo                       +1 #46 review ✗   3h

◆ main                                            1d
```

- Each stack, and the standalone branches, have a line on the left, from the
  header to the last branch.
- The dot shows the state of each branch: `●` the current branch, `○` an open
  branch, `✓` a merged branch (green when it is the current branch), `·` a
  branch that does not exist locally, `◆` the default branch, `` a branch that
  another worktree has checked out (see [Worktrees](#worktrees)).
- Two or more merged branches of a stack fold into one line, for example
  `✓ 1–3 merged ▸`. Press `enter` or click the line to open it. Press `z` on a
  branch of the stack to fold them again. A single merged branch also folds when
  it is no longer local: `✓ 1 merged ▸`.
- `⟳ S to sync` on a stack header: merged branches of the stack still exist
  locally. `S` deletes them, and rebases the branches above them.
- A stack shows its top branch first. The number is the position in the stack,
  from 1 (the branch that starts from `main`).
- A normal branch is a local branch that is not in a stack. Its parent is always
  the default branch.
- The newest normal branches are first.
- A normal branch without a commit for 14 days goes to the `stale` section,
  below the standalone branches. The current branch stays in `standalone`. The
  `staleDays` setting changes the number of days, and `0` turns the section off:

  ```bash
  dev git-tui config init
  ```

New stacks always start from the default branch. A stack that a terminal command
made on another trunk shows the trunk in its header, for example
`stack #12 on develop`.

### Badges

| Badge            | Meaning                                                                |
| ---------------- | ---------------------------------------------------------------------- |
| `●` (left)       | the current branch                                                     |
| `◆`              | the default branch                                                     |
| `✎N`             | N files with changes that are not committed                            |
| `+N`             | N commits after the parent                                             |
| `⚠ rebase`       | the parent has new commits. Press `r` or `S`                           |
| `⇡N` / `⇣N`      | N commits to push / to pull                                            |
| `local`          | the branch is not on origin                                            |
| `gone`           | the branch was on origin, and origin deleted it                        |
| `↻ force-pushed` | origin was force-pushed, and the branch has its old version. Press `f` |
| `deleted`        | a stack branch that is not local, and not merged                       |
| `#N status`      | the PR number and its status                                           |
| `✓ ✗ ●`          | CI passed / failed / running                                           |
| `5m` (right)     | the time since the last commit                                         |

The PR status is one of: `draft`, `review`, `approved`, `ready`, `changes` (a
reviewer requested changes), `behind`, `conflicts`, `merged`, `closed`.

A merged branch shows dimmed, without push and rebase badges.

### The details pane

The pane at the right shows the selected branch:

- **Title:** the branch name, and the PR status as a colored label.
- **Stack map:** for a stack branch, the stack from the trunk to the top, for
  example `main › 1✓ › [2] › 3`. The selected branch is highlighted. A check
  mark shows a merged branch.
- **Pull request:** the title (click it to open the PR), then:
  - `author`: who opened it, when, and when it was merged.
  - `base`: the branch that the PR goes into. A `⚠` shows when it is not the
    parent of the branch.
  - `size`: the lines added and removed, and the number of files.
  - `reviews`: `✓` approved, `✗` changes requested, `○` commented, `●` review
    requested.
  - `threads`: the review threads that are not resolved, and the comments.
  - `CI`: a bar with the checks (red failed, yellow running, green passed), and
    the names of the checks that failed or are running. Click a check to open
    it.
- **Local:** the commits to push and to pull, a rebase hint, and the files that
  are not committed (current branch only).
- **Commits**, at the bottom of the pane: the commits after the parent, newest
  first. Below a divider, dimmed: the commit of the parent that the branch
  starts from. For a merged branch that does not exist locally, the TUI reads
  the commits of its PR from GitHub.

When a fold of merged branches is selected, the pane shows each merged PR: its
title (click it to open the PR), when it merged, and its size. The `next` line
tells the next step for the stack: `S` to sync when merged branches still exist
locally, `d` to remove the stack when all its branches are merged. `S` and `d`
also work when the fold is selected.

When the terminal is less than 100 columns wide, the pane goes below the list.

## Keys

| Key           | Action                                        |
| ------------- | --------------------------------------------- |
| `↑ ↓` / `j k` | select a branch                               |
| `g` / `G`     | go to the first / last branch                 |
| `/`           | filter the branches by name                   |
| `enter`       | check out the branch, or open a fold          |
| `z`           | fold or open the merged branches of a stack   |
| `n`           | start a normal branch from the default branch |
| `s`           | stack: add a branch on top of the stack       |
| `C`           | commit the changes of the current branch      |
| `p`           | push to origin, no PR (stack: all, or up to)  |
| `P`           | create a PR (stack: `gh stack submit`)        |
| `f`           | pull: fast-forward the branch from origin     |
| `r`           | rebase onto the parent, without a push        |
| `S`           | sync the stack; on `main`: update, clean up   |
| `o`           | open the PR in the browser                    |
| `d`           | delete a normal branch                        |
| `a`           | let Claude fix the conflicts of a rebase      |
| `u`           | undo the last rebase or sync                  |
| `c`           | continue the rebase                           |
| `A`           | abort the rebase                              |
| `R`           | reload the branches and the PRs               |
| `?`           | show the keys                                 |
| `q` / `esc`   | quit (asks first; `ctrl+c` quits at once)     |

The footer shows the keys for the selected branch as key caps, and the status on
the same line. When the window is too narrow, the status goes on its own line
above the keys. Click a key cap to run its action.

## Questions

A question opens in a box in the middle of the screen, and the rest of the
screen is dim until you answer. The color tells the risk:

| Color  | Questions                                                                       |
| ------ | ------------------------------------------------------------------------------- |
| blue   | the name of a new branch, quit, and all other actions: check out, push, rebase… |
| yellow | changes that you can undo: abort a rebase, undo, remove a stack                 |
| red    | changes that can lose work: delete a branch                                     |

Each key that runs an action opens a box first. The box tells what will happen.
Then a key press meant for another terminal window does not change the
repository.

Press the key that the box shows. In a blue box, `enter` confirms. In a yellow
or red box, press `y`: there `enter` never confirms. All other keys cancel. For
0.4 seconds after the box opens, all keys cancel it: fast typing does not
confirm a box that you did not read. The list of the cleanup is different: see
[Update and clean up](#update-and-clean-up). Messages that need no answer, for
example `pushed` or an error of a command, show in the status line only.

The status line shows a running action with an animation until it ends. Then the
result stays for 5 seconds and goes away. The `statusSeconds` setting changes
the time, and `0` keeps each message until the next one:

```bash
dev git-tui config init
```

## Mouse

| Action                | Result                          |
| --------------------- | ------------------------------- |
| click a branch        | select it                       |
| double-click a branch | check it out                    |
| right-click a branch  | open a menu of its actions      |
| drag over text        | copy it to the clipboard        |
| scroll on the list    | move the selection              |
| click a key cap       | run its action, as the key does |
| click the PR title    | open the PR in the browser      |
| click a CI check      | open the page of the check      |

A drag over any text copies it. A double-click copies a word, and a triple click
copies a line. On a local Mac the TUI uses `pbcopy`. Elsewhere it uses OSC 52,
which the terminal must allow (iTerm2: "Applications in terminal may access
clipboard"; tmux: `set-clipboard on`).

## Themes

Press `t`, or click the theme name at the top right, to open the theme picker.
Move through the list with `↑ ↓` or the mouse: the TUI shows each theme as a
preview. Press `enter` or click a theme to use it. Press `esc` to keep the old
theme.

The themes:

| Theme                  | Colors                                             |
| ---------------------- | -------------------------------------------------- |
| `terminal`             | the 16 colors of your terminal theme (the default) |
| `dracula`              | Dracula                                            |
| `tokyo-night`          | Tokyo Night                                        |
| `catppuccin-mocha`     | Catppuccin Mocha                                   |
| `gruvbox`              | Gruvbox dark                                       |
| `nord`                 | Nord                                               |
| `catppuccin-latte`     | Catppuccin Latte, a light theme                    |
| `catppuccin-frappe`    | Catppuccin Frappé                                  |
| `catppuccin-macchiato` | Catppuccin Macchiato                               |
| `cobalt`               | Cobalt2                                            |
| `light-modern`         | VS Code Light Modern, a light theme                |
| `material-dark`        | Material Darker                                    |
| `monokai`              | Monokai                                            |
| `one-dark`             | One Dark                                           |
| `solarized-dark`       | Solarized Dark                                     |
| `solarized-light`      | Solarized Light, a light theme                     |

The `terminal` theme does not use fixed RGB colors. Thus it follows your
terminal theme, light or dark. The other themes set their own background.

A theme other than `terminal` also sets the background color of the terminal
(the `OSC 11` escape sequence). Then the space around the cells has the same
color: the padding of the terminal, and the strip on the right and the bottom
when the window is not a whole number of cells. The TUI restores the color when
it stops. A terminal that does not know `OSC 11` shows that space in its own
color.

Warp does not support `OSC 11` to set the color (it makes the text black), so
the TUI does not send it there. In Warp, the strip on the right and the bottom
has the color of the Warp theme. To make it match, use a Warp theme with the
same background, or the `terminal` theme in the TUI.

The TUI saves the theme in the configuration of your home directory, as
`config init` does. Thus it applies in all repositories. You can also set it
without the TUI:

```bash
dev git-tui config init
```

To use another theme in one repository, run
`dev git-tui config override set theme` in it. In that repository, the picker
still changes the theme until you quit, but the override comes back at the next
start.

### What each key does

- `n` runs `git switch -c <name> <default>`. Changes that are not committed come
  with you.
- `s` on a stack branch checks out the top branch, then runs
  `gh stack add <name>`. `s` on a normal branch makes a stack:
  `gh stack init --base <default> <branch> <name>`. The branch is the first
  branch of the stack, and the new branch comes after it.
- `p` on a stack branch asks what to push. `enter` runs `gh stack push`: it
  pushes all the branches of the stack. `h` pushes only the branches from the
  bottom up to the selected branch, with
  `git push --force-with-lease --force-if-includes --atomic origin <branches>`.
  The branches above stay local. `h` shows only when there are branches above.
  `p` on a normal branch runs
  `git push --force-with-lease --force-if-includes -u origin <branch>`. No PR is
  opened. See [Rejected pushes](#rejected-pushes).
- `P` on a stack branch runs `gh stack submit --auto`. It pushes all the
  branches of the stack and opens the missing PRs as drafts. On a normal branch,
  see [New PRs](#new-prs).
- `C` commits the changes of the current branch. See [Commits](#commits).
- `r` on a stack branch runs `gh stack rebase`. `r` on a normal branch runs
  `git rebase <default>`. Nothing is pushed: check the result, then press `p`.
- `S` on a stack branch runs `gh stack sync --prune`. It fetches, rebases,
  pushes, and deletes the local branches of merged PRs. `S` on the default
  branch fetches it and fast-forwards it. It never forces: when the default
  branch has local commits, it stops.
- `d` on a stack branch removes a finished stack: a stack of which all the
  branches are merged or deleted. It runs `gh stack unstack --local`, so the
  stack stays on GitHub. When no branch of the stack exists, `gh stack` cannot
  check out the stack, so the TUI makes the first branch again at the trunk for
  a moment, and deletes it after.
- `d` on a normal branch asks first. Press `y` to delete the local branch, or
  `a` to also delete `origin/<branch>`. When git says that the branch is not
  merged (also after a squash merge), it asks again before `git branch -D`.

`gh stack` commands act on the stack of the current branch. Thus the TUI checks
out the selected branch before it runs them.

## Rejected pushes

When someone else pushed to a branch, `p` (for a normal branch, or with `h` for
a stack) and `P` on a normal branch do not remove their commits. Git rejects the
push, also after a fetch. The status line tells what to do:

| Message                           | What to do                                      |
| --------------------------------- | ----------------------------------------------- |
| `origin/<branch> has new commits` | run `git pull --rebase` on the branch, then `p` |
| `origin/<branch> changed`         | run `git fetch --prune`, then `p`               |

With `h`, when git rejects one branch, it pushes no branch.

`p` on a whole stack, `P` on a stack, and `S` use the push of `gh stack`. The
checks above do not apply to them.

## Update and clean up

Press `S` on the default branch. The TUI:

1. Fetches origin with `--prune`, and fast-forwards the default branch. When it
   has local commits, it stops. When another worktree has the default branch
   checked out, the fast-forward occurs in that worktree.
2. Reads the PRs of the stack branches from GitHub, and looks for local branches
   whose work is in the default branch: merged, or squash-merged (the check of
   `git delete-squashed-branches` from git-extras, without git-extras).
3. Shows a list of what it can clean up. Nothing is synced or deleted yet.

All the items are checked, except the worktrees to remove. Press `space` to
check or uncheck one, `a` for all or none, `y` to run the checked items, and
`esc` to cancel. The list has:

- **Stacks with merged branches:** `gh stack sync --prune`. It deletes the
  merged branches, rebases the others, and pushes them. A stack is one item:
  `gh stack` syncs all of it. When all its branches are merged, the stack is
  also removed from this repository (`gh stack unstack --local`). It stays on
  GitHub.
- **Finished stacks:** stacks of which all the branches are merged and no longer
  local. They are removed.
- **Merged branches:** normal branches, deleted. When a linked worktree has the
  branch checked out, the item also removes that worktree
  (`git worktree remove`). This item is not checked: the removal deletes the
  folder of the worktree, also its ignored files (for example `.env`). Git does
  not remove a worktree that has changes or files that are not tracked. Then the
  branch stays.
- **Deleted worktrees:** worktrees whose folder you deleted.
  `git worktree prune` removes their data, and their branches are free again.

After the syncs, the TUI checks out your branch again, or the default branch
when a sync deleted yours. When a stack fails, the others continue, and the
status line tells which one failed. A rebase that stays in progress stops all:
fix it first. `u` undoes the rebases of all the synced stacks.

The cleanup never deletes a stack branch, the current branch, or a branch that
the main worktree has checked out: `gh stack` must delete stack branches, or the
stack breaks. It deletes local branches only, not the branches on origin.

## Worktrees

Git does not let two worktrees check out the same branch. The TUI shows where
each branch is checked out, and stops before git refuses:

- In a linked worktree, the header shows its name after the repository name, for
  example `dev-commands  wt-feat`.
- A branch that another worktree has checked out has the `` dot. When the
  folder name of the worktree does not tell the branch, the name of the worktree
  follows the branch name, for example ` feat in wt-review`. The details pane
  shows the path of the worktree.
- `return` on such a branch does not check it out. The status line tells which
  worktree has it.
- `d` on such a branch also removes its worktree (`git worktree remove`): git
  does not delete a branch that a worktree has checked out. The question shows
  the path of the worktree. The removal deletes the folder, also its ignored
  files (for example `.env`). Git stops when the worktree has changes or files
  that are not tracked: then nothing is deleted. When the branch is not merged,
  the TUI asks before it removes the worktree. `d` does not remove the main
  worktree: check out another branch there.
- `r` and `S` on a stack stop before they start when another worktree has a
  branch of the stack: the rebase checks out each branch. `r` on a normal branch
  also stops. `u` stops for the same reason: it moves the branches.
- `p`, `P` and `S` on a stack stay on the current branch when it is in the
  stack. If not, they check out the selected branch, or another branch of the
  stack that no other worktree has.
- `f` pulls the new commits of a branch from origin, for example the commits
  that a review tool pushed. It fetches the branch, then fast-forwards it. When
  a worktree has the branch checked out, the fast-forward occurs in that
  worktree, so its files change with the branch. When the local branch and
  origin both have new commits, nothing changes: rebase in a terminal. The
  exception is a force-push of origin, for example when the PR author rebased:
  when all the local commits were on origin before (the reflog of the origin
  branch tells it), the branch shows `↻ force-pushed`, and `f` moves it to the
  new origin with `git reset --keep`. You lose no work of your own. `p` stops on
  such a branch: the push would remove the new commits of origin. The key shows
  as `f pull ⇣N` when origin has N new commits.
- `S` on the default branch updates it also when another worktree has it checked
  out: see [Update and clean up](#update-and-clean-up).

## New PRs

`p` only pushes the branch to origin. To create a PR, press `P` on a normal
branch that has no open PR. An AI CLI writes the title and the description of
the PR, and a box shows them. Nothing is pushed yet.

The AI reads the commits, the diff against the default branch, and the PR
template of the repository when there is one. It follows the
[project rules](#project-rules).

| Key     | Action                                                 |
| ------- | ------------------------------------------------------ |
| `enter` | push, and open the PR as a draft                       |
| `o`     | push, and open the PR ready for review                 |
| `e`     | edit the title and the description in `$EDITOR`        |
| `g`     | write the PR again                                     |
| `↑ ↓`   | scroll a long description (the mouse wheel also works) |
| `esc`   | cancel: nothing is pushed                              |

When the push or `gh pr create` fails, the box opens again with the error. The
text stays, so you can try again.

When the AI fails, the box tells why. Then `enter` and `o` open the PR with the
commit messages (`gh pr create --fill`). The keys do nothing for 0.4 seconds
after the text shows.

The `prAgent` setting picks the AI CLI: `claude` (the default), `codex`,
`opencode`, or `off`. With `off`, or when its command is not installed, `P` asks
to push and opens a draft PR with the commit messages. On a stack, `P` runs
`gh stack submit`: it pushes all the branches and opens the missing PRs as
drafts. To change the setting:

```bash
dev git-tui config init
```

## Commits

Press `C` when the current branch has changes. The footer shows `C` on the
current branch only. The AI CLI of the `prAgent` setting writes the commit
message, and a box shows it. Nothing is committed yet.

The commit takes all the changes, new files too: `enter` runs `git add --all`,
then `git commit`. The AI reads the changes from a temporary index, so your
index does not change until you press `enter`. To commit only some files, use
git in a terminal.

The AI reads the diff and the subjects of the last 10 commits. It follows the
[project rules](#project-rules). When the rules say nothing about commits, it
uses the style of the recent commits.

| Key     | Action                        |
| ------- | ----------------------------- |
| `enter` | commit with this message      |
| `e`     | edit the message in `$EDITOR` |
| `g`     | write the message again       |
| `esc`   | cancel: nothing is committed  |

On the default branch, `C` stops: press `n` to start a branch with the changes
first. Without AI (`prAgent` is `off`, or its command is not installed), `C`
opens `$EDITOR`. Git hooks run as usual.

## Project rules

The AI CLI runs in the repository, so it reads the instructions of the
repository itself (for example `CLAUDE.md` or `AGENTS.md`). The prompts tell it
that these rules win over the defaults of the TUI (for example Simplified
Technical English, or a "## Changes" list). The defaults apply only to what the
rules do not say.

Each AI CLI reads its own files. Claude Code (v2.1.277 or later) reads
`AGENTS.md` only when the repository has no `CLAUDE.md`. When a repository has
both, add the line `@AGENTS.md` to `CLAUDE.md` to import it.

## The editor

`e` opens the text in `$VISUAL`, else `$EDITOR`, else `vi`. The TUI stops while
the editor runs. Save and close the editor to come back: the box shows the new
text. The first line is the title (or the subject), and the rest is the body. An
empty file changes nothing. A GUI editor must wait until you close the file, for
example `EDITOR="code --wait"`.

## Filter

Press `/` and type to show only the branches whose name has all the words, in
any case. `↑ ↓` select a branch while you type. `enter` keeps the filter, and
the list title shows it. `esc` clears it.

## Conflicts

When a rebase or a sync stops on a conflict, a red banner shows the files with
conflicts. Only the rebase keys work until the rebase is done.

### Fix with Claude (optional)

Press `a`. The TUI runs [Claude Code](https://claude.com/claude-code) in the
background (`claude -p`), with your usual Claude login. The right pane shows
what Claude does, for example `reading src/a.ts`. Then:

1. Claude resolves the conflicts and stages the files with `git add`.
2. The TUI checks that no conflicts and no conflict markers are left.
3. The TUI continues the rebase. When the next commit also has a conflict,
   Claude does the next round.
4. When the rebase is done, the pane shows the summary of Claude for each round.
   Nothing is pushed: review the result, then press `p`.

Press `esc` to stop Claude. Claude can only read and edit files, search, and run
`git status`, `git diff`, `git log`, `git show` and `git add`. It does not
continue, abort or commit: the TUI does these steps.

Claude is optional. When the `claude` command is not installed, or the
`conflictAgent` setting is `off`, the `a` key does not show. To turn it off:

```bash
dev git-tui config init
```

### Fix by hand

Edit the files, `git add` them, then press `c` to continue. For a stack, this
runs `gh stack rebase --continue`, not `git rebase --continue`. Press `A` to
abort the rebase and restore the branches.

### Undo

Before each rebase and sync, the TUI saves the commit of each branch that the
operation can change. Press `u` to move the branches back, also after the rebase
is done (for example, when you do not like the fix of Claude). The undo point
stays until the next push. The undo changes local branches only: when the rebase
was pushed, push again after the undo.

## Data and cache

The TUI uses only `git` and `gh`. TanStack Query keeps a cache for each data
source:

| Data                         | Source                    | Reload                             |
| ---------------------------- | ------------------------- | ---------------------------------- |
| branches, stacks, rebase     | `git`, `.git/gh-stack`    | when `.git` changes, after actions |
| PRs and CI checks            | one `gh api graphql` call | each 15 s while CI runs, else 60 s |
| commits of the branch        | `git log`                 | when the branch moves              |
| files that are not committed | `git status`              | when `.git` changes, after actions |

`R` reloads all of them.

The PR data comes from one GraphQL call (`gh api graphql`) that asks for the PR
of each branch in the list by its name. Thus it does not read the PRs of other
people, and an old PR also shows. A branch with more than one PR shows the
newest one.

The TUI keeps the last PR data in `.git/git-tui-prs.json`. At the next start, it
shows this data at once, and the header shows its age, for example `PRs 2m ago`.
Then it reads the new data from GitHub in the background.

The TUI also writes `.git/git-tui-undo.json` for the undo point. Git does not
track the files in `.git`.

`gh stack view --json` shows only the stack of the current branch. To show all
the stacks, the TUI reads `.git/gh-stack`. It reads only the order of the
branches and the PR numbers. The format of this file is not documented. The TUI
reads schema version 1 only, and shows an error for a newer version.

## Limits

- The TUI does not merge PRs. Merge on GitHub, then press `S`.
- `gh stack` stacks are linear. To put a branch in the middle of a stack, use
  `gh stack modify` in a terminal.
- The TUI does not find the real parent of a normal branch. When you make `b`
  from `a` outside the TUI, the commits of `b` also include the commits of `a`.
  To make a branch after another branch, press `s` on it.
- `S` and `p` on a stack force-push, as `gh stack` does. When someone else
  pushed to your PR branch, get their commits first.
