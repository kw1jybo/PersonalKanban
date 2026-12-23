import { WorkItemStateSchema } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { assigneeNames } from './assignee-names';
import { useTRPC } from './trpc';

/**
 * The names already given to items, on the board and in the archive. Empty until they arrive: the box can be
 * typed in without suggestions for a moment, so nothing waits for this.
 */
export function useAssigneeNames(): string[] {
  const trpc = useTRPC();
  const board = useQuery(trpc.workItem.board.queryOptions());
  const archived = useQuery(trpc.workItem.archived.queryOptions());
  const onBoard =
    board.data === undefined
      ? []
      : WorkItemStateSchema.options.flatMap((state) => board.data[state]);
  return assigneeNames([...onBoard, ...(archived.data ?? [])]);
}
