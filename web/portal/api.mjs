const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export const isUUID = value => typeof value === 'string' && uuid.test(value);
const projectPath = id => `/v1/projects/${requireUUID(id)}`;
function pagePath(path, cursor) {
  if (cursor === undefined || cursor === '') return path;
  if (typeof cursor !== 'string' || cursor.length > 160) throw new TypeError('Invalid cursor');
  return `${path}?cursor=${encodeURIComponent(cursor)}`;
}
function packagePath(project, code) {
  if (typeof code !== 'string' || !/^[a-z][a-z0-9-]{0,62}@[1-9][0-9]{0,8}$/.test(code)) throw new TypeError('Invalid package version');
  return `${projectPath(project)}/package-versions/${code}/registration`;
}
function requireUUID(id) {
  if (!isUUID(id)) throw new TypeError('Invalid UUID');
  return id;
}
export function portalApi(request) {
  const send = async (path, options) => {
    try { return await request(path, options); }
    catch (err) {
      const match = /^(\d{3}): ([a-z_]+)$/.exec(err?.message ?? '');
      throw Object.assign(new Error('DBaaS request failed'), {status: Number(match?.[1] ?? 0), code: match?.[2] ?? 'unavailable'});
    }
  };
  return Object.freeze({
    projects: (signal, cursor) => send(pagePath('/v1/projects', cursor), {signal}),
    packages: (p, signal, cursor) => send(pagePath(`${projectPath(p)}/package-versions`, cursor), {signal}),
    registrations: (p, signal, cursor) => send(pagePath(`${projectPath(p)}/registrations`, cursor), {signal}),
    registration: (p, code, signal) => send(packagePath(p, code), {signal}),
    register: (p, code, signal) => send(packagePath(p, code), {method:'PUT', signal}),
    instances: (p, signal, cursor) => send(pagePath(`${projectPath(p)}/instances`, cursor), {signal}),
    offerings: (p, signal) => send(`${projectPath(p)}/offerings`, {signal}),
    create: (p, {name, offering}, key, signal) => send(`${projectPath(p)}/instances`, {
      method:'POST', headers:{'Content-Type':'application/json','Idempotency-Key':key},
      body: JSON.stringify({name, offering}), signal,
    }),
    operation: (p, id, signal) => send(`${projectPath(p)}/operations/${requireUUID(id)}`, {signal}),
    instance: (p, id, signal) => send(`${projectPath(p)}/instances/${requireUUID(id)}`, {signal}),
    connection: (p, id, signal) => send(`${projectPath(p)}/instances/${requireUUID(id)}/connection`, {signal}),
  });
}
export function formErrors(name, offering) {
  const fields = {};
  if (!/^[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) fields.name = 'Dùng 1–63 ký tự, bắt đầu bằng chữ thường, chỉ gồm chữ thường, số hoặc dấu gạch ngang; không kết thúc bằng dấu gạch ngang.';
  if (!/^[a-z][a-z0-9-]{0,62}@[1-9][0-9]{0,8}$/.test(offering)) fields.offering = 'Chọn offering PostgreSQL được cấp.';
  return fields;
}
export function routeHash(project, operation = '') {
  if (!project) return '';
  return `#project=${requireUUID(project)}${operation ? '&operation='+requireUUID(operation) : ''}`;
}
export function readLocation(hash) {
  const match = /^#project=([0-9a-f-]+)(?:&operation=([0-9a-f-]+))?$/i.exec(hash);
  if (!match || !isUUID(match[1]) || (match[2] && !isUUID(match[2]))) return {project:'',operation:''};
  return {project:match[1],operation:match[2] ?? ''};
}
