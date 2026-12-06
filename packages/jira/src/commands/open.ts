import { Command } from 'commander'
import { confirm, isCancel, log, outro } from '@clack/prompts'
import { spinnerCallback } from '#common/commands'
import { exitWithCancel, exitWithError, introTitle } from '#common/style'
import { getCurrentBranch, parseIssueKey } from '#common/utils/issueBranch'
import { openUrl } from '#common/utils/openUrl'
import { exitIfInvalid } from '#src/config'
import { getIssue } from '#src/provider'
import { formatIssue } from '#src/utils/issues'

async function keyFromBranch() {
  const branch = await getCurrentBranch()
  if (!branch) {
    return exitWithError(
      'No current branch. Pass an issue key: jira open ABC-123',
    )
  }

  const key = parseIssueKey(branch)
  if (!key) {
    return exitWithError(
      `No issue key in branch "${branch}". Pass one: jira open ABC-123`,
    )
  }

  return key
}

export function createOpenCommand() {
  return new Command('open')
    .description('open the jira issue of the current branch')
    .argument('[key]', 'issue key to open instead of the branch one')
    .action(async (keyArg?: string) => {
      introTitle('Open issue')
      await exitIfInvalid()

      const key = keyArg?.toUpperCase() ?? (await keyFromBranch())

      const issue = await spinnerCallback(() => getIssue(key), {
        startMessage: `Fetching ${key}`,
        successMessage: `Searched for ${key}`,
      })

      if (!issue) {
        return exitWithError(`Issue ${key} not found.`)
      }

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
