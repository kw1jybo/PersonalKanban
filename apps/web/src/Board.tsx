import { WorkItemStateSchema } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { COLUMN_LABELS } from './column-labels';
import { useTRPC } from './trpc';
import { WorkItemCard } from './WorkItemCard';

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
            {board.data[state].map((item, index) => (
              <li
                key={item.id}
                style={{ border: '1px solid #ccc', borderRadius: 4, padding: '0.5rem' }}
              >
                <WorkItemCard item={item} index={index} columnSize={board.data[state].length} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
