// ตัวจำลอง window.claude สำหรับทดสอบในเครื่องเท่านั้น เก็บข้อมูลใน localStorage
// ห้ามใช้กับงานจริง: ไม่มีล็อกอิน และข้อมูลไม่ถูกแชร์ให้ผู้ใช้อื่น
(() => {
  const KEY = 'bpk-mock', all = JSON.parse(localStorage.getItem(KEY) || '{}'), subs = [];
  const list = (c, o, n) => {
    let d = Object.entries(all).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.split('/')[1], data: () => JSON.parse(JSON.stringify(v)) }));
    if (o) d.sort((a, b) => (o[1] === 'desc' ? -1 : 1) * (a.data()[o[0]] - b.data()[o[0]]));
    return { docs: n ? d.slice(0, n) : d };
  };
  const changed = () => { localStorage.setItem(KEY, JSON.stringify(all)); subs.forEach(f => setTimeout(f)); };
  const collection = (c, o, n) => ({
    orderBy: (f, dir) => collection(c, [f, dir], n), limit: k => collection(c, o, k),
    onSnapshot(cb) { const f = () => cb(list(c, o, n)); subs.push(f); setTimeout(f); }
  });
  const parts = {
    db: { collection, doc: p => ({ set: async d => { all[p] = JSON.parse(JSON.stringify(d)); changed(); }, delete: async () => { delete all[p]; changed(); } }) },
    downloads: { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); return { status: 'saved' }; } },
    user: { id: async () => 'u_test', can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: 'ผู้ทดสอบ' }])) }
  };
  window.claude = { use: async n => parts[n] || null };
})();
