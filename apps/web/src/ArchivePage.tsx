import { useQuery } from '@tanstack/react-query';
import { ArchivedItemList } from './ArchivedItemList';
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

  return <ArchivedItemList items={archived.data} />;
}
