/** The category a `<select>` value stands for. Its "No category" option has the value `''`. */
export function categoryIdFrom(value: string): string | null {
  return value === '' ? null : value;
}
