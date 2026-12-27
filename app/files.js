// สร้างไฟล์ PDF และ Excel ในเบราว์เซอร์ โดยไม่ใช้ไลบรารีภายนอก
const Files = (() => {
  const enc = new TextEncoder();

  // วาดหน้าเอกสาร (.sheet ขนาด 794x1123) ลง canvas ตามตำแหน่งจริงบนหน้าจอ
  async function paint(sheet, k) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(794 * k); cv.height = Math.round(1123 * k);
    const c = cv.getContext('2d'); c.scale(k, k);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 794, 1123);
    const o = sheet.getBoundingClientRect(), seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
    const box = r => [r.left - o.left, r.top - o.top, r.width, r.height];
    async function el(e, op) {
      const s = getComputedStyle(e); op *= +s.opacity;
      const [x, y, w, h] = box(e.getBoundingClientRect());
      c.globalAlpha = op;
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') { c.fillStyle = s.backgroundColor; c.fillRect(x, y, w, h); }
      for (const [d, bx, by, hz] of [['Top', x, y, 1], ['Bottom', x, y + h, 1], ['Left', x, y, 0], ['Right', x + w, y, 0]]) {
        const t = parseFloat(s['border' + d + 'Width']), st = s['border' + d + 'Style'];
        if (!t || st === 'none') continue;
        const f = d === 'Top' || d === 'Left' ? 0 : -t; c.fillStyle = s['border' + d + 'Color'];
        const bar = (off, th) => hz ? c.fillRect(x, by + f + off, w, th) : c.fillRect(bx + f + off, y, th, h);
        if (st === 'double') { bar(0, t / 3); bar(t * 2 / 3, t / 3); }
        else if (st === 'dotted') { for (let i = 0; i < w; i += 2 * t) c.fillRect(x + i, by + f, t, t); }
        else bar(0, t);
      }
      if (e.tagName === 'IMG') { await e.decode().catch(() => {}); c.drawImage(e, x, y, w, h); return; }
      for (const n of e.childNodes) {
        if (n.nodeType === 1) { await el(n, op); continue; }
        if (n.nodeType !== 3 || !n.data.trim()) continue;
        c.globalAlpha = op; c.fillStyle = s.color; c.textBaseline = 'alphabetic';
        c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const asc = c.measureText('ก').fontBoundingBoxAscent, ls = parseFloat(s.letterSpacing) || 0, g = document.createRange();
        const lines = []; let cur = null;
        for (const { segment, index } of seg.segment(n.data)) {
          g.setStart(n, index); g.setEnd(n, index + segment.length);
          const r = g.getClientRects()[0]; if (!r || (!r.width && !segment.trim())) continue;
          if (!cur || Math.abs(r.top - cur.r.top) > 3) lines.push(cur = { r, t: '', p: [] });
          cur.t += segment; cur.p.push([segment, r.left - o.left]);
        }
        for (const l of lines) {
          const by = l.r.top - o.top + asc;
          if (ls) for (const [t, px] of l.p) c.fillText(t, px, by);
          else c.fillText(l.t.replace(/\s+$/, ''), l.r.left - o.left, by);
        }
      }
    }
    await el(sheet, 1);
    return cv;
  }

  async function pdf(sheets) {
    const out = [], at = []; let len = 0;
    const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; out.push(b); len += b.length; };
    const obj = (i, f) => { at[i] = len; put(i + ' 0 obj\n'); f(); put('\nendobj\n'); };
    put('%PDF-1.4\n%\u00e2\u00e3\n');
    const n = sheets.length;
    obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
    obj(2, () => put(`<</Type/Pages/Count ${n}/Kids[${sheets.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
    for (let i = 0; i < n; i++) {
      const cv = await paint(sheets[i], 2.6), p = 3 + i * 3;
      const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.93));
      const jpg = new Uint8Array(await blob.arrayBuffer()), s = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
      obj(p, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${p + 1} 0 R>>>>/Contents ${p + 2} 0 R>>`));
      obj(p + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); put(jpg); put('\nendstream'); });
      obj(p + 2, () => put(`<</Length ${s.length}>>\nstream\n${s}\nendstream`));
      cv.width = 0;
    }
    const x = len, m = 3 + n * 3;
    put(`xref\n0 ${m}\n0000000000 65535 f \n` + at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${m}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(out, { type: 'application/pdf' });
  }

  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(files) {
    const parts = [], dir = []; let off = 0;
    for (const [name, text] of files) {
      const nm = enc.encode(name), d = enc.encode(text), h = new DataView(new ArrayBuffer(30)), e = new DataView(new ArrayBuffer(46)), k = crc(d);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 33, true); h.setUint32(14, k, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(14, 33, true); e.setUint32(16, k, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
      parts.push(h.buffer, nm, d); dir.push(e.buffer, nm); off += 30 + nm.length + d.length;
    }
    const size = dir.reduce((a, b) => a + b.byteLength, 0), z = new DataView(new ArrayBuffer(22));
    z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, off, true);
    return new Blob([...parts, ...dir, z.buffer]);
  }
  function xlsx(rows, widths) {
    const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/', S = M + 'spreadsheetml/2006/main', R = M + 'officeDocument/2006/relationships', P = M + 'package/2006/';
    const cell = (v, r, i) => { const a = String.fromCharCode(65 + i) + (r + 1), s = r ? 2 : 1; return typeof v === 'number' ? `<c r="${a}" s="3"><v>${v}</v></c>` : `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v ?? '')}</t></is></c>`; };
    return zip([
      ['[Content_Types].xml', `${H}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${S}" xmlns:r="${R}"><sheets><sheet name="ใบเสนอราคา" sheetId="1" r:id="r1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="${S}"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D1733"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf></cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => cell(v, i, j)).join('')}</row>`).join('')}</sheetData></worksheet>`]
    ]);
  }
  return { paint, pdf, xlsx };
})();
