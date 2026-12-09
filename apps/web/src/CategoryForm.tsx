import { CategoryColourSchema, type CreateCategoryInput } from '@personalkanban/shared';
import { useId, useState, type SubmitEvent } from 'react';
import { CategoryBadge } from './CategoryBadge';
import { CATEGORY_STYLES } from './category-styles';
import { parseCategoryForm, type CategoryFormValues } from './parse-category-form';

interface CategoryFormProps {
  initial: CategoryFormValues;
  submitLabel: string;
  /** Names the name box for screen readers. */
  nameLabel: string;
  isSaving: boolean;
  /** `reset` puts the form back to `initial`. */
  onSave: (input: CreateCategoryInput, reset: () => void) => void;
  onCancel?: () => void;
}

/** The name and colour of a category, for adding one and for changing one. */
export function CategoryForm({
  initial,
  submitLabel,
  nameLabel,
  isSaving,
  onSave,
  onCancel,
}: CategoryFormProps) {
  const [name, setName] = useState(initial.name);
  const [colour, setColour] = useState(initial.colour);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  // Radio buttons with one `name` are one choice, so each form on the page needs its own.
  const radioGroup = useId();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseCategoryForm({ name, colour });
    if (!result.success) {
      setFormError(result.message);
      return;
    }
    setFormError(undefined);
    onSave(result.input, () => {
      setName(initial.name);
      setColour(initial.colour);
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}
    >
      <input
        value={name}
        onChange={(e) => {
          setName(e.target.value);
        }}
        placeholder="Category name"
        aria-label={nameLabel}
      />
      <fieldset style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', border: 'none' }}>
        {CategoryColourSchema.options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={radioGroup}
              value={option}
              checked={colour === option}
              onChange={() => {
                setColour(option);
              }}
            />
            <CategoryBadge category={{ name: CATEGORY_STYLES[option].label, colour: option }} />
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={isSaving}>
        {submitLabel}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
      )}
      {formError && <p role="alert">{formError}</p>}
    </form>
  );
}
