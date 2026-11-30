import { findStepOperation } from '@jentic/arazzo-parser';
import { LineCounter, parseDocument as parseYamlDocument } from 'yaml';

import type { DocumentDiagnostic } from './validation';

type ParseResult = Parameters<typeof findStepOperation>[0];

interface SourceDescriptionLike {
  meta: { get(key: string): unknown };
}

/**
 * Whether any source description's OpenAPI document was loaded. Without one an operation can't be
 * looked up, so a missing operation says nothing and isn't reported.
 */
function hasLoadedOpenApiSource(parseResult: ParseResult): boolean {
  const sources = (parseResult.api as unknown as { sourceDescriptions?: unknown })
    ?.sourceDescriptions as
    { forEach?: (fn: (item: SourceDescriptionLike) => void) => void } | undefined;
  let loaded = false;
  sources?.forEach?.((source) => {
    const api = (source.meta?.get('parseResult') as { api?: unknown } | undefined)?.api;
    if (api) loaded = true;
  });
  return loaded;
}

/**
 * Reports steps of an edited document whose `operationId` or `operationPath` isn't found in the
 * OpenAPI source descriptions loaded with the document. `content` is the YAML the document was
 * serialized to, which gives each note its line and column.
 */
export function checkStepOperations(
  draft: unknown,
  parseResult: ParseResult | null,
  content: string,
): DocumentDiagnostic[] {
  if (!parseResult || !hasLoadedOpenApiSource(parseResult)) return [];
  const workflows = (draft as { workflows?: unknown } | null)?.workflows;
  if (!Array.isArray(workflows)) return [];

  const lineCounter = new LineCounter();
  const yamlDocument = parseYamlDocument(content, { lineCounter });
  const diagnostics: DocumentDiagnostic[] = [];

  workflows.forEach((workflow, wi) => {
    const steps = (workflow as { steps?: unknown } | null)?.steps;
    if (!Array.isArray(steps)) return;
    steps.forEach((step, si) => {
      if (!step || typeof step !== 'object') return;
      const { operationId, operationPath } = step as Record<string, unknown>;
      const key = typeof operationId === 'string' && operationId ? 'operationId' : 'operationPath';
      const value = key === 'operationId' ? operationId : operationPath;
      if (typeof value !== 'string' || !value) return;
      let found = false;
      try {
        found = findStepOperation(parseResult, { [key]: value }) !== undefined;
      } catch {
        found = false;
      }
      if (found) return;

      const path = ['workflows', wi, 'steps', si, key];
      const node = yamlDocument.getIn(path, true) as
        { range?: [number, number, number] } | undefined;
      const { line, col } = lineCounter.linePos(node?.range?.[0] ?? 0);
      diagnostics.push({
        severity: 'error',
        message: `${key === 'operationId' ? 'Operation' : 'Operation path'} "${value}" was not found in the OpenAPI source descriptions`,
        code: 'operation-not-found',
        line,
        column: col,
        path,
      });
    });
  });
  return diagnostics;
}
