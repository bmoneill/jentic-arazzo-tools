/**
 * Serialization of an edited Arazzo document for export.
 */

import { stringify as stringifyYaml } from 'yaml';

/** @public */
export type ExportFormat = 'yaml' | 'json';

// keys the viewer adds to the in-memory document; they are not part of the Arazzo specification
const INTERNAL_KEYS = new Set(['_internalId', '_operation']);

/** Recursively removes viewer-internal keys (`_internalId`, `_operation`). */
export function stripInternalKeys<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripInternalKeys) as unknown as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !INTERNAL_KEYS.has(key))
        .map(([key, v]) => [key, stripInternalKeys(v)]),
    ) as T;
  }
  return value;
}

/** Serializes a document as YAML or JSON text, without viewer-internal keys. */
export function serializeDocument(doc: unknown, format: ExportFormat = 'yaml'): string {
  const clean = stripInternalKeys(doc);
  return format === 'json'
    ? `${JSON.stringify(clean, null, 2)}\n`
    : stringifyYaml(clean, { lineWidth: 0 });
}

/** Triggers a browser download of the serialized document. */
export function downloadDocument(
  doc: unknown,
  format: ExportFormat = 'yaml',
  fileName = `workflow.arazzo.${format === 'json' ? 'json' : 'yaml'}`,
): void {
  const text = serializeDocument(doc, format);
  const blob = new Blob([text], {
    type: format === 'json' ? 'application/json' : 'application/yaml',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
