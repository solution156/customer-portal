// Cozystack UI package pinned and vendored under packages/ui (Apache-2.0).
import {useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router';
import {AppShell,Section,Button} from '@cozystack/ui';
import './portal.css';
const input='w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
function Portal(){
 useEffect(()=>{import('../../../web/app.mjs').catch(()=>{document.getElementById('result').textContent='Không khởi tạo được giao diện.'})},[]);
 return <AppShell sections={[]} tabs={[]} logoText="DBaaS"><div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
  <div className="flex flex-wrap items-center gap-2"><h1 className="mr-auto text-xl font-semibold">Database của project</h1><Button id="login" type="button" variant="primary">Đăng nhập</Button><Button id="logout" type="button" variant="outline">Kết thúc phiên</Button></div>
  <Section title="Project"><div className="space-y-3"><label className="block">Project<select id="project" className={input} defaultValue=""><option value="">Đăng nhập để chọn project</option></select></label><Button id="refresh" type="button" variant="outline">Tải lại trạng thái</Button></div></Section>
  <Section title="Gói dịch vụ"><div className="space-y-3"><label className="block">Gói dịch vụ<select id="offering" className={input} defaultValue=""><option value="">Chọn gói</option></select></label><Button id="register" type="button" disabled>Đăng ký gói</Button><label className="block">Tên database<input id="name" className={input} autoComplete="off" /></label><Button id="create" type="button" variant="primary" disabled>Tạo / thử lại yêu cầu</Button></div></Section>
  <Section title="Theo dõi và kết nối"><div className="space-y-3"><label className="block">Database<select id="instances" className={input} defaultValue=""><option value="">Chọn database</option></select></label><label className="block">Operation<input id="operation" className={input} readOnly /></label><Button id="track" type="button" variant="outline">Kiểm tra operation</Button><label className="block">Instance<input id="instance" className={input} readOnly /></label><div className="flex flex-wrap gap-2"><Button id="status" type="button" variant="outline">Xem trạng thái</Button><Button id="connect" type="button" variant="outline">Hướng dẫn kết nối</Button></div><p className="text-sm text-slate-600">Operator sẵn sàng không chứng minh SQL dùng được hay dữ liệu đã được bảo vệ.</p></div></Section>
  <Section title="Kết quả"><pre id="result" role="status" className="whitespace-pre-wrap break-all text-sm" /></Section>
 </div></AppShell>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter basename={location.pathname}><Portal /></BrowserRouter>);
