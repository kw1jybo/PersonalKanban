import { notifyManager, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createQueryClient } from './query-client';
import { createApiClient, TRPCProvider } from './trpc';

// By default TanStack Query tells React about a cache change with `setTimeout(0)`, one task later. A dropped
// card would then show in its old column for a frame, between the drag library finishing its drop and the
// optimistic board arriving. A microtask runs before the browser paints.
notifyManager.setScheduler(queueMicrotask);

function Providers({ children }: { children: React.ReactNode }) {
  const [trpcClient] = useState(createApiClient);
  const [queryClient] = useState(() => createQueryClient(trpcClient));

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element');
}

createRoot(rootElement).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
