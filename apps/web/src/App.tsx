import { useState } from 'react';
import { AddItemForm } from './AddItemForm';
import { ArchivePage } from './ArchivePage';
import { Board } from './Board';

type Tab = 'board' | 'archive';

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'board', label: 'Board' },
  { id: 'archive', label: 'Archive' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('board');

  return (
    <main
      style={{ fontFamily: 'system-ui', maxWidth: 1200, margin: '2rem auto', padding: '0 1rem' }}
    >
      <h1>PersonalKanban</h1>
      <nav style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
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
      </nav>
      {tab === 'board' ? (
        <>
          <AddItemForm />
          <Board />
        </>
      ) : (
        <ArchivePage />
      )}
    </main>
  );
}
