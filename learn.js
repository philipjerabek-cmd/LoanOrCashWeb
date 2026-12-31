/* "Loan types explained": the list of kinds, one kind with a calculator, charts and a payment plan.
   The same view is used as a page and as a pop-up over the loan form. LRN holds its numbers, apart from the comparisons. */
let LRN = null, FC = null; // FC = where field() takes the currency from while the calculator is drawn
const FORMULA = { // the same in every language; letters are explained by T('symbols')
  annuity: 'A = P · i ÷ (1 − (1 + i)⁻ⁿ)', zero: 'A = P ÷ n', linear: 'A = P ÷ n + D · i', balloon: 'A = (P − B ÷ (1 + i)ⁿ) · i ÷ (1 − (1 + i)⁻ⁿ)', bullet: 'A = P · i     Aₙ = P · i + P', grace: 'A₁ = P · i     A₂ = P · i ÷ (1 − (1 + i)⁻ⁿ)',
  growing: 'A₂ = A₁ · (1 + g)     A₃ = A₂ · (1 + g)', variable: 'A = D · i ÷ (1 − (1 + i)⁻ⁿ)', flat: 'A = P ÷ n + P · i', mortgage: 'A = D · i ÷ (1 − (1 + i)⁻ⁿ)', bridge: 'A₁ = P · i + S     A₂ = (P − ΣS) · i ÷ (1 − (1 + i)⁻ⁿ)', card: 'A = D · i + D · m', finlease: 'A = (P − B ÷ (1 + i)ⁿ) · i ÷ (1 − (1 + i)⁻ⁿ)', lease: '' };
const PARTS = [['pp', 'principal', 1], ['ip', 'interest', 2], ['fp', 'fees', 3], ['sp', '', 4]];
const partName = (k, t, type) => t ? T(t) : T(type === 'lease' ? 'rentP' : 'savingP');

// the boxes that belong to each kind; used by the loan form and by the calculator
function kindFields(o, p) {
  const f = (k, t) => field(p + k, T(t), o[k]), t = o.type; let h = '';
  if (t === 'lease') h = f('rent', 'rent') + f('years', 'length') + f('down', 'firstPay') + f('buyout', 'buyout');
  else {
    h = t === 'zero' ? '' : t === 'variable' ? textf(p + 'ratesText', T('ratesY') + ' (%)', o.ratesText, '5; 6; 5') : f('rate', 'rate');
    if (t !== 'card') h += f('years', 'length'); h += f('down', 'down');
    if (t === 'balloon') h += f('balloon', 'finalPay'); if (t === 'finlease') h += f('balloon', 'residual') + check(p + 'keep', T('keep'), o.keep);
    if (t === 'grace') h += f('grace', 'graceM'); if (t === 'growing') h += f('step', 'stepY'); if (t === 'card') h += f('minPct', 'minPct') + f('minAmt', 'minAmt');
    if (t === 'mortgage') h += f('refixYears', 'fixedFor') + f('refixRate', 'rateAfter'); if (t === 'bridge') h += f('save', 'saveM') + f('saveRate', 'saveRate') + f('refixYears', 'alloc') + f('refixRate', 'rateLoan');
  }
  return h;
}
const feeFields = (o, p) => { const f = (k, t) => field(p + k, T(t), o[k]); return (o.type === 'lease' ? '' : f('payoff', 'payoff') + f('earlyFee', 'earlyFee')) + f('fee', 'openFee') + f('monthlyFee', 'monthlyFee'); };

function openLearn(kind, from) { // from = a loan in a comparison (pop-up), or nothing (page)
  if (from) LRN = { pop: true, by: '', price: cur().price, currency: cur().currency, discount: 0, offer: copy(from) };
  else { const f = fresh(); LRN = { pop: false, by: '', price: f.price, currency: f.currency, discount: 0, offer: offer({ name: T('k_' + kind), rate: 6, earlyFee: 1 }) }; }
  if (LRN.offer.type !== kind || !from) setKind(LRN.offer, kind, LRN.price);
}
// a tiny picture of how the payments look over time
function mini(kind) { const o = offer({ rate: 9, years: 6, refixYears: 3, refixRate: 4, balloon: 45, ratesText: '9; 14; 6', rent: 2, save: .8, minPct: 6, minAmt: 1, grace: 24, step: 14, type: kind }); if (kind === 'zero') o.rate = 0;
  const s = schedule(o, 100, 72), b = buckets(s, 6), top = Math.max(...b.map(x => Math.max(x.pp, 0) + shownInterest(x) + x.sp)), w = 200, h = 54;
  return `<svg class="mini" viewBox="0 0 ${w} ${h}" aria-hidden="true">${b.slice(0, 12).map((x, i) => { let y = h; return [['sp', 4], ['pp', 1], ['ip', 2]].map(([k, c]) => { const v = (k === 'ip' ? shownInterest(x) : Math.max(0, x[k])) / top * h; y -= v; return v > .2 ? `<rect x="${i * 16.6}" y="${y}" width="13" height="${v}" fill="var(--s${c})"/>` : ''; }).join(''); }).join('')}</svg>`; }
const shownInterest = x => Math.max(0, x.ip + Math.min(0, x.pp)); // when an instalment does not cover the interest, the bar stops at what is really paid
function buckets(s, size) { const out = []; for (let m = 1; m <= s.N; m += size) { const b = { from: m, to: Math.min(s.N, m + size - 1), ip: 0, pp: 0, fp: 0, sp: 0 }; for (let k = m; k <= b.to; k++) for (const q of ['ip', 'pp', 'fp', 'sp']) b[q] += s[q][k]; b.pay = b.ip + b.pp + b.fp + b.sp; b.debt = s.debts[b.to]; out.push(b); } return out; }

const learnList = () => `<p class="intro">${T('learnLead')}</p><div class="legend">${[1, 2].map(i => `<span><span class="dot" style="background:var(--s${i})"></span>${T(PARTS[i - 1][1])}</span>`).join('')}<span><span class="dot" style="background:var(--s4)"></span>${T('savingP')} / ${T('rentP')}</span></div>
  <div class="tiles">${KINDS.map(k => `<article class="tile"><h3><button class="link" data-act="kind" data-i="${k}">${T('k_' + k)}</button></h3>${mini(k)}<p class="hint">${T('e_' + k)}</p><div class="acts">${btn('kind', T('openC'), k, 'main')}</div></article>`).join('')}</div>`;
function learnView() {
  const o = LRN.offer, k = o.type; FC = LRN;
  const pick = `<label>${T('kind')}<select id="lnKind">${KINDS.map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${T('k_' + x)}</option>`).join('')}</select></label>`;
  const h = `<div class="row">${LRN.pop ? `<h2>${T('whatIs')}</h2>` : btn('learn', '← ' + T('learnAll'))}${pick}</div>
  <div class="cols"><section><h2>${T('k_' + k)}</h2><p>${T('e_' + k)}</p><h3>${T('how')}</h3><p>${T('c_' + k)}</p>${FORMULA[k] ? `<p class="formula">${FORMULA[k]}</p><p class="hint">${T('symbols')}</p>` : ''}</section>
  <section data-learn><h2>${T('calcT')}</h2><div class="grid">${LRN.pop ? '' : sel('currency', T('currency'), LRN.currency, Object.fromEntries(Object.keys(CURRENCY).map(c => [c, `${c} (${symbol(c)})`])), '') + field('price', T('price'), LRN.price)}${kindFields(o, 'offer.')}</div><details><summary>${T('moreF')}</summary><div class="grid">${LRN.pop && k !== 'lease' ? field('offer.price', T('ownPrice'), o.price) : ''}${feeFields(o, 'offer.')}</div></details></section></div>
  <div id="lnOut"></div><p class="hint">${T('learnNote')}</p><div class="next">${LRN.pop ? btn('popClose', T('close')) + ' ' + btn('useKind', T('useLoan'), '', 'main') : btn('useNew', T('useNew'), '', 'main')}</div>`;
  FC = null; return h;
}
function drawLearn() { const el = LRN && (LRN.pop ? $('#popBody') : $('#lnPage')); if (!el) return; el.innerHTML = learnView(); drawLearnOut(); }
function drawLearnOut() {
  if (!LRN || !$('#lnOut')) return;
  const o = LRN.offer, s = loanFacts(LRN, o).s, f = loanFacts(LRN, o), m = v => money(v, LRN.currency), sum = k => s[k].reduce((a, b) => a + b, 0), box = $('#lnOut'), N = s.N;
  const used = PARTS.filter(([k]) => Math.abs(sum(k)) > .005).map(([k, t, c]) => ({ k, name: partName(k, t, o.type), color: `var(--s${c})`, sum: sum(k) })), month = (LRN.by || (N <= 36 ? 'm' : 'y')) === 'm', size = month ? 1 : 12, bs = buckets(s, size), grows = s.pp.slice(1, N + 1).some(v => v < -.005);
  const same = ['linear', 'balloon', 'bullet', 'grace', 'growing', 'flat', 'finlease'].includes(o.type) && !o.payoff ? s.interest - schedule({ ...o, type: 'annuity' }, LRN.price, 12).interest : null;
  const toggle = `<div class="tabs small">${[['y', 'byYear'], ['m', 'byMonth']].map(([k, t]) => `<button data-act="by" data-i="${k}" aria-selected="${month === (k === 'm')}">${T(t)}</button>`).join('')}</div>`;
  const stat = (t, v, c = '') => `<div><p class="hint">${t}</p><p class="big ${c}">${v}</p></div>`, all = used.reduce((t, u) => t + Math.max(0, u.sum), 0) || 1;
  box.innerHTML = `<section><div class="stats">${stat(T('firstInst'), m(s.pay[1]) + ask('inst', 'l', 0))}${stat(T('lastInst'), m(s.pay[N] + s.lump[N]) + ask('last', 'l', 0))}${o.type === 'lease' ? '' : stat(T('interestAll'), m(s.interest) + ask('interest', 'l', 0))}${f.apr === null ? '' : stat(T('apr'), pct(f.apr) + ask('apr', 'l', 0, 0))}${stat(T('totalPaid'), m(f.total) + ask('total', 'l', 0))}${stat(T('length'), years(N / 12))}</div>
  ${same === null || Math.abs(same) < .5 ? '' : `<p><b>${T(same > 0 ? 'moreInt' : 'lessInt', { x: m(Math.abs(same)) })}</b>${ask('more', 'l', 0)}</p>`}${grows ? `<p class="warn">${T('debtGrows')}</p>` : ''}
  <h3>${T('whereGoes')}</h3><div class="split" role="img" aria-label="${esc(used.map(u => `${u.name} ${m(u.sum)}`).join(', '))}">${used.map(u => `<span style="flex:${Math.max(0, u.sum) / all} 0 0;background:${u.color}"></span>`).join('')}</div><ul class="mix">${used.map(u => `<li><span><span class="dot" style="background:${u.color}"></span>${u.name}</span><span>${m(u.sum)} (${pct(Math.max(0, u.sum) / all, 0)})</span></li>`).join('')}</ul></section>
  <section><div class="row"><h2>${T('inPay')}</h2>${toggle}</div>${legend(used)}<div class="chart" id="lnBars"></div><p class="hint">${T(month ? 'perMonth' : 'perYearBar')}</p></section>
  ${s.P ? `<section><h2>${T('debt')}</h2><div class="chart" id="lnDebt"></div></section>` : ''}
  <section><div class="row"><h2>${T('planT')}</h2>${toggle}</div><div class="scroll plan" id="lnPlan"></div></section>`;
  bars($('#lnBars'), bs, used, month); if (s.P) chart($('#lnDebt'), [{ name: T('debt'), color: 'var(--s1)', pts: s.debts.slice(0, N + 1).map((v, i) => [i, v]) }], null, N, false, LRN.currency); drawPlan(s, used, bs);
}
function drawPlan(s, used, b) { const m = v => money(v, LRN.currency), y = !b[0] || b.length < s.N;
  $('#lnPlan').innerHTML = `<table><thead><tr><th>${T(y ? 'year' : 'month')}</th><th>${T('payment')}</th>${used.map(u => `<th><span class="dot" style="background:${u.color}"></span>${u.name}</th>`).join('')}${s.P ? `<th>${T('debt')}</th>` : ''}</tr></thead><tbody>${s.upfront ? `<tr><td>0</td><td>${m(s.upfront)}</td>${used.map(() => '<td></td>').join('')}${s.P ? `<td>${m(s.P)}</td>` : ''}</tr>` : ''}${b.map((x, i) => `<tr><td>${i + 1}</td><td><b>${m(x.pay)}</b></td>${used.map(u => `<td>${m(x[u.k])}</td>`).join('')}${s.P ? `<td>${m(x.debt)}</td>` : ''}</tr>`).join('')}</tbody></table>`; }
function bars(box, bs, used, month, val = (b, k) => k === 'ip' ? shownInterest(b) : Math.max(0, b[k]), cy = LRN.currency) { // stacked columns: what each payment (or value) contains
  const hi0 = Math.max(...bs.map(b => used.reduce((t, u) => t + val(b, u.k), 0))) || 1, raw = hi0 / 5, p10 = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 5, 10].find(x => x * p10 >= raw) * p10, hi = Math.ceil(hi0 / step) * step, axis = nf({ notation: 'compact', maximumFractionDigits: 1 }), ticks = [];
  for (let v = 0; v <= hi + step / 2; v += step) ticks.push([v, axis.format(v)]);
  const W = Math.max(280, box.clientWidth), h = 280, l = 18 + 7 * Math.max(...ticks.map(t => t[1].length)), t = 10, bt = 42, Y = v => t + (hi - v) / hi * (h - t - bt), slot = (W - l - 8) / bs.length, w = Math.min(24, slot > 6 ? slot - 3 : slot * .8), gap = slot > 6 ? 2 : 0, every = Math.ceil(bs.length / (W / 34));
  let g = ticks.map(([v, s]) => `<line x1="${l}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${s}</text>`).join('') + `<text x="${(l + W) / 2}" y="${h - 5}" text-anchor="middle">${T(month ? 'month' : 'year')}</text>`;
  bs.forEach((b, i) => { const x = l + slot * i + (slot - w) / 2, list = used.filter(u => val(b, u.k) > hi / 2000); let y = Y(0);
    list.forEach((u, j) => { const top = j === list.length - 1, hh = (h - t - bt) * val(b, u.k) / hi, d = Math.max(.6, hh - (top ? 0 : gap)), r = top ? Math.min(4, w / 2, d) : 0; y -= hh; const y0 = y + (top ? 0 : gap); g += `<path fill="${u.color}" d="M${x},${y0 + d}V${y0 + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y0 + d}Z"/>`; });
    if (i % every === 0) g += `<text x="${x + w / 2}" y="${h - 24}" text-anchor="middle">${i + 1}</text>`; });
  box.innerHTML = `<svg height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(used.map(u => u.name).join(', '))}">${g}<rect class="hl" y="${t}" height="${h - t - bt}" width="${slot}" fill="var(--ink2)" opacity=".12" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), hl = box.querySelector('.hl'), f = v => money(v, cy);
  svg.onpointermove = e => { const i = Math.max(0, Math.min(bs.length - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - l) / slot))), b = bs[i], x = l + slot * i; hl.setAttribute('x', x); hl.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.innerHTML = `<b>${T(month ? 'month' : 'year')} ${i + 1}: ${f(b.pay)}</b>${used.map(u => `<br><span class="dot" style="background:${u.color}"></span>${u.name}: ${f(b[u.k])}`).join('')}`; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x + (x > W / 2 ? -tip.offsetWidth - 8 : slot + 8))) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; hl.setAttribute('visibility', 'hidden'); };
}
const endPop = () => { if (!$('#pop').open) { if (LRN && LRN.pop) LRN = null; if (IV && IV.pop) IV = null; } };
Object.assign(ACT, {
  learn: () => { LRN = IV = null; go({ page: 'learn', kind: '' }); }, kind: k => { IV = null; openLearn(k); go({ page: 'learn', kind: k }); },
  what: () => { const o = cur().offers[edit.i]; openLearn(o.type, o); $('#popBody').innerHTML = ''; $('#pop').showModal(); drawLearn(); $('#pop').scrollTop = 0; }, popClose: () => { $('#pop').close(); endPop(); },
  by: i => { LRN.by = i; drawLearnOut(); },
  useKind: () => { const o = cur().offers[edit.i], name = o.name; Object.assign(o, LRN.offer, { name }); touch(); ACT.popClose(); drawEdit(); },
  useNew: () => { const x = LRN, c = fresh({ currency: x.currency, price: x.price, money: x.price, endValue: x.price / 2, offers: [{ ...x.offer, name: T('k_' + x.offer.type) }] }); if (untouched) DB = []; DB.push(c); touch(); go({ page: 'comp', id: c.id, tab: 'purchase', plan: 0, loan: 0 }); }
});
document.addEventListener('change', e => { if (e.target.id !== 'lnKind') return; setKind(LRN.offer, e.target.value, LRN.price); if (!LRN.pop) V.kind = e.target.value; drawLearn(); });
$('#pop').addEventListener('close', endPop);
