/* "Investment types explained": the list of kinds, one kind with a calculator, charts and a year-by-year table.
   Also shown as a pop-up over the plan form. IV holds the calculator's numbers, apart from the comparisons. */
let IV = null;
const INV_FORMULA = { savings: 'V = K · (1 + c · (1 − j) ÷ 12)¹²ᵗ', deposit: 'V = K · (1 + c · (1 − j) ÷ 12)¹²ᵗ', bond: 'V = K + K · c · (1 − j) · t', linker: 'V = K · (1 + (p + c) · (1 − j) ÷ 12)¹²ᵗ', bondfund: 'V = K · ((1 + g) · (1 − f))ᵗ', mixed: 'V = K · ((1 + g) · (1 − f))ᵗ', stock: 'V = K · ((1 + g) · (1 − f))ᵗ',
  dividend: 'V = K · ((1 + g) · (1 − f))ᵗ · (1 + d · (1 − j) ÷ 12)¹²ᵗ', single: 'V = K · (1 + g)ᵗ · (1 + d · (1 − j) ÷ 12)¹²ᵗ', reit: 'V = K · ((1 + g) · (1 − f))ᵗ · (1 + d · (1 − j) ÷ 12)¹²ᵗ', rental: 'V = K · (1 + g)ᵗ + ΣR', gold: 'V = K · (1 + g)ᵗ', crypto: 'V = K · (1 + g)ᵗ', p2p: 'V = K · (1 + g)ᵗ · (1 + c · (1 − j) ÷ 12)¹²ᵗ' };
const MAIN = { savings: ['div', 'divTax'], deposit: ['div', 'divTax'], bond: ['div', 'divTax', 'divMode'], linker: ['div', 'divTax'], bondfund: ['growth', 'ter', 'vol'], mixed: ['growth', 'ter', 'vol'], stock: ['growth', 'ter', 'vol'], dividend: ['growth', 'div', 'divTax', 'divMode', 'ter', 'vol'], single: ['growth', 'div', 'divTax', 'divMode', 'vol'], reit: ['growth', 'div', 'divTax', 'divMode', 'ter', 'vol'], rental: ['growth', 'div', 'divTax', 'divMode', 'entry', 'vol'], gold: ['growth', 'entry', 'vol'], crypto: ['growth', 'entry', 'vol'], p2p: ['div', 'growth', 'divTax', 'divMode', 'vol'] };
const risk = k => { const n = INV[k].risk; return `<span class="risk" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>${T('risk')}: ${T('r_' + n)}`; };

// the boxes that matter for a kind come first, the rest is under "More settings"
function invFields(a, p, inPlan) {
  const k = a.kind, name = { div: ['savings', 'deposit', 'bond', 'p2p'].includes(k) ? 'interestY' : k === 'linker' ? 'aboveInfl' : k === 'rental' ? 'rentNet' : 'div', growth: k === 'p2p' ? 'growthLoss' : 'growth' };
  const one = q => q === 'divMode' ? sel(p + q, T('divWhat'), a.divMode, { reinvest: T('d_reinvest'), aside: T('d_aside'), ...(inPlan ? { loan: T('d_loan') } : {}) }) : field(p + q, T(name[q] || q), a[q]);
  const rest = ['growth', 'div', 'divTax', 'divMode', 'ter', 'entry', 'vol'].filter(q => !MAIN[k].includes(q));
  return `${MAIN[k].map(one).join('')}<details class="full" data-d="m${p}"><summary>${T('moreS')}</summary><div class="grid">${rest.map(one).join('')}${textf(p + 'ownText', T('ownProj') + ' (%)', a.ownText, '7; -20; 15')}${sel(p + 'hist', T('follow'), a.hist, { '': T('auto'), ...Object.fromEntries(Object.entries(HIST).map(([q, h]) => [q, h.name])) })}${inPlan ? check(p + 'rule3', T('exempt'), a.rule3) : ''}</div></details>`;
}
function openInv(kind, from) { // from = an investment in a plan (pop-up), or nothing (page)
  const c = from ? cur() : fresh(), total = from ? shares(editPlan()) : 0;
  IV = { pop: !!from, currency: c.currency, price: from && total && from.share ? Math.round(c.money * from.share / total) : c.price, save: 0, yrs: from ? c.horizon : 10, taxRate: c.taxRate, taxYears: c.taxYears, taxLimit: c.taxLimit, taxAllow: c.taxAllow, allowAll: c.allowAll, country: c.country, inflation: c.inflation, asset: from ? copy(from) : asset({ share: 100, name: T('i_' + kind), kind }) };
  if (!from) setInv(IV.asset, kind, IV.country); if (IV.asset.divMode === 'loan') IV.asset.divMode = 'aside';
}
const invRun = runs => growPlan(ready(IV.asset, IV.inflation), { start: IV.price, monthly: IV.save, years: IV.yrs, taxRate: IV.taxRate, taxYears: IV.asset.rule3 ? IV.taxYears : 0, taxLimit: IV.asset.rule3 ? IV.taxLimit : 0, taxAllow: IV.taxAllow, allowAll: IV.allowAll, inflation: IV.inflation }, runs);
const IPARTS = [['put', 'p_put', 1], ['growth', 'p_growth', 2], ['divs', 'p_div', 3]];
function invVal(b, k) { // a loss makes the other parts of the column shorter, so the column always ends at the real value
  const v = { put: b.put, growth: b.growth, divs: b.divs }; if (v.growth < 0) { const cut = Math.min(-v.growth, Math.max(0, v.divs)); v.divs -= cut; v.put += v.growth + cut; v.growth = 0; } if (v.divs < 0) { v.growth += v.divs; v.divs = 0; if (v.growth < 0) { v.put += v.growth; v.growth = 0; } } return Math.max(0, v[k]); }

// a tiny picture: the usual path with its good and bad range over 10 years
function miniInv(kind) { const a = setInv(asset({ share: 100 }), kind), P = growPlan(ready(a, 2.5), { start: 100, monthly: 0, years: 10, taxRate: 0, taxYears: 0, taxLimit: 0, inflation: 2.5 }, 0), sd = a.vol / 100, top = 330, w = 200, h = 64;
  const X = t => t * w / 10, Y = v => h - 2 - Math.min(v, top) / top * (h - 4), rows = P.rows, up = rows.map(r => `${X(r.year)},${Y(r.value * Math.exp(1.28 * sd * Math.sqrt(r.year)))}`), dn = rows.map(r => `${X(r.year)},${Y(r.value * Math.exp(-1.28 * sd * Math.sqrt(r.year)))}`).reverse();
  return `<svg class="mini" style="height:64px" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${up.concat(dn).join('L')}Z" fill="var(--s1)" opacity=".2"/><line x1="0" x2="${w}" y1="${Y(100)}" y2="${Y(100)}" stroke="var(--ink2)" stroke-dasharray="4 3"/><polyline points="${rows.map(r => `${X(r.year)},${Y(r.value)}`).join(' ')}" fill="none" stroke="var(--s1)" stroke-width="2"/></svg>`; }
const invList = () => `<p class="intro">${T('invLead')}</p><p class="hint lead">${T('invPic')}</p>
  <div class="tiles">${Object.keys(INV).map(k => `<article class="tile"><h3><button class="link" data-act="ikind" data-i="${k}">${T('i_' + k)}</button></h3>${miniInv(k)}<p class="hint">${risk(k)}</p><p class="hint">${T('ie_' + k)}</p><div class="acts">${btn('ikind', T('openC'), k, 'main')}</div></article>`).join('')}</div><p class="hint">${T('invNote')}</p>`;
function invView() {
  const a = IV.asset, k = a.kind; FC = IV; const f = (q, t, u) => field(q, T(t), IV[q], u);
  const h = `<div class="row">${IV.pop ? `<h2>${T('whatInv')}</h2>` : btn('inv', '← ' + T('invAll'))}<label>${T('ikind')}<select id="ivKind">${Object.keys(INV).map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${T('i_' + x)}</option>`).join('')}</select></label></div>
  <div class="cols"><section><h2>${T('i_' + k)}</h2><p>${risk(k)}</p><p>${T('ie_' + k)}</p><h3>${T('how')}</h3><p>${T('ic_' + k)}</p><p class="formula">${INV_FORMULA[k]}</p><p class="hint">${T('isymbols')}</p></section>
  <section data-learn="inv"><h2>${T('calcT')}</h2><div class="grid">${IV.pop ? '' : sel('currency', T('currency'), IV.currency, Object.fromEntries(Object.keys(CURRENCY).map(c => [c, `${c} (${symbol(c)})`])), '')}${f('price', 'startAmt')}${f('save', 'monthlyAmt')}${f('yrs', 'length')}${invFields(a, 'asset.', false)}</div>
  <details><summary>${T('taxInfl')}</summary><div class="grid">${countrySel(IV.country)}${f('taxRate', 'taxGain')}${f('taxYears', 'taxYears')}${f('taxAllow', 'taxAllow')}${f('taxLimit', 'taxLimit')}${f('inflation', 'inflation')}</div>${taxInfo(IV)}</details></section></div>
  <div id="ivOut"></div><p class="hint">${T('invNote')}</p><div class="next">${IV.pop ? btn('popClose', T('close')) + ' ' + btn('useInv', T('useInv'), '', 'main') : btn('invNew', T('useNew'), '', 'main')}</div>`;
  FC = null; return h;
}
function drawInv() { const el = IV && (IV.pop ? $('#popBody') : $('#ivPage')); if (!el) return; el.innerHTML = invView(); drawInvOut(); }
function drawInvOut() {
  if (!IV || !$('#ivOut')) return;
  const r = invRun(500), e = r.end, m = v => money(v, IV.currency), box = $('#ivOut'), stat = (t, v, c = '') => `<div><p class="hint">${t}</p><p class="big ${c}">${v}</p></div>`, earned = e.value - e.put, gross = earned + e.fees + e.tax;
  const used = IPARTS.filter(([k]) => r.rows.some(b => Math.abs(b[k]) > .5)).map(([k, t, c]) => ({ k, name: T(t), color: `var(--s${c})` })), go3 = [['keepYou', earned, 1], ['fees', e.fees, 2], ['taxCost', e.tax, 4]].map(([t, v, c]) => ({ name: T(t), v: Math.max(0, v), real: v, color: `var(--s${c})` })), all = go3.reduce((t, x) => t + x.v, 0) || 1;
  box.innerHTML = `<section><div class="stats">${stat(T('b_put'), m(e.put) + ask('iv', 'put'))}${stat(T('b_end'), m(e.value) + ask('iv', 'end'))}${stat(T('b_earned'), signed(earned, IV.currency) + ask('iv', 'earned'), cls(earned))}${stat(T('yearRet'), pct(r.ret) + ask('iv', 'ret'))}${stat(T('todayVal'), m(r.real) + ask('iv', 'real'))}${stat(T('lossCh'), pct(r.below, 0) + ask('iv', 'loss'))}</div>
  ${gross > .5 && e.fees > -.5 && e.tax > -.5 && earned > 0 ? `<h3>${T('whereEarn')}</h3><div class="split" role="img" aria-label="${esc(go3.map(x => `${x.name} ${m(x.v)}`).join(', '))}">${go3.map(x => `<span style="flex:${x.v / all} 0 0;background:${x.color}"></span>`).join('')}</div><ul class="mix">${go3.map(x => `<li><span><span class="dot" style="background:${x.color}"></span>${x.name}</span><span>${m(x.v)} (${pct(x.v / all, 0)})</span></li>`).join('')}</ul>` : ''}</section>
  <section><h2>${T('invMade')}</h2>${legend(used)}<div class="chart" id="ivBars"></div><p class="hint">${T('perYearBar')}</p></section>
  <section><h2>${T('c_fan')}</h2><div id="ivLeg"></div><div class="chart" id="ivFan"></div><p class="hint" id="ivNote"></p></section>
  <section><h2>${T('yearTable')}</h2><div class="scroll plan"><table><thead><tr><th>${T('year')}</th><th>${T('p_put')}</th>${used.filter(u => u.k !== 'put').map(u => `<th><span class="dot" style="background:${u.color}"></span>${u.name}</th>`).join('')}<th>${T('b_end')}</th><th>${T('feesSoFar')}</th><th>${T('taxSoFar')}</th></tr></thead><tbody>${r.rows.map(b => `<tr><td>${dec(b.year)}</td><td>${m(b.put)}</td>${used.filter(u => u.k !== 'put').map(u => `<td>${m(b[u.k])}</td>`).join('')}<td><b>${m(b.value)}</b></td><td>${m(b.fees)}</td><td>${m(b.tax)}</td></tr>`).join('')}</tbody></table></div></section>`;
  bars($('#ivBars'), r.rows.slice(1).map(b => ({ ...b, pay: b.value })), used, false, invVal, IV.currency);
  const l = r.fan[r.fan.length - 1], s = [{ name: T('middle'), color: 'var(--s1)', pts: r.fan.map(q => [q.m, q.mid]) }, { name: T('p_put'), color: 'var(--s2)', pts: r.rows.map(b => [b.m, b.put]) }]; $('#ivLeg').innerHTML = legend(s); chart($('#ivFan'), s, r.fan, r.H, false, IV.currency); $('#ivNote').textContent = T('fanInv', { a: m(l.lo), b: m(l.mid), c: m(l.hi) });
}
Object.assign(ACT, {
  inv: () => { LRN = IV = null; go({ page: 'inv', kind: '' }); }, ikind: k => { LRN = null; openInv(k); go({ page: 'inv', kind: k }); },
  whatInv: j => { const a = editPlan().assets[j]; openInv(a.kind, a); IV.at = +j; $('#popBody').innerHTML = ''; $('#pop').showModal(); drawInv(); $('#pop').scrollTop = 0; },
  useInv: () => { const a = editPlan().assets[IV.at], { share, name, divMode, ...x } = IV.asset, was = a.divMode; if (a.kind !== x.kind) { setInv(a, x.kind); a.divMode = divMode; } else if (!(was === 'loan' && divMode === 'aside')) a.divMode = divMode; Object.assign(a, x); touch(); ACT.popClose(); drawEdit(); },
  invNew: () => { const x = IV, c = fresh({ currency: x.currency, taxRate: x.taxRate, taxYears: x.taxYears, taxLimit: x.taxLimit, taxAllow: x.taxAllow, allowAll: x.allowAll, country: x.country, inflation: x.inflation, price: x.price || 1, money: x.price, endValue: x.price / 2, plans: [{ name: T('i_' + x.asset.kind), assets: [{ ...x.asset, share: 100 }] }] }); if (untouched) DB = []; DB.push(c); touch(); go({ page: 'comp', id: c.id, tab: 'purchase', plan: 0, loan: 0 }); }
});
document.addEventListener('change', e => { if (e.target.id !== 'ivKind') return; setInv(IV.asset, e.target.value, IV.country); if (!IV.pop) V.kind = e.target.value; drawInv(); });
