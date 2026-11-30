import type { WorkItemState } from '@personalkanban/shared';

// A Record keyed by every state: adding a sixth state fails to compile until it has a label.
export const COLUMN_LABELS: Record<WorkItemState, string> = {
  backlog: 'Backlog',
  todo: 'To do',
  in_progress: 'In progress',
  blocked: 'Blocked',
  done: 'Done',
};
