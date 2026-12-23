/** Who an item is assigned to, from a text box. An empty or blank box means no one. */
export function assignedToFrom(value: string): string | null {
  return value.trim() === '' ? null : value;
}
