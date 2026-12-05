import { useQuery } from '@tanstack/react-query';
import { ArchivedItemRow } from './ArchivedItemRow';
import { useTRPC } from './trpc';

export function ArchivePage() {
  const trpc = useTRPC();
  const archived = useQuery(trpc.workItem.archived.queryOptions());

  if (archived.isPending) {
    return <p>Loading…</p>;
  }
  if (archived.isError) {
    return <p role="alert">Error: {archived.error.message}</p>;
  }
  if (archived.data.length === 0) {
    return <p>Nothing archived</p>;
  }

  return (
    <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
      {archived.data.map((item) => (
        <li key={item.id} style={{ border: '1px solid #ccc', borderRadius: 4, padding: '0.5rem' }}>
          <ArchivedItemRow item={item} />
        </li>
      ))}
    </ul>
  );
}
