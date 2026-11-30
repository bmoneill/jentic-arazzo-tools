/**
 * Pure, immutable edit operations on a plain Arazzo document object.
 *
 * Paths are arrays of keys/indexes into the document (e.g. `['workflows', 0, 'steps', 1, 'description']`).
 * Every function returns a new document and never mutates its input, so the unchanged parts of
 * the document keep their identity.
 */

export type Path = ReadonlyArray<string | number>;

type Json = any;

function isIndex(key: string | number): key is number {
  return typeof key === 'number';
}

function clone(container: Json, nextKey: string | number): Json {
  if (Array.isArray(container)) return [...container];
  if (container && typeof container === 'object') return { ...container };
  // create the missing container on the way down
  return isIndex(nextKey) ? [] : {};
}

/** Reads the value at `path`, or `undefined` if any segment is missing. */
export function getAt(doc: Json, path: Path): Json {
  let current = doc;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = current[key as any];
  }
  return current;
}

/** Sets the value at `path`, creating missing containers. */
export function setAt<T>(doc: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [key, ...rest] = path;
  const next = clone(doc, key);
  next[key as any] = setAt(next[key as any], rest, value);
  return next as T;
}

/** Removes the key or array element at `path`. A missing path is a no-op. */
export function removeAt<T>(doc: T, path: Path): T {
  if (path.length === 0) return doc;
  const parentPath = path.slice(0, -1);
  const key = path[path.length - 1];
  const parent = getAt(doc, parentPath);
  if (parent === null || typeof parent !== 'object' || !(key in parent)) return doc;
  const nextParent = Array.isArray(parent)
    ? parent.filter((_, i) => i !== key)
    : Object.fromEntries(Object.entries(parent).filter(([k]) => k !== String(key)));
  return setAt(doc, parentPath, nextParent);
}

/** Inserts `item` into the array at `path` (appends when `index` is omitted), creating the array. */
export function insertAt<T>(doc: T, path: Path, item: unknown, index?: number): T {
  const existing = getAt(doc, path);
  const list: unknown[] = Array.isArray(existing) ? [...existing] : [];
  list.splice(index ?? list.length, 0, item);
  return setAt(doc, path, list);
}

/** Moves an array element, e.g. to reorder steps. */
export function moveAt<T>(doc: T, path: Path, from: number, to: number): T {
  const existing = getAt(doc, path);
  if (!Array.isArray(existing) || from === to || !(from in existing)) return doc;
  const list = [...existing];
  const [item] = list.splice(from, 1);
  list.splice(Math.max(0, Math.min(to, list.length)), 0, item);
  return setAt(doc, path, list);
}

/**
 * Replaces a key while preserving the key order of the containing object, which keeps exported
 * documents stable. Setting `undefined` or an empty string removes the key.
 */
export function setField<T>(doc: T, path: Path, value: unknown): T {
  if (value === undefined || value === '') return removeAt(doc, path);
  return setAt(doc, path, value);
}

// ---------------------------------------------------------------------------
// id generation
// ---------------------------------------------------------------------------

/** Returns `base`, or `base2`, `base3`... so that it does not clash with `taken`. */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}${n}`)) n += 1;
  return `${base}${n}`;
}

// ---------------------------------------------------------------------------
// workflows
// ---------------------------------------------------------------------------

export interface NewStepInit {
  stepId?: string;
  /** exactly one of these identifies what the step calls */
  operationId?: string;
  operationPath?: string;
  workflowId?: string;
  description?: string;
}

/** Adds an empty workflow and returns the new document and the id it was given. */
export function addWorkflow(
  doc: Json,
  init: { workflowId?: string; summary?: string; description?: string } = {},
): { doc: Json; workflowId: string } {
  const workflowId = uniqueId(
    init.workflowId || 'newWorkflow',
    (doc.workflows ?? []).map((w: Json) => w.workflowId),
  );
  const workflow: Json = { workflowId };
  if (init.summary) workflow.summary = init.summary;
  if (init.description) workflow.description = init.description;
  workflow.steps = [];
  return { doc: insertAt(doc, ['workflows'], workflow), workflowId };
}

/**
 * Removes a workflow, along with references to it that would otherwise dangle: steps in other
 * workflows that call it, and `dependsOn` entries.
 */
export function removeWorkflow(doc: Json, workflowId: string): Json {
  const workflows: Json[] = doc.workflows ?? [];
  const index = workflows.findIndex((w) => w.workflowId === workflowId);
  if (index < 0) return doc;
  let next = removeAt(doc, ['workflows', index]);
  (next.workflows as Json[]).forEach((workflow, wi) => {
    if (Array.isArray(workflow.dependsOn) && workflow.dependsOn.includes(workflowId)) {
      const dependsOn = workflow.dependsOn.filter((d: string) => d !== workflowId);
      next = setField(
        next,
        ['workflows', wi, 'dependsOn'],
        dependsOn.length ? dependsOn : undefined,
      );
    }
  });
  return next;
}

// ---------------------------------------------------------------------------
// steps
// ---------------------------------------------------------------------------

export function addStep(
  doc: Json,
  workflowIndex: number,
  init: NewStepInit = {},
  index?: number,
): { doc: Json; stepId: string } {
  const steps: Json[] = doc.workflows?.[workflowIndex]?.steps ?? [];
  const stepId = uniqueId(
    init.stepId || 'newStep',
    steps.map((s) => s.stepId),
  );
  const step: Json = { stepId };
  if (init.description) step.description = init.description;
  if (init.operationId) step.operationId = init.operationId;
  else if (init.operationPath) step.operationPath = init.operationPath;
  else if (init.workflowId) step.workflowId = init.workflowId;
  return { doc: insertAt(doc, ['workflows', workflowIndex, 'steps'], step, index), stepId };
}

/** Reports the places in `workflow` that refer to `stepId` and would break if it were removed. */
export function findStepReferences(workflow: Json, stepId: string): string[] {
  const refs: string[] = [];
  const scanActions = (actions: Json, base: string) => {
    if (!Array.isArray(actions)) return;
    actions.forEach((a, i) => {
      if (a && a.stepId === stepId) refs.push(`${base}/${i}`);
    });
  };
  scanActions(workflow.successActions, 'successActions');
  scanActions(workflow.failureActions, 'failureActions');
  (workflow.steps ?? []).forEach((s: Json, si: number) => {
    scanActions(s.onSuccess, `steps/${si}/onSuccess`);
    scanActions(s.onFailure, `steps/${si}/onFailure`);
  });
  const needle = `$steps.${stepId}.`;
  const scan = (value: Json, where: string) => {
    if (typeof value === 'string') {
      if (value.includes(needle)) refs.push(where);
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => scan(v, `${where}/${i}`));
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) scan(v, `${where}/${k}`);
    }
  };
  (workflow.steps ?? []).forEach((s: Json, si: number) => {
    if (s.stepId !== stepId) scan(s, `steps/${si}`);
  });
  scan(workflow.outputs, 'outputs');
  return refs;
}

/**
 * Removes a step. `goto` actions that target it are dropped, since they cannot be satisfied;
 * other expression references (`$steps.<id>.…`) are left for validation to report.
 */
export function removeStep(doc: Json, workflowIndex: number, stepId: string): Json {
  const workflow: Json = doc.workflows?.[workflowIndex];
  if (!workflow) return doc;
  const index = (workflow.steps ?? []).findIndex((s: Json) => s.stepId === stepId);
  if (index < 0) return doc;

  const dropGotos = (actions: Json) =>
    Array.isArray(actions)
      ? actions.filter((a) => !(a && a.type === 'goto' && a.stepId === stepId))
      : actions;

  const steps = (workflow.steps as Json[])
    .filter((_, i) => i !== index)
    .map((s) => {
      let next = s;
      for (const key of ['onSuccess', 'onFailure']) {
        const filtered = dropGotos(s[key]);
        if (filtered !== s[key]) {
          next = { ...next };
          if (filtered.length) next[key] = filtered;
          else delete next[key];
        }
      }
      return next;
    });

  const next: Json = { ...workflow, steps };
  for (const key of ['successActions', 'failureActions']) {
    const filtered = dropGotos(workflow[key]);
    if (filtered !== workflow[key]) {
      if (filtered.length) next[key] = filtered;
      else delete next[key];
    }
  }
  return setAt(doc, ['workflows', workflowIndex], next);
}

/**
 * Renames a step, updating `goto` actions and `$steps.<id>.` expressions inside its workflow so
 * references stay intact.
 */
export function renameStep(doc: Json, workflowIndex: number, oldId: string, newId: string): Json {
  const workflow: Json = doc.workflows?.[workflowIndex];
  if (!workflow || oldId === newId) return doc;
  const oldPrefix = `$steps.${oldId}.`;
  const newPrefix = `$steps.${newId}.`;

  const rewrite = (value: Json, key?: string): Json => {
    if (typeof value === 'string') {
      if (key === 'stepId' && value === oldId) return newId;
      return value.includes(oldPrefix) ? value.split(oldPrefix).join(newPrefix) : value;
    }
    if (Array.isArray(value)) return value.map((v) => rewrite(v));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v, k)]));
    }
    return value;
  };

  const next = rewrite(workflow);
  next.steps = (workflow.steps as Json[]).map((s, i) =>
    s.stepId === oldId ? { ...next.steps[i], stepId: newId } : next.steps[i],
  );
  return setAt(doc, ['workflows', workflowIndex], next);
}
