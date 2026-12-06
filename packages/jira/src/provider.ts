import { createCloudClient, NotFoundError } from 'jira.js'
import { getConfig } from '#src/config'
import type { IssueFilters, NormalizedIssue } from '#src/types'

function escapeJql(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function jqlList(values: string[]): string {
  return values.map((v) => `"${escapeJql(v)}"`).join(', ')
}

function buildJql(filters: IssueFilters): string {
  const clauses = ['assignee = currentUser()']

  if (filters.state?.length) {
    clauses.push(`status in (${jqlList(filters.state)})`)
  }

  if (filters.project?.length) {
    const names = jqlList(filters.project)
    const keys = jqlList(filters.project.map((p) => p.toUpperCase()))
    clauses.push(`(project in (${names}) OR project in (${keys}))`)
  }

  if (filters.label?.length) {
    clauses.push(`labels in (${jqlList(filters.label)})`)
  }

  return clauses.join(' AND ')
}

async function buildClient() {
  const [host, email, apiToken] = await Promise.all([
    getConfig('host'),
    getConfig('email'),
    getConfig('apiToken'),
  ])

  const cleanHost = host.replace(/^https?:\/\//, '').replace(/\/$/, '')

  const client = createCloudClient({
    host: `https://${cleanHost}`,
    auth: { type: 'basic', email, apiToken },
    // Jira responses can differ from the schema (locale, project type). The
    // default prints a warning to stderr, which would break the CLI output.
    onSchemaMismatch: 'silent',
  })

  return { client, host: cleanHost }
}

export async function getAssignedIssues(
  filters: IssueFilters = {},
): Promise<NormalizedIssue[]> {
  const { client, host } = await buildClient()

  const jql = buildJql(filters)

  const result = await client.issueSearch.searchIssues({
    jql,
    fields: ['summary', 'status', 'project', 'labels'],
  })

  const issues = result.issues ?? []

  return issues.map((issue: any) => ({
    key: issue.key,
    title: issue.fields?.summary ?? '',
    state: issue.fields?.status?.name,
    group: issue.fields?.project?.name,
    url: `https://${host}/browse/${issue.key}`,
  }))
}

export async function getIssue(
  key: string,
): Promise<NormalizedIssue | undefined> {
  const { client, host } = await buildClient()

  try {
    const issue: any = await client.issues.getIssue({
      issueIdOrKey: key,
      fields: ['summary', 'status', 'project'],
    })

    return {
      key: issue.key,
      title: issue.fields?.summary ?? '',
      state: issue.fields?.status?.name,
      group: issue.fields?.project?.name,
      url: `https://${host}/browse/${issue.key}`,
    }
  } catch (error) {
    if (error instanceof NotFoundError) return undefined
    throw error
  }
}

export async function getCurrentUser() {
  const { client, host } = await buildClient()
  const user = await client.myself.getCurrentUser()
  return { user, host }
}
