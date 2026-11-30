import { expect } from 'chai';

import {
  addStep,
  addWorkflow,
  findStepReferences,
  getAt,
  insertAt,
  moveAt,
  removeAt,
  removeStep,
  removeWorkflow,
  renameStep,
  setAt,
  setField,
  uniqueId,
} from '../src/utils/documentEdit.ts';

const makeDoc = (): any => ({
  arazzo: '1.0.1',
  workflows: [
    {
      workflowId: 'a',
      dependsOn: ['b'],
      steps: [
        {
          stepId: 's1',
          operationId: 'x',
          onSuccess: [{ name: 'g', type: 'goto', stepId: 's2' }],
        },
        { stepId: 's2', operationId: 'y', outputs: { o: '$steps.s1.outputs.v' } },
      ],
      outputs: { out: '$steps.s2.outputs.o' },
    },
    { workflowId: 'b', steps: [{ stepId: 't', workflowId: 'a' }] },
  ],
});

describe('documentEdit', function () {
  context('path helpers', function () {
    specify('setAt does not mutate and shares untouched branches', function () {
      const doc = makeDoc();
      const next = setAt(doc, ['workflows', 0, 'summary'], 'hi');
      expect(doc.workflows[0].summary).to.be.undefined;
      expect(next.workflows[0].summary).to.equal('hi');
      expect(next.workflows[1]).to.equal(doc.workflows[1]);
    });

    specify('setAt creates missing containers', function () {
      expect(setAt({}, ['a', 0, 'b'], 1)).to.deep.equal({ a: [{ b: 1 }] });
    });

    specify('removeAt removes keys and array elements, and ignores missing paths', function () {
      const doc = makeDoc();
      expect(removeAt(doc, ['workflows', 0]).workflows).to.have.length(1);
      expect(removeAt(doc, ['arazzo'])).to.not.have.property('arazzo');
      expect(removeAt(doc, ['nope', 'deep'])).to.equal(doc);
    });

    specify('insertAt appends, inserts and creates the list', function () {
      expect(insertAt({}, ['l'], 1)).to.deep.equal({ l: [1] });
      expect(insertAt({ l: [1, 3] }, ['l'], 2, 1)).to.deep.equal({ l: [1, 2, 3] });
    });

    specify('moveAt reorders', function () {
      expect(moveAt({ l: [1, 2, 3] }, ['l'], 0, 2)).to.deep.equal({ l: [2, 3, 1] });
    });

    specify('setField removes the key for empty values', function () {
      expect(setField({ a: 1, b: 2 }, ['a'], '')).to.deep.equal({ b: 2 });
      expect(getAt({ a: { b: 1 } }, ['a', 'b'])).to.equal(1);
    });

    specify('uniqueId suffixes clashes', function () {
      expect(uniqueId('x', ['x', 'x2'])).to.equal('x3');
      expect(uniqueId('y', ['x'])).to.equal('y');
    });
  });

  context('workflows', function () {
    specify('addWorkflow gives a unique id and an empty steps list', function () {
      const { doc, workflowId } = addWorkflow(makeDoc(), { workflowId: 'a' });
      expect(workflowId).to.equal('a2');
      expect(doc.workflows[2]).to.deep.equal({ workflowId: 'a2', steps: [] });
    });

    specify('removeWorkflow also drops dependsOn entries pointing at it', function () {
      const doc = removeWorkflow(makeDoc(), 'b');
      expect(doc.workflows).to.have.length(1);
      expect(doc.workflows[0]).to.not.have.property('dependsOn');
    });
  });

  context('steps', function () {
    specify('addStep keeps ids unique and sets the call target', function () {
      const { doc, stepId } = addStep(makeDoc(), 0, { stepId: 's1', operationPath: '/p' });
      expect(stepId).to.equal('s12');
      expect(doc.workflows[0].steps[2]).to.deep.equal({ stepId: 's12', operationPath: '/p' });
    });

    specify('removeStep drops goto actions targeting it', function () {
      const doc = removeStep(makeDoc(), 0, 's2');
      expect(doc.workflows[0].steps).to.have.length(1);
      expect(doc.workflows[0].steps[0]).to.not.have.property('onSuccess');
    });

    specify('removeStep leaves other steps and unknown ids untouched', function () {
      const doc = makeDoc();
      expect(removeStep(doc, 0, 'missing')).to.equal(doc);
    });

    specify('renameStep updates gotos and expressions in its workflow only', function () {
      const doc = renameStep(makeDoc(), 0, 's1', 'first');
      const wf = doc.workflows[0];
      expect(wf.steps[0].stepId).to.equal('first');
      expect(wf.steps[1].outputs.o).to.equal('$steps.first.outputs.v');
      expect(wf.steps[0].onSuccess[0].stepId).to.equal('s2');
      const renamed = renameStep(makeDoc(), 0, 's2', 'second');
      expect(renamed.workflows[0].steps[0].onSuccess[0].stepId).to.equal('second');
      expect(renamed.workflows[0].outputs.out).to.equal('$steps.second.outputs.o');
    });

    specify('findStepReferences lists goto and expression references', function () {
      const refs = findStepReferences(makeDoc().workflows[0], 's2');
      expect(refs).to.include('steps/0/onSuccess/0');
      expect(refs).to.include('outputs/out');
    });
  });
});
