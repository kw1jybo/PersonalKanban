import type { WorkItemSize } from '@personalkanban/shared';
import { SIZE_ABBREVIATIONS, SIZE_LABELS } from './size-labels';

/** A size as a small tag, such as `XL`. Its full name is in the tooltip. */
export function SizeBadge({ size }: { size: WorkItemSize }) {
  return (
    <abbr
      title={`${SIZE_LABELS[size]} size`}
      style={{
        textDecoration: 'none',
        border: '1px solid #999',
        borderRadius: 4,
        padding: '0 0.375rem',
        fontSize: '0.75rem',
        color: '#333',
      }}
    >
      {SIZE_ABBREVIATIONS[size]}
    </abbr>
  );
}
