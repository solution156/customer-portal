import {isUUID, formErrors} from './api.mjs';

// API responses remain authoritative; this controller never grants access.
export function commercialController(api, {makeKey = () => crypto.randomUUID(), storage = globalThis.sessionStorage} = {}) {
  const markerKey = 'dbaas.portal.pending-projects.v1';
  function readMarkers() {
    try {
      if (!storage || typeof storage.getItem !== 'function') throw Error();
      const raw = storage.getItem(markerKey);
      if (raw === null) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data) || data.length > 1000 || data.some(id => !isUUID(id) || id !== id.toLowerCase()) || new Set(data).size !== data.length) throw Error();
      return data;
    } catch { throw Error('pending marker unavailable'); }
  }
  function saveMarkers(projects) {
    try {
      if (!storage) throw Error();
      if (projects.length) storage.setItem(markerKey,JSON.stringify(projects));
      else storage.removeItem(markerKey);
    } catch { throw Error('pending marker unavailable'); }
  }
  let state = {project:'', packages:[], registrations:[], instances:[], loading:false};
  let generation = 0, selection, busy = false;
  const intents = new Map();
  const current = () => ({...state, packages:[...state.packages], registrations:[...state.registrations], instances:[...state.instances]});
  const valid = token => token === generation && selection && !selection.signal.aborted;
  function clear() {
    if (selection) selection.abort();
    selection = undefined;
    generation++;
    state = {project:'', packages:[], registrations:[], instances:[], loading:false};
  }
  async function collect(method, project, signal) {
    let cursor, items = [], seen = new Set();
    do {
      const page = await method(project, signal, cursor);
      if (!page || !Array.isArray(page.items) || !(page.nextCursor === null || typeof page.nextCursor === 'string')) throw Error('invalid page');
      items = items.concat(page.items);
      cursor = page.nextCursor;
      if (cursor !== null) {
        if (!cursor || seen.has(cursor) || seen.size >= 100) throw Error('invalid cursor');
        seen.add(cursor);
      }
    } while (cursor !== null && !signal.aborted);
    return items;
  }
  async function select(project) {
    if (!isUUID(project)) throw Error('invalid project');
    if (selection) selection.abort();
    selection = new AbortController(); const {signal} = selection, token = ++generation;
    state = {project,packages:[],registrations:[],instances:[],loading:true};
    try {
      const [packages,registrations,instances] = await Promise.all([
        collect(api.packages,project,signal), collect(api.registrations,project,signal), collect(api.instances,project,signal),
      ]);
      if (valid(token)) state = {project,packages,registrations,instances,loading:false};
    } catch (err) {
      if (valid(token)) {state = {project,packages:[],registrations:[],instances:[],loading:false}; throw err;}
    }
    return current();
  }
  const approved = (project, code) => state.registrations.some(r =>
    r.projectId === project && r.packageVersionCode === code && r.status === 'approved' &&
    r.entitlement && isUUID(r.entitlement.id));
  async function register(code) {
    const {project} = state, token = generation;
    if (busy || state.loading || !state.packages.some(p => p.code === code && p.status === 'published') ||
        state.registrations.some(r => r.projectId === project && r.packageVersionCode === code)) throw Error('registration unavailable');
    busy = true;
    try {
      const result = await api.register(project,code,selection.signal);
      if (!valid(token)) throw Error('project changed');
      if (!result || result.projectId !== project || result.packageVersionCode !== code) throw Error('invalid registration');
      state = {...state, registrations:[...state.registrations,result]};
      return result;
    } finally {busy = false;}
  }
  async function create(name,code) {
    const {project} = state, token = generation;
    if (busy || state.loading || !approved(project,code)) throw Error('package not active');
    if (Object.keys(formErrors(name,code)).length) throw Error('invalid request');
    const fingerprint = JSON.stringify([project,name,code]);
    const markerProject = project.toLowerCase();
    const markers = readMarkers();
    let intent = intents.get(markerProject);
    if (markers.includes(markerProject) && !intent) throw Error('previous request pending');
    if (intent && intent.fingerprint !== fingerprint) throw Error('previous request pending');
    if (!intent) {
      intent = {fingerprint,key:makeKey()};
      saveMarkers([...markers,markerProject]);
      intents.set(markerProject,intent);
    }
    const key = intent.key; busy = true;
    try {
      const result = await api.create(project,{name,offering:code},key,selection.signal);
      if (!valid(token)) throw Error('project changed');
      if (!result || !isUUID(result.id) || !isUUID(result.instanceId)) throw Error('invalid operation');
      saveMarkers(readMarkers().filter(id => id !== markerProject));
      intents.delete(markerProject);
      return result;
    } finally {busy = false;}
  }
  return Object.freeze({select,register,create,current,clear});
}
