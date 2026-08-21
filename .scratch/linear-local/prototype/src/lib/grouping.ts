import type { Issue, WorkflowState } from '../data/seed'
import { workflowStates } from '../data/seed'
import { compareIssues } from './domain'

export type Group = { state: WorkflowState; issues: Issue[] }

/** 依 workflow state 分組（type 的固定順序），組內套用票 06 的優先級排序規則 */
export const groupIssues = (issues: Issue[]): Group[] =>
  [...workflowStates]
    .sort((a, b) => a.position - b.position)
    .map((state) => ({
      state,
      issues: issues
        .filter((i) => i.stateId === state.id)
        .sort(compareIssues),
    }))
    .filter((g) => g.issues.length > 0)

export const flatten = (groups: Group[]): Issue[] =>
  groups.flatMap((g) => g.issues)
