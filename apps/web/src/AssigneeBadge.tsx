/** Who an item is assigned to, as a small tag. A long name is cut short, and the tooltip has all of it. */
export function AssigneeBadge({ name }: { name: string }) {
  return (
    <span
      title={`Assigned to ${name}`}
      style={{
        maxWidth: '10rem',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        background: '#eee',
        borderRadius: 4,
        padding: '0 0.375rem',
        fontSize: '0.75rem',
        color: '#333',
      }}
    >
      {name}
    </span>
  );
}
