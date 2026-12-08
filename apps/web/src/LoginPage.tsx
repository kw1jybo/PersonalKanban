import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { parseLoginForm } from './parse-login-form';
import { useTRPC } from './trpc';

export function LoginPage() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | undefined>(undefined);

  const login = useMutation(
    trpc.auth.login.mutationOptions({
      onSuccess: (user) => {
        // Anything cached about work items belongs to the session before this one.
        queryClient.removeQueries(trpc.workItem.pathFilter());
        queryClient.setQueryData(trpc.auth.me.queryKey(), user);
      },
    }),
  );

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseLoginForm({ username, password });
    if (!result.success) {
      setFormError(result.message);
      return;
    }
    setFormError(undefined);
    login.mutate(result.input);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: 320 }}
    >
      <label style={{ display: 'flex', flexDirection: 'column' }}>
        Username
        <input
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
          }}
          autoComplete="username"
        />
      </label>
      <label style={{ display: 'flex', flexDirection: 'column' }}>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
          autoComplete="current-password"
        />
      </label>
      <button type="submit" disabled={login.isPending}>
        Sign in
      </button>
      {formError && <p role="alert">{formError}</p>}
      {login.isError && <p role="alert">Error: {login.error.message}</p>}
      <p>
        No account yet? On the server, run <code>pnpm set-password</code>, or with Docker{' '}
        <code>docker compose exec app npm run set-password</code>.
      </p>
    </form>
  );
}
