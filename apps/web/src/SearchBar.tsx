import { SEARCH_TEXT_MAX_LENGTH } from '@personalkanban/shared';
import { NO_SEARCH, type SearchValues } from './board-search';
import { CategorySelect } from './CategorySelect';

interface SearchBarProps {
  values: SearchValues;
  onChange: (values: SearchValues) => void;
}

export function SearchBar({ values, onChange }: SearchBarProps) {
  return (
    <div
      role="search"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.5rem',
        marginBottom: '1rem',
      }}
    >
      <input
        type="search"
        value={values.text}
        onChange={(e) => {
          onChange({ ...values, text: e.target.value });
        }}
        placeholder="Search titles, notes, people or PK-12"
        aria-label="Search"
        maxLength={SEARCH_TEXT_MAX_LENGTH}
        style={{ width: '16rem' }}
      />
      <CategorySelect
        value={values.categoryId}
        onChange={(categoryId) => {
          onChange({ ...values, categoryId });
        }}
        label="Filter by category"
        emptyOption="Any category"
      />
      <label>
        <input
          type="checkbox"
          checked={values.includeArchived}
          onChange={(e) => {
            onChange({ ...values, includeArchived: e.target.checked });
          }}
        />
        Include archive
      </label>
      <button
        type="button"
        onClick={() => {
          onChange({ ...NO_SEARCH, includeArchived: values.includeArchived });
        }}
        disabled={values.text === '' && values.categoryId === ''}
      >
        Clear
      </button>
    </div>
  );
}
