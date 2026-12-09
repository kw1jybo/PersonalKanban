import { matchesSearch } from '@personalkanban/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { AddItemForm } from './AddItemForm';
import { ArchivedItemList } from './ArchivedItemList';
import { Board } from './Board';
import { NO_SEARCH, toItemFilter, type ItemFilter } from './board-search';
import { SearchBar } from './SearchBar';
import { useTRPC } from './trpc';

export function BoardPage() {
  const [search, setSearch] = useState(NO_SEARCH);
  const filter = toItemFilter(search);

  return (
    <>
      <AddItemForm />
      <SearchBar values={search} onChange={setSearch} />
      <Board filter={filter} />
      {filter !== undefined && search.includeArchived && <ArchivedMatches filter={filter} />}
    </>
  );
}

function ArchivedMatches({ filter }: { filter: ItemFilter }) {
  const trpc = useTRPC();
  const archived = useQuery(trpc.workItem.archived.queryOptions());

  if (archived.isPending) {
    return <p>Loading…</p>;
  }
  if (archived.isError) {
    return <p role="alert">Error: {archived.error.message}</p>;
  }
  const matches = archived.data.filter((item) => matchesSearch(item, filter));

  return (
    <section>
      <h2>In the archive</h2>
      {matches.length === 0 ? <p>No archived items match</p> : <ArchivedItemList items={matches} />}
    </section>
  );
}
