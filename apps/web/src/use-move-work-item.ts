import { applyMove } from '@personalkanban/core';
import { MoveWorkItemInputSchema } from '@personalkanban/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTRPC } from './trpc';
import { useRefreshWorkItems } from './use-refresh-work-items';

/**
 * The `workItem.move` mutation, with an optimistic update: the board on screen changes the moment a move
 * starts, using the same `applyMove` the server uses, and goes back to what it was if the server refuses.
 *
 * The mutation stays pending until the refreshed board has arrived, so `isPending` also means "the board on
 * screen is not final yet".
 */
export function useMoveWorkItem() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const refreshWorkItems = useRefreshWorkItems();
  const boardKey = trpc.workItem.board.queryKey();

  return useMutation(
    trpc.workItem.move.mutationOptions({
      onMutate: async (variables) => {
        // tRPC types the variables as the schema's input (a plain `string` id). `applyMove` wants the parsed
        // type, with the branded id.
        const move = MoveWorkItemInputSchema.parse(variables);
        // A fetch that is already on its way would overwrite the optimistic board when it lands.
        await queryClient.cancelQueries({ queryKey: boardKey });
        const previous = queryClient.getQueryData(boardKey);
        queryClient.setQueryData(boardKey, (board) =>
          board === undefined ? board : applyMove(board, move),
        );
        // Handed to `onError` as `context`.
        return { previous };
      },
      onError: (_error, _move, context) => {
        if (context?.previous !== undefined) {
          queryClient.setQueryData(boardKey, context.previous);
        }
      },
      // Success or failure, the server has the last word.
      onSettled: refreshWorkItems,
    }),
  );
}
