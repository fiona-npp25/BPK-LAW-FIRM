// ล็อกอินและฐานข้อมูลของแอปเอกสาร BPK ตรวจทุกอย่างที่เซิร์ฟเวอร์
import { getStore } from '@netlify/blobs';
import { randomBytes, scrypt, timingSafeEqual, createHmac } from 'node:crypto';
import { promisify } from 'node:util';

export const config = { path: '/api/*' };

const USERS = { LAW001: 'LAW001', LAW002: 'LAW002' }; // ยูส: ชื่อที่แสดง (แอดมินทั้งคู่)
const HOURS = 12, MAX_FAIL = 5, LOCK_MS = 15 * 60 * 1000;
const hash = promisify(scrypt);
const env = k => process.env[k] || '';
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
let secret = '';
const sign = s => createHmac('sha256', secret).update(s).digest('base64url');
const cookie = (v, age) => `bpk=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;

function token(id, ver) {
  const p = Buffer.from(JSON.stringify({ id, ver, exp: Date.now() + HOURS * 3600e3 })).toString('base64url');
  return p + '.' + sign(p);
}
async function session(req, auth) {
  const t = /(?:^|;\s*)bpk=([^;]+)/.exec(req.headers.get('cookie') || '')?.[1];
  if (!t) return null;
  const [p, s] = t.split('.');
  if (!s || !same(s, sign(p))) return null;
  const d = JSON.parse(Buffer.from(p, 'base64url').toString());
  if (d.exp < Date.now() || !USERS[d.id]) return null;
  const u = await auth.get('user/' + d.id, { type: 'json' });
  return u && u.ver === d.ver ? { id: d.id, user: u } : null;
}
async function save(auth, id, password, old) {
  const salt = randomBytes(16).toString('base64url');
  const u = { salt, hash: (await hash(password, salt, 64)).toString('base64url'), ver: (old?.ver || 0) + 1 };
  await auth.setJSON('user/' + id, u);
  return u;
}
const check = async (u, password) => same((await hash(password, u.salt, 64)).toString('base64url'), u.hash);
const okPassword = p => typeof p === 'string' && p.length >= 10 && p.length <= 200;
const login = (id, u) => json({ id, name: USERS[id] }, 200, { 'set-cookie': cookie(token(id, u.ver), HOURS * 3600) });

// นับรหัสผิด ครบแล้วล็อกชั่วคราว
async function locked(auth, id) { const f = await auth.get('fail/' + id, { type: 'json' }); return f && f.n >= MAX_FAIL && Date.now() - f.at < LOCK_MS; }
async function failed(auth, id) {
  const f = await auth.get('fail/' + id, { type: 'json' });
  const n = f && Date.now() - f.at < LOCK_MS ? f.n + 1 : 1;
  await auth.setJSON('fail/' + id, { n, at: Date.now() });
}

export default async req => {
  const url = new URL(req.url), route = url.pathname.slice('/api/'.length);
  const auth = getStore({ name: 'bpk-auth', consistency: 'strong' });
  const data = getStore({ name: 'bpk-data', consistency: 'strong' });

  // กุญแจเซสชัน สร้างครั้งแรกแล้วเก็บไว้ ไม่ต้องตั้งเอง
  let k = await auth.get('secret', { type: 'json' });
  if (!k) { await auth.setJSON('secret', { v: randomBytes(32).toString('base64url') }); k = await auth.get('secret', { type: 'json' }); }
  secret = k.v;

  let body = {};
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) return json({ error: 'ไม่อนุญาต' }, 403);
    if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'ไม่อนุญาต' }, 415);
    body = await req.json().catch(() => ({})) || {};
  }

  if (req.method === 'POST' && route === 'login') {
    const id = String(body.id || '').trim().toUpperCase(), password = String(body.password || '').slice(0, 200);
    if (!Object.hasOwn(USERS, id)) return json({ error: 'ยูสหรือรหัสไม่ถูกต้อง' }, 401);
    if (await locked(auth, id)) return json({ error: 'ใส่ผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่' }, 429);
    let u = await auth.get('user/' + id, { type: 'json' });
    // ยังไม่เคยเข้า: ใช้รหัสเริ่มต้นจากตัวแปร PASSWORD_<ยูส> ใน Netlify
    const first = env('PASSWORD_' + id);
    if (!u && first && same(password, first)) u = await save(auth, id, password);
    else if (!u || !await check(u, password)) { await failed(auth, id); return json({ error: 'ยูสหรือรหัสไม่ถูกต้อง' }, 401); }
    await auth.delete('fail/' + id);
    return login(id, u);
  }
  if (req.method === 'POST' && route === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });

  const me = await session(req, auth);
  if (!me) return json({ error: 'กรุณาเข้าสู่ระบบ' }, 401);

  if (req.method === 'GET' && route === 'me') return json({ id: me.id, name: USERS[me.id] });
  if (req.method === 'POST' && route === 'password') {
    if (await locked(auth, me.id)) return json({ error: 'ใส่ผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่' }, 429);
    if (!await check(me.user, String(body.old || '').slice(0, 200))) { await failed(auth, me.id); return json({ error: 'รหัสเดิมไม่ถูกต้อง' }, 400); }
    if (!okPassword(body.password)) return json({ error: 'รหัสผ่านต้องยาว 10 ตัวขึ้นไป' }, 400);
    return login(me.id, await save(auth, me.id, body.password, me.user));
  }
  if (route === 'sign') {
    if (req.method === 'GET') return json({ url: (await data.get('sign', { type: 'json' }))?.url || '' });
    if (req.method === 'PUT') {
      const url = String(body.url || '');
      if (url.length > 600000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(url)) return json({ error: 'รูปลายเซ็นไม่ถูกต้องหรือใหญ่เกินไป' }, 400);
      await data.setJSON('sign', { url, by: me.id, at: Date.now() });
      return json({ ok: true });
    }
  }
  if (req.method === 'GET' && (route === 'list/quotes' || route === 'list/log')) {
    const prefix = route.slice(5) + '/';
    let { blobs } = await data.list({ prefix });
    if (prefix === 'log/') blobs = blobs.sort((a, b) => b.key.localeCompare(a.key)).slice(0, 200);
    const docs = await Promise.all(blobs.map(async b => ({ id: b.key.slice(prefix.length), data: await data.get(b.key, { type: 'json' }) })));
    return json(docs.filter(d => d.data));
  }
  const m = /^doc\/(quotes|log)\/([A-Za-z0-9_-]{1,60})$/.exec(route);
  if (m) {
    const [, col, id] = m;
    // ประวัติเพิ่มได้อย่างเดียว เรียงตามเวลาของเซิร์ฟเวอร์
    if (col === 'log') {
      if (req.method !== 'PUT') return json({ error: 'ไม่อนุญาต' }, 405);
      const at = Date.now();
      await data.setJSON(`log/${String(at).padStart(14, '0')}-${id}`, { ...body, at, who: me.id });
      return json({ ok: true });
    }
    if (req.method === 'PUT') { await data.setJSON('quotes/' + id, { ...body, by: me.id }); return json({ ok: true }); }
    if (req.method === 'DELETE') { await data.delete('quotes/' + id); return json({ ok: true }); }
  }
  return json({ error: 'ไม่พบ' }, 404);
};
