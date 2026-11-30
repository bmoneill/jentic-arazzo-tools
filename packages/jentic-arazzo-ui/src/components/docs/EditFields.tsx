import React, { useEffect, useState } from 'react';

const inputStyle: React.CSSProperties = {
  padding: '4px 8px',
  border: '1px solid var(--arazzo-border)',
  borderRadius: '4px',
  background: 'var(--arazzo-bg)',
  color: 'var(--arazzo-fg)',
  fontSize: '13px',
  fontFamily: 'inherit',
  minWidth: 0,
  boxSizing: 'border-box',
};

export const buttonStyle: React.CSSProperties = {
  padding: '3px 10px',
  border: '1px solid var(--arazzo-border)',
  borderRadius: '4px',
  background: 'var(--arazzo-bg-secondary)',
  color: 'var(--arazzo-fg)',
  fontSize: '12px',
  cursor: 'pointer',
};

/** Text input that commits on blur/Enter, so each keystroke doesn't re-derive the document. */
export const TextField: React.FC<{
  value: string | undefined;
  onCommit: (value: string) => void;
  placeholder?: string;
  label: string;
  multiline?: boolean;
  style?: React.CSSProperties;
}> = ({ value, onCommit, placeholder, label, multiline, style }) => {
  const [text, setText] = useState(value ?? '');
  useEffect(() => setText(value ?? ''), [value]);
  const commit = () => {
    if (text !== (value ?? '')) onCommit(text);
  };
  const common = {
    value: text,
    placeholder,
    'aria-label': label,
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
      setText(e.target.value),
    onBlur: commit,
    style: { ...inputStyle, ...style },
  };
  return multiline ? (
    <textarea {...common} rows={3} />
  ) : (
    <input
      {...common}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
    />
  );
};

export const SelectField: React.FC<{
  value: string | undefined;
  options: readonly string[];
  onChange: (value: string) => void;
  label: string;
  allowEmpty?: boolean;
}> = ({ value, options, onChange, label, allowEmpty }) => (
  <select
    aria-label={label}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value)}
    style={inputStyle}
  >
    {(allowEmpty || !value) && <option value="">—</option>}
    {value && !options.includes(value) && <option value={value}>{value}</option>}
    {options.map((o) => (
      <option key={o} value={o}>
        {o}
      </option>
    ))}
  </select>
);

export const Row: React.FC<{ children: React.ReactNode; onRemove?: () => void; label: string }> = ({
  children,
  onRemove,
  label,
}) => (
  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
    {children}
    {onRemove && (
      <button style={buttonStyle} onClick={onRemove} aria-label={`Remove ${label}`}>
        ✕
      </button>
    )}
  </div>
);

export const Section: React.FC<{
  title: string;
  onAdd?: () => void;
  addLabel?: string;
  children?: React.ReactNode;
}> = ({ title, onAdd, addLabel = 'Add', children }) => (
  <fieldset
    style={{
      border: '1px solid var(--arazzo-border)',
      borderRadius: '6px',
      margin: '8px 0',
      padding: '6px 10px',
    }}
  >
    <legend style={{ fontSize: '12px', fontWeight: 600, padding: '0 4px' }}>{title}</legend>
    {children}
    {onAdd && (
      <button style={buttonStyle} onClick={onAdd}>
        + {addLabel}
      </button>
    )}
  </fieldset>
);
