import React from 'react';
import type { ArazzoEditApi } from '../../types/viewer';
import { encodeDocPath } from '../../utils/documentation/docPath';
import {
  addStep,
  insertAt,
  moveAt,
  removeAt,
  removeStep,
  renameStep,
  setField,
  uniqueId,
} from '../../utils/documentEdit';
import {
  FieldIssues,
  Row,
  UnplacedIssues,
  Section,
  SelectField,
  TextField,
  buttonStyle,
} from './EditFields';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

export const PARAMETER_LOCATIONS = ['path', 'query', 'header', 'cookie'] as const;
export const CRITERION_TYPES = ['simple', 'regex', 'jsonpath', 'xpath'] as const;
export const ACTION_TYPES = ['goto', 'end', 'retry'] as const;
export const SCHEMA_TYPES = ['string', 'number', 'integer', 'boolean', 'array', 'object'] as const;

interface Props {
  edit: ArazzoEditApi;
  workflowIndex: number;
}

/** Edits one workflow of the draft document; every change goes through `edit.updateDraft`. */
export const WorkflowEditor: React.FC<Props> = ({ edit, workflowIndex }) => {
  const workflow: Json = (edit.draft as Json)?.workflows?.[workflowIndex];
  if (!workflow) return null;
  const base: (string | number)[] = ['workflows', workflowIndex];
  const set = (path: (string | number)[], value: unknown) =>
    edit.updateDraft((d) => setField(d, [...base, ...path], value) as Json);
  const add = (path: (string | number)[], item: unknown) =>
    edit.updateDraft((d) => insertAt(d, [...base, ...path], item) as Json);
  const remove = (path: (string | number)[]) =>
    edit.updateDraft((d) => removeAt(d, [...base, ...path]) as Json);

  const steps: Json[] = workflow.steps ?? [];
  const stepIds = steps.map((s) => s.stepId);
  const properties: Record<string, Json> = workflow.inputs?.properties ?? {};

  return (
    <div
      className="workflow-editor"
      data-testid="workflow-editor"
      data-doc-path={encodeDocPath(base)}
    >
      <Row label="workflow id">
        <TextField
          label="Workflow id"
          path={[...base, 'workflowId']}
          value={workflow.workflowId}
          onCommit={(v) => set(['workflowId'], v)}
        />
        <TextField
          label="Summary"
          path={[...base, 'summary']}
          placeholder="Summary"
          value={workflow.summary}
          onCommit={(v) => set(['summary'], v)}
          style={{ flex: 1 }}
        />
      </Row>
      <TextField
        label="Description"
        path={[...base, 'description']}
        placeholder="Description"
        multiline
        value={workflow.description}
        onCommit={(v) => set(['description'], v)}
        style={{ width: '100%' }}
      />

      <FieldIssues path={[...base]} />
      <Section
        title="Inputs"
        path={[...base, 'inputs']}
        addLabel="Add input"
        onAdd={() =>
          edit.updateDraft((d) => {
            const name = uniqueId('input', Object.keys(properties));
            let next: Json = setField(d, [...base, 'inputs', 'type'], 'object');
            next = setField(next, [...base, 'inputs', 'properties', name], { type: 'string' });
            return next;
          })
        }
      >
        {Object.entries(properties).map(([name, schema]) => (
          <Row
            key={name}
            path={[...base, 'inputs', 'properties', name]}
            label={`input ${name}`}
            onRemove={() => remove(['inputs', 'properties', name])}
          >
            <TextField
              label={`Input name ${name}`}
              commitOnChange={false}
              value={name}
              onCommit={(next) =>
                edit.updateDraft((d) => {
                  if (!next || next === name || next in properties) return d;
                  const renamed = Object.fromEntries(
                    Object.entries(properties).map(([k, v]) => [k === name ? next : k, v]),
                  );
                  return setField(d, [...base, 'inputs', 'properties'], renamed) as Json;
                })
              }
            />
            <SelectField
              label={`Input type ${name}`}
              path={[...base, 'inputs', 'properties', name, 'type']}
              value={schema?.type}
              options={SCHEMA_TYPES}
              onChange={(v) => set(['inputs', 'properties', name, 'type'], v)}
            />
            <TextField
              label={`Input description ${name}`}
              path={[...base, 'inputs', 'properties', name, 'description']}
              placeholder="Description"
              value={schema?.description}
              onCommit={(v) => set(['inputs', 'properties', name, 'description'], v)}
              style={{ flex: 1 }}
            />
          </Row>
        ))}
      </Section>

      <Section
        title="Outputs"
        path={[...base, 'outputs']}
        addLabel="Add output"
        onAdd={() =>
          set(['outputs', uniqueId('output', Object.keys(workflow.outputs ?? {}))], '$steps.')
        }
      >
        <KeyValueRows
          entries={workflow.outputs ?? {}}
          label="workflow output"
          basePath={[...base, 'outputs']}
          onChange={(next) => set(['outputs'], Object.keys(next).length ? next : undefined)}
        />
      </Section>

      <Section
        title="Steps"
        path={[...base, 'steps']}
        addLabel="Add step"
        onAdd={() => edit.updateDraft((d) => addStep(d, workflowIndex).doc)}
      >
        {steps.map((step, i) => (
          <StepEditor
            key={i}
            step={step}
            stepPath={[...base, 'steps', i]}
            stepIds={stepIds}
            index={i}
            count={steps.length}
            onSet={(path, value) => set(['steps', i, ...path], value)}
            onAdd={(path, item) => add(['steps', i, ...path], item)}
            onRemove={(path) => remove(['steps', i, ...path])}
            onRename={(next) =>
              edit.updateDraft((d) => renameStep(d, workflowIndex, step.stepId, next))
            }
            onMove={(to) => edit.updateDraft((d) => moveAt(d, [...base, 'steps'], i, to) as Json)}
            onDelete={() => edit.updateDraft((d) => removeStep(d, workflowIndex, step.stepId))}
          />
        ))}
      </Section>
      <UnplacedIssues path={base} />
    </div>
  );
};

const KeyValueRows: React.FC<{
  entries: Record<string, string>;
  label: string;
  basePath: (string | number)[];
  onChange: (next: Record<string, string>) => void;
}> = ({ entries, label, basePath, onChange }) => (
  <>
    {Object.entries(entries).map(([key, value]) => (
      <Row
        key={key}
        label={`${label} ${key}`}
        onRemove={() => {
          const rest = Object.fromEntries(Object.entries(entries).filter(([k]) => k !== key));
          onChange(rest);
        }}
      >
        <TextField
          label={`${label} name ${key}`}
          commitOnChange={false}
          value={key}
          onCommit={(next) => {
            if (!next || next in entries) return;
            onChange(
              Object.fromEntries(
                Object.entries(entries).map(([k, v]) => [k === key ? next : k, v]),
              ),
            );
          }}
        />
        <TextField
          label={`${label} expression ${key}`}
          path={[...basePath, key]}
          value={String(value)}
          onCommit={(v) => onChange({ ...entries, [key]: v })}
          style={{ flex: 1 }}
        />
      </Row>
    ))}
  </>
);

interface StepProps {
  step: Json;
  stepPath: (string | number)[];
  stepIds: string[];
  index: number;
  count: number;
  onSet: (path: (string | number)[], value: unknown) => void;
  onAdd: (path: (string | number)[], item: unknown) => void;
  onRemove: (path: (string | number)[]) => void;
  onRename: (next: string) => void;
  onMove: (to: number) => void;
  onDelete: () => void;
}

const StepEditor: React.FC<StepProps> = ({
  step,
  stepPath,
  stepIds,
  index,
  count,
  onSet,
  onAdd,
  onRemove,
  onRename,
  onMove,
  onDelete,
}) => {
  const callKind =
    step.operationId !== undefined
      ? 'operationId'
      : step.operationPath !== undefined
        ? 'operationPath'
        : step.workflowId !== undefined
          ? 'workflowId'
          : 'operationId';
  const sp = (...rest: (string | number)[]) => [...stepPath, ...rest];
  const parameters: Json[] = step.parameters ?? [];
  const criteria: Json[] = step.successCriteria ?? [];
  const requestBody: Json = step.requestBody;

  const actionEditor = (key: 'onSuccess' | 'onFailure') => {
    const actions: Json[] = step[key] ?? [];
    return (
      <Section
        title={key === 'onSuccess' ? 'On success' : 'On failure'}
        path={sp(key)}
        addLabel="Add action"
        onAdd={() => onAdd([key], { name: `${key}Action`, type: 'end' })}
      >
        {actions.map((action, ai) =>
          action && action.reference !== undefined ? (
            <Row
              key={ai}
              path={sp(key, ai)}
              label={`${key} ${ai}`}
              onRemove={() => onRemove([key, ai])}
            >
              <code>{String(action.reference)}</code>
            </Row>
          ) : (
            <Row
              key={ai}
              path={sp(key, ai)}
              label={`${key} ${ai}`}
              onRemove={() => onRemove([key, ai])}
            >
              <TextField
                label="Action name"
                path={sp(key, ai, 'name')}
                value={action.name}
                onCommit={(v) => onSet([key, ai, 'name'], v)}
              />
              <SelectField
                label="Action type"
                path={sp(key, ai, 'type')}
                value={action.type}
                options={key === 'onSuccess' ? ['goto', 'end'] : ACTION_TYPES}
                onChange={(v) => onSet([key, ai, 'type'], v)}
              />
              {(action.type === 'goto' || action.type === 'retry') && (
                <SelectField
                  label="Target step"
                  path={sp(key, ai, 'stepId')}
                  value={action.stepId}
                  options={stepIds}
                  allowEmpty
                  onChange={(v) => onSet([key, ai, 'stepId'], v)}
                />
              )}
              {action.type === 'retry' && (
                <>
                  <TextField
                    label="Retry after"
                    path={sp(key, ai, 'retryAfter')}
                    placeholder="after (s)"
                    value={action.retryAfter === undefined ? '' : String(action.retryAfter)}
                    onCommit={(v) =>
                      onSet([key, ai, 'retryAfter'], v === '' ? undefined : Number(v))
                    }
                    style={{ width: '80px' }}
                  />
                  <TextField
                    label="Retry limit"
                    path={sp(key, ai, 'retryLimit')}
                    placeholder="limit"
                    value={action.retryLimit === undefined ? '' : String(action.retryLimit)}
                    onCommit={(v) =>
                      onSet([key, ai, 'retryLimit'], v === '' ? undefined : Number(v))
                    }
                    style={{ width: '70px' }}
                  />
                </>
              )}
            </Row>
          ),
        )}
      </Section>
    );
  };

  return (
    <div
      className="step-editor"
      data-step-id={step.stepId}
      data-doc-path={encodeDocPath(stepPath)}
      style={{ marginBottom: '10px' }}
    >
      <Row label="step">
        <span style={{ fontWeight: 600 }}>{index + 1}.</span>
        <TextField
          label="Step id"
          path={sp('stepId')}
          value={step.stepId}
          onCommit={(v) => v && onRename(v)}
        />
        <SelectField
          label="Call kind"
          value={callKind}
          options={['operationId', 'operationPath', 'workflowId']}
          onChange={(kind) => {
            const current = step[callKind] ?? '';
            onSet([callKind], undefined);
            onSet([kind], current || 'value');
          }}
        />
        <TextField
          label="Call target"
          path={sp(callKind)}
          value={step[callKind]}
          onCommit={(v) => onSet([callKind], v)}
          style={{ flex: 1 }}
        />
        <button
          style={buttonStyle}
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
          aria-label="Move step up"
        >
          ↑
        </button>
        <button
          style={buttonStyle}
          disabled={index === count - 1}
          onClick={() => onMove(index + 1)}
          aria-label="Move step down"
        >
          ↓
        </button>
        <button style={buttonStyle} onClick={onDelete} aria-label={`Remove step ${step.stepId}`}>
          Remove step
        </button>
      </Row>
      <TextField
        label="Step description"
        path={sp('description')}
        placeholder="Description"
        value={step.description}
        onCommit={(v) => onSet(['description'], v)}
        style={{ width: '100%' }}
      />

      <FieldIssues path={stepPath} />
      <Section
        title="Parameters"
        path={sp('parameters')}
        addLabel="Add parameter"
        onAdd={() => onAdd(['parameters'], { name: 'param', in: 'query', value: '' })}
      >
        {parameters.map((p, pi) =>
          p && (p.reference !== undefined || p.$ref !== undefined) ? (
            <Row
              key={pi}
              path={sp('parameters', pi)}
              label={`parameter ${pi}`}
              onRemove={() => onRemove(['parameters', pi])}
            >
              <code>{String(p.reference ?? p.$ref)}</code>
            </Row>
          ) : (
            <Row
              key={pi}
              path={sp('parameters', pi)}
              label={`parameter ${pi}`}
              onRemove={() => onRemove(['parameters', pi])}
            >
              <TextField
                label="Parameter name"
                path={sp('parameters', pi, 'name')}
                value={p.name}
                onCommit={(v) => onSet(['parameters', pi, 'name'], v)}
              />
              <SelectField
                label="Parameter type"
                path={sp('parameters', pi, 'in')}
                value={p.in}
                options={PARAMETER_LOCATIONS}
                allowEmpty
                onChange={(v) => onSet(['parameters', pi, 'in'], v)}
              />
              <TextField
                label="Parameter value"
                path={sp('parameters', pi, 'value')}
                value={typeof p.value === 'string' ? p.value : JSON.stringify(p.value ?? '')}
                onCommit={(v) => onSet(['parameters', pi, 'value'], v)}
                style={{ flex: 1 }}
              />
            </Row>
          ),
        )}
      </Section>

      <Section
        title="Request body"
        path={sp('requestBody')}
        addLabel="Add request body"
        onAdd={
          requestBody
            ? undefined
            : () => onSet(['requestBody'], { contentType: 'application/json', payload: {} })
        }
      >
        {requestBody && (
          <>
            <Row label="request body" onRemove={() => onRemove(['requestBody'])}>
              <TextField
                label="Content type"
                path={sp('requestBody', 'contentType')}
                value={requestBody.contentType}
                onCommit={(v) => onSet(['requestBody', 'contentType'], v)}
              />
            </Row>
            <PayloadField
              path={sp('requestBody', 'payload')}
              payload={requestBody.payload}
              onCommit={(v) => onSet(['requestBody', 'payload'], v)}
            />
            <Section
              title="Replacements"
              path={sp('requestBody', 'replacements')}
              addLabel="Add replacement"
              onAdd={() => onAdd(['requestBody', 'replacements'], { target: '/', value: '' })}
            >
              {(requestBody.replacements ?? []).map((r: Json, ri: number) => (
                <Row
                  key={ri}
                  path={sp('requestBody', 'replacements', ri)}
                  label={`replacement ${ri}`}
                  onRemove={() => onRemove(['requestBody', 'replacements', ri])}
                >
                  <TextField
                    label="Replacement target"
                    path={sp('requestBody', 'replacements', ri, 'target')}
                    value={r.target}
                    onCommit={(v) => onSet(['requestBody', 'replacements', ri, 'target'], v)}
                  />
                  <TextField
                    label="Replacement value"
                    path={sp('requestBody', 'replacements', ri, 'value')}
                    value={typeof r.value === 'string' ? r.value : JSON.stringify(r.value ?? '')}
                    onCommit={(v) => onSet(['requestBody', 'replacements', ri, 'value'], v)}
                    style={{ flex: 1 }}
                  />
                </Row>
              ))}
            </Section>
          </>
        )}
      </Section>

      <Section
        title="Success criteria"
        path={sp('successCriteria')}
        addLabel="Add criterion"
        onAdd={() => onAdd(['successCriteria'], { condition: '$statusCode == 200' })}
      >
        {criteria.map((c, ci) => (
          <Row
            key={ci}
            path={sp('successCriteria', ci)}
            label={`criterion ${ci}`}
            onRemove={() => onRemove(['successCriteria', ci])}
          >
            <TextField
              label="Condition"
              path={sp('successCriteria', ci, 'condition')}
              value={c.condition}
              onCommit={(v) => onSet(['successCriteria', ci, 'condition'], v)}
              style={{ flex: 1 }}
            />
            <TextField
              label="Context"
              path={sp('successCriteria', ci, 'context')}
              placeholder="context"
              value={c.context}
              onCommit={(v) => onSet(['successCriteria', ci, 'context'], v)}
            />
            <SelectField
              label="Criterion type"
              path={sp('successCriteria', ci, 'type')}
              value={typeof c.type === 'string' ? c.type : c.type?.type}
              options={CRITERION_TYPES}
              allowEmpty
              onChange={(v) => onSet(['successCriteria', ci, 'type'], v)}
            />
          </Row>
        ))}
      </Section>

      <Section
        title="Outputs"
        path={sp('outputs')}
        addLabel="Add output"
        onAdd={() =>
          onSet(['outputs', uniqueId('output', Object.keys(step.outputs ?? {}))], '$response.body')
        }
      >
        <KeyValueRows
          entries={step.outputs ?? {}}
          label="step output"
          basePath={sp('outputs')}
          onChange={(next) => onSet(['outputs'], Object.keys(next).length ? next : undefined)}
        />
      </Section>

      {actionEditor('onSuccess')}
      {actionEditor('onFailure')}
      <UnplacedIssues path={stepPath} />
    </div>
  );
};

/** JSON/YAML-agnostic payload editor: valid JSON is stored as a value, anything else as text. */
const PayloadField: React.FC<{
  payload: unknown;
  onCommit: (value: unknown) => void;
  path: (string | number)[];
}> = ({ payload, onCommit, path }) => {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload ?? {}, null, 2);
  return (
    <TextField
      label="Payload"
      path={path}
      multiline
      value={text}
      onCommit={(v) => {
        try {
          onCommit(JSON.parse(v));
        } catch {
          onCommit(v);
        }
      }}
      style={{ width: '100%', fontFamily: 'var(--arazzo-font-mono, monospace)' }}
    />
  );
};
