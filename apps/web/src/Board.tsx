import { WorkItemStateSchema, type WorkItemState } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from './trpc';

// A Record keyed by every state: adding a sixth state fails to compile until it has a label.
const COLUMN_LABELS: Record<WorkItemState, string> = {
  backlog: 'Backlog',
  todo: 'To do',
  in_progress: 'In progress',
  blocked: 'Blocked',
  done: 'Done',
};

export function Board() {
  const trpc = useTRPC();
  const board = useQuery(trpc.workItem.board.queryOptions());

  if (board.isPending) {
    return <p>Loading…</p>;
  }
  if (board.isError) {
    return <p role="alert">Error: {board.error.message}</p>;
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem' }}>
      {WorkItemStateSchema.options.map((state) => (
        <section key={state}>
          <h2>{COLUMN_LABELS[state]}</h2>
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
            {board.data[state].map((item) => (
              <li
                key={item.id}
                style={{ border: '1px solid #ccc', borderRadius: 4, padding: '0.5rem' }}
              >
                <small>PK-{String(item.boardNumber)}</small>
                <div>{item.title}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
