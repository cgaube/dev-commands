import { LinearClient } from '@linear/sdk'
import type { Issue, User } from '@linear/sdk'
import { parseIssueKey } from '#common/utils/issueBranch'
import { getConfig } from '#src/config'
import type { IssueFilters, NormalizedIssue } from '#src/types'

type LinearFilters = NonNullable<
  Parameters<User['assignedIssues']>[0]
>['filter']

async function buildClient() {
  const apiKey = await getConfig('apiKey')
  return new LinearClient({ apiKey })
}

export async function getCurrentUser() {
  const client = await buildClient()
  return client.viewer
}

async function normalizeIssue(issue: Issue): Promise<NormalizedIssue> {
  const [state, team] = await Promise.all([issue.state, issue.team])
  return {
    key: issue.identifier,
    title: issue.title,
    state: state?.name,
    group: team?.name,
    url: issue.url,
  }
}

async function fetchIssue(client: LinearClient, key: string) {
  try {
    return await client.issue(key)
  } catch (error) {
    if (error instanceof Error && /entity not found/i.test(error.message)) {
      return undefined
    }
    throw error
  }
}

export async function getIssue(key: string) {
  const issue = await fetchIssue(await buildClient(), key)
  return issue && normalizeIssue(issue)
}

export async function findIssueByBranch(branch: string) {
  const client = await buildClient()
  let issue = await client.issueVcsBranchSearch(branch)

  const key = parseIssueKey(branch)
  if (!issue && key) {
    issue = await fetchIssue(client, key)
  }

  return issue && normalizeIssue(issue)
}

export async function getAssignedIssues(
  options: IssueFilters = {},
): Promise<NormalizedIssue[]> {
  const client = await buildClient()
  const viewer = await client.viewer

  const filter: LinearFilters = {}
  const conditions: LinearFilters[] = []

  if (options.state?.length) {
    conditions.push({ state: { name: { in: options.state } } })
  }

  if (options.team?.length) {
    conditions.push({
      or: [
        { team: { name: { in: options.team } } },
        {
          team: { key: { in: options.team.map((t) => t.toUpperCase()) } },
        },
      ],
    })
  }

  if (options.label?.length) {
    conditions.push({ labels: { name: { in: options.label } } })
  }

  if (conditions.length === 1) {
    Object.assign(filter, conditions[0])
  } else if (conditions.length > 1) {
    filter.and = conditions as Exclude<typeof filter.and, undefined>
  }

  const result = await viewer.assignedIssues({ filter })

  return Promise.all(result.nodes.map(normalizeIssue))
}
