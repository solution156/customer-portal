import test from 'node:test';
import assert from 'node:assert/strict';
import { portalApi, formErrors, readLocation, routeHash } from '../web/portal/api.mjs';

const project = '11111111-1111-4111-8111-111111111111';
const operation = '22222222-2222-4222-8222-222222222222';
const instance = '33333333-3333-4333-8333-333333333333';

test('adapter uses exactly the existing project routes and idempotency header', async () => {
  const calls = [];
  const api = portalApi(async (path, options) => { calls.push([path, options]); return []; });
  await api.offerings(project);
  await api.create(project, {name:'sample-db', offering:'postgresql-dev@1'}, 'one-intent');
  await api.operation(project, operation);
  await api.instance(project, instance);
  await api.connection(project, instance);
  assert.deepEqual(calls.map(([path, req]) => [req?.method ?? 'GET', path]), [
    ['GET', `/v1/projects/${project}/offerings`], ['POST', `/v1/projects/${project}/instances`],
    ['GET', `/v1/projects/${project}/operations/${operation}`], ['GET', `/v1/projects/${project}/instances/${instance}`],
    ['GET', `/v1/projects/${project}/instances/${instance}/connection`],
  ]);
  assert.equal(calls[1][1].headers['Idempotency-Key'], 'one-intent');
  assert.deepEqual(JSON.parse(calls[1][1].body), {name:'sample-db', offering:'postgresql-dev@1'});
  assert.throws(() => api.offerings('../apis'), /UUID/);
  assert.throws(() => api.operation(project, 'https://example.invalid'), /UUID/);
  await assert.rejects(() => portalApi(async () => { throw Error('404: not_found'); }).offerings(project), {status:404, code:'not_found'});
});

test('resume state contains only the validated project and operation identifiers', () => {
  const location = routeHash(project, operation);
  assert.deepEqual(readLocation(location), { project, operation });
  assert.deepEqual(readLocation(location+'&access_token=unexpected'), {project:'',operation:''});
  assert.deepEqual(readLocation('#project='+project+'&project='+project), {project:'',operation:''});
  assert.deepEqual(readLocation('#operation='+operation), {project:'',operation:''});
});

test('form validates only OpenAPI fields', () => {
  assert.deepEqual(Object.keys(formErrors('INVALID', 'no-revision')), ['name','offering']);
  assert.deepEqual(formErrors('db-1', 'postgresql-dev@1'), {});
});
