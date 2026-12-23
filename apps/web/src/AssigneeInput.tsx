import { ASSIGNED_TO_MAX_LENGTH } from '@personalkanban/shared';
import { useId } from 'react';
import { useAssigneeNames } from './use-assignee-names';

interface AssigneeInputProps {
  /** A name, or `''` for no one. */
  value: string;
  onChange: (value: string) => void;
  label: string;
}

/** Who an item is for: a text box that offers the names already used, so spelling stays the same. */
export function AssigneeInput({ value, onChange, label }: AssigneeInputProps) {
  const listId = useId();
  const names = useAssigneeNames();

  return (
    <>
      <input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        list={listId}
        placeholder="Assigned to"
        aria-label={label}
        maxLength={ASSIGNED_TO_MAX_LENGTH + 20}
        style={{ minWidth: 0 }}
      />
      <datalist id={listId}>
        {names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  );
}
