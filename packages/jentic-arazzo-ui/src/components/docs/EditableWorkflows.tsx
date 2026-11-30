import React from 'react';
import type { ArazzoEditApi } from '../../types/viewer';
import { addWorkflow, removeWorkflow } from '../../utils/documentEdit';
import { buttonStyle } from './EditFields';
import { WorkflowEditor } from './WorkflowEditor';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Edit-mode replacement for the workflow list: renders from the draft, not the saved document. */
export const EditableWorkflows: React.FC<{ edit: ArazzoEditApi }> = ({ edit }) => {
  const workflows: any[] = (edit.draft as any)?.workflows ?? [];
  return (
    <div data-testid="editable-workflows">
      {workflows.map((workflow, index) => (
        <details
          key={index}
          className="workflow-details"
          data-workflow-id={workflow.workflowId}
          open={index === 0}
        >
          <summary className="workflow-summary-bar">
            <span className="step-count-badge">
              {(workflow.steps ?? []).length}{' '}
              {(workflow.steps ?? []).length === 1 ? 'Step' : 'Steps'}
            </span>
            <span className="workflow-summary-title">{workflow.workflowId}</span>
            <button
              style={{ ...buttonStyle, marginLeft: 'auto' }}
              aria-label={`Remove workflow ${workflow.workflowId}`}
              onClick={(e) => {
                e.preventDefault();
                if (globalThis.confirm(`Remove workflow "${workflow.workflowId}"?`)) {
                  edit.updateDraft((d) => removeWorkflow(d, workflow.workflowId) as any);
                }
              }}
            >
              Remove workflow
            </button>
          </summary>
          <div className="workflow-details-content">
            <WorkflowEditor edit={edit} workflowIndex={index} />
          </div>
        </details>
      ))}
      <button
        style={{ ...buttonStyle, marginTop: '8px' }}
        onClick={() => edit.updateDraft((d) => addWorkflow(d).doc)}
      >
        + Add workflow
      </button>
    </div>
  );
};
