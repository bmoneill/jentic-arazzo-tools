import { expect } from 'chai';
import { parse } from 'yaml';

import { serializeDocument, stripInternalKeys } from '../src/utils/exportDocument.ts';

const doc = {
  arazzo: '1.0.1',
  workflows: [
    {
      workflowId: 'a',
      _internalId: 'w1',
      steps: [
        {
          stepId: 's',
          operationId: 'x',
          _internalId: 's1',
          _operation: { method: 'GET' },
          parameters: [{ $ref: '$components.parameters.p' }],
        },
      ],
    },
  ],
  components: { parameters: { p: { name: 'p', in: 'query', value: '1' } } },
};

describe('exportDocument', function () {
  specify('stripInternalKeys removes viewer keys at any depth', function () {
    const clean: any = stripInternalKeys(doc);
    expect(clean.workflows[0]).to.not.have.property('_internalId');
    expect(clean.workflows[0].steps[0]).to.not.have.any.keys('_internalId', '_operation');
    expect(doc.workflows[0]).to.have.property('_internalId');
  });

  specify('YAML round-trips and keeps references and key order', function () {
    const text = serializeDocument(doc, 'yaml');
    expect(text).to.not.include('_internalId');
    expect(text).to.include('$ref: $components.parameters.p');
    expect(Object.keys(parse(text))).to.deep.equal(['arazzo', 'workflows', 'components']);
  });

  specify('JSON output parses back to the stripped document', function () {
    expect(JSON.parse(serializeDocument(doc, 'json'))).to.deep.equal(stripInternalKeys(doc));
  });
});
