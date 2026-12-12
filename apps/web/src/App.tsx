import { useQuery } from '@tanstack/react-query';
import { LoginPage } from './LoginPage';
import { SignedInApp } from './SignedInApp';
import { useTRPC } from './trpc';

export function App() {
  return (
    <main
      style={{ fontFamily: 'system-ui', maxWidth: 1200, margin: '2rem auto', padding: '0 1rem' }}
    >
      <h1 style={{ textAlign: 'center' }}>Personal Kanban</h1>
      <SignInGate />
    </main>
  );
}

/** Shows the sign-in page or the board, depending on what the API says about this browser. */
function SignInGate() {
  const trpc = useTRPC();
  const me = useQuery(trpc.auth.me.queryOptions());

  // Checked first, so a failed re-check does not take an open board off the screen.
  if (me.data === undefined) {
    return me.isError ? <p role="alert">Error: {me.error.message}</p> : <p>Loading…</p>;
  }
  return me.data === null ? <LoginPage /> : <SignedInApp user={me.data} />;
}
