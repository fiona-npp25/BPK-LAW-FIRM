{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const MON = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thDate = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? `${+m[3]} ${MON[m[2] - 1]} พ.ศ. ${+m[1] + 543}` : ''; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const thTime = t => new Date(t).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const TYPE = { village: 'หมู่บ้าน', condo: 'คอนโด' }, STAT = { draft: 'ฉบับร่าง', sent: 'ส่งแล้ว', signed: 'ลงนามแล้ว', paid: 'ชำระแล้ว' };
const LONG = { village: 'หมู่บ้านจัดสรร', condo: 'อาคารชุด' };
const KIND = {
  quote: { tab: 'quotes', name: 'ใบเสนอราคา', pre: 'BPK', st: ['draft', 'sent'], next: ['contract', 'invoice', 'claim'] },
  contract: { tab: 'contracts', name: 'สัญญาจ้าง', pre: 'BPK-CON', st: ['draft', 'sent', 'signed'], next: ['invoice', 'claim'] },
  invoice: { tab: 'invoices', name: 'ใบเรียกเก็บค่าวิชาชีพ', pre: 'BPK-INV', st: ['draft', 'sent', 'paid'], next: ['receipt'] },
  claim: { tab: 'claims', name: 'ใบขอเบิกค่าใช้จ่าย', title: 'ใบขอเบิกค่าธรรมเนียมศาลและค่าเดินทาง', pre: 'BPK-EXP', st: ['draft', 'sent', 'paid'], next: ['receipt'] },
  receipt: { tab: 'receipts', name: 'ใบเสร็จรับเงิน', pre: 'BPK-RC', st: ['draft', 'sent'], next: [] }
};
const TABS = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v.tab, k])), PAGES = ['home', 'report', 'income', 'activity', 'backup'];
const IC = (() => {
  const g = 'fill="none" stroke="#ddb967" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', w = s => `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`, doc = `<path ${g} d="M11 5h19l8 8v30H11zM30 5v8h8"/>`;
  return { quote: w(doc + `<path ${g} d="M18 22h13M18 29h13M18 36h7"/>`), contract: w(`<path ${g} d="M9 5h21v18M9 5v38h13M15 14h9M15 21h7"/><path d="M41 21l5 5-15 15-7 2 2-7z" fill="#fbf8f0" stroke="#ddb967" stroke-width="2"/>`),
    invoice: w(`<path ${g} d="M5 12h38v26H5z"/><path ${g} d="M5 13l19 15 19-15"/><circle cx="38" cy="36" r="8" fill="#ddb967"/><path d="M38 31v10M35 33h4.500a1.800 1.800 0 010 3.500H35h5a1.800 1.800 0 010 3.500H35z" stroke="#0d1733" stroke-width="1.600" fill="none"/>`),
    claim: w(`<path d="M24 5l19 10H5z" fill="#ddb967"/><path ${g} d="M10 20v16M19 20v16M29 20v16M38 20v16M6 41h36"/>`), receipt: w(`<path ${g} d="M11 5h26v38l-4.300-4-4.300 4-4.400-4-4.400 4-4.300-4-4.300 4z"/><path d="M17 21l5 5 10-10" fill="none" stroke="#fbf8f0" stroke-width="4"/>`) };
})();
const icon = (k, s) => `<span class="ic ${s || ''}">${IC[k]}</span>`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const CAT = { court: 'ค่าธรรมเนียมศาล', travel: 'ค่าเดินทาง', other: 'อื่น ๆ' };
const title = q => KIND[q.kind].title || KIND[q.kind].name;

let quotes = [], logs = [], cur = null, dirty = false, view = 'home', db = null, dl = null, user = null, me = null, names = {}, loaded = false;

/* ---------- เอกสาร ---------- */
const FIRM = { signer: 'นายพศวัต แก้วใส', signerTitle: 'ทนายความ', addr: '11/17 ซ.ร่มเย็น 4 ต.บางปรอก อ.เมือง จ.ปทุมธานี 12000', tel: '090-4618230', email: 'Bpklawfirm@gmail.com' };
const PRICES = () => ({
  letters: [{ t: 'ค่าทนายความออกหนังสือทวงถาม และคัดทะเบียนราษฎร', p: '300' }, { t: 'ค่าดำเนินการเพิ่มเติม กรณีต้องออกหนังสือทวงถามอีกหนึ่งฉบับ*', p: '100' }],
  letterNote: '*หากบุคคลใดไม่ได้มีภูมิลำเนาอยู่ ณ {โครงการ} จะต้องออกหนังสือทวงถามเพิ่มเติมอีกหนึ่งฉบับ ไปยังภูมิลำเนาที่ปรากฏในทะเบียนราษฎร',
  cases: [{ t: 'ไม่เกิน 10 คดี', p: '10000' }, { t: '11 ถึง 19 คดี', p: '' }, { t: 'ตั้งแต่ 20 คดีขึ้นไป', p: '9000' }, { t: 'ตั้งแต่ 30 คดีขึ้นไป', p: '8000' }],
  incl: 'ค่าใช้จ่ายทั้งหมดแล้ว เช่น ค่าเดินทาง ค่าที่พัก ค่าฤชาธรรมเนียมศาล', excl: 'ค่านำส่งคำบังคับ'
});
const MORE = {
  quote: () => ({ ...PRICES(), subject: 'เสนอราคาการฟ้องร้องดำเนินคดีเรียกค่าส่วนกลาง',
    court: 'คดีค่าส่วนกลางเป็นประเภทคดีผู้บริโภค ตามกฎหมายต้องฟ้องร้องดำเนินคดี ณ ภูมิลำเนาของลูกหนี้เท่านั้น',
    pay: 'เงื่อนไขการชำระเป็นไปตามการตกลง\nค่าบริการข้างต้นรวมราคาหัก ณ ที่จ่าย 3 เปอร์เซ็นต์',
    steps: [{ t: 'ออกหนังสือทวงถาม', d: 'จัดส่งหนังสือทวงถามไปยังภูมิลำเนาที่ปรากฏในทะเบียนราษฎรของลูกหนี้แต่ละราย', w: 'ภายใน 15 วันทำการ' }, { t: 'ฟ้องร้องดำเนินคดี', d: 'ตรวจสอบภูมิลำเนาลูกหนี้ เตรียมเอกสาร และยื่นฟ้องต่อศาลที่อยู่ในเขตอำนาจ', w: 'ภายใน 30 วันทำการ' }, { t: 'สิ้นสุดกระบวนการ', d: 'เมื่อศาลชั้นต้นมีคำพิพากษา และทนายความได้นำส่งสำเนาคำพิพากษาให้แก่ทางนิติบุคคลฯ', w: '' }],
    stepNote: '*นับแต่วันที่ได้รับเอกสารและข้อมูลครบถ้วนจากทางผู้ว่าจ้าง', extra: '' }),
  contract: () => ({ ...PRICES(), subject: 'จ้างทวงถามและดำเนินคดีเรียกค่าส่วนกลาง', place: '', custRep: '',
    clauses: [
      { t: 'ขอบเขตงาน', d: 'ผู้ว่าจ้างตกลงจ้าง และผู้รับจ้างตกลงรับจ้างออกหนังสือทวงถาม และฟ้องร้องดำเนินคดีในศาลชั้นต้นเพื่อเรียกค่าส่วนกลางค้างชำระ ตามรายชื่อลูกหนี้ที่ผู้ว่าจ้างส่งให้เป็นหนังสือ' },
      { t: 'ค่าจ้าง', d: 'ผู้ว่าจ้างตกลงชำระค่าจ้างตามจำนวนรายชื่อและจำนวนคดีที่มอบหมายจริง ในอัตราดังนี้', fee: true },
      { t: 'การชำระค่าจ้าง', d: 'ผู้ว่าจ้างจะชำระค่าจ้างภายใน [ระบุจำนวนวัน] วัน นับแต่วันที่ได้รับใบเรียกเก็บค่าวิชาชีพ การหักภาษี ณ ที่จ่ายให้เป็นไปตามกฎหมาย' },
      { t: 'ระยะเวลาดำเนินงาน', d: 'ผู้รับจ้างจะส่งหนังสือทวงถามภายใน 15 วันทำการ และยื่นฟ้องต่อศาลที่อยู่ในเขตอำนาจภายใน 30 วันทำการ นับแต่วันที่ได้รับเอกสารและข้อมูลครบถ้วนจากผู้ว่าจ้าง' },
      { t: 'หน้าที่ของผู้ว่าจ้าง', d: 'ผู้ว่าจ้างจะส่งมอบเอกสารและข้อมูลที่ถูกต้องครบถ้วน และแจ้งผู้รับจ้างโดยเร็วเมื่อลูกหนี้รายใดชำระหนี้หรือขอเจรจา' },
      { t: 'หน้าที่ของผู้รับจ้าง', d: 'ผู้รับจ้างจะดำเนินงานตามมาตรฐานวิชาชีพทนายความ รายงานความคืบหน้าให้ผู้ว่าจ้างทราบ และเก็บรักษาข้อมูลของผู้ว่าจ้างและลูกหนี้เป็นความลับ โดยใช้เพื่องานตามสัญญานี้เท่านั้น' },
      { t: 'การบอกเลิกสัญญา', d: 'ฝ่ายหนึ่งฝ่ายใดบอกเลิกสัญญาได้โดยแจ้งเป็นหนังสือล่วงหน้าไม่น้อยกว่า [ระบุจำนวนวัน] วัน และผู้ว่าจ้างจะชำระค่าจ้างสำหรับงานที่ผู้รับจ้างทำเสร็จแล้วก่อนวันเลิกสัญญา' },
      { t: 'การสิ้นสุดงาน', d: 'งานในแต่ละคดีสิ้นสุดเมื่อศาลชั้นต้นมีคำพิพากษา และผู้รับจ้างได้ส่งสำเนาคำพิพากษาให้แก่ผู้ว่าจ้างแล้ว' }
    ], closing: 'สัญญานี้ทำขึ้นเป็นสองฉบับมีข้อความถูกต้องตรงกัน ทั้งสองฝ่ายได้อ่านและเข้าใจข้อความโดยตลอดแล้ว จึงลงลายมือชื่อไว้เป็นสำคัญต่อหน้าพยาน และเก็บไว้ฝ่ายละหนึ่งฉบับ' }),
  invoice: () => ({ subject: 'เรียกเก็บค่าวิชาชีพทนายความ', due: '', wht: false, ...payTo(), bank: '', notes: '', items: [{ t: 'ค่าทนายความออกหนังสือทวงถาม และคัดทะเบียนราษฎร', n: '', p: '300' }, { t: 'ค่าดำเนินคดีในศาลชั้นต้น', n: '', p: '' }] }),
  claim: () => ({ subject: 'ขอเบิกค่าธรรมเนียมศาลและค่าเดินทาง', caseNo: '', ...payTo(), bank: '', notes: '', items: [{ d: '', c: 'court', t: '', p: '' }, { d: '', c: 'travel', t: '', p: '' }] }),
  receipt: () => ({ subject: '', payDate: today(), method: 'โอนเงิน', wht: false, notes: '', items: [{ t: '', n: '1', p: '' }] })
};
const SVC = { estate: 'จัดการมรดก', suit: 'ฟ้องร้องคดี', enforce: 'บังคับคดี' };
const legal = q => !!SVC[q.svc] && !q.staged;
// บังคับคดีค่าส่วนกลาง 2 ขั้นตอน ตามแบบของสำนักงาน
const ENFORCE = () => ({ staged: true, subject: 'เสนอราคาการบังคับคดีเรียกค่าส่วนกลาง',
  head1: 'ขั้นตอนที่ 1 สืบทรัพย์เพื่อเตรียมบังคับคดี', fees1: [{ t: 'ค่าวิชาชีพสืบทรัพย์เพื่อเตรียมบังคับคดี', p: '10000' }], excl1: 'ค่าขอออกคำบังคับและส่งคำบังคับ ประมาณ 2,000 บาท',
  head2: 'ขั้นตอนที่ 2 ยึดหรืออายัดทรัพย์สิน', fees2: [{ t: 'ค่าวิชาชีพนำยึดหรืออายัดทรัพย์สินที่พบจากขั้นตอนที่ 1', p: '20000' }], excl2: 'ค่าธรรมเนียมและค่าใช้จ่ายในการยึดหรืออายัดทรัพย์สินซึ่งเป็นไปตามอัตราที่กรมบังคับคดีกำหนดและแตกต่างกันในแต่ละคดี โดยทนายความจะจัดส่งใบเบิกค่าใช้จ่ายให้อีกครั้งเมื่อดำเนินการในขั้นตอนนี้',
  pay: 'เงื่อนไขการชำระเป็นไปตามการตกลง\nค่าบริการข้างต้นรวมราคาหัก ณ ที่จ่าย 3 เปอร์เซ็นต์\nขั้นตอนที่ 2 จะดำเนินการเมื่อพบทรัพย์สินของลูกหนี้จากขั้นตอนที่ 1',
  fees: [], letters: [], cases: [], steps: [], letterNote: '', incl: '', excl: '', court: '', stepNote: '', extra: '', caseName: '', detail: '' });
const CASES = ['คดีหมิ่นประมาท', 'คดีอาญา', 'คดีแพ่ง'];
const LEGAL = {
  estate: { subject: 'เสนอราคาค่าบริการจัดการมรดก', fees: ['ค่าวิชาชีพทนายความ ยื่นคำร้องขอตั้งผู้จัดการมรดก', 'ค่าธรรมเนียมศาลและค่าประกาศ'], steps: [['ตรวจสอบเอกสาร', 'ตรวจสอบเอกสารของเจ้ามรดก ทายาท และรายการทรัพย์มรดก'], ['ยื่นคำร้อง', 'จัดทำและยื่นคำร้องขอตั้งผู้จัดการมรดกต่อศาลที่มีเขตอำนาจ'], ['ไต่สวนคำร้อง', 'นำพยานเข้าไต่สวน และติดตามจนศาลมีคำสั่ง']] },
  suit: { subject: 'เสนอราคาค่าบริการว่าความ', fees: ['ค่าวิชาชีพทนายความ คดีในศาลชั้นต้น'], steps: [['ตรวจสอบข้อเท็จจริง', 'รับฟังข้อเท็จจริง ตรวจพยานหลักฐาน และให้ความเห็นทางกฎหมาย'], ['ดำเนินคดี', 'จัดทำคำคู่ความ ยื่นต่อศาล และว่าความตามกระบวนพิจารณา'], ['สิ้นสุดกระบวนการ', 'เมื่อศาลชั้นต้นมีคำพิพากษา']] },
  enforce: { subject: 'เสนอราคาค่าบริการบังคับคดี', fees: ['ค่าวิชาชีพดำเนินการบังคับคดี', 'ค่าธรรมเนียมและค่าใช้จ่ายในการบังคับคดี'], steps: [['ตรวจสอบคำพิพากษา', 'ตรวจคำพิพากษา คำบังคับ และขอออกหมายบังคับคดี'], ['สืบทรัพย์', 'ตรวจสอบทรัพย์สินของลูกหนี้ตามคำพิพากษา'], ['ยึดหรืออายัด', 'ยื่นคำขอต่อเจ้าพนักงานบังคับคดีและติดตามผล']] }
};
const legalQuote = svc => ({ subject: LEGAL[svc].subject, caseName: '', detail: '', fees: LEGAL[svc].fees.map(t => ({ t, p: '' })), letters: [], cases: [], letterNote: '', incl: '', excl: '', court: '', pay: 'เงื่อนไขการชำระเป็นไปตามการตกลง', steps: LEGAL[svc].steps.map(([t, d]) => ({ t, d, w: '' })), stepNote: '', extra: '' });
// บัญชีรับชำระ: ใช้ค่าจากใบล่าสุดที่บันทึกเลขบัญชีไว้ จึงกรอกเพียงครั้งเดียว
function payTo() { const q = quotes.find(x => x.bankNo); return { bankName: q?.bankName || 'ธนาคารกรุงเทพ', bankAcc: q?.bankAcc || 'นายพศวัต แก้วใส', bankNo: q?.bankNo || '' }; }
const blank = (type, kind = 'quote', svc = '') => ({ kind, type, svc, status: 'draft', no: nextNo(kind), date: today(), sentDate: '', channel: '', project: '', ref: '', custAddr: '', custTax: '', firmTax: '', ...MORE[kind](), ...(kind === 'quote' && SVC[svc] ? svc === 'enforce' ? ENFORCE() : legalQuote(svc) : {}), ...FIRM });
function nextNo(kind = 'quote') {
  const y = new Date().getFullYear() + 543, p = `${KIND[kind].pre}-${y}-`;
  return p + String(Math.max(0, ...quotes.filter(q => q.no.startsWith(p)).map(q => parseInt(q.no.slice(p.length), 10) || 0)) + 1).padStart(3, '0');
}
// ออกเอกสารต่อจากใบเดิม
function derive(q, kind) {
  const n = blank(q.type, kind, q.svc);
  if (q.staged) n.staged = true;
  for (const k of ['project', 'custAddr', 'custTax', 'firmTax', ...Object.keys(FIRM)]) n[k] = q[k] || n[k];
  n.ref = q.no;
  if (kind === 'contract') for (const k of ['letters', 'letterNote', 'cases', 'incl', 'excl']) n[k] = clone(q[k]);
  if (kind === 'invoice' && q.letters) n.items = [...q.letters.filter(r => !r.free).map(r => ({ t: r.t.replace(/\*$/, ''), n: '', p: r.p || '' })), { t: 'ค่าดำเนินคดีในศาลชั้นต้น', n: '', p: '' }];
  if (kind === 'invoice' && legal(q) && q.fees) n.items = q.fees.filter(r => !r.free).map(r => ({ t: r.t, n: '1', p: r.p || '' }));
  if (kind === 'invoice' && q.staged) n.items = [...q.fees1, ...q.fees2].filter(r => !r.free).map(r => ({ t: r.t, n: '1', p: r.p || '' }));
  if (kind === 'receipt') { n.items = q.items.map(r => ({ t: q.kind === 'claim' ? [CAT[r.c], r.t].filter(Boolean).join(' ') : r.t, n: q.kind === 'claim' ? '1' : r.n, p: r.p })); n.wht = !!q.wht; }
  return n;
}
const full = q => legal(q) ? q.project || '[ชื่อลูกค้า]' : LONG[q.type] + (q.project || '[ชื่อโครงการ]');
const cust = q => legal(q) ? full(q) : 'นิติบุคคล' + full(q);
const fill = (q, s) => String(s || '').replaceAll('{โครงการ}', full(q));
const num = p => { const n = parseFloat(String(p ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const price = r => r.free ? 'ฟรี' : num(r.p) === null ? '[รอระบุราคา]' : (r.lump ? 'เหมาจ่าย ' : '') + num(r.p).toLocaleString('en-US');
const tbd = r => !r.free && num(r.p) === null;
const money = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amt = r => Math.round((num(r.p) || 0) * ('n' in r ? num(r.n) || 0 : 1) * 100) / 100;
function sum(q) { const t = Math.round((q.items || []).reduce((a, r) => a + amt(r), 0) * 100) / 100, w = q.wht ? Math.round(t * 3) / 100 : 0; return { t, w, net: Math.round((t - w) * 100) / 100 }; }
function baht(v) {
  const D = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'], U = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
  const read = (n, hi) => { if (n >= 1e6) return read(Math.floor(n / 1e6)) + 'ล้าน' + read(n % 1e6, true); const s = String(n); return n ? [...s].map((c, i) => { const p = s.length - 1 - i; return c === '0' ? '' : p === 0 && c === '1' && (n > 1 || hi) ? 'เอ็ด' : p === 1 && c === '1' ? 'สิบ' : p === 1 && c === '2' ? 'ยี่สิบ' : D[c] + U[p]; }).join('') : ''; };
  const s = Math.round(v * 100), b = Math.floor(s / 100), c = s % 100;
  return (b ? read(b) + 'บาท' : c ? '' : 'ศูนย์บาท') + (c ? read(c) + 'สตางค์' : 'ถ้วน');
}
const linesOf = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

const dots = k => '.'.repeat(k), DAY = 'วันที่ ........ / ........ / ............', NAME = `( ${dots(42)} )`, POS = `ตำแหน่ง ${dots(36)}`;
function model(q) {
  const parts = []; let n = 1; const add = (h, o) => parts.push({ h: h && `${n++}. ${h}`, ...o });
  const rates = (h, u, r) => ({ cols: [[h, 70], [u, 30, 1]], rows: r.map(x => [x.t, price(x)]) });
  const me = ['ขอแสดงความนับถือ', `( ${q.signer} )`, q.signerTitle, DAY], M = { left: [], right: [['เลขที่', q.no], ['วันที่', thDate(q.date)]], parts };
  const to = [['เรียน', (legal(q) ? '' : 'คณะกรรมการ') + cust(q)]], info = (...a) => a.filter(r => r[1]);
  if (q.ref) M.right.push(['อ้างอิง', q.ref]);
  if (q.kind === 'quote' && q.staged) {
    M.left = [['เรื่อง', q.subject], ...to];
    for (const i of [1, 2]) if (q['fees' + i].length) { add(q['head' + i], { table: rates('รายการ', 'ค่าวิชาชีพ (บาท)', q['fees' + i]) }); parts.push({ dl: info(['ราคานี้ไม่รวม', q['excl' + i]]) }); }
    if (linesOf(q.pay).length) add('เงื่อนไขการชำระค่าบริการวิชาชีพ', { list: linesOf(q.pay) });
    if (linesOf(q.extra).length) add('ข้อเสนอเพิ่มเติม', { list: linesOf(q.extra) });
    M.end = 'จึงเรียนมาเพื่อโปรดพิจารณา'; M.signs = [['ผู้อนุมัติ / ผู้ว่าจ้าง', NAME, POS, DAY], me];
  } else if (q.kind === 'quote' && legal(q)) {
    M.left = [['เรื่อง', q.subject], ...to];
    add('รายละเอียดงาน', { text: q.detail || '', dl: info(['ประเภทงาน', SVC[q.svc]], ['ประเภทคดี', q.caseName], ['ศาลหรือหน่วยงาน', q.court]) });
    if (q.fees.length) add('ค่าบริการ', { table: rates('รายการ', 'จำนวนเงิน (บาท)', q.fees) });
    add('', { dl: info(['ราคานี้รวม', q.incl], ['ราคานี้ไม่รวม', q.excl]) });
    if (linesOf(q.pay).length) add('เงื่อนไขการชำระค่าบริการวิชาชีพ', { list: linesOf(q.pay) });
    if (q.steps.length) add('รายละเอียดการดำเนินงาน', { table: { bold: 0, cols: [['ขั้นตอน', 23], ['การดำเนินงาน', 50], ['ระยะเวลา', 27]], rows: q.steps.map(s => [s.t, s.d, s.w]) }, note: q.stepNote });
    if (linesOf(q.extra).length) add('ข้อเสนอเพิ่มเติม', { list: linesOf(q.extra) });
    M.end = 'จึงเรียนมาเพื่อโปรดพิจารณา'; M.signs = [['ผู้อนุมัติ / ผู้ว่าจ้าง', NAME, POS, DAY], me];
  } else if (q.kind === 'quote') {
    M.left = [['เรื่อง', q.subject], ...to];
    if (q.letters.length) add('ขั้นตอนการออกหนังสือทวงถาม', { table: rates('รายการ', 'ราคาต่อรายชื่อ (บาท)', q.letters), note: fill(q, q.letterNote) });
    if (q.cases.length) add('ขั้นตอนการฟ้องร้องดำเนินคดีเรียกค่าส่วนกลาง', { table: rates('ค่าดำเนินคดีในศาลชั้นต้น', 'ราคาต่อคดี (บาท)', q.cases) });
    add('', { dl: info(['ราคานี้รวม', q.incl], ['ราคานี้ไม่รวม', q.excl], ['ศาลที่ยื่นฟ้อง', q.court]) });
    if (linesOf(q.pay).length) add('เงื่อนไขการชำระค่าบริการวิชาชีพ', { list: linesOf(q.pay) });
    if (q.steps.length) add('รายละเอียดการดำเนินงาน', { table: { bold: 0, cols: [['ขั้นตอน', 23], ['การดำเนินงาน', 50], ['ระยะเวลา' + (q.stepNote ? '*' : ''), 27]], rows: q.steps.map(s => [s.t, s.d, s.w]) }, note: q.stepNote });
    if (linesOf(q.extra).length) add('ข้อเสนอเพิ่มเติม', { list: linesOf(q.extra) });
    M.end = 'จึงเรียนมาเพื่อโปรดพิจารณา'; M.signs = [['ผู้อนุมัติ / ผู้ว่าจ้าง', NAME, POS, DAY], me];
  } else if (q.kind === 'contract') {
    M.left = [['เรื่อง', q.subject]];
    add('', { text: `สัญญาฉบับนี้ทำขึ้นเมื่อวันที่ ${thDate(q.date)} ณ ${q.place || dots(50)} ระหว่าง ${cust(q)} สำนักงานตั้งอยู่ที่ ${q.custAddr || dots(70)} โดย ${q.custRep || dots(50)} ผู้มีอำนาจกระทำการแทน ซึ่งต่อไปในสัญญานี้เรียกว่า "ผู้ว่าจ้าง" ฝ่ายหนึ่ง กับ BPK LAW FIRM สำนักงานตั้งอยู่ที่ ${q.addr} โดย ${q.signer} ${q.signerTitle} ซึ่งต่อไปในสัญญานี้เรียกว่า "ผู้รับจ้าง" อีกฝ่ายหนึ่ง ทั้งสองฝ่ายตกลงทำสัญญากันดังต่อไปนี้` });
    for (const c of q.clauses) {
      add(c.t, { text: c.d }); parts.at(-1).h = `ข้อ ${n - 1}. ${c.t}`;
      if (c.fee) { if (q.letters.length) parts.push({ table: rates('ค่าออกหนังสือทวงถาม', 'ราคาต่อรายชื่อ (บาท)', q.letters), note: fill(q, q.letterNote) }); if (q.cases.length) parts.push({ table: rates('ค่าดำเนินคดีในศาลชั้นต้น', 'ราคาต่อคดี (บาท)', q.cases) }); parts.push({ dl: info(['ราคานี้รวม', q.incl], ['ราคานี้ไม่รวม', q.excl]) }); }
    }
    M.end = q.closing; M.signs = [['ผู้ว่าจ้าง', NAME, POS], ['ผู้รับจ้าง', `( ${q.signer} )`, q.signerTitle], ['พยาน', NAME], ['พยาน', NAME]];
  } else {
    const s = sum(q), claim = q.kind === 'claim', rc = q.kind === 'receipt';
    M.left = rc ? [['ได้รับเงินจาก', cust(q)]] : [['เรื่อง', q.subject], ...to];
    if (q.custAddr) M.left.push(['ที่อยู่', q.custAddr]); if (q.custTax) M.left.push([rc ? 'เลขผู้เสียภาษีผู้จ่าย' : 'เลขผู้เสียภาษี', q.custTax]);
    if (q.kind === 'invoice' && q.due) M.right.push(['ครบกำหนด', thDate(q.due)]);
    if (claim && q.caseNo) M.left.push(['เลขคดี', q.caseNo]);
    const foot = [['รวมเป็นเงิน', money(s.t)]]; if (q.wht) foot.push(['หักภาษี ณ ที่จ่าย 3%', '-' + money(s.w)], [rc ? 'รับเงินสุทธิ' : 'ยอดชำระสุทธิ', money(s.net)]);
    const table = claim ? { cols: [['วันที่', 18], ['ประเภท', 24], ['รายละเอียด', 32], ['จำนวนเงิน (บาท)', 26, 1]], rows: q.items.map(r => [r.d ? `${+r.d.slice(8)} ${SHORT[r.d.slice(5, 7) - 1]} ${+r.d.slice(0, 4) + 543}` : '', CAT[r.c], r.t, tbd(r) ? '[ระบุ]' : money(amt(r))]) }
      : { cols: [['รายการ', 41], ['จำนวน', 13, 1], ['ราคาต่อหน่วย', 21, 1], ['จำนวนเงิน (บาท)', 25, 1]], rows: q.items.map(r => [r.t, num(r.n) === null ? '[ระบุ]' : num(r.n).toLocaleString('en-US'), tbd(r) ? '[ระบุ]' : money(num(r.p)), money(amt(r))]) };
    parts.push({ table: { ...table, foot }, words: `(${baht(s.net)})`, pay: !rc && (q.bankName || q.bankAcc || q.bankNo) ? [['ธนาคาร', q.bankName || '-'], ['ชื่อบัญชี', q.bankAcc || '-'], ['เลขที่บัญชี', q.bankNo || '[ระบุเลขที่บัญชี]']] : null });
    parts.push({ dl: info(...(rc ? [['วิธีชำระ', q.method], ['วันที่รับเงิน', thDate(q.payDate)]] : [['ช่องทางชำระอื่น', q.bank]]), ['หมายเหตุ', q.notes], ['เลขผู้เสียภาษีผู้รับเงิน', q.firmTax]) });
    M.end = rc ? '' : claim ? 'จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ' : 'จึงเรียนมาเพื่อโปรดดำเนินการชำระค่าวิชาชีพ';
    M.signs = rc ? [['ผู้รับเงิน', `( ${q.signer} )`, q.signerTitle, DAY]] : claim ? [['ผู้อนุมัติ', NAME, POS, DAY], ['ผู้ขอเบิก', `( ${q.signer} )`, q.signerTitle, DAY]] : [['ผู้รับเอกสาร', NAME, POS, DAY], me];
  }
  M.parts = parts.filter(p => !p.dl || p.dl.length); return M;
}
// ใส่ลายเซ็นเฉพาะช่องของทนายเจ้าของลายเซ็น และเอกสารที่ไม่ได้เลือกปิด
const signed = (q, s) => !!window.SIGN && q.sig !== 'no' && q.signer === FIRM.signer && s[1] === `( ${q.signer} )`;
addEventListener('bpk-sign', () => later());
function blocks(q) {
  const m = model(q), rows = a => a.map(([l, v]) => `<b>${esc(l)}</b><span>${esc(v)}</span>`).join('');
  const out = [`<div class="ser ttl">${title(q)}</div><div class="orn"></div><div class="meta"><div>${rows(m.left)}</div><div>${rows(m.right)}</div></div>`];
  for (const p of m.parts) {
    let h = p.h ? `<h3>${esc(p.h).replace(/^(ข้อ )?\d+\./, x => `<i>${x}</i>`)}</h3>` : '';
    if (p.text) h += `<div style="text-indent:48px;white-space:pre-line">${esc(p.text)}</div>`;
    if (p.table) { const t = p.table, N = t.cols.length; h += `<table><thead><tr>${t.cols.map(c => `<th class="${c[2] ? 'n' : ''}" style="width:${c[1]}%">${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((v, i) => `<td class="${t.cols[i][2] ? 'n' : ''}${/^\[/.test(v) ? ' tbd' : ''}"${t.bold === i ? ' style="font-weight:600"' : ''}>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` + (t.foot ? `<div class="ftr">${p.pay ? `<div class="bk"><b>โอนชำระเข้าบัญชี</b>${p.pay.map(([a, b]) => `<span>${a}</span><span${b[0] === '[' ? ' style="color:#7a560c"' : ''}>${esc(b)}</span>`).join('')}</div>` : '<div></div>'}<div><div class="tot">${t.foot.map(f => `<span>${esc(f[0])}</span><b>${esc(f[1])}</b>`).join('')}</div><div class="wd">${esc(p.words)}</div></div></div>` : ''); }
    if (p.note) h += `<div class="sm">${esc(p.note)}</div>`;
    if (p.list) h += p.list.map(x => `<div>•&nbsp; ${esc(x)}</div>`).join('');
    if (p.dl) h += `<dl>${p.dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
    out.push(h);
  }
  out.push((m.end ? `<div style="text-indent:48px">${esc(m.end)}</div>` : '') + `<div class="sg${m.signs.length === 1 ? ' one' : ''}${q.kind === 'quote' ? '' : ' low'}">${m.signs.map(s => `<div><b>${esc(s[0])}</b><div class="ln">${signed(q, s) ? `<img class="sig" src="${window.SIGN.url}" alt="ลายเซ็น">` : ''}</div>${s.slice(1).map(x => `<div>${esc(x)}</div>`).join('')}</div>`).join('')}</div>`);
  return out;
}
function build(q) {
  const lab = $('lab');
  lab.innerHTML = `<div class="sheet" style="height:auto;overflow:visible"><div style="width:674px">${blocks(q).map(b => `<div class="blk${q.staged ? ' tight' : ''}">${b}</div>`).join('')}</div></div>`;
  const pages = [[]], todo = [...lab.querySelectorAll('.blk')]; let room = 852;
  const turn = () => { pages.push([]); room = 910; };
  while (todo.length) {
    const b = todo.shift(), h = b.offsetHeight, rows = [...b.querySelectorAll('tbody tr')];
    if (h - 18 <= room) { pages.at(-1).push(b.outerHTML); room -= h; continue; }
    if (h > 900 && rows.length > 1) { // ตารางยาวเกินหนึ่งหน้า แบ่งแถวไปหน้าถัดไป
      let left = room - (b.querySelector('tbody').getBoundingClientRect().top - b.getBoundingClientRect().top) - 6, k = 0;
      while (k < rows.length - 1 && left >= rows[k].offsetHeight) left -= rows[k++].offsetHeight;
      if (k) {
        const rest = b.cloneNode(true), rr = [...rest.querySelectorAll('tbody tr')]; rest.querySelector('h3')?.remove(); rr.slice(0, k).forEach(r => r.remove()); b.after(rest);
        rows.slice(k).forEach(r => r.remove()); b.querySelectorAll('.ftr,.sm').forEach(r => r.remove());
        pages.at(-1).push(b.outerHTML); todo.unshift(rest); turn(); continue;
      }
    }
    if (pages.at(-1).length) { turn(); todo.unshift(b); } else { pages.at(-1).push(b.outerHTML); room = 0; }
  }
  lab.textContent = '';
  return pages.map((p, i) => `<div class="sheet"><img class="wm" src="mark.png" alt=""><div class="hd${i ? ' s' : ''}"><img class="art" src="${i ? 'head2' : 'head'}.svg" alt=""><img class="mk" src="mark.png" alt="โลโก้ BPK LAW FIRM"><img class="wd2" src="word.png" alt="BPK LAW FIRM ATTORNEY AT LAW">${i ? `<div class="ser">${KIND[q.kind].name} (ต่อ)</div>` : ''}</div><div class="bd" style="top:${i ? 138 : 196}px">${p.join('')}</div><div class="ft"><img class="art" src="foot.svg" alt=""><div class="in"><span>${esc(q.addr)}</span><span>โทร. ${esc(q.tel)}</span><span>${esc(q.email)}</span><b>หน้า ${i + 1} / ${pages.length}</b></div></div></div>`);
}
function preview() {
  if (!cur) return;
  const box = $('pages'), w = box.clientWidth; if (!w) return;
  const z = Math.min(1, w / 794);
  box.innerHTML = build(cur).map(p => `<div class="fit" style="width:${794 * z}px;height:${1123 * z}px"><div style="transform:scale(${z});transform-origin:0 0;width:794px">${p}</div></div>`).join('');
}
let tm; const later = () => { clearTimeout(tm); tm = setTimeout(preview, 180); };

/* ---------- แบบฟอร์ม ---------- */
const F = (k, l, o = {}) => `<label class="${o.w ? 'w' : ''}">${l}${o.sel ? `<select id="f-${k}" data-k="${k}">${Object.entries(o.sel).map(([v, t]) => `<option value="${v}"${cur[k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select>` : o.rows ? `<textarea id="f-${k}" data-k="${k}" rows="${o.rows}">${esc(cur[k])}</textarea>` : `<input id="f-${k}" data-k="${k}" type="${o.type || 'text'}" value="${esc(cur[k])}" placeholder="${o.ph || ''}"${o.num ? ' inputmode="numeric" autocomplete="off"' : ''}>`}</label>`;
const priceRows = k => `<div class="w" id="rows-${k}">${cur[k].map((r, i) => `<div class="pr"><input data-r="${k}.${i}.t" aria-label="รายการ" value="${esc(r.t)}"><input data-r="${k}.${i}.p" aria-label="ราคา (บาท)" inputmode="decimal" placeholder="ราคา" value="${esc(r.p)}"${r.free ? ' disabled' : ''}><label><input type="checkbox" data-r="${k}.${i}.free"${r.free ? ' checked' : ''}>ฟรี</label><label><input type="checkbox" data-r="${k}.${i}.lump"${r.lump ? ' checked' : ''}>เหมาจ่าย</label><button class="x" data-x="${k}.${i}" aria-label="ลบรายการ ${esc(r.t)}">×</button></div>`).join('')}</div><div class="w"><button data-add="${k}">เพิ่มรายการ</button></div>`;
const FS = (t, ...a) => `<fieldset><legend>${t}</legend>${a.join('')}</fieldset>`;
const addBtn = (k, t) => `<div class="w"><button data-add="${k}">${t}</button></div>`;
const inp = (r, l, v, o = '') => `<input data-r="${r}" aria-label="${l}" value="${esc(v)}" ${o}>`;
const del = (r, t) => `<button class="x" data-x="${r}" aria-label="ลบ ${esc(t)}">×</button>`;
function itemRows() {
  const c = cur.kind === 'claim';
  return `<div class="w" id="rows-items">${cur.items.map((r, i) => c
    ? `<div class="pr cl">${inp(`items.${i}.d`, 'วันที่', r.d, 'type="date"')}<select data-r="items.${i}.c" aria-label="ประเภท">${Object.entries(CAT).map(([v, t]) => `<option value="${v}"${r.c === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${del('items.' + i, r.t)}${inp(`items.${i}.t`, 'รายละเอียด', r.t, 'placeholder="รายละเอียด เช่น ศาล เส้นทาง"')}${inp(`items.${i}.p`, 'จำนวนเงิน', r.p, 'inputmode="decimal" placeholder="จำนวนเงิน"')}</div>`
    : `<div class="pr it">${inp(`items.${i}.t`, 'รายการ', r.t, 'placeholder="รายการ"')}${inp(`items.${i}.n`, 'จำนวน', r.n, 'inputmode="decimal" placeholder="จำนวน"')}${inp(`items.${i}.p`, 'ราคาต่อหน่วย', r.p, 'inputmode="decimal" placeholder="ราคา"')}${del('items.' + i, r.t)}</div>`).join('')}</div>${addBtn('items', 'เพิ่มรายการ')}<div class="w total" id="total"></div>`;
}
const whtBox = () => `<label class="w row" style="font-weight:400"><input id="f-wht" type="checkbox" data-k="wht"${cur.wht ? ' checked' : ''} style="margin:0">หักภาษี ณ ที่จ่าย 3% จากยอดรวม</label>`;
const rateForm = () => FS('ค่าหนังสือทวงถาม (ราคาต่อรายชื่อ)', priceRows('letters'), F('letterNote', 'หมายเหตุ ({โครงการ} จะเปลี่ยนเป็นชื่อโครงการให้เอง)', { w: 1, rows: 3 })) + FS('ค่าฟ้องร้องดำเนินคดี (ราคาต่อคดี)', priceRows('cases'), F('incl', 'ราคานี้รวม', { w: 1, rows: 2 }), F('excl', 'ราคานี้ไม่รวม', { w: 1 }), cur.kind === 'quote' ? F('court', 'ศาลที่ยื่นฟ้อง', { w: 1, rows: 2 }) : '');
function form() {
  const k = cur.kind, st = Object.fromEntries(KIND[k].st.map(s => [s, STAT[s]])), bill = !!cur.items;
  let h = '<div id="chk"></div>' + FS('ข้อมูลเอกสาร', (legal(cur) ? '' : F('type', 'ประเภท', { sel: TYPE })), F('status', 'สถานะ', { sel: st }), F('project', legal(cur) ? 'ชื่อลูกค้า (ผู้ว่าจ้าง)' : 'ชื่อโครงการ', { w: 1, ph: legal(cur) ? 'เช่น นาย ก. นามสมมติ' : 'เช่น ซื่อตรง โคซี่ บางบัวทอง เฟส 5' }), F('no', 'เลขที่เอกสาร'), F('date', 'วันที่เอกสาร', { type: 'date' }), F('sentDate', 'วันที่ส่ง', { type: 'date' }), F('channel', 'ส่งที่ / ช่องทาง', { ph: 'เช่น อีเมล ไลน์' }),
    F('ref', 'อ้างอิงเอกสารเลขที่'), k === 'invoice' ? F('due', 'ครบกำหนดชำระ', { type: 'date' }) : k === 'claim' ? F('caseNo', 'เลขคดี') : '', k === 'receipt' ? '' : F('subject', 'เรื่อง', { w: 1 }));
  if (k !== 'quote') h += FS('ผู้ว่าจ้าง', F('custAddr', 'ที่อยู่', { w: 1, rows: 2 }), k === 'contract' ? F('custRep', 'ผู้มีอำนาจกระทำการแทน') + F('place', 'สถานที่ทำสัญญา') : F('custTax', 'เลขผู้เสียภาษี'));
  if (bill) h += FS(k === 'claim' ? 'รายการขอเบิก' : 'รายการ', itemRows(), k === 'claim' ? '' : whtBox()) + FS('การชำระเงิน', k === 'receipt' ? F('method', 'วิธีชำระ', { sel: { 'โอนเงิน': 'โอนเงิน', 'เงินสด': 'เงินสด', 'เช็ค': 'เช็ค' } }) + F('payDate', 'วันที่รับเงิน', { type: 'date' }) : F('bankName', 'ธนาคาร') + F('bankAcc', 'ชื่อบัญชี') + F('bankNo', 'เลขที่บัญชี', { w: 1, num: 1, ph: 'กรอกครั้งเดียว ใบต่อไปจะดึงมาให้เอง' }) + F('bank', 'ช่องทางชำระอื่น (ถ้ามี)', { w: 1, rows: 2 }), F('notes', 'หมายเหตุ', { w: 1, rows: 2 }));
  if (k === 'contract') h += FS('ข้อสัญญา', `<div class="w" id="rows-clauses">${cur.clauses.map((c, i) => `<div class="pr ca">${inp(`clauses.${i}.t`, 'หัวข้อ', c.t, 'placeholder="หัวข้อ"')}${del('clauses.' + i, c.t)}<textarea data-r="clauses.${i}.d" aria-label="เนื้อหา" rows="4">${esc(c.d)}</textarea></div>`).join('')}</div>`, addBtn('clauses', 'เพิ่มข้อสัญญา'), F('closing', 'ข้อความท้ายสัญญา', { w: 1, rows: 3 }));
  if (k === 'quote' && cur.staged) h += [1, 2].map(i => FS('ขั้นตอนที่ ' + i, F('head' + i, 'หัวข้อ', { w: 1 }), priceRows('fees' + i), F('excl' + i, 'ราคานี้ไม่รวม', { w: 1, rows: 3 }))).join('') + FS('เงื่อนไข', F('pay', 'เงื่อนไขการชำระ (บรรทัดละข้อ)', { w: 1, rows: 4 }), F('extra', 'ข้อเสนอเพิ่มเติม (บรรทัดละข้อ)', { w: 1, rows: 3 }));
  else if (k === 'quote' && legal(cur)) h += FS('รายละเอียดงาน', cur.svc === 'suit' ? `<label class="w">ประเภทคดี (เลือกหรือพิมพ์เอง)<input id="f-caseName" data-k="caseName" list="casetypes" value="${esc(cur.caseName)}" placeholder="เช่น คดีหมิ่นประมาท"><datalist id="casetypes">${CASES.map(c => `<option value="${c}">`).join('')}</datalist></label>` : '', F('court', 'ศาลหรือหน่วยงาน', { w: 1 }), F('detail', 'รายละเอียดงานหรือข้อเท็จจริงโดยย่อ', { w: 1, rows: 4 })) + FS('ค่าบริการ (บาท)', priceRows('fees'), F('incl', 'ราคานี้รวม', { w: 1, rows: 2 }), F('excl', 'ราคานี้ไม่รวม', { w: 1 }));
  else if (k === 'quote' || k === 'contract') h += rateForm();
  if (k === 'quote' && !cur.staged) h += FS('เงื่อนไขและการดำเนินงาน', F('pay', 'เงื่อนไขการชำระ (บรรทัดละข้อ)', { w: 1, rows: 3 }), `<div class="w" id="rows-steps">${cur.steps.map((s, i) => `<div class="pr st">${inp(`steps.${i}.t`, 'ขั้นตอน', s.t)}<textarea data-r="steps.${i}.d" aria-label="การดำเนินงาน" rows="2">${esc(s.d)}</textarea>${inp(`steps.${i}.w`, 'ระยะเวลา', s.w, 'placeholder="ระยะเวลา"')}${del('steps.' + i, s.t)}</div>`).join('')}</div>`, addBtn('steps', 'เพิ่มขั้นตอน'), F('stepNote', 'หมายเหตุระยะเวลา', { w: 1 }), F('extra', 'ข้อเสนอเพิ่มเติม (บรรทัดละข้อ)', { w: 1, rows: 3 }));
  h += FS('ผู้ลงนามและติดต่อ', F('signer', 'ชื่อผู้ลงนาม'), F('signerTitle', 'ตำแหน่ง'), F('sig', 'ลายเซ็นในเอกสารนี้', { sel: { '': 'ใส่ลายเซ็น', no: 'ไม่ใส่' } }), F('addr', 'ที่อยู่', { w: 1 }), F('tel', 'โทรศัพท์'), F('email', 'อีเมล'), bill ? F('firmTax', 'เลขผู้เสียภาษีของสำนักงาน', { w: 1 }) : '') + FS('ประวัติเอกสารนี้', '<div class="w" id="hist"></div>');
  $('form').innerHTML = h; const L = [...$('form').querySelectorAll('fieldset')]; $('jump').innerHTML = L.map((f, i) => `<button data-j="${i}">${f.querySelector('legend').textContent.replace(/ \(.*/, '')}</button>`).join(''); checks(); hist();
}
function gaps(q) {
  const g = []; if (!q.project) g.push(legal(q) ? 'ยังไม่ได้ใส่ชื่อลูกค้า' : 'ยังไม่ได้ใส่ชื่อโครงการ');
  if (q.kind === 'quote' && q.svc === 'suit' && !q.caseName) g.push('ยังไม่ได้ระบุประเภทคดี');
  for (const r of [...(q.letters || []), ...(q.cases || []), ...(q.kind === 'quote' && q.fees || []), ...(q.kind === 'quote' && q.staged ? [...q.fees1, ...q.fees2] : [])]) if (tbd(r)) g.push(`ยังไม่มีราคา: ${r.t || 'รายการว่าง'}`);
  (q.items || []).forEach((r, i) => { const m = [!r.t && q.kind !== 'claim' && 'รายการ', 'n' in r && num(r.n) === null && 'จำนวน', num(r.p) === null && (q.kind === 'claim' ? 'จำนวนเงิน' : 'ราคา')].filter(Boolean); if (m.length) g.push(`แถวที่ ${i + 1} ยังไม่มี${m.join(' และ')}`); });
  if (q.clauses?.some(c => /\[[^\]]+\]/.test(c.d))) g.push('ข้อสัญญายังมีช่อง [ ] ที่ต้องระบุ');
  if (q.kind === 'contract' && (!q.custAddr || !q.custRep)) g.push('ยังไม่มีที่อยู่หรือผู้มีอำนาจของผู้ว่าจ้าง');
  if (q.kind === 'invoice' || q.kind === 'claim') { const d = (q.bankNo || '').replace(/\D/g, '').length; if (!d) g.push('ยังไม่มีเลขที่บัญชีรับชำระ'); else if (d < 10 || d > 12) g.push(`เลขที่บัญชีมี ${d} หลัก ตรวจอีกครั้ง`); }
  if (q.kind === 'claim') { // ใบเสนอราคาเดิมอาจรวมค่าใช้จ่ายนี้ไว้แล้ว
    const p = quotes.find(x => x.project === q.project && x.no === q.ref) || quotes.find(x => x.kind === 'quote' && x.project === q.project);
    for (const [c, re] of [['court', /ธรรมเนียม/], ['travel', /เดินทาง/]]) if (p && re.test(p.incl || '') && q.items.some(r => r.c === c && num(r.p))) g.push(`${p.no} ระบุว่าราคารวม${CAT[c]}แล้ว ตรวจก่อนว่าเบิกเพิ่มได้หรือไม่`);
  }
  if (quotes.some(x => x.id !== q.id && x.no === q.no)) g.push('เลขที่เอกสารซ้ำกับใบอื่น');
  const txt = [q.subject, q.letterNote, q.incl, q.excl, q.court, q.pay, q.extra, q.stepNote, q.notes, ...(q.clauses || []).map(c => c.d)].join(' ');
  for (const p of new Set(quotes.map(x => x.project))) if (p && p !== q.project && !q.project.includes(p) && txt.includes(p)) g.push(`มีชื่อโครงการอื่นอยู่ในข้อความ: ${p}`);
  if (q.status === 'sent' && !q.sentDate) g.push('สถานะส่งแล้ว แต่ยังไม่ได้ใส่วันที่ส่ง');
  return g;
}
function checks() { const g = gaps(cur), c = $('chk'); if (!c) return; if ($('total')) { const s = sum(cur); $('total').textContent = `รวม ${money(s.t)} บาท` + (cur.wht ? ` หัก ณ ที่จ่าย ${money(s.w)} เหลือ ${money(s.net)} บาท` : ''); } c.innerHTML = `<span class="face"></span><div>` + (g.length ? `<b>เหลือ ${g.length} จุดก่อนส่ง</b><ul>${g.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<b>ข้อมูลครบแล้ว</b><br>อ่านทวนตัวอย่างอีกครั้งก่อนส่ง') + '</div>'; }
function touch() { dirty = true; bar(); checks(); later(); }
function bar() { const nx = KIND[cur.kind].next.filter(k => !(k === 'contract' && (legal(cur) || cur.staged))); $('b-next').hidden = !nx.length; $('b-next').innerHTML = '<option value="">ออกเอกสารต่อ</option>' + nx.map(k => `<option value="${k}">${KIND[k].name}</option>`).join(''); $('e-title').textContent = `${KIND[cur.kind].name} ${cur.no}`; $('e-dirty').textContent = dirty ? 'ยังไม่ได้บันทึก' : ''; $('b-del').hidden = !cur?.id; }
$('form').addEventListener('input', e => {
  const t = e.target, v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.k) { cur[t.dataset.k] = v; if (t.dataset.k === 'status' && v === 'sent' && !cur.sentDate) { cur.sentDate = today(); $('f-sentDate').value = cur.sentDate; } }
  else if (t.dataset.r) { const [k, i, f] = t.dataset.r.split('.'); cur[k][i][f] = v; if (f === 'free') t.closest('.pr').querySelector('[data-r$=".p"]').disabled = v; }
  else return;
  touch();
});
$('form').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.add) { cur[b.dataset.add].push({ steps: { t: '', d: '', w: '' }, clauses: { t: '', d: '' }, items: cur.kind === 'claim' ? { d: '', c: 'court', t: '', p: '' } : { t: '', n: '', p: '' } }[b.dataset.add] || { t: '', p: '' }); form(); $('rows-' + b.dataset.add).lastElementChild.querySelector('input').focus(); touch(); }
  if (b.dataset.x) { const [k, i] = b.dataset.x.split('.'); cur[k].splice(i, 1); form(); touch(); }
});

/* ---------- หน้าจอ ---------- */
function toast(t) { const x = $('toast'); x.innerHTML = '<span class="face"></span><span></span>'; x.lastChild.textContent = t; x.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => x.hidden = true, 4500); }
function ask(h, p, yes) {
  $('d-h').textContent = h; $('d-p').textContent = p; $('d-yes').textContent = yes; const d = $('dlg'); d.returnValue = ''; d.showModal();
  return new Promise(r => { d.onclose = () => r(d.returnValue === 'y'); $('d-yes').onclick = () => d.close('y'); $('d-no').onclick = () => d.close(); });
}
let kind = 'quote';
function show(v) {
  if (TABS[v]) { kind = TABS[v]; v = 'quotes'; }
  view = v; const on = v === 'edit' ? KIND[cur.kind].tab : v === 'quotes' ? KIND[kind].tab : v;
  for (const s of ['quotes', 'edit', ...PAGES]) $('v-' + s).hidden = s !== v;
  document.querySelectorAll('nav a').forEach(a => { if (a.getAttribute('href') === '#' + on) { a.setAttribute('aria-current', 'page'); const n = a.parentElement; if (a.offsetLeft < n.scrollLeft || a.offsetLeft + a.offsetWidth > n.scrollLeft + n.clientWidth) n.scrollLeft = a.offsetLeft - 20; } else a.removeAttribute('aria-current'); });
  if (v === 'quotes') { const K = KIND[kind]; $('l-title').textContent = K.name; $('new-doc').textContent = `สร้าง${K.name} ▾`; const s = $('q-status'), o = s.value; s.innerHTML = '<option value="">ทุกสถานะ</option>' + K.st.map(x => `<option value="${x}">${STAT[x]}</option>`).join(''); s.value = K.st.includes(o) ? o : ''; }
  document.querySelectorAll('nav [data-g]').forEach(b => b.dataset.g === groupOf(on) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  draw(); if (v === 'edit') preview();
}
async function leave() { if (view !== 'edit' || !dirty) return true; const ok = await ask('ยังไม่ได้บันทึก', 'ถ้าออกจากหน้านี้ สิ่งที่แก้ไว้จะหายไป', 'ออกโดยไม่บันทึก'); if (ok) dirty = false; return ok; }
document.querySelector('nav').addEventListener('click', async e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (await leave()) { cur = null; const h = a.getAttribute('href'); history.replaceState(null, '', h); show(h.slice(1)); } });
addEventListener('hashchange', async () => { const h = location.hash.slice(1); if ((TABS[h] || PAGES.includes(h)) && await leave()) { cur = null; show(h); } });
function open(q) { cur = clone(q); dirty = !q.id; document.querySelector('.two').dataset.m = 'edit'; $('swap').textContent = 'ดูตัวอย่าง'; form(); bar(); show('edit'); scrollTo(0, 0); }
$('b-back').onclick = async () => { if (await leave()) { const t = KIND[cur.kind].tab; cur = null; show(t); } };
$('b-next').onchange = async e => { const k = e.target.value; e.target.value = ''; if (!k || !await leave()) return; open(derive(cur, k)); toast(`ดึงข้อมูลจากใบเดิมแล้ว ตรวจรายการก่อนบันทึก`); };
$('swap').onclick = () => { const t = document.querySelector('.two'), v = t.dataset.m === 'edit'; t.dataset.m = v ? 'view' : 'edit'; $('swap').textContent = v ? 'กลับไปแก้ไข' : 'ดูตัวอย่าง'; preview(); };
addEventListener('resize', later);

const by = id => names[id]?.name || (id ? 'ผู้ใช้' : '');
const item = q => `<div class="item"><span>${icon(q.kind, 's')}${esc(q.no)}</span><span class="pj"><a href="#quotes" data-open="${esc(q.id)}">${esc(q.project || 'ยังไม่ได้ใส่ชื่อโครงการ')}</a><br><span class="note">${view === 'report' ? KIND[q.kind].name + ' · ' : ''}${legal(q) ? SVC[q.svc] : (q.staged ? 'บังคับคดี · ' : '') + TYPE[q.type]}${q.items ? ' · ' + money(sum(q).net) + ' บาท' : ''}${by(q.by) ? ' · แก้ไขโดย ' + esc(by(q.by)) : ''}</span></span><span class="note">${thDate(q.date).replace('พ.ศ. ', '')}</span><span class="tag ${q.status !== 'draft' ? 'sent' : ''}">${STAT[q.status] || ''}</span><span class="act"><button data-open="${esc(q.id)}">แก้ไข</button></span></div>`;
/* ---------- หน้าหลัก ---------- */
const TIPS = ['กดที่ตัวผมเพื่อฟังคำแนะนำข้อถัดไปได้เลยครับ', 'เปิดใบเสนอราคาแล้วเลือก "ออกเอกสารต่อ" ข้อมูลลูกค้าและราคาจะตามไปที่สัญญาหรือใบเรียกเก็บให้เอง', 'พิมพ์ {โครงการ} ในหมายเหตุ ระบบจะใส่ชื่อโครงการให้ถูกใบเสมอ', 'กด Ctrl+S หรือ Cmd+S เพื่อบันทึกได้ทันที', 'เปลี่ยนสถานะใบเรียกเก็บเป็น "ชำระแล้ว" ตราชั่งจะเอียงตามยอดที่ได้รับ', 'ทุกเอกสารดาวน์โหลดได้ทั้ง PDF สำหรับส่ง และ Word สำหรับแก้ต่อ'];
let tip = 0;
function counted(e, v) {
  if (e.v === v) return; const a = e.v || 0, t0 = performance.now(); e.v = v; e.textContent = money(v);
  if (calm.matches) return;
  const f = t => { if (e.v !== v) return; const k = Math.min(1, (t - t0) / 900); e.textContent = money(k < 1 ? a + (v - a) * (1 - (1 - k) ** 3) : v); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
const coins = (n, cx) => Array.from({ length: n }, (_, i) => { const r = i < 5 ? 0 : i < 9 ? 1 : 2, c = [i - 2, i - 6.5, i - 9.5][r]; return `<circle cx="${cx + c * 18}" cy="${129 - r * 15}" r="8.5" fill="#fbe3a0" stroke="#b8903e" stroke-width="2.5"/>`; }).join('');
function home() {
  const hr = new Date().getHours(), nm = names[me]?.name; $('hi').textContent = (hr < 12 ? 'สวัสดีตอนเช้า' : hr < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น') + (nm ? ` ${nm}` : ''); $('tip').textContent = TIPS[tip];
  const bill = quotes.filter(q => q.kind === 'invoice' || q.kind === 'claim'), tot = s => Math.round(bill.filter(q => q.status === s).reduce((a, q) => a + sum(q).net, 0) * 100) / 100, w = tot('sent'), p = tot('paid'), all = w + p;
  counted($('m-l'), w); counted($('m-r'), p);
  const deg = all ? (p - w) / all * 11 : 0; $('beam').style.transform = `rotate(${deg}deg)`; document.querySelectorAll('.pan').forEach(e => e.style.transform = `rotate(${-deg}deg)`);
  const n = v => v ? Math.max(1, Math.round(v / all * 11)) : 0; $('c-l').innerHTML = coins(n(w), 86); $('c-r').innerHTML = coins(n(p), 314);
  stats();
  const now = today(), todo = [];
  for (const q of quotes) {
    if (q.kind === 'invoice' && q.status === 'sent' && q.due && q.due < now) todo.push([0, q, `เลยกำหนดชำระ ${Math.round((new Date(now) - new Date(q.due)) / 864e5)} วัน`]);
    else if (q.status === 'draft') { const g = gaps(q).length; todo.push([1, q, g ? `ฉบับร่าง เหลือ ${g} จุด` : 'ฉบับร่าง ข้อมูลครบแล้ว รอส่ง']); }
  }
  const line = (q, t) => `<div class="do">${icon(q.kind, 's')}<span><a href="#home" data-open="${esc(q.id)}">${esc(q.project || 'ยังไม่ได้ใส่ชื่อโครงการ')}</a><br><span class="note">${esc(q.no)} · ${t}</span></span></div>`;
  $('todo').innerHTML = todo.sort((a, b) => a[0] - b[0]).slice(0, 5).map(t => line(t[1], t[2])).join('') || `<p class="empty">${loaded ? 'ไม่มีงานค้าง' : 'กำลังโหลดข้อมูล'}</p>`;
  $('recent').innerHTML = quotes.slice(0, 5).map(q => line(q, `${KIND[q.kind].name} · ${q.at ? thTime(q.at) : ''}`)).join('') || `<p class="empty">${loaded ? 'ยังไม่มีเอกสาร' : 'กำลังโหลดข้อมูล'}</p>`;
}
$('pal').onclick = () => { tip = (tip + 1) % TIPS.length; $('tip').textContent = TIPS[tip]; if (!calm.matches) $('pal').firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(-16px) rotate(-4deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); };
function pick(k) { $('p-kind').innerHTML = Object.entries(KIND).map(([v, K]) => `<option value="${v}"${v === k ? ' selected' : ''}>${K.name}</option>`).join(''); $('pick').showModal(); }
$('pick').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { const k = $('p-kind').value; $('pick').close(); open(blank(b.dataset.t, k)); } });
// รายการสร้างเอกสารมีที่เดียว ใช้ทั้งเมนูบนและปุ่มในหน้ารายการ
const byType = (k, t) => [[`${t} หมู่บ้าน`, { new: k, type: 'village' }], [`${t} คอนโด`, { new: k, type: 'condo' }]];
const NEW = {
  quote: [...byType('quote', 'ค่าส่วนกลาง'), ['จัดการมรดก', { new: 'quote', svc: 'estate' }], ['ฟ้องคดีหมิ่นประมาท', { new: 'quote', svc: 'suit', case: 'คดีหมิ่นประมาท' }], ['ฟ้องคดีอาญา', { new: 'quote', svc: 'suit', case: 'คดีอาญา' }], ['ฟ้องคดีอื่น ๆ (ระบุเอง)', { new: 'quote', svc: 'suit' }], ...byType('quote', 'บังคับคดี').map(([t, a]) => [t, { ...a, svc: 'enforce' }])],
  contract: byType('contract', 'สัญญา'), invoice: byType('invoice', 'ใบเรียกเก็บ'), claim: byType('claim', 'ใบขอเบิก'), receipt: byType('receipt', 'ใบเสร็จ')
};
const MENU = {
  quote: ['ใบเสนอราคา', [...NEW.quote, ['ดูรายการทั้งหมด', { go: 'quotes' }]]],
  contract: ['สัญญาจ้าง', [...NEW.contract, ['ดูรายการทั้งหมด', { go: 'contracts' }]]],
  money: ['การเงิน', [['ใบเรียกเก็บค่าวิชาชีพ', { go: 'invoices' }], ['ใบขอเบิกค่าใช้จ่าย', { go: 'claims' }], ['ใบเสร็จรับเงิน', { go: 'receipts' }]]],
  report: ['รายรับและรายงาน', [['รายรับค่าวิชาชีพรายเดือน', { go: 'income' }], ['รายงานเอกสาร', { go: 'report' }]]],
  data: ['ข้อมูลระบบ', [['ความเคลื่อนไหว', { go: 'activity' }], ['สำรองและย้ายข้อมูล', { go: 'backup' }]]]
};
let subs = null;
const groupOf = v => ({ quotes: 'quote', contracts: 'contract', invoices: 'money', claims: 'money', receipts: 'money', income: 'report', report: 'report', activity: 'data', backup: 'data' })[v];
function menu(key, title, items) {
  subs = key ? items : null; $('subs').hidden = !key;
  document.querySelectorAll('nav [data-g]').forEach(b => b.setAttribute('aria-expanded', b.dataset.g === key));
  if (key) { $('subs').dataset.key = key; $('subs').innerHTML = `<b>${title}</b>` + items.map(([t], i) => `<button data-s="${i}">${t}</button>`).join(''); } else delete $('subs').dataset.key;
}
const toggle = (key, title, items) => { if ($('subs').dataset.key === key) menu(); else { menu(key, title, items); $('subs').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); } };
document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) toggle(b.dataset.g, ...MENU[b.dataset.g]); else menu(); });
$('new-doc').onclick = () => toggle('new-' + kind, `สร้าง${KIND[kind].name}`, NEW[kind]);
$('subs').onclick = async e => {
  const b = e.target.closest('[data-s]'); if (!b) return; const a = subs[b.dataset.s][1];
  if (!await leave()) return; menu();
  if (a.go) { cur = null; history.replaceState(null, '', '#' + a.go); show(a.go); scrollTo(0, 0); return; }
  const q = blank(a.type || 'village', a.new, a.svc); if (a.case) q.caseName = a.case; open(q);
};

/* ---------- รายรับค่าวิชาชีพ ---------- */
// นับใบเสร็จตามวันที่รับเงิน และใบเรียกเก็บที่ชำระแล้วแต่ยังไม่มีใบเสร็จ ไม่นับค่าใช้จ่ายที่เบิกคืน
function incomes() {
  const claims = new Set(quotes.filter(q => q.kind === 'claim').map(q => q.no));
  const receipts = quotes.filter(q => q.kind === 'receipt' && !claims.has(q.ref)), done = new Set(receipts.map(q => q.ref));
  return [...receipts.map(q => ({ q, d: q.payDate || q.date })), ...quotes.filter(q => q.kind === 'invoice' && q.status === 'paid' && !done.has(q.no)).map(q => ({ q, d: q.sentDate || q.date }))].map(x => ({ ...x, ...sum(x.q) })).filter(x => /^\d{4}-\d\d/.test(x.d || ''));
}
const total = (a, k) => Math.round(a.reduce((n, x) => n + x[k], 0) * 100) / 100;
const inMonth = (a, y, m) => a.filter(x => x.d.startsWith(y) && (!m || +x.d.slice(5, 7) === m));
function stats() {
  const all = incomes(), y = today().slice(0, 4), m = +today().slice(5, 7);
  const card = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`;
  $('stats').innerHTML = card(`รายรับ ${MON[m - 1]}`, money(total(inMonth(all, y, m), 't'))) + card(`รายรับปี ${+y + 543}`, money(total(inMonth(all, y), 't'))) + card('ใบเสนอราคา', quotes.filter(q => q.kind === 'quote').length + ' ใบ') + card('ฉบับร่าง', quotes.filter(q => q.status === 'draft').length + ' ใบ');
}
function income() {
  const all = incomes(), now = today().slice(0, 4), ys = $('in-y'), ms = $('in-m');
  const years = [...new Set([now, ...all.map(x => x.d.slice(0, 4))])].sort().reverse(), oy = ys.value || now;
  ys.innerHTML = years.map(v => `<option value="${v}">${+v + 543}</option>`).join(''); ys.value = years.includes(oy) ? oy : now;
  if (!ms.options.length) { ms.innerHTML = '<option value="0">ทั้งปี</option>' + MON.map((t, i) => `<option value="${i + 1}">${t}</option>`).join(''); ms.value = String(+today().slice(5, 7)); }
  const y = ys.value, m = +ms.value, rows = inMonth(all, y, m).sort((a, b) => a.d.localeCompare(b.d));
  const card = (t, v) => `<div><span>${t}</span><b>${money(v)}</b></div>`;
  $('in-sum').innerHTML = card('ค่าวิชาชีพรวม', total(rows, 't')) + card('หัก ณ ที่จ่าย', total(rows, 'w')) + card('รับสุทธิ', total(rows, 'net'));
  const by12 = MON.map((t, i) => total(inMonth(all, y, i + 1), 't')), top = Math.max(1, ...by12);
  $('in-bars').innerHTML = by12.map((v, i) => `<button data-mo="${i + 1}" aria-pressed="${m === i + 1}"><span>${SHORT[i]}</span><i style="width:${v / top * 100}%"></i><b>${money(v)}</b></button>`).join('');
  $('in-list').innerHTML = rows.map(x => `<div class="item"><span>${icon(x.q.kind, 's')}${esc(x.q.no)}</span><span class="pj"><a href="#income" data-open="${esc(x.q.id)}">${esc(x.q.project || 'ยังไม่ได้ใส่ชื่อ')}</a><br><span class="note">${KIND[x.q.kind].name}${x.q.status === 'draft' ? ' (ฉบับร่าง)' : ''}</span></span><span class="note">${thDate(x.d).replace('พ.ศ. ', '')}</span><b>${money(x.t)}</b><span></span></div>`).join('') || `<p class="empty">${loaded ? 'ไม่มีรายรับในช่วงที่เลือก' : 'กำลังโหลดข้อมูล'}</p>`;
}
$('in-y').onchange = $('in-m').onchange = () => income();
$('in-bars').onclick = e => { const b = e.target.closest('[data-mo]'); if (b) { $('in-m').value = b.dataset.mo; income(); } };
$('in-x').onclick = e => {
  const y = $('in-y').value, m = +$('in-m').value, rows = inMonth(incomes(), y, m).sort((a, b) => a.d.localeCompare(b.d));
  if (!rows.length) return toast('ไม่มีรายรับในช่วงที่เลือก');
  run(e.target, 'กำลังสร้าง Excel', () => save(`รายรับค่าวิชาชีพ ${m ? MON[m - 1] + ' ' : ''}${+y + 543}.xlsx`, Files.xlsx([['วันที่รับ', 'ชนิดเอกสาร', 'เลขที่', 'ลูกค้า / โครงการ', 'ค่าวิชาชีพ (บาท)', 'หัก ณ ที่จ่าย (บาท)', 'สุทธิ (บาท)'], ...rows.map(x => [thDate(x.d), KIND[x.q.kind].name, x.q.no, x.q.project, x.t, x.w, x.net]), ['', '', '', 'รวม', total(rows, 't'), total(rows, 'w'), total(rows, 'net')]], [24, 24, 20, 36, 18, 18, 18])));
};
$('jump').onclick = e => { const b = e.target.closest('[data-j]'); if (b) $('form').querySelectorAll('fieldset')[b.dataset.j].scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); };
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS' && view === 'edit') { e.preventDefault(); if (!document.querySelector('dialog[open]')) $('b-save').click(); } });
function cheer() {
  if (calm.matches) return;
  for (let i = 0; i < 34; i++) { const c = document.createElement('i'); c.className = 'coin'; c.style.left = Math.random() * 98 + 'vw'; document.body.append(c);
    c.animate([{ transform: 'translateY(0) rotateY(0)' }, { transform: `translateY(${innerHeight + 60}px) rotateY(${720 + Math.random() * 720}deg)` }], { duration: 1300 + Math.random() * 1100, delay: Math.random() * 500, easing: 'cubic-bezier(.4,0,.9,.7)', fill: 'backwards' }).onfinish = () => c.remove(); }
}
function draw() {
  if (view === 'home') home();
  if (view === 'income') income();
  if (view === 'quotes') {
    const f = $('q-find').value.trim().toLowerCase(), s = $('q-status').value;
    const r = quotes.filter(q => q.kind === kind && (!s || q.status === s) && (!f || (q.no + ' ' + q.project).toLowerCase().includes(f)));
    $('q-count').textContent = loaded ? `${r.length} ใบ` : '';
    if (loaded) $('list').innerHTML = r.map(item).join('') || `<p class="empty">${quotes.some(q => q.kind === kind) ? 'ไม่พบเอกสารที่ตรงกับที่ค้นหา' : `ยังไม่มี${KIND[kind].name} กดปุ่มด้านบนเพื่อสร้างใบแรก` + (kind === 'quote' ? '' : ' หรือเปิดเอกสารเดิมแล้วเลือก "ออกเอกสารต่อ"')}</p>`;
  }
  if (view === 'report') { const r = report(); $('r-note').textContent = `${r.length} ใบ นับตามวันที่ส่ง ถ้าไม่มีวันที่ส่งให้นับตามวันที่เอกสาร`; $('r-list').innerHTML = r.map(item).join(''); }
  if (view === 'activity') $('acts').innerHTML = logs.map(l => `<div class="item" style="grid-template-columns:minmax(0,1fr) auto"><span><b>${esc(by(l.who) || 'ผู้ใช้')}</b> ${esc(l.act)} ${esc(l.no)}</span><span class="note">${thTime(l.at)}</span></div>`).join('') || '<p class="empty">ยังไม่มีความเคลื่อนไหว</p>';
  if (view === 'edit') hist();
}
function hist() { const h = $('hist'); if (h) h.innerHTML = logs.filter(l => cur?.id && l.q === cur.id).map(l => `<div class="row sp" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(by(l.who) || 'ผู้ใช้')} ${esc(l.act)}</span><span class="note">${thTime(l.at)}</span></div>`).join('') || '<p class="note">ยังไม่มีประวัติ</p>'; }
for (const i of ['q-find', 'q-status', 'r-from', 'r-to', 'r-status', 'r-type', 'r-kind']) $(i).addEventListener('input', draw);
document.querySelector('main').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; e.preventDefault(); const q = quotes.find(x => x.id === b.dataset.open); if (q) open(q); });

/* ---------- บันทึก ---------- */
const noDb = () => toast('บันทึกไม่ได้ในหน้านี้ เปิดด้วยบัญชีที่มีสิทธิ์แก้ไขแล้วลองใหม่');
const log = (act, q) => { if (db) db.doc('log/' + newId()).set({ at: Date.now(), who: me, act, no: q.no, q: q.id || '' }).catch(() => {}); };
const body = q => { const { id, ...r } = clone(q); return r; };
let busy = false;
$('b-save').onclick = async () => {
  if (busy) return; if (!db) return noDb();
  const g = gaps(cur);
  if (cur.status === 'sent' && g.length && !await ask('เอกสารยังไม่ครบ', g.join('\n'), 'บันทึกเป็นส่งแล้ว')) return;
  const old = quotes.find(q => q.id === cur.id);
  if (cur.id && !old && !await ask('ใบนี้ถูกลบไปแล้ว', 'มีผู้อื่นลบใบนี้ระหว่างที่คุณแก้ไข', 'บันทึกกลับเข้าไป')) return;
  if (old && old.at !== cur.at && !await ask('มีผู้อื่นแก้ใบนี้แล้ว', 'ถ้าบันทึกตอนนี้ สิ่งที่เขาแก้ไว้จะถูกแทนที่', 'บันทึกทับ')) return;
  busy = true; $('b-save').disabled = true;
  const q = cur, fresh = !q.id, id = q.id || newId(), at = Date.now(), snap = JSON.stringify(q);
  try {
    await db.doc('quotes/' + id).set({ ...body(q), at, by: me });
    const same = JSON.stringify(q) === snap; q.id = id; q.at = at; q.by = me; if (cur === q) { dirty = !same; bar(); }
    log(fresh ? 'สร้าง' + KIND[q.kind].name : 'แก้ไข' + KIND[q.kind].name, q); const win = ['paid', 'signed'].includes(q.status) && old?.status !== q.status; toast(win ? (q.status === 'paid' ? 'รับชำระเรียบร้อย ยินดีด้วยครับ' : 'ลงนามสัญญาแล้ว ยินดีด้วยครับ') : 'บันทึกแล้ว'); if (win) cheer();
  } catch (e) { toast('บันทึกไม่สำเร็จ ข้อมูลที่พิมพ์ยังอยู่ ลองกดบันทึกอีกครั้ง'); }
  busy = false; $('b-save').disabled = false;
};
$('b-copy').onclick = async () => { if (!await leave()) return; const q = clone(cur); delete q.id; delete q.at; delete q.by; open({ ...q, no: nextNo(), date: today(), status: 'draft', sentDate: '', channel: '' }); toast('ทำสำเนาแล้ว แก้ชื่อโครงการแล้วกดบันทึก'); };
$('b-del').onclick = async () => {
  if (!db) return noDb();
  if (!await ask('ลบเอกสาร', `${cur.no} ${cur.project}\nลบแล้วเรียกคืนไม่ได้`, 'ลบ')) return;
  try { await db.doc('quotes/' + cur.id).delete(); log('ลบ' + KIND[cur.kind].name, cur); const t = KIND[cur.kind].tab; dirty = false; cur = null; show(t); toast('ลบแล้ว'); } catch (e) { toast('ลบไม่สำเร็จ ลองใหม่อีกครั้ง'); }
};

/* ---------- ไฟล์ ---------- */
async function save(filename, data, ok) {
  if (!dl) { toast('ดาวน์โหลดไม่ได้ในหน้านี้ ลองเปิดใน claude.ai บนเบราว์เซอร์'); return; }
  try { await dl.save({ filename, data }); toast('ดาวน์โหลดแล้ว'); ok?.(); } catch (e) { if (e?.code !== 'declined') toast('ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
const fname = (q, x) => `${KIND[q.kind].name} ${q.no} ${q.project}`.replace(/[\\/:*?"<>|]+/g, '-').trim() + x;
async function run(b, t, f) { const o = b.textContent; b.disabled = true; b.textContent = t; try { await f(); } catch (e) { console.error(e); toast('สร้างไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง'); } b.disabled = false; b.textContent = o; }
async function makePdf(q) {
  await Promise.all(['600 18px Trirong', '400 16px Sarabun', '600 16px Sarabun', '700 16px Sarabun'].map(f => document.fonts.load(f, 'Aก').catch(() => {})));
  const h = document.createElement('div'); h.style.cssText = 'position:absolute;left:-9000px;top:0;width:794px'; h.innerHTML = build(q).join(''); document.body.append(h);
  try { return await Files.pdf([...h.children]); } finally { h.remove(); }
}
$('b-pdf').onclick = e => run(e.target, 'กำลังสร้าง PDF', async () => { const q = clone(cur); await save(fname(q, '.pdf'), await makePdf(q), () => log('ดาวน์โหลด PDF', q)); });
const script = src => new Promise((r, j) => { if (window.docx) return r(); const s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = j; document.head.append(s); });
async function makeWord(q) {
  await script('docx.js'); const D = window.docx, W = 9360;
  const [mark, word] = await Promise.all(['mark.png', 'word.png'].map(async f => new Uint8Array(await (await fetch(f)).arrayBuffer())));
  const R = (text, o = {}) => new D.TextRun({ text, font: 'TH Sarabun New', size: 32, color: '161A2B', ...o });
  const P = (kids, o = {}) => new D.Paragraph({ children: [].concat(kids).map(k => typeof k === 'string' ? R(k) : k), spacing: { after: 40 }, ...o });
  const H = t => P(R(t, { bold: true, size: 34, color: '0D1733' }), { spacing: { before: 200, after: 80 }, keepNext: true });
  const line = (c, s = 4) => ({ style: D.BorderStyle.SINGLE, size: s, color: c }), none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
  const C = D.AlignmentType.CENTER, Rt = D.AlignmentType.RIGHT, sm = t => P(R(t, { size: 28, color: '3A3F55' }), { spacing: { before: 60, after: 60 } });
  const m = model(q), k = [P(R(title(q), { bold: true, size: 52, color: '0D1733' }), { alignment: C, spacing: { after: 120 } }), ...m.right.map(([a, b]) => P([R(a + '  ', { bold: true }), R(b)], { alignment: Rt, spacing: { after: 0 } })), ...m.left.map(([a, b]) => P([R(a + '  ', { bold: true }), R(b)]))];
  const table = t => { const ws = t.cols.map(c => Math.round(W * c[1] / 100)); return new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: ws, borders: { top: line('0D1733', 12), bottom: line('0D1733', 12), left: none, right: none, insideVertical: none, insideHorizontal: line('D9D3C3') },
    rows: [t.cols.map(c => c[0]), ...t.rows].map((r, i) => new D.TableRow({ cantSplit: true, tableHeader: !i, children: r.map((v, j) => new D.TableCell({ width: { size: ws[j], type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 120, right: 120 }, shading: i ? undefined : { fill: 'F5EFDF', type: D.ShadingType.CLEAR, color: 'auto' }, children: [P(R(v, { bold: !i || t.bold === j || !!t.cols[j][2] }), { spacing: { after: 0 }, alignment: t.cols[j][2] ? Rt : D.AlignmentType.LEFT })] })) })) }); };
  for (const p of m.parts) {
    if (p.h) k.push(H(p.h));
    if (p.text) k.push(P(p.text, { indent: { firstLine: 720 }, spacing: { after: 100 } }));
    if (p.table) k.push(table(p.table));
    if (p.table?.foot) { // บัญชีรับชำระอยู่ซ้าย ยอดรวมอยู่ขวา
      const c = (w, kids) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: { top: none, bottom: none, left: none, right: none }, margins: { top: 80, bottom: 0, left: 0, right: 120 }, children: kids }), z = { spacing: { after: 0 } };
      const L = p.pay ? [P(R('โอนชำระเข้าบัญชี', { bold: true, color: '0D1733' }), z), ...p.pay.map(([a, b]) => P([R(a + '  '), R(b, { bold: true })], z))] : [P([], z)];
      k.push(new D.Paragraph({ children: [R('', { size: 4 })], spacing: { before: 0, after: 0, line: 40, lineRule: 'exact' } })); // คั่นไม่ให้ตารางรวมกัน
      k.push(new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: [4160, 5200], borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none }, rows: [new D.TableRow({ cantSplit: true, children: [c(4160, L), c(5200, [...p.table.foot.map(f => P([R(f[0] + '   '), R(f[1], { bold: true })], { alignment: Rt, ...z })), P(p.words, { alignment: Rt, ...z })])] })] }));
    }
    if (p.note) k.push(sm(p.note)); if (p.table) k.push(P([], { spacing: { after: 0 } }));
    for (const x of p.list || []) k.push(P('•  ' + x, { indent: { left: 360, hanging: 240 } }));
    for (const [a, b] of p.dl || []) k.push(P([R(a + '  ', { bold: true }), ...String(b).split('\n').map((x, i) => R(x, i ? { break: 1 } : {}))]));
  }
  k.push(P(m.end || '', { indent: { firstLine: 720 }, spacing: { before: 240, after: 240 }, keepNext: true }));
  const g = line('B8903E'), sig = a => new D.TableCell({ width: { size: W / 2, type: D.WidthType.DXA }, borders: a ? { top: g, bottom: g, left: g, right: g } : { top: none, bottom: none, left: none, right: none }, margins: { top: 120, bottom: 120, left: 120, right: 120 }, children: (a || ['']).flatMap((t, i) => {
    const on = a && signed(q, a), p = P(R(t, { bold: !i }), { alignment: C, spacing: { before: i === 1 && !on ? 900 : 0, after: 0 } });
    if (i !== 1 || !on) return [p];
    const f = Math.min(200 / window.SIGN.w, 70 / window.SIGN.h), data = Uint8Array.from(atob(window.SIGN.url.split(',')[1]), c => c.charCodeAt(0));
    return [P(new D.ImageRun({ type: 'png', data, transformation: { width: Math.round(window.SIGN.w * f), height: Math.round(window.SIGN.h * f) } }), { alignment: C, spacing: { before: 120, after: 0 } }), p];
  }) });
  const S = m.signs.length === 1 ? [null, m.signs[0]] : m.signs, sr = []; for (let i = 0; i < S.length; i += 2) sr.push(new D.TableRow({ cantSplit: true, children: [sig(S[i]), sig(S[i + 1])] }));
  k.push(new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: [W / 2, W / 2], rows: sr }));
  const doc = new D.Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 2300, bottom: 1200, left: 1273, right: 1273, header: 500, footer: 450 } } },
    headers: { default: new D.Header({ children: [new D.Paragraph({ children: [new D.ImageRun({ type: 'png', data: mark, transformation: { width: 88, height: 84 } }), R('   '), new D.ImageRun({ type: 'png', data: word, transformation: { width: 214, height: 44 } })], spacing: { after: 0 }, border: { bottom: { style: D.BorderStyle.DOUBLE, size: 6, color: 'B8903E', space: 6 } } })] }) },
    footers: { default: new D.Footer({ children: [P([R(`${q.addr}   โทร. ${q.tel}   ${q.email}   หน้า `, { size: 24 }), new D.TextRun({ children: [D.PageNumber.CURRENT, ' / ', D.PageNumber.TOTAL_PAGES], font: 'TH Sarabun New', size: 24 })], { alignment: C, border: { top: { ...line('B8903E', 8), space: 6 } } })] }) }, children: k }] });
  return D.Packer.toBlob(doc);
}
$('b-word').onclick = e => run(e.target, 'กำลังสร้าง Word', async () => { const q = clone(cur); await save(fname(q, '.docx'), await makeWord(q), () => log('ดาวน์โหลด Word', q)); });

function report() {
  const a = $('r-from').value, b = $('r-to').value, s = $('r-status').value, t = $('r-type').value, kd = $('r-kind').value, d = q => q.sentDate || q.date;
  return quotes.filter(q => (!s || q.status === s) && (!t || q.type === t) && (!kd || q.kind === kd) && (!a || (d(q) && d(q) >= a)) && (!b || (d(q) && d(q) <= b)));
}
function makeXlsx(r) {
  const ps = a => (a || []).map(x => `${x.t}: ${price(x)}`).join('\n');
  return Files.xlsx([['ชนิดเอกสาร', 'เลขที่', 'วันที่เอกสาร', 'ประเภท', 'ชื่อโครงการ', 'สถานะ', 'วันที่ส่ง', 'ส่งที่ / ช่องทาง', 'อ้างอิง', 'รายการและราคา', 'ยอดรวม (บาท)', 'หัก ณ ที่จ่าย (บาท)', 'สุทธิ (บาท)', 'แก้ไขล่าสุดโดย'],
    ...r.map(q => { const s = q.items ? sum(q) : null; return [KIND[q.kind].name, q.no, thDate(q.date), legal(q) ? SVC[q.svc] : TYPE[q.type], q.project, STAT[q.status], thDate(q.sentDate), q.channel, q.ref, s ? q.items.map(x => `${[CAT[x.c], x.t].filter(Boolean).join(' ')}: ${money(amt(x))}`).join('\n') : ps([...q.letters, ...q.cases, ...(q.fees || []), ...(q.fees1 || []), ...(q.fees2 || [])]), s ? s.t : '', s ? s.w : '', s ? s.net : '', by(q.by)]; })], [24, 20, 24, 12, 36, 12, 24, 20, 18, 60, 16, 18, 16, 22]);
}
$('b-xlsx').onclick = e => { const r = report(); if (!r.length) return toast('ไม่มีเอกสารในช่วงที่เลือก'); run(e.target, 'กำลังสร้าง Excel', () => save('รายงานเอกสาร BPK.xlsx', makeXlsx(r))); };

const dump = () => JSON.stringify({ app: 'bpk-quote', v: 1, quotes }, null, 1);
$('b-json').onclick = () => save(`สำรองข้อมูล BPK ${today()}.json`, dump());
$('b-clip').onclick = () => navigator.clipboard.writeText(dump()).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้ ใช้ปุ่มดาวน์โหลดแทน'));
$('i-file').onchange = async e => { const f = e.target.files[0]; if (f) $('i-text').value = await f.text(); };
$('b-import').onclick = async () => {
  if (!db) return noDb(); let a;
  try { a = JSON.parse($('i-text').value).quotes.filter(q => q && TYPE[q.type] && KIND[q.kind || 'quote'] && (Array.isArray(q.items) || Array.isArray(q.letters))); if (!a.length) throw 0; } catch (e) { return toast('อ่านข้อมูลไม่ได้ ต้องเป็นไฟล์สำรองจากระบบนี้'); }
  const over = a.filter(q => quotes.some(x => x.id === q.id)).length;
  if (!await ask('นำข้อมูลเข้า', `${a.length} ใบ` + (over ? `\nจะแทนที่ใบที่มีอยู่แล้ว ${over} ใบ` : ''), 'นำเข้า')) return;
  let n = 0; try { for (const q of a) { const id = /^[A-Za-z0-9-]{1,60}$/.test(q.id) ? q.id : newId(); await db.doc('quotes/' + id).set({ ...body(blankSafe(q)), at: Date.now(), by: me }); n++; } $('i-text').value = ''; $('i-file').value = ''; log(`นำเข้า ${n} ใบ`, { no: '' }); toast(`นำเข้าแล้ว ${n} ใบ`); } catch (e) { toast(`นำเข้าได้ ${n} จาก ${a.length} ใบ ลองใหม่อีกครั้ง`); }
};

/* ---------- เริ่มทำงาน ---------- */
window.BPK = { makePdf, makeWord, makeXlsx, blank, build, derive, baht };
async function who() { if (!user) return; names = await user.profiles([...new Set([...quotes.map(q => q.by), ...logs.map(l => l.who), me].filter(Boolean))]); draw(); }
function start(s) {
  if (s?.cur) { cur = s.cur; dirty = s.dirty; form(); bar(); show('edit'); } else { const h = location.hash.slice(1); show(TABS[h] || PAGES.includes(h) ? h : 'home'); };
}
const hot = window.claude?.hot; hot?.snapshot?.(() => view === 'edit' && dirty ? { cur, dirty } : {});
hot?.ready ? hot.ready(start) : start(hot?.data);
document.fonts.ready.then(later);
(async () => {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  const warn = t => { $('warn').textContent = t; $('warn').hidden = !t; };
  use('downloads').then(d => dl = d);
  const slow = setTimeout(() => { if (!loaded) warn('โหลดข้อมูลช้ากว่าปกติ ถ้ายังไม่ขึ้น ลองเปิดหน้านี้ใหม่'); }, 12000);
  user = await use('user'); me = user ? await user.id() : null;
  db = await use('db');
  if (!db) { clearTimeout(slow); loaded = true; warn('เปิดแบบไม่มีฐานข้อมูล ทำเอกสารและดูตัวอย่างได้ แต่บันทึกไม่ได้'); draw(); return; }
  if (user && await user.can('data.write') === false) warn('บัญชีนี้ดูได้อย่างเดียว ถ้าต้องการแก้ไข ให้เจ้าของเพิ่มสิทธิ์ในเมนูแชร์');
  db.collection('quotes').onSnapshot(s => {
    clearTimeout(slow); if (!loaded && $('warn').textContent.startsWith('โหลด')) warn('');
    loaded = true; quotes = s.docs.map(d => ({ ...blankSafe(d.data()), id: d.id })).sort((a, b) => (b.at || 0) - (a.at || 0));
    if (view !== 'edit') draw(); else checks(); who();
  }, () => { clearTimeout(slow); warn('โหลดเอกสารไม่สำเร็จ ลองเปิดหน้านี้ใหม่'); });
  db.collection('log').orderBy('at', 'desc').limit(200).onSnapshot(s => { logs = s.docs.map(d => d.data()); if (view === 'activity' || view === 'edit') draw(); who(); }, () => {});
})();
// เติมช่องที่ขาดให้ครบ เพื่อให้ข้อมูลเก่าและข้อมูลนำเข้าเปิดได้เสมอ
function blankSafe(d) {
  const k = KIND[d.kind] ? d.kind : 'quote', o = { ...d, kind: k, type: TYPE[d.type] ? d.type : 'village', status: KIND[k].st.includes(d.status) ? d.status : 'draft' };
  if (!SVC[o.svc]) o.svc = '';
  if (o.staged) for (const f of ['fees1', 'fees2']) if (!Array.isArray(o[f])) o[f] = [];
  for (const [f, v] of Object.entries({ ...(k === 'quote' && SVC[o.svc] ? { fees: [], caseName: '', detail: '' } : {}), no: '', date: '', sentDate: '', channel: '', project: '', ref: '', custAddr: '', custTax: '', firmTax: '', ...MORE[k](), ...FIRM })) if (Array.isArray(v) ? !Array.isArray(o[f]) : o[f] === undefined || o[f] === null) o[f] = Array.isArray(v) ? [] : typeof v === 'boolean' ? false : '';
  return o;
}
}
