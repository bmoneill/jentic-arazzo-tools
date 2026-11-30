import React, { useEffect, useState } from 'react';
import { useArazzoViewer } from '../../context/ArazzoViewerContext';
import type { DiagnosticPath } from '../../utils/validation';
import { encodeDocPath } from '../../utils/documentation/docPath';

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

const issueColors = {
  error: 'var(--arazzo-danger)',
  warning: 'var(--arazzo-warning, #b7791f)',
  info: 'var(--arazzo-muted-fg)',
  hint: 'var(--arazzo-muted-fg)',
} as const;

/** Validation notes for the document element at `path`, shown below its field. */
export const FieldIssues: React.FC<{ path?: DiagnosticPath }> = ({ path }) => {
  const { edit } = useArazzoViewer();
  if (!path || !edit) return null;
  const key = encodeDocPath(path);
  const issues = edit.diagnostics.filter((d) => d.path && encodeDocPath(d.path) === key);
  if (issues.length === 0) return null;
  return (
    <div role="alert" data-testid="field-issues" style={{ fontSize: '11px', lineHeight: 1.4 }}>
      {issues.map((d, i) => (
        <div key={i} style={{ color: issueColors[d.severity] }}>
          {d.severity === 'error' ? '✕' : '⚠'} {d.message}
        </div>
      ))}
    </div>
  );
};

/** Text input; changes reach the draft as typed (or on blur when `commitOnChange` is false). */
export const TextField: React.FC<{
  value: string | undefined;
  onCommit: (value: string) => void;
  placeholder?: string;
  label: string;
  multiline?: boolean;
  style?: React.CSSProperties;
  /** document path of the edited value, to show its validation notes below the field */
  path?: DiagnosticPath;
  /** false where a change re-keys the row (e.g. renaming a map key), so typing keeps focus */
  commitOnChange?: boolean;
}> = ({ value, onCommit, placeholder, label, multiline, style, path, commitOnChange = true }) => {
  const [text, setText] = useState(value ?? '');
  useEffect(() => setText(value ?? ''), [value]);
  const commit = (next: string) => {
    if (next !== (value ?? '')) onCommit(next);
  };
  const common = {
    value: text,
    placeholder,
    'aria-label': label,
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => {
      setText(e.target.value);
      if (commitOnChange) commit(e.target.value);
    },
    onBlur: () => commit(text),
    style: { ...inputStyle, width: '100%' },
  };
  const { flex, width, ...inputOverrides } = style ?? {};
  common.style = { ...common.style, ...inputOverrides };
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        flex,
        width: width ?? (flex ? undefined : 'auto'),
      }}
    >
      {multiline ? (
        <textarea {...common} rows={3} />
      ) : (
        <input
          {...common}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(text);
          }}
        />
      )}
      <FieldIssues path={path} />
    </div>
  );
};

export const SelectField: React.FC<{
  value: string | undefined;
  options: readonly string[];
  onChange: (value: string) => void;
  label: string;
  allowEmpty?: boolean;
  path?: DiagnosticPath;
}> = ({ value, options, onChange, label, allowEmpty, path }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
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
    <FieldIssues path={path} />
  </div>
);

export const Row: React.FC<{ children: React.ReactNode; onRemove?: () => void; label: string }> = ({
  children,
  onRemove,
  label,
}) => (
  <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start', marginBottom: '4px' }}>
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
