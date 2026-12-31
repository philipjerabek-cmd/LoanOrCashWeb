/* The page: screens, forms, charts. Comparisons live only in this tab (DB) until the person saves a file. */
const $ = q => document.querySelector(q), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let DB = [], dirty = false, untouched = true, edit = null; // untouched = still only the example, so it may follow the language
let V = { page: 'home', kind: '', id: '', tab: 'purchase', plan: 0, loan: 0, chart: 'time', rule: 'b', hide: null, band: false, fold: {} };
const cur = () => DB.find(c => c.id === V.id), touch = () => { dirty = true; untouched = false; };
const color = n => `var(--s${n + 1})`, dot = n => `<span class="dot" style="background:${color(n)}"></span>`, cls = v => Math.round(v) > 0 ? 'pos' : Math.round(v) < 0 ? 'neg' : '';
const go = x => { Object.assign(V, x); render(); scrollTo(0, 0); };
const TABS = { purchase: 'tPurchase', loans: 'tLoans', plans: 'tPlans', results: 'tResults', details: 'tDetails' };

/* ---- building blocks ---- */
const label = (p, t, unit) => `${t}${unit ? ` (${esc(unit)})` : ''}`;
function field(path, t, v, unit) { const k = path.split('.').pop(), u = unit ?? (MONEY.includes(k) ? symbol((FC || cur()).currency) : ['horizon', 'years', 'refixYears', 'taxYears', 'yrs'].includes(k) ? T('yearsU') : k === 'payoff' || k === 'grace' || k === 'badMonth' ? '' : k === 'badLen' ? T('monthsU') : '%');
  return `<label><span>${label(path, t, u)}</span><input inputmode="decimal" data-p="${path}" value="${esc(show(v))}"></label>`; }
const textf = (p, t, v, ph = '') => `<label class="full"><span>${t}</span><input data-p="${p}" data-text maxlength="200" value="${esc(v)}" placeholder="${ph}"></label>`;
const sel = (p, t, v, l, full = 'full') => `<label class="${full}"><span>${t}</span><select data-p="${p}" data-text>${Object.entries(l).map(([k, x]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
const check = (p, t, v) => `<label class="full"><input type="checkbox" data-p="${p}" ${v ? 'checked' : ''}>${t}</label>`;
const btn = (act, text, i = '', c = '') => `<button data-act="${act}" data-i="${i}" class="${c}">${text}</button>`;
const picker = (id, names, v, t) => `<label class="pick">${t}<select data-v="${id}">${names.map((n, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const next = t => `<div class="next">${btn('tab', `${T('next')}: ${T(TABS[t])}`, t, 'main')}</div>`;
const facts = l => `<ul class="mix">${l.map(([a, b]) => `<li><span>${esc(a)}</span><span>${b}</span></li>`).join('')}</ul>`;

/* ---- screens ---- */
function render() {
  if (V.page === 'comp' && !cur()) V.page = 'home';
  document.documentElement.lang = lang; document.title = `${T('app')} – ${T('tagline')}`;
  $('#title').textContent = T('app'); $('#bSave').textContent = T('save'); $('#bSave').disabled = !DB.length; $('#bOpen').textContent = T('open'); $('#lang').setAttribute('aria-label', T('language')); $('#dlgDone').textContent = T('done'); $('#foot').textContent = T('notAdvice');
  $('#app').innerHTML = V.page === 'home' ? home() : V.page === 'learn' ? (V.kind && LRN ? '<div id="lnPage"></div>' : learnList()) : V.page === 'inv' ? (V.kind && IV ? '<div id="ivPage"></div>' : invList()) : V.page === 'hist' ? histPage() : compPage(); $('#bHist').textContent = T('hist'); $('#bHist').setAttribute('aria-current', V.page === 'hist'); $('#bInv').textContent = T('inv'); $('#bInv').setAttribute('aria-current', V.page === 'inv'); $('#bLearn').textContent = T('learn'); $('#bLearn').setAttribute('aria-current', V.page === 'learn'); $('#bHome').textContent = T('comparisons'); $('#bHome').setAttribute('aria-current', V.page === 'home' || V.page === 'comp'); if (V.page === 'learn') drawLearn(); if (V.page === 'inv') drawInv();
  if (V.page === 'comp' && V.tab === 'details') drawDetails(); if (V.page === 'comp' && V.tab === 'results') drawResults(); if (V.page === 'hist') drawHist(); if (V.page === 'home') drawQuick();
}
function overall(c, R, k) { const n = {}; R.forEach(r => { const w = winner(r.loans, k); n[w] = (n[w] || 0) + 1; }); const [w, m] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return `<b>${esc(w < 0 ? T('cash') : c.offers[w].name)}</b>${R.length > 1 ? ` (${m === R.length ? T('allPlans') : T('ofPlans', { a: m, b: R.length })})` : ''}`; }
function compPage() { const c = cur();
  return `<div class="title">${btn('home', '← ' + T('comparisons'))}<input id="cname" data-p="name" data-text maxlength="200" aria-label="${T('name')}" value="${esc(c.name)}"></div>
  <div class="tabs" role="tablist">${Object.entries(TABS).map(([k, t], i) => `<button role="tab" aria-selected="${k === V.tab}" data-act="tab" data-i="${k}">${i + 1}. ${T(t)}</button>`).join('')}</div>${{ purchase, loans, plans, results: resultPage, details }[V.tab](c)}`; }
const countrySel = v => sel('country', T('country'), v, Object.fromEntries([['', T('ownRules')], ...Object.keys(TAX).map(k => [k, countryName(k)]).sort((a, b) => a[1].localeCompare(b[1], LANGS[lang][1]))]));
const taxInfo = c => { const t = TAX[c.country]; return `<p class="hint">${t ? `${T('taxRest', { a: pct(t.div / 100, 2), b: pct(t.int / 100, 2) })} ${T('checked')} <a href="https://taxsummaries.pwc.com/${t.slug}" target="_blank" rel="noopener noreferrer">${T('source')}: PwC</a>` : T('taxNote')}</p>${t && t.rough ? `<p class="warn">${T(c.country === 'NL' ? 'taxNL' : 'rough')}</p>` : ''}`; };
function purchase(c) { const f = (k, t) => field(k, T(t), c[k]);
  return `<div class="cols"><section><h2>${T('buying')}</h2><div class="grid">${sel('currency', T('currency'), c.currency, Object.fromEntries(Object.keys(CURRENCY).map(k => [k, `${k} (${symbol(k)})`])), '')}${f('price', 'price')}${f('discount', 'discount')}${f('money', 'money')}${f('endValue', 'endValue')}${f('horizon', 'horizon')}</div></section>
  <section><h2>${T('taxH')}</h2><div class="grid">${countrySel(c.country)}${f('taxRate', 'taxGain')}${f('taxYears', 'taxYears')}${f('taxAllow', 'taxAllow')}${f('taxLimit', 'taxLimit')}</div>${taxInfo(c)}</section><section><h2>${T('rules')}</h2><div class="grid">${sel('source', T('paidFrom'), c.source, { income: T('fromIncome'), pot: T('fromPot') })}${f('inflation', 'inflation')}${check('today', T('today'), c.today)}</div><p class="hint">${T('bigFirst')}</p></section></div>${next('loans')}`; }
const loans = c => `<div class="tiles">${c.offers.map((o, i) => { const f = loanFacts(c, o), lost = f.apr !== null && f.aprLost !== null && f.aprLost - f.apr > 5e-4;
  return `<article class="tile"><h3>${dot(i)}${esc(o.name)}</h3><p class="hint">${loanLine(c, o)}</p><p class="big">${money(f.first, c.currency)}${ask('inst', 'c', i)} <small>${T('firstMonth')}</small></p>${facts([[T('totalPaid'), money(f.total, c.currency) + ask('total', 'c', i)], ...(f.apr === null ? [] : [[T('apr'), pct(f.apr) + ask('apr', 'c', i, 0)]]), ...(lost ? [[T('aprLost'), pct(f.aprLost) + ask('apr', 'c', i, 1)]] : [])])}<div class="acts">${btn('editO', T('edit'), i, 'main')}${btn('dupO', T('copy'), i)}${btn('delO', T('remove'), i)}</div></article>`; }).join('')}
  ${c.offers.length < MAXL ? `<button class="tile add" data-act="addO">+ ${T('addLoan')}</button>` : ''}</div>${next('plans')}`;
const plans = c => `<div class="tiles">${c.plans.map((p, i) => { const t = shares(p); return `<article class="tile"><h3>${esc(p.name)}</h3><p class="big">${pct(expected(c, p) / 100)}${ask('expect', i)} <small>${T('perYear')}</small></p>${facts(p.assets.map(a => [a.name, t ? pct(a.share / t, 0) : pct(0)]))}${t ? '' : `<p class="warn">${T('shareZero')}</p>`}<div class="acts">${btn('editP', T('edit'), i, 'main')}${btn('dupP', T('copy'), i)}${btn('delP', T('remove'), i)}</div></article>`; }).join('')}
  ${c.plans.length < MAXP ? `<div class="tile add">${btn('addP', '+ ' + T('addPlan'))}<label>${T('orExample')}<select id="sample"><option value="">${T('choose')}</option>${samples().map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label></div>` : ''}</div>${next('results')}`;
function matrix(c, R, k) { const W = R.map(r => winner(r.loans, k)), mark = `<span class="best">${T('bestMark')}</span>`, on = i => i === V.plan ? 'on' : '';
  return `<section><h2>${T(k === 'a' ? 'spend' : 'invest')}</h2><p class="hint lead">${T(k === 'a' ? 'spendSub' : 'investSub')}</p><div class="scroll"><table><thead><tr><th>${T('minus')}</th>${c.plans.map((p, i) => `<th class="${on(i)}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
  <tr><td>${T('cash')}</td>${W.map((w, i) => `<td class="${on(i)}">${w < 0 ? mark : ''}${money(0, c.currency)}</td>`).join('')}</tr>${c.offers.map((o, n) => `<tr><td>${dot(n)}${esc(o.name)}</td>${R.map((r, i) => `<td class="${on(i)}">${W[i] === n ? mark : ''}<button class="link ${cls(r.loans[n][k])}" data-act="cell" data-i="${i},${n}">${signed(r.loans[n][k], c.currency)}</button>${ask('gain', 'c', `${i}.${n}.${k}`)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`; }
function parts(c, r) { V.loan = Math.min(V.loan, c.offers.length - 1); const m = v => v === undefined ? '' : money(v, c.currency);
  return `<section><div class="row"><h2>${T('b_title')}${ask('parts', V.plan, V.loan)}</h2><div class="acts">${picker('loan', c.offers.map(o => o.name), V.loan, T('loan'))}${picker('plan', c.plans.map(p => p.name), V.plan, T('plan'))}</div></div><div class="scroll"><table><thead><tr><th>${T('invest1')}</th><th>${T('b_put')}</th><th>− ${T('b_out')}</th><th>+ ${T('b_earned')}</th><th class="on">= ${T('b_end')}</th></tr></thead><tbody>
  ${breakdown(c.plans[V.plan], r.loans[V.loan]).map(q => `<tr${q.total ? ' class="total"' : ''}><td>${esc(q.name)}</td><td>${m(q.put)}</td><td>${m(q.out)}</td><td class="${q.earned === undefined ? '' : cls(q.earned)}">${m(q.earned)}</td><td class="on"><b>${m(q.end)}</b></td></tr>`).join('')}</tbody></table></div><p class="hint">${T('b_note')}</p></section>`; }
/* ---- details of one loan with one plan ---- */
const CHARTS = ['time', 'fan', 'hist', 'debt', 'years'];
function details(c) { V.plan = Math.min(V.plan, c.plans.length - 1); V.loan = Math.min(V.loan, c.offers.length - 1);
  return `<section><div class="acts">${picker('loan', c.offers.map(o => o.name), V.loan, T('loan'))}${picker('plan', c.plans.map(p => p.name), V.plan, T('plan'))}</div><div id="stats"></div></section>
  <section><div class="tabs">${CHARTS.map(k => `<button aria-selected="${k === V.chart}" data-act="chart" data-i="${k}">${T('c_' + k)}</button>`).join('')}</div><div id="box"></div></section>
  <section><details><summary>${T('how')}</summary><ul>${[1, 2, 3, 4].map(i => `<li>${T('h' + i)}</li>`).join('')}</ul></details></section>`; }
const legend = s => `<div class="legend">${s.map(x => `<span><span class="dot" style="background:${x.color}"></span>${esc(x.name)}</span>`).join('')}</div>`;
let memo = {}; // the simulation is slow, so keep the last one until something changes
function drawDetails() {
  const c = cur(), p = c.plans[V.plan], key = JSON.stringify([c, V.plan, V.loan]), s$ = v => signed(v, c.currency), m$ = v => money(v, c.currency);
  if (memo.key !== key) { const M = { ...model(c, p), offers: [c.offers[V.loan]] }, P = prepare(M), full = prepare(c), R0 = compare(model(c, p), full); memo = { key, P, R: { offers: [R0.offers[V.loan]] }, sim: simulate(M, P, P.H > 180 ? 300 : 1000)[0], be: ['adv', 'strict'].map(k => breakEven(M, P, 0, k)) }; }
  const { P, R, sim, be } = memo, H = P.H, o = R.offers[0], mr = expected(c, p), need = x => x === null ? T('unclear') : x === -Infinity ? T('any') : x === Infinity ? T('never') : pct((mr + x) / 100);
  const col = (t, k, w, b, q) => `<div><p class="hint">${T(t)}</p><p class="big ${cls(o[k][H])}">${s$(o[k][H])}${ask('gain', 'c', `${V.plan}.${V.loan}.${q}`)}</p>${facts([[T('chance'), pct(w, 0) + ask('odds', 'd', q)], [T('need'), need(b) + ask('need', q)], [T('expect'), pct(mr / 100) + ask('expect', V.plan)]])}</div>`;
  $('#stats').innerHTML = `<div class="two">${col('spend', 'adv', sim.win, be[0], 'a')}${col('invest', 'strict', sim.winStrict, be[1], 'b')}</div>`;
  const line = a => a.map((v, i) => [i, v]).filter(q => q[1] != null).slice(0, H + 1), box = $('#box'), put = (h, foot) => { box.innerHTML = `${h}<div class="chart"></div><p class="hint">${foot}</p>`; return box.querySelector('.chart'); };
  if (V.chart === 'time') { const s = [{ name: T('spent'), color: 'var(--s1)', pts: line(o.adv) }, { name: T('invested'), color: 'var(--s2)', pts: line(o.strict) }]; chart(put(legend(s), T('timeNote')), s, null, H, true, c.currency); }
  if (V.chart === 'fan') { const e = sim.fan[sim.fan.length - 1]; chart(put('', T('fanNote', { a: s$(e.lo), b: s$(e.mid), c: s$(e.hi) }) + ask('odds', 'd', 'a')), [{ name: T('middle'), color: 'var(--s1)', pts: sim.fan.map(q => [q.m, q.mid]) }], sim.fan, H, true, c.currency); }
  if (V.chart === 'hist') { const h = memo.hist === undefined ? memo.hist = replay(c, p) : memo.hist; if (!h) box.innerHTML = `<p>${T('replayNone')}</p>`; else { const k = V.rule, S = histSum(h, H, k, V.loan); columns(put(`<p><b>${T('replaySum', { a: pct(S.good, 0) })}</b>${ask('hist', 'c', k)} ${T('replayBest', { a: monthName(S.bestAt), x: s$(S.best), b: monthName(S.worstAt), y: s$(S.worst) })}</p><p>${T('thin', { n: S.periods, y: monthName(S.from) })}</p>`, `${T('replayNote')} ${T(k === 'a' ? 'spend' : 'invest')}. ${histNote(c)}`), S.all, c.currency); } }
  if (V.chart === 'debt') { const s = [{ name: T('invAfter'), color: 'var(--s1)', pts: line(o.r.value) }, { name: T('debt'), color: 'var(--s2)', pts: line(P.sched[0].bal) }]; chart(put(legend(s), T('sumNote', { a: m$(o.r.divs), b: m$(o.r.taxPaid), c: m$(P.sched[0].interest) }) + ask('interest', 'c', V.loan)), s, null, H, false, c.currency); }
  if (V.chart === 'years') { const s = P.sched[0]; let sum = s.upfront, t = ''; for (let i = 0; i <= H; i++) { sum += s.pay[i] + s.lump[i]; if (i % 12 === 0 || i === H) t += `<tr><td>${dec(i / 12)}</td><td>${m$(sum)}</td><td>${m$(s.bal[i])}</td><td>${m$(o.r.value[i])}</td><td class="${cls(o.adv[i])}">${s$(o.adv[i])}</td><td class="${cls(o.strict[i])}">${s$(o.strict[i])}</td></tr>`; }
    box.innerHTML = `<div class="scroll"><table><thead><tr><th>${T('year')}</th><th>${T('paidSoFar')}</th><th>${T('debt')}</th><th>${T('yourInv')}</th><th>${T('minus')}: ${T('spent')}</th><th>${T('minus')}: ${T('invested')}</th></tr></thead><tbody>${t}</tbody></table></div>`; }
}
/* Line chart: series = [{name,color,pts:[[month,value]]}], band = [{m,lo,hi}] */
function chart(box, series, band, H, zero, cy, year0 = 0) { // zero: true = around "cash = 0", false = from 0, null = zoomed in; year0 = write calendar years
  const vs = series.flatMap(s => s.pts.map(p => p[1])).concat(band ? band.flatMap(p => [p.lo, p.hi]) : []).concat(zero === null ? [] : 0); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 1) hi = lo + 1;
  const raw = (hi - lo) / 5, p10 = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 5, 10].find(x => x * p10 >= raw) * p10; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const axis = nf({ notation: 'compact', maximumFractionDigits: 1 }), ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push([v, axis.format(Math.abs(v) < step / 1e6 ? 0 : v)]);
  const W = Math.max(300, box.clientWidth), h = 300, l = 18 + 7 * Math.max(...ticks.map(t => t[1].length)), r = 14, t = 14, b = 42, X = m => l + m / H * (W - l - r), Y = v => t + (hi - v) / (hi - lo) * (h - t - b);
  let g = ticks.map(([v, s]) => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${s}</text>`).join('');
  const yrs = H / 12, ys = Math.max(1, Math.ceil(yrs / 10)); for (let y = 0; y <= yrs; y += ys) g += `<text x="${X(y * 12)}" y="${h - 24}" text-anchor="middle">${year0 ? year0 + y : y}</text>`; g += `<text x="${(l + W - r) / 2}" y="${h - 5}" text-anchor="middle">${T('year')}</text>`;
  if (band) g += `<path fill="${series[0].color}" opacity=".12" d="M${band.map(p => X(p.m) + ',' + Y(p.hi)).join('L')}L${band.slice().reverse().map(p => X(p.m) + ',' + Y(p.lo)).join('L')}Z"/>`;
  if (zero) g += `<line x1="${l}" x2="${W - r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W - r}" y="${Y(0) + 16}" text-anchor="end">${T('cashZero')}</text>`;
  for (const s of series) { const e = s.pts[s.pts.length - 1]; g += `<polyline fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" points="${s.pts.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}"/><circle cx="${X(e[0])}" cy="${Y(e[1])}" r="4" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`; }
  box.innerHTML = `<svg height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(series.map(s => s.name).join(', '))}. ${T('c_years')}">${g}<line class="x" y1="${t}" y2="${h - b}" stroke="var(--ink2)" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cr = box.querySelector('.x'), f = v => (zero ? signed : money)(v, cy);
  svg.onpointermove = ev => { const x = ev.clientX - svg.getBoundingClientRect().left, m0 = (x - l) / (W - l - r) * H, near = series[0].pts.reduce((a, p) => Math.abs(p[0] - m0) < Math.abs(a - m0) ? p[0] : a, 0), bd = band && band.find(p => p.m === near);
    cr.setAttribute('x1', X(near)); cr.setAttribute('x2', X(near)); cr.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.innerHTML = `<b>${year0 ? year0 + near / 12 : `${T('month')} ${near}`}</b>` + series.map(s => { const p = s.pts.find(q => q[0] === near); return p ? `<br><span class="dot" style="background:${s.color}"></span>${esc(s.name)}: ${f(p[1])}` : ''; }).join('') + (bd ? `<br>${T('shaded')}: ${f(bd.lo)} … ${f(bd.hi)}` : '');
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X(near) + (X(near) > W / 2 ? -tip.offsetWidth - 12 : 12))) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; cr.setAttribute('visibility', 'hidden'); };
}

/* ---- edit window ---- */
function offerForm(o, i) { const p = `offers.${i}.`, f = (k, t) => field(p + k, T(t), o[k]);
  return `<div class="grid">${textf(p + 'name', T('name'), o.name)}${sel(p + 'type', T('kind'), o.type, Object.fromEntries(KINDS.map(k => [k, T('k_' + k)])))}${btn('what', '? ' + T('whatIs'), '', 'full')}<p class="hint full kindhint">${T('e_' + o.type)}</p>${kindFields(o, p)}${o.type === 'mortgage' ? check(p + 'deduct', T('deduct'), o.deduct) + (o.deduct ? f('deductRate', 'deductRate') + f('deductCap', 'deductCap') : '') : ''}${o.type === 'lease' ? '' : f('price', 'ownPrice')}${feeFields(o, p)}</div>`; }
function planForm(pl, i) { return `<div class="grid">${textf(`plans.${i}.name`, T('name'), pl.name)}</div><p class="hint" id="shareHint"></p>${pl.assets.map((a, j) => { const p = `plans.${i}.assets.${j}.`, f = (k, t) => field(p + k, T(t), a[k]);
  return `<details data-d="${j}" ${pl.assets.length === 1 ? 'open' : ''}><summary><span data-title="${p}name">${esc(a.name)}</span></summary><div class="grid">${textf(p + 'name', T('name'), a.name)}${sel(p + 'kind', T('ikind'), a.kind, Object.fromEntries(Object.keys(INV).map(k => [k, T('i_' + k)])))}${btn('whatInv', '? ' + T('whatInv'), j, 'full')}<p class="hint full kindhint">${T('ie_' + a.kind)}</p>${f('share', 'share')}${invFields(a, p, true)}${pl.assets.length > 1 ? btn('delA', T('removeInv'), j, 'full') : ''}</div></details>`; }).join('')}${pl.assets.length < MAXA ? btn('addA', '+ ' + T('addInv')) : ''}`; }
const editPlan = () => cur().plans[edit.i];
function hintShares() { const h = $('#shareHint'); if (!h || !edit || edit.kind !== 'plan') return; const t = shares(editPlan()); h.textContent = !t ? T('shareZero') : T('shareSum', { n: pct(t / 100, 2) }) + (Math.abs(t - 100) > .01 ? ' ' + T('shareScale') : ''); }
function drawEdit() { const d = $('#dlg'), open = [...d.querySelectorAll('details[open]')].map(x => x.dataset.d); $('#dlgBody').innerHTML = `<h2>${T('edit')}</h2>` + (edit.kind === 'offer' ? offerForm(cur().offers[edit.i], edit.i) : planForm(editPlan(), edit.i));
  open.forEach(x => { const e = d.querySelector(`details[data-d="${x}"]`); if (e) e.open = true; }); hintShares(); if (!d.open) { d.showModal(); d.scrollTop = 0; } }
const startEdit = (kind, i) => { edit = { kind, i }; $('#dlgBody').innerHTML = ''; drawEdit(); };
const endEdit = () => { if (edit && !$('#dlg').open) { edit = null; $('#dlgBody').innerHTML = ''; render(); } }; // called at once by Done; the event covers the Esc key
$('#dlg').addEventListener('close', endEdit);

/* ---- events ---- */
document.addEventListener('input', e => {
  const el = e.target, path = el.dataset && el.dataset.p; if (!path) return;
  const ks = path.split('.'), k = ks.pop(), area = el.closest('[data-learn]'), learn = !!area, inv = learn && area.dataset.learn === 'inv', obj = ks.reduce((o, x) => o[x], inv ? IV : learn ? (area.dataset.learn === 'quick' ? Q : LRN) : cur()); let bad = '';
  if (el.type === 'checkbox') obj[k] = el.checked;
  else if ('text' in el.dataset) { if ((k === 'ownText' && badOwn(el.value)) || (k === 'ratesText' && (badRates(el.value) || !own(el.value).length))) bad = T('m_numbers'); else if (k === 'country') { if (inv) { Object.assign(IV, taxFields(el.value, IV.currency)); IV.asset.divTax = payTax(IV.asset.kind, el.value) ?? 20; } else setCountry(obj, el.value); } else if (k === 'kind') setInv(obj, el.value, cur().country); else if (k === 'type') setKind(obj, el.value, cur().price); else obj[k] = el.value; }
  else if (path === 'safe' && !el.value.trim()) obj[k] = null; // no rate yet
  else { const isMoney = MONEY.includes(k), v = num(el.value, isMoney), [lo, hi] = path === 'price' ? [1, 1e12] : LIMIT[k] || [0, 1e12]; if (!(v >= lo && v <= hi)) bad = T('m_number', { a: dec(lo, 2), b: dec(hi) }); else obj[k] = v; }
  let m = el.parentElement.querySelector('.msg'); if (bad && !m) { m = document.createElement('small'); m.className = 'msg'; el.after(m); } if (m) bad ? m.textContent = bad : m.remove(); el.classList.toggle('err', !!bad); el.setAttribute('aria-invalid', !!bad); if (bad) return;
  if (k === 'currency' && (inv || !learn) && obj.country) { const t = taxFields(obj.country, obj.currency); obj.taxLimit = t.taxLimit; obj.taxAllow = t.taxAllow; } // amounts belong to the country's own currency
  if (inv) { if (k === 'currency' || k === 'country') drawInv(); else drawInvOut(); return; }
  if (learn && area.dataset.learn === 'quick') { Q.own = true; drawQuick(); return; }
  if (learn) { if (k === 'currency') drawLearn(); else drawLearnOut(); return; }
  document.querySelectorAll('[data-title]').forEach(t => { if (t.dataset.title === path) t.textContent = el.value; }); touch(); if (k === 'endSpread') { drawResale(); return; } if (['badMonth', 'badLen', 'badFall', 'living'].includes(k)) { drawBad(); return; }
  if (k === 'type' || k === 'kind') drawEdit();
  if (k === 'deduct') drawEdit(); if (k === 'currency' || k === 'country') render(); hintShares();
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset.v) { V[el.dataset.v] = +el.value; render(); }
  if (el.id === 'sample' && el.value !== '') { const q = plan(samples()[+el.value]); q.assets.forEach(a => { a.divTax = payTax(a.kind, cur().country) ?? 20; }); cur().plans.push(q); touch(); render(); } });
const say = t => { const s = $('#toast'); s.textContent = t; s.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => s.hidden = true, 4000); };
const again = n => { const t = ` (${T('copySuffix')})`; return n.endsWith(t) ? n : n + t; }, sure = n => confirm(T('m_remove', { n }));
function add(arr, x, max) { if (arr.length >= max) { say(T('m_max', { n: max })); return false; } arr.push(x); touch(); return true; }
function cut(arr, i) { if (arr.length < 2) return say(T('m_keep')); if (sure(arr[i].name)) { arr.splice(i, 1); touch(); render(); } }
const fileName = s => (s.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'loan-or-cash');
const download = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
const needFont = () => typeof PDF_FONT !== 'undefined' ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'font.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('font')); }; document.head.append(s); });
const ACT = {
  home: () => go({ page: 'home' }), open: i => go({ page: 'comp', id: i, tab: 'results', plan: 0, loan: 0, hide: null }), tab: i => go({ tab: i }), chart: i => { V.chart = i; render(); }, cell: i => { const [p, l] = i.split(',').map(Number); go({ tab: 'details', plan: p, loan: l }); },
  newC: () => { const c = fresh(); DB.push(c); touch(); go({ page: 'comp', id: c.id, tab: 'purchase', plan: 0, loan: 0 }); $('#cname').select(); }, dupC: i => { const c = DB.find(c => c.id === i), n = comp(copy(c)); n.name = again(c.name); DB.push(n); touch(); render(); },
  delC: i => { const c = DB.find(c => c.id === i); if (sure(c.name)) { DB = DB.filter(x => x !== c); untouched = false; dirty = DB.length > 0 && dirty; render(); } },
  addO: () => { const o = cur().offers; if (add(o, offer({ name: `${T('loan')} ${o.length + 1}` }), MAXL)) startEdit('offer', o.length - 1); }, editO: i => startEdit('offer', +i), dupO: i => { const o = cur().offers, n = copy(o[i]); n.name = again(n.name); if (add(o, n, MAXL)) startEdit('offer', o.length - 1); }, delO: i => cut(cur().offers, +i),
  addP: () => { const p = cur().plans; if (add(p, plan({ name: `${T('plan')} ${p.length + 1}` }), MAXP)) startEdit('plan', p.length - 1); }, editP: i => startEdit('plan', +i), dupP: i => { const p = cur().plans, n = copy(p[i]); n.name = again(n.name); if (add(p, n, MAXP)) startEdit('plan', p.length - 1); }, delP: i => cut(cur().plans, +i),
  addA: () => { const a = editPlan().assets; if (add(a, asset({ name: `${T('invest1')} ${a.length + 1}`, divTax: payTax('stock', cur().country) ?? 20 }), MAXA)) { drawEdit(); $(`#dlg details[data-d="${a.length - 1}"]`).open = true; } }, delA: j => { editPlan().assets.splice(j, 1); touch(); document.querySelectorAll('#dlg details').forEach(d => d.open = false); drawEdit(); }, done: () => { $('#dlg').close(); endEdit(); },
  save: () => { download(`loan-or-cash-${new Date().toISOString().slice(0, 10)}.json`, toFile(DB), 'application/json'); dirty = false; }, load: () => $('#file').click(),
  pdf: async () => { try { await needFont(); download(fileName(cur().name) + '.pdf', buildPdf(cur(), V.plan), 'application/pdf'); } catch (e) { console.error(e); say(T('m_fail')); } },
  xlsx: () => { try { download(fileName(cur().name) + '.xlsx', buildXlsx(cur()), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { console.error(e); say(T('m_fail')); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b.dataset.i); });
$('#file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const got = fromFile(await f.text()); if (untouched) DB = []; DB.push(...got); if (DB.length > got.length) dirty = true; untouched = false; go({ page: 'home' }); say(T('m_added', { n: got.length })); } catch (x) { say(T('m_bad')); } };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }); // nothing is stored, so warn before the work is lost
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => V.page === 'comp' && V.tab === 'details' ? drawDetails() : V.page === 'comp' && V.tab === 'results' ? drawResults() : V.page === 'hist' ? drawHist() : V.page === 'home' ? drawQuick() : IV ? drawInvOut() : LRN && drawLearnOut(), 150); });

/* ---- language: from the address (#de), otherwise from the browser ---- */
const wanted = () => { const h = location.hash.slice(1).toLowerCase(); if (LANGS[h]) return h; for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase(); if (LANGS[c]) return c; } return 'en'; };
function setLang(l) { lang = l; $('#lang').value = l; if (untouched) { const id = DB[0] && DB[0].id; DB = [example()]; if (id) DB[0].id = id; } render(); }
$('#lang').innerHTML = Object.entries(LANGS).map(([k, [n]]) => `<option value="${k}" lang="${k}">${n}</option>`).join('');
$('#lang').onchange = e => { location.hash = e.target.value; };
addEventListener('hashchange', () => setLang(wanted()));
