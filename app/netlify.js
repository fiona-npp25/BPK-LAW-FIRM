// เชื่อมแอปกับ Netlify: หน้าล็อกอิน และ window.claude แบบเดียวกับที่ app.js เรียกใช้
(() => {
  const NAMES = { LAW001: 'LAW001', LAW002: 'LAW002' };
  let me = null, ready, done;
  ready = new Promise(r => done = r);

  async function api(path, method = 'GET', body) {
    const r = await fetch('/api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'), { status: r.status });
    return d;
  }

  const css = document.createElement('style');
  css.textContent = `.nl-gate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:#0d1733;overflow:auto}
.nl-gate form{width:min(360px,100%);display:grid;gap:10px;padding:24px;border-radius:14px;background:#fbf8f0;color:#0d1733;font-family:Sarabun,sans-serif}
.nl-gate h2{margin:0;font-family:Trirong,serif;font-size:20px}
.nl-gate label{display:grid;gap:4px;font-size:14px}
.nl-gate input{font:inherit;font-size:16px;padding:9px 10px;border:1px solid #d9d3c3;border-radius:8px;background:#fff;color:#0d1733}
.nl-gate button{font:inherit;padding:10px;border:0;border-radius:8px;cursor:pointer;background:#0d1733;color:#f0d28e}
.nl-gate button.alt{background:none;color:#8f6510;text-decoration:underline}
.nl-err{color:#a3271c;font-size:14px;min-height:1.2em;margin:0}
.nl-bar{position:fixed;right:10px;bottom:10px;z-index:50;display:flex;gap:6px;align-items:center;padding:6px 8px;border-radius:999px;background:#0d1733;color:#f0d28e;font:13px Sarabun,sans-serif;border:1px solid #b8903e}
.nl-bar button{font:inherit;border:0;background:none;color:inherit;cursor:pointer;text-decoration:underline}
@media print{.nl-bar{display:none}}`;
  document.head.append(css);

  // กล่องฟอร์มเดียวใช้ทั้งล็อกอิน ตั้งรหัสครั้งแรก และเปลี่ยนรหัส
  function gate(mode, onOk) {
    document.querySelector('.nl-gate')?.remove();
    const title = { login: 'เข้าสู่ระบบ', password: 'เปลี่ยนรหัสผ่าน' }[mode];
    const field = (label, name, type, auto) => `<label>${label}<input name="${name}" type="${type}" autocomplete="${auto}" required></label>`;
    const el = document.createElement('div'); el.className = 'nl-gate';
    el.innerHTML = `<form><h2>${title}</h2>
${mode === 'password' ? field('รหัสเดิม', 'old', 'password', 'current-password') : field('ยูส', 'id', 'text', 'username')}
${field(mode === 'login' ? 'รหัสผ่าน' : 'รหัสผ่านใหม่ (10 ตัวขึ้นไป)', 'password', 'password', mode === 'login' ? 'current-password' : 'new-password')}
${mode === 'login' ? '' : field('พิมพ์รหัสใหม่อีกครั้ง', 'again', 'password', 'new-password')}
<p class="nl-err" role="alert"></p><button>${title}</button>
${mode === 'password' ? '<button type="button" class="alt">ยกเลิก</button>' : ''}</form>`;
    if (mode === 'password') el.querySelector('.alt').onclick = () => el.remove();
    el.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target)), err = el.querySelector('.nl-err');
      if (v.again !== undefined && v.again !== v.password) { err.textContent = 'รหัสใหม่สองช่องไม่ตรงกัน'; return; }
      try { const u = await api(mode, 'POST', v); el.remove(); onOk?.(u); } catch (x) { err.textContent = x.message; }
    };
    document.body.append(el); el.querySelector('input').focus();
  }

  function signedIn(u) {
    me = u;
    const bar = document.createElement('div'); bar.className = 'nl-bar';
    bar.innerHTML = `<span></span><button>เปลี่ยนรหัส</button><button>ออก</button>`;
    bar.firstChild.textContent = u.name;
    const [pw, out] = bar.querySelectorAll('button');
    pw.onclick = () => gate('password');
    out.onclick = async () => { await api('logout', 'POST', {}); location.reload(); };
    document.body.append(bar);
    done();
  }
  // หมดเวลาระหว่างใช้งาน ให้ล็อกอินใหม่โดยไม่โหลดหน้า สิ่งที่พิมพ์ค้างไว้ไม่หาย
  const expired = e => { if (e.status === 401 && !document.querySelector('.nl-gate')) gate('login', () => refresh()); };

  const subs = [];
  const refresh = () => Promise.all(subs.map(f => f()));
  const collection = (c, order, n) => ({
    orderBy: (f, dir) => collection(c, [f, dir], n),
    limit: k => collection(c, order, k),
    onSnapshot(cb, fail) {
      let last, run = 0;
      const load = async () => {
        const seq = ++run;
        try {
          let d = await api('list/' + c);
          if (seq !== run) return;
          const text = JSON.stringify(d);
          if (text === last) return;
          last = text;
          if (order) d.sort((a, b) => (order[1] === 'desc' ? -1 : 1) * (a.data[order[0]] - b.data[order[0]]));
          cb({ docs: (n ? d.slice(0, n) : d).map(x => ({ id: x.id, data: () => structuredClone(x.data) })) });
        } catch (e) { expired(e); if (last === undefined && e.status !== 401) fail?.(e); }
      };
      subs.push(load); load();
    }
  });
  const write = async (path, method, body) => {
    try { await api('doc/' + path, method, body); } catch (e) { expired(e); throw e; }
    refresh();
  };
  setInterval(() => { if (me && !document.hidden) refresh(); }, 20000);
  addEventListener('focus', () => { if (me) refresh(); });

  const parts = {
    db: { collection, doc: p => ({ set: d => write(p, 'PUT', d), delete: () => write(p, 'DELETE', {}) }) },
    downloads: { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return { status: 'saved' }; } },
    user: { id: async () => me.id, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: NAMES[i] || 'ผู้ใช้' }])) }
  };
  window.claude = { use: async n => { await ready; return parts[n] || null; } };

  api('me').then(signedIn, () => gate('login', signedIn));
})();
