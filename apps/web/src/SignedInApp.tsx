import type { PublicUser } from '@personalkanban/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AddItemForm } from './AddItemForm';
import { ArchivePage } from './ArchivePage';
import { Board } from './Board';
import { CategoriesPage } from './CategoriesPage';
import { useTRPC } from './trpc';

type Tab = 'board' | 'archive' | 'categories';

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'board', label: 'Board' },
  { id: 'archive', label: 'Archive' },
  { id: 'categories', label: 'Categories' },
];

export function SignedInApp({ user }: { user: PublicUser }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('board');

  const logout = useMutation(
    trpc.auth.logout.mutationOptions({
      onSuccess: () => {
        queryClient.setQueryData(trpc.auth.me.queryKey(), null);
      },
    }),
  );

  return (
    <>
      <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
            }}
            aria-pressed={tab === id}
            style={{ fontWeight: tab === id ? 'bold' : 'normal' }}
          >
            {label}
          </button>
        ))}
        <span style={{ marginLeft: 'auto' }}>Signed in as {user.username}</span>
        <button
          type="button"
          onClick={() => {
            logout.mutate();
          }}
          disabled={logout.isPending}
        >
          Sign out
        </button>
      </nav>
      {logout.isError && <p role="alert">Error: {logout.error.message}</p>}
      {tab === 'board' && (
        <>
          <AddItemForm />
          <Board />
        </>
      )}
      {tab === 'archive' && <ArchivePage />}
      {tab === 'categories' && <CategoriesPage />}
    </>
  );
}
