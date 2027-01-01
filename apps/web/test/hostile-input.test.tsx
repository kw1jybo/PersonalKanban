import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { WorkItemSchema } from '@personalkanban/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArchivedItemRow } from '../src/ArchivedItemRow';
import { createApiClient, TRPCProvider } from '../src/trpc';
import { WorkItemCard } from '../src/WorkItemCard';

// What a person typed must reach the page as text, never as markup. Each of these would become an element or
// a new attribute if it did not.
const HOSTILE_MARKUP = [
  { name: 'a script tag', text: '<script>alert(1)</script>' },
  { name: 'an event handler', text: '<img src=x onerror=alert(1)>' },
  { name: 'a quote that would end an attribute', text: '"><svg onload=alert(1)>' },
];

/** The page as HTML, with the category list already loaded. Nothing is fetched while rendering this way. */
function render(children: ReactNode, categoryName: string): string {
  const client = createApiClient();
  const queryClient = new QueryClient();
  const trpc = createTRPCOptionsProxy({ client, queryClient });
  queryClient.setQueryData(trpc.category.list.queryKey(), [
    // The schema brands ids, so the row is parsed the way one from the server is.
    { id: 'category-1' as never, name: categoryName, colour: 'red' },
  ]);

  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={client} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>,
  );
}

function itemWith(text: string) {
  return WorkItemSchema.parse({
    id: 'item-1',
    boardNumber: 1,
    title: text,
    notes: text,
    state: 'todo',
    categoryId: 'category-1',
    size: null,
    assignedTo: text,
    position: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  });
}

function expectShownAsText(html: string) {
  expect(html).not.toMatch(/<(script|img|svg)/);
  expect(html).toContain('&lt;');
}

describe('hostile input on the page', () => {
  it.each(HOSTILE_MARKUP)('shows $name as text on a card', ({ text }) => {
    const html = render(
      <DragDropContext onDragEnd={() => undefined}>
        <Droppable droppableId="todo">
          {(provided) => (
            <ul ref={provided.innerRef} {...provided.droppableProps}>
              <WorkItemCard
                item={itemWith(text)}
                index={0}
                columnSize={1}
                canReorder
                onMove={() => undefined}
                isMoving={false}
              />
              {provided.placeholder}
            </ul>
          )}
        </Droppable>
      </DragDropContext>,
      text.slice(0, 30),
    );

    expectShownAsText(html);
  });

  it.each(HOSTILE_MARKUP)('shows $name as text on an archived row', ({ text }) => {
    const html = render(<ArchivedItemRow item={itemWith(text)} />, 'Home');

    expectShownAsText(html);
  });
});
