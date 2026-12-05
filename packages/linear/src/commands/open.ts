import { Command } from 'commander'
import { confirm, isCancel, log, outro } from '@clack/prompts'
import { spinnerCallback } from '#common/commands'
import { exitWithCancel, exitWithError, introTitle } from '#common/style'
import { getCurrentBranch } from '#common/utils/issueBranch'
import { openUrl } from '#common/utils/openUrl'
import { exitIfInvalid } from '#src/config'
import { findIssueByBranch, getIssue } from '#src/provider'
import { formatIssue } from '#src/utils/issues'

async function findIssue(key?: string) {
  if (key) {
    const issue = await spinnerCallback(() => getIssue(key), {
      startMessage: `Fetching ${key}`,
      successMessage: `Searched for ${key}`,
    })
    return issue ?? exitWithError(`Issue ${key} not found.`)
  }

  const branch = await getCurrentBranch()
  if (!branch) {
    return exitWithError(
      'No current branch. Pass an issue key: linear open ABC-123',
    )
  }

  const issue = await spinnerCallback(() => findIssueByBranch(branch), {
    startMessage: `Searching issue for ${branch}`,
    successMessage: `Searched issue for ${branch}`,
  })
  return (
    issue ??
    exitWithError(
      `No issue found for branch "${branch}". Pass a key: linear open ABC-123`,
    )
  )
}

export function createOpenCommand() {
  return new Command('open')
    .description('open the linear issue of the current branch')
    .argument('[key]', 'issue key to open instead of the branch one')
    .action(async (keyArg?: string) => {
      introTitle('Open issue')
      await exitIfInvalid()

      const issue = await findIssue(keyArg?.toUpperCase())

      log.message(formatIssue(issue))

      const shouldOpen = await confirm({ message: 'Open in the browser?' })
      if (isCancel(shouldOpen)) {
        exitWithCancel()
      }
      if (shouldOpen) {
        await openUrl(issue.url)
      }

      outro()
    })
}
