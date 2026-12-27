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
.nl-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;padding:8px 12px;background:#0d1733;color:#f0d28e;font:14px Sarabun,sans-serif;border-bottom:1px solid #b8903e}
.nl-bar span{margin-right:auto}
.nl-bar button{font:inherit;padding:6px 14px;border:1px solid #b8903e;border-radius:999px;background:none;color:inherit;cursor:pointer}
.nl-bar .nl-install{background:#f0d28e;color:#0d1733;font-weight:700}
@media (max-width:640px){.nl-bar{justify-content:center;gap:6px}.nl-bar span{margin-right:4px}.nl-bar button{padding:5px 10px}}
@media print{.nl-bar{display:none}}`;
  document.head.append(css);

  // ปุ่มติดตั้งลงเครื่อง: Android และคอมใช้หน้าต่างของเบราว์เซอร์ ส่วน iPhone ต้องกดเพิ่มเอง
  let prompt = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
  addEventListener('appinstalled', () => document.querySelectorAll('.nl-install').forEach(b => b.remove()));
  async function install() {
    if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return; }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    alert(/Line\/|FBAN|FBAV/.test(navigator.userAgent) ? 'เปิดลิงก์นี้ใน Safari หรือ Chrome ก่อน แล้วกดติดตั้งอีกครั้ง'
      : ios ? 'ใน Safari กดปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"' : 'เปิดเมนูของเบราว์เซอร์ (⋮) แล้วเลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"');
  }
  function installButton(box, cls) {
    if (installed()) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'nl-install ' + cls; b.textContent = 'ติดตั้งแอปลงเครื่อง'; b.onclick = install; box.append(b);
  }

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
    if (mode === 'login') installButton(el.querySelector('form'), 'alt');
    document.body.append(el); el.querySelector('input').focus();
  }

  // ลายเซ็นเก็บในฐานข้อมูล เห็นได้เฉพาะคนที่ล็อกอิน ไม่อยู่ในไฟล์หน้าเว็บ
  let signText;
  async function loadSign() {
    const { url } = await api('sign');
    if (url === signText) return;
    signText = url;
    if (!url) window.SIGN = null;
    else { const i = new Image(); i.src = url; await i.decode(); window.SIGN = { url, w: i.width, h: i.height }; }
    dispatchEvent(new Event('bpk-sign'));
  }
  // ตัดขอบว่าง ลบพื้นขาว และย่อรูปก่อนเก็บ
  async function clean(file) {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1200 / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, c.width, c.height);
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
    let l = c.width, t = c.height, r = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) {
      const light = Math.min(d[i], d[i + 1], d[i + 2]);
      if (light > 200) d[i + 3] = Math.round(d[i + 3] * Math.max(0, 235 - light) / 35);
      if (d[i + 3] > 40) { const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
    }
    if (r <= l || b <= t) throw new Error('ไม่พบลายเส้นในรูป');
    x.putImageData(img, 0, 0);
    const w = r - l + 1, h = b - t + 1, f = Math.min(1, 600 / w), o = document.createElement('canvas');
    o.width = Math.round(w * f); o.height = Math.round(h * f);
    o.getContext('2d').drawImage(c, l, t, w, h, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  function pickSign() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => {
      try { await api('sign', 'PUT', { url: await clean(i.files[0]) }); await loadSign(); alert('บันทึกลายเซ็นแล้ว'); }
      catch (e) { alert(e.message); }
    };
    i.click();
  }

  function signedIn(u) {
    me = u;
    const bar = document.createElement('div'); bar.className = 'nl-bar';
    bar.innerHTML = `<span></span><button>อัปโหลดลายเซ็น</button><button>เปลี่ยนรหัส</button><button>ออก</button>`;
    bar.firstChild.textContent = u.name;
    const [sg, pw, out] = bar.querySelectorAll('button');
    sg.onclick = pickSign;
    pw.onclick = () => gate('password');
    out.onclick = async () => { await api('logout', 'POST', {}); location.reload(); };
    installButton(bar, '');
    document.body.prepend(bar);
    done();
    loadSign().catch(() => {});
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
  addEventListener('focus', () => { if (me) { refresh(); loadSign().catch(() => {}); } });

  const parts = {
    db: { collection, doc: p => ({ set: d => write(p, 'PUT', d), delete: () => write(p, 'DELETE', {}) }) },
    downloads: { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return { status: 'saved' }; } },
    user: { id: async () => me.id, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: NAMES[i] || 'ผู้ใช้' }])) }
  };
  window.claude = { use: async n => { await ready; return parts[n] || null; } };

  api('me').then(signedIn, () => gate('login', signedIn));
})();
