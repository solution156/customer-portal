import {isUUID} from './api.mjs';
import {commercialController} from './commercial.mjs';

// DOM adapter: all displayed values are text, and API remains the authority.
export async function mountCommercial(document, api, options = {}) {
  const el = id => document.getElementById(id);
  const controller = commercialController(api, options);
  const onRoute = typeof options.onRoute === 'function' ? options.onRoute : () => {};
  const project = el('project'), offering = el('offering'), result = el('result');
  const create = el('create'), register = el('register');
  let epoch = 0, detailEpoch = 0;
  const show = value => { result.textContent = typeof value === 'string' ? value : JSON.stringify(value,null,2); };
  const option = (value, label) => {const x=document.createElement('option');x.value=value;x.textContent=label;return x;};
  const selectedRegistration = state => state.registrations.find(r => r.projectId === state.project && r.packageVersionCode === offering.value);
  function buttons() {
    const state = controller.current(), record = selectedRegistration(state);
    const active = record?.status === 'approved' && isUUID(record?.entitlement?.id);
    create.disabled = !active || state.loading;
    register.disabled = !state.project || state.loading || !offering.value || !!record;
  }
  function render(state) {
    const old = offering.value;
    offering.replaceChildren(option('','Chọn gói'), ...state.packages.filter(p => p.status === 'published').map(p => option(p.code,p.code)));
    offering.value = state.packages.some(p => p.code === old && p.status === 'published') ? old : '';
    const instances=el('instances'), selectedInstance=instances.value;
    instances.replaceChildren(option('','Chọn database'), ...state.instances.filter(i=>isUUID(i.id)).map(i=>option(i.id,typeof i.name==='string'?i.name:i.id)));
    instances.value=state.instances.some(i=>i.id===selectedInstance) ? selectedInstance : '';
    buttons();
  }
  async function loadProjects() {
    let cursor, seen = new Set(), projects = [];
    do {
      const page = await api.projects(undefined,cursor);
      if (!page || !Array.isArray(page.items) || !(page.nextCursor === null || typeof page.nextCursor === 'string')) throw Error('invalid page');
      projects.push(...page.items.filter(p => isUUID(p.id)));
      cursor=page.nextCursor;
      if (cursor !== null) {if (!cursor || seen.has(cursor) || seen.size >= 100) throw Error('invalid page');seen.add(cursor);}
    } while (cursor !== null);
    project.replaceChildren(option('','Chọn project'), ...projects.map(p => option(p.id,p.id)));
    return projects;
  }
  project.onchange = async () => {
    const selected = project.value, turn = ++epoch;
    detailEpoch++;
    el('operation').value='';el('instance').value='';
    el('instances').replaceChildren(option('','Chọn database'));el('instances').value='';
    offering.replaceChildren(option('','Chọn gói'));offering.value='';create.disabled=true;register.disabled=true;
    if (!isUUID(selected)) {controller.clear();onRoute('','');show('Chọn project để tiếp tục.');return;}
    onRoute(selected,'');
    show('Đang tải gói và đăng ký…');
    try {
      const state = await controller.select(selected);
      if (turn !== epoch || project.value !== selected) return;
      render(state);
      show(state.packages.length ? 'Chọn gói để đăng ký hoặc tạo database.' : 'Project chưa có gói được mở bán.');
    } catch (err) {
      if (turn === epoch) show(err?.status === 401 ? 'Phiên đăng nhập không còn hợp lệ.' : err?.status === 404 || err?.status === 403 ? 'Không tìm thấy project hoặc bạn không có quyền truy cập.' : 'Không tải được dữ liệu project.');
    }
  };
  offering.onchange = () => {
    buttons();
    const state=controller.current(), selected=state.packages.find(p=>p.code===offering.value);
    if (!selected) {show('Chọn gói để tiếp tục.');return;}
    show({package:selected,registration:selectedRegistration(state) ?? null});
  };
  el('instances').onchange = () => {
    detailEpoch++;
    el('instance').value = el('instances').value;
    el('operation').value = '';
    onRoute(project.value,'');
    show('Đã chọn database.');
  };
  register.onclick = async () => {
    const turn=epoch;register.disabled=true;
    try {const r=await controller.register(offering.value);if (turn===epoch){render(controller.current());show(r);}}
    catch {if (turn===epoch){buttons();show('Không gửi được đăng ký; tải lại trạng thái trước khi thử lại.');}}
  };
  create.onclick = async () => {
    const turn=epoch;create.disabled=true;
    try {const op=await controller.create(el('name').value.trim(),offering.value);if(turn===epoch){detailEpoch++;el('operation').value=op.id;el('instance').value=op.instanceId;onRoute(project.value,op.id);buttons();show(op);}}
    catch(e) {if(turn===epoch){buttons();show(e.message==='previous request pending'?'Yêu cầu trước chưa rõ kết quả; không gửi yêu cầu khác.':'Không xác nhận được yêu cầu. Chỉ thử lại cùng thông tin.');}}
  };
  const scopedRead = (id, fn, onSuccess = () => {}) => {
    el(id).onclick = async () => {
      const turn=epoch, detail=detailEpoch, selected=project.value;
      try {const value=await fn(selected);if(turn===epoch && detail===detailEpoch && project.value===selected){onSuccess(value);show(value);}}
      catch (err) {if(turn===epoch && detail===detailEpoch && project.value===selected)show(id==='connect' && err?.status===409 ? 'Kết nối chưa được xác minh; hãy kiểm tra lại sau.' : 'Không tải được thông tin.');}
    };
  };
  scopedRead('track', p => api.operation(p,el('operation').value), value => {
    if (!value || value.id !== el('operation').value || !isUUID(value.instanceId)) throw Error('invalid operation');
    if (el('instance').value !== value.instanceId) detailEpoch++;
    el('instance').value=value.instanceId;
  });
  scopedRead('status', p => api.instance(p,el('instance').value));
  scopedRead('connect', p => api.connection(p,el('instance').value));
  create.disabled=true;register.disabled=true;
  const projects=await loadProjects();
  show(projects.length ? 'Chọn project để tiếp tục.' : 'Bạn chưa có project được cấp quyền.');
  const route=options.route;
  if (route && isUUID(route.project) && projects.some(p=>p.id===route.project)) {
    project.value=route.project;
    await project.onchange();
    if (project.value===route.project && isUUID(route.operation)) {el('operation').value=route.operation;onRoute(route.project,route.operation);}
  }
  return controller;
}
