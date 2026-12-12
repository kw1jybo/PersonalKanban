/** The size a `<select>` value stands for. Its "No size" option has the value `''`. */
export function sizeFrom(value: string): string | null {
  return value === '' ? null : value;
}
