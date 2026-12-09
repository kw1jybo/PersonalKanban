import { useCategories } from './use-categories';

interface CategorySelectProps {
  /** A category id, or `''` for none. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  /** What the `''` option says. */
  emptyOption?: string;
}

export function CategorySelect({
  value,
  onChange,
  label,
  emptyOption = 'No category',
}: CategorySelectProps) {
  const categories = useCategories();

  return (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      aria-label={label}
      style={{ minWidth: 0 }}
    >
      <option value="">{emptyOption}</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  );
}
