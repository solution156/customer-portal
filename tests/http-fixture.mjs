// Only the disposable loopback API (fixture actor labels, not site credentials).
import assert from 'node:assert/strict';
import {apiRequest} from '../web/client.mjs';
import {portalApi} from '../web/portal/api.mjs';
const [origin,phase,project,offering,opID,instanceID]=process.argv.slice(2);
const u=new URL(origin);assert.equal(u.protocol,'http:');assert.equal(u.hostname,'127.0.0.1');assert.equal(origin,u.origin);
const as=actor=>portalApi((path,opts)=>apiRequest(path,actor,opts,(p,o)=>fetch(new URL(p,u),o)));
const member=as('member'), outsider=as('outsider');
if (phase==='create') {
  await assert.rejects(outsider.offerings(project), {status:404});
  assert.ok((await member.offerings(project)).some(v=>v.code===offering));
  const intent={name:'split-pg',offering};const op=await member.create(project,intent,'ten-repos');
  const again=await member.create(project,intent,'ten-repos');assert.equal(again.id,op.id);assert.equal(again.instanceId,op.instanceId);
  process.stdout.write(JSON.stringify(op));
} else {
  assert.equal(phase,'track');await assert.rejects(outsider.operation(project,opID),{status:404});
  const op=await member.operation(project,opID);assert.equal(op.id,opID);assert.equal(op.instanceId,instanceID);
  const instance=await member.instance(project,instanceID);assert.equal(instance.runtime,'operator_ready');assert.equal(instance.sql,'not_tested');
  await assert.rejects(member.connection(project,instanceID),{status:409});
}
