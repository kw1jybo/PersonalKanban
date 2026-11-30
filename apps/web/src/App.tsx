import { AddItemForm } from './AddItemForm';
import { Board } from './Board';

export function App() {
  return (
    <main
      style={{ fontFamily: 'system-ui', maxWidth: 1200, margin: '2rem auto', padding: '0 1rem' }}
    >
      <h1>PersonalKanban</h1>
      <AddItemForm />
      <Board />
    </main>
  );
}
