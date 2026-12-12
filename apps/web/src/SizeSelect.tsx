import { WorkItemSizeSchema } from '@personalkanban/shared';
import { SIZE_LABELS } from './size-labels';

interface SizeSelectProps {
  /** A size, or `''` for none. */
  value: string;
  onChange: (value: string) => void;
  label: string;
}

export function SizeSelect({ value, onChange, label }: SizeSelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      aria-label={label}
      style={{ minWidth: 0 }}
    >
      <option value="">No size</option>
      {WorkItemSizeSchema.options.map((option) => (
        <option key={option} value={option}>
          {SIZE_LABELS[option]}
        </option>
      ))}
    </select>
  );
}
