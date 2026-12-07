import {portalApi,readLocation,routeHash} from './portal/api.mjs';
import {mountCommercial} from './portal/commercial-ui.mjs';
import {flow,apiRequest} from './client.mjs';

const $ = id => document.getElementById(id);
const show = value => { $('result').textContent = typeof value === 'string' ? value : JSON.stringify(value,null,2); };
async function start() {
  const response = await fetch('./config.json',{cache:'no-store',credentials:'omit',redirect:'error'});
  if (!response.ok) throw Error('Chưa cấu hình OIDC cho giao diện');
  const cfg = await response.json();
  if (cfg.redirect !== location.origin+location.pathname || cfg.mode !== document.body.dataset.mode) throw Error('Sai callback hoặc client cho giao diện');
  const login = flow(cfg,sessionStorage);
  let access = '';
  const args = new URLSearchParams(location.search);
  const saved = sessionStorage.getItem('dbaas.portal.route') || location.hash;
  if (args.size) {
    history.replaceState(null,'',location.pathname);
    access = await login.finish(args);
    sessionStorage.removeItem('dbaas.portal.route');
  }
  $('login').onclick = async () => {try {const route=readLocation(location.hash);sessionStorage.setItem('dbaas.portal.route',routeHash(route.project,route.operation));location.assign(await login.begin());} catch {show('Không bắt đầu được đăng nhập.');}};
  $('logout').onclick = () => {access='';location.replace(location.pathname);};
  if (!access) {show('Đăng nhập để tiếp tục.');return;}
  const api = portalApi((path,opts) => apiRequest(path,access,opts));
  await mountCommercial(document,api,{route:readLocation(saved),onRoute:(project,operation)=>history.replaceState(null,'',location.pathname+routeHash(project,operation))});
  $('refresh').onclick = () => $('project').onchange();
}
start().catch(() => {show('Không khởi tạo được giao diện.');});
