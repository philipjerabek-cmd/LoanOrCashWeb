/* PDF and Excel files, made here in the browser. No outside library, nothing is sent anywhere. */
if (typeof module !== 'undefined') { Object.assign(globalThis, require('./core.js')); globalThis.PDF_FONT = require('./font.js'); }
const bytes = s => new TextEncoder().encode(s);
const join = a => { const o = new Uint8Array(a.reduce((t, x) => t + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

/* ================= Excel ================= */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
function zip(files) { // a plain zip without compression
  const le = (n, v) => Array.from({ length: n }, (_, i) => v >>> 8 * i & 255), out = [], dir = []; let at = 0;
  for (const [name, text] of files) { const n = bytes(name), d = bytes(text), h = [...le(2, 20), ...le(2, 0x800), ...le(2, 0), ...le(2, 0), ...le(2, 0x21), ...le(4, crc32(d)), ...le(4, d.length), ...le(4, d.length), ...le(2, n.length), 0, 0];
    out.push(new Uint8Array([0x50, 0x4B, 3, 4, ...h]), n, d); dir.push(new Uint8Array([0x50, 0x4B, 1, 2, 20, 0, ...h, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(4, at)]), n); at += 30 + n.length + d.length; }
  const D = join(dir); return join([...out, D, new Uint8Array([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...le(2, files.length), ...le(2, files.length), ...le(4, D.length), ...le(4, at), 0, 0])]);
}
const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
// a cell is a value or [value, style]. Styles: 0 plain, 1 header, 2 money, 3 percent, 4 title, 5 money better than cash, 6 money worse, 7 bold, 8 number
function sheet(rows, widths) {
  const cell = (v, r, c) => { if (v === '' || v == null) return ''; const [x, s] = Array.isArray(v) ? v : [v, 0], ref = colName(c) + (r + 1);
    return typeof x === 'number' && isFinite(x) ? `<c r="${ref}" s="${s}"><v>${x}</v></c>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(x)}</t></is></c>`; };
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}
function buildXlsx(c) {
  const H = x => x.map(v => [v, 1]), $ = v => [Math.round(v) || 0, 2], P = v => v === null ? '–' : [v / 100, 3], diff = v => [Math.round(v) || 0, Math.round(v) > 0 ? 5 : Math.round(v) < 0 ? 6 : 2], R = results(c), cur = ` (${symbol(c.currency)})`;
  const one = [[[c.name, 4]], [`${T('price')}: ${money(c.price, c.currency)} · ${years(c.horizon)}`], ...warnings(c).map(w => [w]), [], H([T('plan'), T('way'), T('totalPaid') + cur, T('invEnd') + cur, T('spent') + cur, T('invested') + cur, T('item') + cur, T('debt') + cur, `${T('nw')} (${T('ruleA')})${cur}`, `${T('nw')} (${T('ruleB')})${cur}`, `${T('minus')}: ${T('spent')}${cur}`, `${T('minus')}: ${T('invested')}${cur}`, T('verdict')])];
  R.forEach((r, i) => { const p = c.plans[i].name, row = (n, t, x) => [p, n, $(t), $(x.inv), $(x.kept), $(x.grown), $(x.item), $(x.owed), $(x.na), $(x.nb)]; one.push([...row(T('cash'), cashPrice(c), r.cash), $(0), $(0), '']); r.loans.forEach((x, k) => one.push([...row(c.offers[k].name, loanFacts(c, c.offers[k]).total, x), diff(x.a), diff(x.b), [T(says(x)), 7]])); one.push([]); });
  one.push([[T('b_title'), 4]], H([T('plan'), T('loan'), T('invest1'), T('b_put') + cur, T('b_out') + cur, T('b_earned') + cur, T('b_end') + cur]));
  R.forEach((r, i) => r.loans.forEach((x, k) => breakdown(c.plans[i], x).forEach(q => one.push([c.plans[i].name, c.offers[k].name, q.total ? [q.name, 7] : q.name, ...[q.put, q.out, q.earned, q.end].map(v => v === undefined ? '' : $(v))]))));
  one.push([T('b_note')], []); one.push([T('nwIs')], [T('sameMoney')]); if (c.today) one.push([T('todayNote')]); one.push([T('notAdvice')]);
  const two = [[[T('tPurchase'), 4]], [T('price'), $(c.price)], [T('discount'), P(c.discount)], [T('money'), $(c.money)], [T('endValue'), $(c.endValue)], [T('horizon'), years(c.horizon)], [T('paidFrom'), T(c.source === 'pot' ? 'fromPot' : 'fromIncome')], [T('taxGain'), P(c.taxRate)], [T('taxYears'), [c.taxYears, 8]], [T('taxLimit'), $(c.taxLimit)], [T('taxAllow'), $(c.taxAllow)], [T('country'), c.country ? countryName(c.country) : '–'], [T('inflation'), P(c.inflation)], [],
    [[T('tLoans'), 4]], H([T('name'), T('kind'), T('length'), T('rate'), T('apr'), T('firstMonth') + cur, T('totalPaid') + cur, T('down') + cur, T('openFee') + cur, T('monthlyFee') + cur]),
    ...c.offers.map(o => { const f = loanFacts(c, o); return [o.name, T('k_' + o.type), termText(c, o), o.type === 'lease' || o.type === 'variable' ? rateText(o) : P(o.rate), P(f.apr === null ? null : f.apr * 100), $(f.first), $(f.total), $(o.down), $(o.fee), $(o.monthlyFee)]; }), [],
    [[T('tPlans'), 4]], H([T('plan'), T('invest1'), T('ikind'), T('share'), T('growth'), T('div'), T('divTax'), T('divWhat'), T('ter'), T('entry'), T('vol'), T('ownProj')]), ...c.plans.flatMap(p => p.assets.map(a => [p.name, a.name, T('i_' + a.kind), P(a.share), P(a.growth), P(ready(a, c.inflation).div), P(a.divTax), T('d_' + a.divMode), P(a.ter), P(a.entry), P(a.vol), a.ownText]))];
  const ns = 'http://schemas.openxmlformats.org', rel = ns + '/officeDocument/2006/relationships', tab = s => xml(s.replace(/[\\/?*[\]:']/g, ' ').slice(0, 31)), head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', font = (x, col) => `<font>${x}<sz val="11"/>${col ? `<color rgb="FF${col}"/>` : ''}<name val="Calibri"/></font>`, xf = (n, f, fill = 0, w = '') => `<xf numFmtId="${n}" fontId="${f}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1">${w}</xf>`;
  return zip([['[Content_Types].xml', `${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${[1, 2].map(i => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${tab(T('tResults'))}" sheetId="1" r:id="rId1"/><sheet name="${tab(T('tDetails'))}" sheetId="2" r:id="rId2"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${head}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0#%"/></numFmts><fonts count="6">${font('')}${font('<b/>', 'FFFFFF')}${font('<b/>').replace('"11"', '"16"')}${font('<b/>', '006C10')}${font('<b/>', 'B52A2B')}${font('<b/>')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2370CD"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="9">${xf(0, 0)}${xf(0, 1, 2, '<alignment wrapText="1" vertical="center"/>')}${xf(3, 0)}${xf(164, 0)}${xf(0, 2)}${xf(3, 3)}${xf(3, 4)}${xf(0, 5)}${xf(0, 0)}</cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', sheet(one, [22, 24, ...Array(10).fill(17), 36])], ['xl/worksheets/sheet2.xml', sheet(two, [34, 32, ...Array(10).fill(17)])]]);
}

/* ================= PDF ================= */
class Pdf { // A4, points, y counted from the top
  constructor() { this.pages = []; this.used = { r: new Map(), b: new Map() }; this.add(); }
  add() { this.pages.push([]); this.y = 40; }
  put(s) { this.pages[this.pages.length - 1].push(s); }
  glyphs(s, f) { return [...String(s)].map(ch => { let cp = ch.codePointAt(0), g = PDF_FONT[f].map[cp]; if (!g) { cp = 63; g = PDF_FONT[f].map[63]; } this.used[f].set(g[0], [cp, g[1]]); return g; }); }
  width(s, size, f = 'r') { return this.glyphs(s, f).reduce((t, g) => t + g[1], 0) * size / 1000; }
  color(hex) { return [0, 2, 4].map(i => (parseInt(hex.substr(i, 2), 16) / 255).toFixed(3)).join(' '); }
  rect(x, y, w, h, col) { this.put(`${this.color(col)} rg ${x.toFixed(2)} ${(842 - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
  text(x, y, s, size = 9, o = {}) { const f = o.bold ? 'b' : 'r', w = this.width(s, size, f), X = o.align === 'right' ? x - w : x;
    this.put(`BT /${f} ${size.toFixed(2)} Tf ${this.color(o.color || '191919')} rg ${X.toFixed(2)} ${(842 - y).toFixed(2)} Td <${this.glyphs(s, f).map(g => g[0].toString(16).padStart(4, '0')).join('')}> Tj ET`); return w; }
  wrap(s, size, max, f = 'r') { const out = []; let line = '';
    for (let w of String(s).split(/ +/)) { if (line && this.width(line + ' ' + w, size, f) > max) { out.push(line); line = ''; } while (this.width(w, size, f) > max && w.length > 1) { let k = w.length - 1; while (k > 1 && this.width(w.slice(0, k), size, f) > max) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); } line = line ? line + ' ' + w : w; }
    if (line) out.push(line); return out.length ? out : ['']; }
  para(x, s, size, max, o = {}) { for (const l of this.wrap(s, size, max, o.bold ? 'b' : 'r')) { this.need(size * 1.4); this.text(x, this.y + size, l, size, o); this.y += size * 1.35; } }
  need(h) { if (this.y + h > 790) { this.add(); return true; } return false; }
  fit(s, size, max, f = 'r') { s = String(s); if (this.width(s, size, f) <= max) return s; const a = [...s]; while (a.length && this.width(a.join('') + '…', size, f) > max) a.pop(); return a.join('') + '…'; }
  build(title) {
    const obj = [], add = x => (obj.push(x), obj.length), str = s => bytes(s), stream = (dict, d) => join([str(`<< ${dict} /Length ${d.length} >>\nstream\n`), d, str('\nendstream')]), hex = n => n.toString(16).padStart(4, '0');
    add(null); add(null); const fonts = {}; // 1 = catalogue, 2 = page list
    for (const f of ['r', 'b']) { const F = PDF_FONT[f], name = `AAAAAA+DejaVuSansCondensed${f === 'b' ? '-Bold' : ''}`, file = add(stream(`/Filter /FlateDecode /Length1 ${F.len}`, Uint8Array.from(atob(F.z), c => c.charCodeAt(0))));
      const desc = add(`<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [${F.box.join(' ')}] /ItalicAngle 0 /Ascent ${F.asc} /Descent ${F.desc} /CapHeight 729 /StemV ${f === 'b' ? 140 : 80} /FontFile2 ${file} 0 R >>`), u = [...this.used[f]].sort((a, b) => a[0] - b[0]);
      const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /DW 600 /W [${u.map(([g, [, w]]) => `${g} [${w}]`).join(' ')}] >>`), parts = []; for (let i = 0; i < u.length; i += 100) { const p = u.slice(i, i + 100); parts.push(`${p.length} beginbfchar\n${p.map(([g, [cp]]) => `<${hex(g)}> <${hex(cp)}>`).join('\n')}\nendbfchar`); }
      const uni = add(stream('', str(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${parts.join('\n')}\nendcmap end end`)));
      fonts[f] = add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`); }
    const kids = this.pages.map(p => { const c = add(stream('', str(p.join('\n')))); return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${c} 0 R /Resources << /Font << /r ${fonts.r} 0 R /b ${fonts.b} 0 R >> >> >>`); });
    obj[0] = `<< /Type /Catalog /Pages 2 0 R /Lang (${lang}) /ViewerPreferences << /DisplayDocTitle true >> >>`; obj[1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Title <feff${Array.from({ length: title.length }, (_, i) => hex(title.charCodeAt(i))).join('')}> >>`), out = [new Uint8Array([...str('%PDF-1.7\n%'), 226, 227, 207, 211, 10])], at = []; let n = out[0].length;
    obj.forEach((o, i) => { const b = join([str(`${i + 1} 0 obj\n`), typeof o === 'string' ? str(o) : o, str('\nendobj\n')]); at.push(n); n += b.length; out.push(b); });
    out.push(str(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${n}\n%%EOF`)); return join(out);
  }
}
function buildPdf(c, which = 0) { // which = the plan shown on the first page
  const p = new Pdf(), L = 40, W = 515, BLUE = '257DE0', ORANGE = 'F47230', INK2 = '5C5C5C', GOOD = '006C10', BAD = 'B52A2B', m = v => money(v, c.currency), s = v => signed(v, c.currency), col = v => Math.round(v) > 0 ? GOOD : Math.round(v) < 0 ? BAD : '191919', R = results(c), r = R[which];
  const title = t => { p.need(60); p.y += 14; p.para(L, t, 13, W, { bold: 1 }); p.y += 5; };
  function table(head, rows, widths) { // cells are text or { t, color, bold }
    const sum = widths.reduce((a, b) => a + b, 0), w = widths.map(x => x / sum * W), x0 = i => L + w.slice(0, i).reduce((a, b) => a + b, 0);
    // shrink the heading a little when a long word would not fit its column
    const headSize = Math.max(5, Math.min(7, ...head.map((t, i) => (w[i] - 8) / Math.max(...t.split(' ').map(q => p.width(q, 1, 'b')))))) - .05, leftCol = i => rows[0] && rows[0][i] && rows[0][i].left;
    const cellSize = Math.max(5.5, Math.min(8, ...rows.flatMap(q => q.map((o, i) => { const t = typeof o === 'object' ? o : { t: o }; return i ? (w[i] - 8) / Math.max(...String(t.t).split(' ').map(z => p.width(z, 1, t.bold ? 'b' : 'r'))) : 8; }))) - .02);
    const line = (cells, isHead) => { const sz = isHead ? headSize : cellSize, wr = cells.map((q, i) => { const o = typeof q === 'object' ? q : { t: q, left: isHead && leftCol(i) }; return { ...o, l: p.wrap(o.t, sz, w[i] - 8, isHead || o.bold ? 'b' : 'r') }; }), h = Math.max(...wr.map(q => q.l.length)) * (sz + 2.5) + 7; if (p.need(h) && !isHead) line(head, true);
      if (isHead) p.rect(L, p.y, W, h, '1B3A5F'); wr.forEach((q, i) => q.l.forEach((t, k) => p.text(i && !q.left ? x0(i) + w[i] - 4 : x0(i) + 4, p.y + 3 + sz + k * (sz + 2.5), t, sz, { bold: isHead || q.bold, color: isHead ? 'FFFFFF' : q.color, align: i && !q.left ? 'right' : '' }))); p.y += h; if (!isHead) p.rect(L, p.y - .5, W, .5, 'DFE1E4'); };
    line(head, true); rows.forEach(q => line(q)); }
  // heading band
  const tl = p.wrap(c.name, 20, W, 'b').slice(0, 3), bh = 58 + tl.length * 24; p.rect(0, 0, 595, bh, '12304F'); p.text(L, 28, T('app'), 9, { color: 'BFD4EA' }); tl.forEach((t, i) => p.text(L, 54 + i * 24, t, 20, { bold: 1, color: 'FFFFFF' }));
  p.text(L, bh - 14, `${T('price')}: ${m(c.price)} · ${years(c.horizon)} · ${new Date().toLocaleDateString(LANGS[lang][1])}`, 9, { color: 'FFFFFF' }); p.y = bh + 14;
  // two verdicts
  const half = (W - 12) / 2, boxes = [['b', 'invest', ORANGE], ['a', 'spend', BLUE]].map(([k, t, cl]) => { const v = verdict(c, r, k); return { cl, a: p.wrap(T(t), 8.5, half - 28), b: p.wrap(v.name, 15, half - 28, 'b').slice(0, 2), c: p.wrap(v.text, 9, half - 28) }; }), h = Math.max(...boxes.map(b => b.a.length * 11 + b.b.length * 18 + b.c.length * 12)) + 22;
  p.para(L, `${T('best')} · ${c.plans[which].name}`, 13, W, { bold: 1 }); p.y += 5;
  boxes.forEach((b, i) => { const x = L + i * (half + 12); let y = p.y + 9; p.rect(x, p.y, half, h, 'F3F5F7'); p.rect(x, p.y, 5, h, b.cl); b.a.forEach(t => { y += 11; p.text(x + 16, y - 2, t, 8.5, { color: INK2 }); }); b.b.forEach(t => { y += 18; p.text(x + 16, y - 2, t, 15, { bold: 1 }); }); b.c.forEach(t => { y += 12; p.text(x + 16, y, t, 9); }); }); p.y += h + 6;
  for (const w of warnings(c)) p.para(L, '! ' + w, 8, W, { color: BAD });
  // net worth: two bars for every way to pay
  const opts = [{ name: T("cash"), x: r.cash }, ...c.offers.map((o, i) => ({ name: o.name, x: r.loans[i] }))];
  title(T('nwEnd')); for (const [t, cl] of [['ruleB', ORANGE], ['ruleA', BLUE]]) { const u = p.wrap(`${T('ruleQ')} ${T(t)}`, 8.5, W - 14); p.rect(L, p.y + 1, 8, 8, cl); u.forEach((q, i) => p.text(L + 12, p.y + 8.5 + i * 11, q, 8.5)); p.y += u.length * 11 + 2; } p.y += 6;
  const top = Math.max(1, ...opts.flatMap(q => [q.x.na, q.x.nb])), lab = Math.max(...opts.flatMap(q => [q.x.na, q.x.nb]).map(v => p.width(m(v), 8, 'b'))) + 8, x1 = L + 130, room = W - 130 - lab, win = { a: maxNet(r, 'a').best, b: maxNet(r, 'b').best };
  opts.forEach((q, i) => { p.need(38); const nm = p.wrap(q.name, 9, 118, 'b').slice(0, 2); nm.forEach((t, k) => p.text(L, p.y + (nm.length > 1 ? 10 : 16) + k * 11, t, 9, { bold: 1 }));
    [['b', ORANGE], ['a', BLUE]].forEach(([k, cl], j) => { const v = q.x['n' + k], w = Math.max(.8, Math.max(0, v) / top * room), y = p.y + j * 14; p.rect(x1, y, w, 12, cl); p.text(x1 + w + 4, y + 9, m(v), 8, { bold: win[k] === i - 1, color: win[k] === i - 1 ? GOOD : '191919' }); }); p.y += 34; });
  p.para(L, `${T('nwIs')} ${T('sameMoney')}`, 8, W, { color: INK2 });
  // table for the chosen plan
  const owed = r.loans.some(x => x.owed > .5), row = (n, t, x, v) => [{ t: n, bold: 1 }, m(t), m(x.inv), m(x.kept), m(x.grown), m(x.item), ...(owed ? [m(x.owed)] : []), { t: m(x.na), bold: 1 }, { t: m(x.nb), bold: 1 }, v];
  title(T('withPlan', { p: c.plans[which].name }));
  table([T('way'), T('totalPaid'), T('invEnd'), T('spent'), T('invested'), T('item'), ...(owed ? [T('debt')] : []), `${T('nw')}: ${T('spent')}`, `${T('nw')}: ${T('invested')}`, T('verdict')], [row(T('cash'), cashPrice(c), r.cash, ''), ...c.offers.map((o, i) => row(o.name, loanFacts(c, o).total, r.loans[i], T(says(r.loans[i]))))], [14, 12, 12, 13, 13, 12, ...(owed ? [11] : []), 13, 13, 15]);
  p.y += 5; if (c.today) p.para(L, T('todayNote'), 8, W, { color: INK2 });
  title(`${T('b_title')} · ${c.plans[which].name}`);
  table([T('loan'), T('invest1'), T('b_put'), T('b_out'), T('b_earned'), T('b_end')], c.offers.flatMap((o, i) => breakdown(c.plans[which], r.loans[i]).map((q, j) => { const v = x => x === undefined ? '' : m(x); return [{ t: j ? '' : o.name, bold: 1 }, { t: q.name, left: 1, bold: q.total }, v(q.put), v(q.out), q.earned === undefined ? '' : { t: m(q.earned), color: col(q.earned) }, { t: v(q.end), bold: 1 }]; })), [18, 28, 14, 14, 14, 16]);
  p.y += 5; p.para(L, T('b_note'), 8, W, { color: INK2 });
  if (c.plans.length > 1) for (const [k, t] of [['a', 'spend'], ['b', 'invest']]) { title(`${T('matrix')}: ${T(t)}`); const best = R.map(q => winner(q.loans, k)); table([T('minus'), ...c.plans.map(q => q.name)], [[{ t: T('cash'), bold: 1 }, ...best.map(w => w < 0 ? { t: `${T('bestMark')}: ${m(0)}`, bold: 1 } : m(0))], ...c.offers.map((o, i) => [{ t: o.name, bold: 1 }, ...R.map((q, j) => ({ t: (best[j] === i ? T('bestMark') + ': ' : '') + s(q.loans[i][k]), color: col(q.loans[i][k]), bold: best[j] === i }))])], [16, ...c.plans.map(() => 14)]); }
  title(T('tLoans')); table([T('name'), T('kind'), T('length'), T('rate'), T('apr'), T('firstMonth'), T('totalPaid')], c.offers.map(o => { const f = loanFacts(c, o); return [{ t: o.name, bold: 1 }, { t: T('k_' + o.type), left: 1 }, termText(c, o), rateText(o), f.apr === null ? '–' : pct(f.apr), m(f.first), m(f.total)]; }), [18, 24, 10, 10, 9, 13, 13]);
  title(T('tPlans')); table([T('plan'), T('invest1'), T('share'), T('growth'), T('div'), T('vol')], c.plans.flatMap(q => q.assets.map((a, i) => [{ t: i ? '' : q.name, bold: 1 }, { t: a.name, left: 1 }, pct(a.share / (shares(q) || 1)), a.ownText ? a.ownText : pct(a.growth / 100), pct(ready(a, c.inflation).div / 100), pct(a.vol / 100)])), [20, 24, 12, 16, 16, 16]);
  p.y += 10; p.para(L, T('notAdvice'), 8, W, { color: INK2 });
  const all = p.pages; all.forEach((pg, i) => { p.pages = [pg]; p.text(L + W, 820, `${i + 1} / ${all.length}`, 8, { align: 'right', color: INK2 }); p.text(L, 820, p.fit(c.name, 8, W - 60), 8, { color: INK2 }); }); p.pages = all;
  return p.build(c.name);
}
if (typeof module !== 'undefined') module.exports = { buildXlsx, buildPdf };
