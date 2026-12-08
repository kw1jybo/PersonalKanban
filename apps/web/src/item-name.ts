import { formatItemNumber, type WorkItem } from '@personalkanban/shared';

/** How an item is named on screen, such as `PK-3`. */
export function itemName(item: WorkItem): string {
  return formatItemNumber(item.boardNumber);
}
