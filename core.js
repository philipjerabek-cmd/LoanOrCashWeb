/* Data, number formats and results. Nothing here touches the page, so tests can run it too. */
if (typeof module !== 'undefined') { Object.assign(globalThis, require('./monthly.js'), require('./engine.js'), require('./history.js'), require('./taxes.js')); globalThis.LANG = require('./lang.js'); }

// language code -> [name in its own language, number format, currency for new comparisons]
const LANGS = { bg: ['Български', 'bg-BG', 'EUR'], cs: ['Čeština', 'cs-CZ', 'CZK'], da: ['Dansk', 'da-DK', 'DKK'], de: ['Deutsch', 'de-DE', 'EUR'], en: ['English', 'en-GB', 'EUR'], es: ['Español', 'es-ES', 'EUR'], fr: ['Français', 'fr-FR', 'EUR'], hr: ['Hrvatski', 'hr-HR', 'EUR'], it: ['Italiano', 'it-IT', 'EUR'], hu: ['Magyar', 'hu-HU', 'HUF'], nl: ['Nederlands', 'nl-NL', 'EUR'], pl: ['Polski', 'pl-PL', 'PLN'], pt: ['Português', 'pt-PT', 'EUR'], ro: ['Română', 'ro-RO', 'RON'], sk: ['Slovenčina', 'sk-SK', 'EUR'], sv: ['Svenska', 'sv-SE', 'SEK'], uk: ['Українська', 'uk-UA', 'UAH'] };
// currency -> a sensible example price in it
const CURRENCY = { EUR: 12000, CZK: 300000, PLN: 50000, UAH: 500000, HUF: 5000000, RON: 60000, SEK: 140000, DKK: 90000, NOK: 140000, GBP: 10000, CHF: 12000, USD: 13000 };
const KINDS = ['annuity', 'zero', 'linear', 'balloon', 'bullet', 'grace', 'growing', 'variable', 'flat', 'mortgage', 'bridge', 'card', 'finlease', 'lease'];
const MAXL = 8, MAXP = 6, MAXA = 12;
let lang = 'en';
const T = (k, x = {}) => (LANG[lang][k] ?? LANG.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => x[n] ?? m);

/* ---- numbers ---- */
const fmtCache = {}, nf = o => fmtCache[lang + JSON.stringify(o)] ??= new Intl.NumberFormat(LANGS[lang][1], o);
const money = (v, cur) => nf({ style: 'currency', currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0, useGrouping: 'always' }).format(Math.round(v) || 0);
const signed = (v, cur) => nf({ style: 'currency', currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0, signDisplay: 'exceptZero', useGrouping: 'always' }).format(Math.round(v) || 0);
const dec = (v, d = 1) => nf({ maximumFractionDigits: d, minimumFractionDigits: 0 }).format(v);
const pct = (v, d = 1) => nf({ style: 'percent', maximumFractionDigits: d, minimumFractionDigits: 0 }).format(Math.abs(v) < 5e-5 ? 0 : v); // 0.05 -> 5 %
const years = n => nf({ style: 'unit', unit: 'year', unitDisplay: 'long', maximumFractionDigits: 1 }).format(n);
const symbol = cur => nf({ style: 'currency', currency: cur }).formatToParts(1).find(p => p.type === 'currency').value;
const show = v => String(v).replace('.', nf({}).formatToParts(1.5).find(p => p.type === 'decimal').value); // for input boxes
const badRates = t => own(t).some(x => !(x >= 0 && x <= 200));
const badOwn = t => own(t).some(x => !isFinite(x) || x <= -100 || x > 500);

/* ---- data ---- */
const MONEY = ['price', 'money', 'endValue', 'down', 'fee', 'monthlyFee', 'balloon', 'rent', 'buyout', 'taxLimit', 'deductCap', 'save', 'minAmt', 'taxAllow', 'living'];
const LIMIT = { discount: [0, 99], horizon: [1, 40], years: [0.08, 40], rate: [0, 200], refixRate: [0, 200], refixYears: [0, 40], payoff: [0, 480], share: [0, 1000], growth: [-90, 100], div: [0, 100], divTax: [0, 100], taxRate: [0, 100], taxYears: [0, 40], ter: [0, 50], entry: [0, 90], vol: [0, 100], earlyFee: [0, 50], inflation: [-10, 100], deductRate: [0, 100], grace: [0, 479], yrs: [1, 40], step: [-20, 50], saveRate: [0, 50], minPct: [0.5, 100], safe: [0, 50], endSpread: [0, 100], badMonth: [1, 480], badLen: [1, 60], badFall: [0, 90] };
const OFFER = { type: 'annuity', name: '', price: 0, down: 0, fee: 0, rate: 6, years: 5, monthlyFee: 0, balloon: 0, refixYears: 5, refixRate: 5, deduct: false, deductRate: 15, deductCap: 0, rent: 0, buyout: 0, payoff: 0, earlyFee: 1, grace: 12, step: 3, ratesText: '', save: 0, saveRate: 1, minPct: 3, minAmt: 0, keep: true };
const ASSET = { name: '', kind: 'stock', share: 0, growth: 7, div: 0, divTax: 15, divMode: 'reinvest', ter: 0.2, entry: 0, vol: 15, rule3: true, ownText: '', hist: '' };
// Kinds of investment with cautious first numbers. risk: 1 low ... 4 very high.
// Based on long-run history: shares about 5 to 6.6 % a year above inflation, bonds 1.6 %, gold about as volatile as shares, bitcoin about three times as volatile.
const INV = { savings: { growth: 0, div: 3, ter: 0, vol: 0, risk: 1 }, deposit: { growth: 0, div: 3.5, ter: 0, vol: 0, risk: 1 }, bond: { growth: 0, div: 4, ter: 0, vol: 0, divMode: 'aside', risk: 2 }, linker: { growth: 0, div: 1, ter: 0, vol: 0, risk: 1 },
  bondfund: { growth: 3.5, ter: 0.5, vol: 6, risk: 2 }, mixed: { growth: 5.5, ter: 1.5, vol: 9, risk: 2 }, stock: { growth: 7, ter: 0.2, vol: 15, risk: 3 }, dividend: { growth: 4, div: 3, ter: 0.3, vol: 15, risk: 3 }, single: { growth: 5, div: 2, ter: 0, vol: 35, risk: 4 },
  reit: { growth: 2, div: 4, ter: 1, vol: 15, risk: 3 }, rental: { growth: 2.5, div: 2.5, ter: 0, entry: 5, vol: 7, divMode: 'aside', rule3: false, risk: 2 }, gold: { growth: 4, ter: 0, entry: 2, vol: 18, risk: 3 }, crypto: { growth: 5, ter: 0, entry: 1, vol: 50, risk: 4 }, p2p: { growth: -4, div: 10, ter: 0, vol: 8, rule3: false, risk: 4 } };
const HOME = { bg: 'BG', cs: 'CZ', da: 'DK', de: 'DE', es: 'ES', fr: 'FR', hr: 'HR', it: 'IT', hu: 'HU', nl: 'NL', pl: 'PL', pt: 'PT', ro: 'RO', sk: 'SK', sv: 'SE', uk: 'UA' }; // first guess of the country from the language
const countryName = code => new Intl.DisplayNames([LANGS[lang][1]], { type: 'region' }).of(code);
function setCountry(c, code) { Object.assign(c, taxFields(code, c.currency)); for (const p of c.plans) for (const a of p.assets) a.divTax = payTax(a.kind, code) ?? 20; return c; }
function setInv(a, kind, code) { // new kind: new first numbers, but the share stays, and so does a name the person typed
  const { risk, ...x } = INV[kind], bare = a.name.replace(/ \d+$/, ''), auto = !bare || bare === T('invest1') || ['x_aStocks', 'x_aDiv', 'x_aSave', ...Object.keys(INV).map(k => 'i_' + k)].some(k => T(k) === bare);
  return Object.assign(a, { ...ASSET, ...x, kind, share: a.share, name: auto ? T('i_' + kind) : a.name, ...(code === undefined ? {} : { divTax: payTax(kind, code) ?? 20 }) }); }
const BASE = { name: '', currency: 'CZK', price: 300000, discount: 0, money: 300000, endValue: 150000, horizon: 5, source: 'income', taxRate: 15, taxYears: 3, taxLimit: 100000, inflation: 2.5, today: false, country: '', taxAllow: 0, allowAll: false, endSpread: 20, badMonth: 18, badLen: 6, badFall: 30, living: -1 };
let ids = 0; const uid = () => 'c' + ++ids, copy = x => JSON.parse(JSON.stringify(x));
// take only known fields with sensible values, so a damaged file cannot break the page
const clean = (def, d) => { const o = {}; for (const k in def) { const v = d ? d[k] : undefined, [lo, hi] = LIMIT[k] || [0, 1e12]; o[k] = typeof v !== typeof def[k] || (typeof v === 'number' && !(v >= lo && v <= hi)) ? def[k] : typeof v === 'string' ? v.slice(0, 200) : v; } return o; };
const offer = d => { const o = clean({ ...OFFER, name: T('loan') }, d); if (!KINDS.includes(o.type)) o.type = 'annuity'; if (o.type === 'zero') o.rate = 0; if (badRates(o.ratesText)) o.ratesText = ''; return o; };
// sensible first numbers when a person picks a kind; what they already typed stays
function setKind(o, type, amount) { const round = v => Number(v.toPrecision(2)), was = o.type; o.type = type;
  if (type === 'zero') { o.rate = 0; o.earlyFee = 0; } else if (was === 'zero' || !o.rate) { o.rate = 6; o.earlyFee = 1; }
  if (type === 'lease' && !o.rent) o.rent = round(amount / 60); if ((type === 'balloon' || type === 'finlease') && !o.balloon) o.balloon = round(amount * .3);
  if (type === 'variable' && !own(o.ratesText).length) o.ratesText = [0, 1, .5].map(x => show(o.rate + x)).join('; ');
  if (type === 'bridge') { if (!o.save) o.save = round(amount / 200); if (o.refixYears >= o.years) o.refixYears = Math.max(1, Math.round(o.years / 2)); }
  if (type === 'card' && !o.minAmt) o.minAmt = round(amount / 200); if (type === 'grace' && o.grace >= o.years * 12) o.grace = Math.max(1, Math.round(o.years * 3)); return o; }
const asset = d => { const a = clean({ ...ASSET, name: T('invest1') }, d); if (!Object.hasOwn(INV, a.kind) || !d.kind) a.kind = !a.growth && !a.vol ? 'savings' : a.div > 0 ? 'dividend' : 'stock'; if (!['reinvest', 'aside', 'loan'].includes(a.divMode)) a.divMode = 'reinvest'; if (!Object.hasOwn(HIST, a.hist)) a.hist = ''; if (badOwn(a.ownText)) a.ownText = ''; return a; };
const list = (a, max) => (Array.isArray(a) ? a : []).slice(0, max).filter(x => x && typeof x === 'object');
const plan = d => { const a = list(d.assets, MAXA); return { name: typeof d.name === 'string' ? d.name.slice(0, 200) : T('plan'), assets: (a.length ? a : [{ share: 100 }]).map(asset) }; };
function comp(d) { // files from the older Czech app have no currency, so they get crowns and Czech tax rules
  const c = { id: uid(), ...clean({ ...BASE, name: T('newComp') }, d) }; if (!['income', 'pot'].includes(c.source)) c.source = 'income'; if (!Object.hasOwn(CURRENCY, c.currency)) c.currency = 'CZK'; if (!Object.hasOwn(TAX, c.country)) c.country = ''; if (!c.price) c.price = 1; if (c.living < 0) c.living = Number((CURRENCY[c.currency] / 12).toPrecision(2));
  c.offers = list(d.offers, MAXL).map(offer); if (!c.offers.length) c.offers = [offer({ name: T('x_bank'), rate: 7.9 })];
  c.plans = list(d.plans || (d.assets && [{ name: T('plan'), assets: d.assets }]), MAXP).map(plan); if (!c.plans.length) c.plans = samples().slice(0, 3).map(plan); return c;
}
const samples = () => { const s = { name: T('x_aStocks'), kind: 'stock' }, v = { name: T('x_aDiv'), kind: 'dividend', growth: 4, div: 3, ter: 0.3 }, b = { name: T('x_aSave'), kind: 'savings', growth: 0, div: 3, ter: 0, vol: 0 };
  return [{ name: T('x_savings'), assets: [{ ...b, share: 100 }] }, { name: T('x_balanced'), assets: [{ ...s, share: 50 }, { ...b, share: 50 }] }, { name: T('x_stocks'), assets: [{ ...s, share: 100 }] }, { name: T('x_div'), assets: [{ ...v, share: 100 }] }]; };
// a new comparison, with the usual taxes of the country guessed from the language
function fresh(x = {}) { const cur = LANGS[lang][2], p = CURRENCY[cur];
  const c = comp({ currency: cur, price: p, money: p, endValue: p / 2, ...x }); return 'taxRate' in x ? c : setCountry(c, HOME[lang] || ''); }
const example = () => fresh({ name: T('x_comp'), offers: [{ name: T('x_bank'), rate: 7.9 }, { name: T('x_dealer'), type: 'zero', years: 3, earlyFee: 0 }, { name: T('x_balloon'), type: 'balloon', rate: 4.9, balloon: CURRENCY[LANGS[lang][2]] * 0.3 }] });
const toFile = comps => JSON.stringify({ app: 'loan-or-cash', version: 3, comps: comps.map(({ id, ...c }) => c) }, null, 1);
function fromFile(text) { const d = JSON.parse(text), raw = d && (Array.isArray(d.comps) ? d.comps : Array.isArray(d.offers) ? [d] : null); if (!raw || !raw.length) throw new Error('not ours'); const got = list(raw, 200); if (!got.length) throw new Error('empty'); return got.map(comp); }

/* ---- results ---- */
const cashPrice = c => c.price * (1 - c.discount / 100), shares = p => p.assets.reduce((t, a) => t + a.share, 0);
// an inflation-linked bond pays inflation plus the entered bonus
const ready = (a, inflation) => ({ ...a, own: own(a.ownText), div: a.kind === 'linker' ? Math.max(0, a.div + inflation) : a.div });
const model = (c, p) => ({ ...c, assets: p.assets.map(a => ready(a, c.inflation)) }), expected = (c, p) => meanReturn(model(c, p));
// the APR of a finance lease counts the residual value, also when the item is returned
const loanFacts = (c, o) => { const s = schedule(o, c.price, 12), a = o.type === 'finlease' ? schedule({ ...o, keep: true }, c.price, 12) : s, sum = a => a.reduce((x, y) => x + y, 0); return { s, first: s.pay[1], total: s.upfront + sum(s.pay) + sum(s.lump), apr: apr(a, a.full), aprLost: apr(a, cashPrice(c)) }; };
const rateText = o => o.type === 'lease' ? '–' : o.type === 'variable' && own(o.ratesText).length ? own(o.ratesText).map(x => pct(x / 100, 2)).join('; ') : pct(o.type === 'zero' ? 0 : o.rate / 100, 2);
const termText = (c, o) => years((o.type === 'card' ? schedule(o, c.price, 12).N : o.years * 12) / 12);
function results(c) { // [plan] -> { cash, loans: [end figures; a = loan minus cash when savings are spent, b = when they are invested] }
  const P = prepare(c); return c.plans.map(p => { const R = compare(model(c, p), { ...P, every: P.H }); return { cash: R.cashEnd, loans: R.offers.map(o => ({ ...o.end, a: o.adv[P.H], b: o.strict[P.H] })) }; });
}
// rows of the breakdown: [name, put in, taken out, earned, worth at the end]; the last column adds up to "investments at the end"
function breakdown(p, x) { const rows = x.parts.map((q, i) => ({ name: p.assets[i].name, put: q.put, out: q.out, earned: q.earned, end: q.end })), sum = k => rows.reduce((t, r) => t + r[k], 0), total = { name: T('b_total'), put: sum('put'), out: sum('out'), earned: sum('earned'), end: x.inv, total: true };
  for (const [k, v] of [['b_cash', x.aside], ['b_tax', -x.endTax], ['b_infl', x.infl]]) if (Math.abs(v) >= .5) rows.push({ name: T(k), end: v }); return [...rows, total]; }
// The same plan in real history: one result for every start month with enough data, in the currency of the comparison. null = nothing in the plan has a known history.
function replay(c, p) {
  const used = p.assets.filter(a => a.share && histOf(a)); if (!used.length) return null;
  const M = model(c, p), P = prepare(c), H = P.H, out = [], path = a => histPath(histOf(a), c.currency), last = LAST * 12 + 11;
  const from = Math.max(...used.map(a => path(a).first)), step = H > 240 ? 3 : 1; // long comparisons start every third month, to stay quick
  for (let s = from; s + H - 1 <= last; s += step) {
    const assets = M.assets.map((a, i) => { const q = p.assets[i]; if (!q.share || !histOf(q)) return a; const x = path(q); return { ...a, own: [], path: x.v, at: s - x.first - 1, div: histOf(q) === 'homes' ? a.div : 0 }; });
    const R = compare({ ...M, assets }, { ...P, every: H }); out.push({ s, a: R.offers.map(o => o.adv[H]), b: R.offers.map(o => o.strict[H]) });
  }
  return out.length ? out : null;
}
const monthName = s => nf2('monthYear', { month: 'numeric', year: 'numeric' }).format(new Date(Date.UTC(Math.floor(s / 12), s % 12, 1)));
const dfCache = {}, nf2 = (k, o) => dfCache[lang + k] ??= new Intl.DateTimeFormat(LANGS[lang][1], { ...o, timeZone: 'UTC' });
// The start months overlap, so they are not separate proofs: n = how many full periods fit side by side. share is rounded to 5 % on purpose.
function histSum(h, H, k, i) {
  const v = h.map(x => x[k][i]), lo = v.indexOf(Math.min(...v)), hi = v.indexOf(Math.max(...v)), bad = v.filter(x => Math.round(x) <= 0).length, f = bad / v.length;
  const round = f => f === 0 || f === 1 ? f : Math.min(.95, Math.max(.05, Math.round(f * 20) / 20));
  return { bad, n: v.length, share: round(f), good: 1 - round(f), periods: Math.max(1, Math.floor((h[h.length - 1].s - h[0].s + H) / H)), from: h[0].s, worst: v[lo], worstAt: h[lo].s, best: v[hi], bestAt: h[hi].s, all: h.map((x, q) => [x.s, v[q]]) };
}
// Net worth at the end when the item sells for less, as entered, or for more
const resale = (c, i, k) => [-1, 0, 1].map(s => { const endValue = Math.max(0, c.endValue * (1 + s * c.endSpread / 100)), one = { ...c, endValue, plans: [c.plans[i]] }, r = results(one)[0]; return { s, endValue, r, v: maxNet(r, k).v, best: maxNet(r, k).best }; });
/* A bad stretch: income stops at the start of month M for some months, right after the investments fell.
   Instalments and living costs are then paid from the investments and saved instalments. Returns one row for cash and each loan. */
function badTime(c, i, k) {
  const P = prepare(c), M = Math.min(P.H, Math.max(1, Math.round(c.badMonth))), n = Math.max(1, Math.round(c.badLen)), R = compare({ ...model(c, c.plans[i]), today: false }, { ...P, every: 1, crash: { m: M - 1, fall: c.badFall } });
  return [R.cashNet, ...R.offers.map(o => o.net)].map((x, j) => { const s = j ? P.sched[j - 1] : null, inv = x.r.value[M - 1], saved = (k === 'a' ? x.kept : x.grown)[M - 1], rows = []; let left = inv + saved, lasts = null, pays = 0;
    for (let m = M; m < M + n; m++) { const pay = s ? (s.pay[m] || 0) + (s.lump[m] || 0) : 0, from = left; left -= pay + c.living; pays += pay; if (left < -.5 && lasts === null) lasts = m - M; rows.push({ m, from, pay, live: c.living, left }); }
    return { inv, saved, money: inv + saved, pays, live: c.living * n, left, lasts, rows, M, n }; });
}
/* The quick answer. q = { currency, price, endValue, discount, fee, rate, years, safe }; safe = null until the person enters it
   1. Is the loan cheaper than safe savings after tax? Only this decides the answer. Without the savings rate we show the rate it would need.
   2. The same loan with shares is a bet: how often did it end worse than paying cash in real history?
   3. What the item itself loses, compared with the choice between loan and cash. */
const quickComp = q => fresh({ name: T('newComp'), currency: q.currency, price: q.price, money: q.price * (1 - q.discount / 100) + q.fee, discount: q.discount, endValue: q.endValue, horizon: Math.max(1, q.years), offers: [{ name: T('x_bank'), rate: q.rate, years: q.years, fee: q.fee }],
  plans: [{ name: T('x_savings'), assets: [{ ...samples()[0].assets[0], div: q.safe ?? 3 }] }, samples()[2]] });
const quickGain = (c, safe) => { const p = c.plans[0], one = { ...c, plans: [{ ...p, assets: [{ ...p.assets[0], div: safe }] }] }; return results(one)[0].loans[0].b; };
// the savings rate, before tax, at which loan and cash end equal
function safeNeeded(c) { if (quickGain(c, 0) >= -.5) return 0; let a = 0, b = 100; if (quickGain(c, b) < 0) return Infinity; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; quickGain(c, m) < 0 ? a = m : b = m; } return (a + b) / 200; }
const safeGrow = c => { const s = c.plans[0].assets[0]; return growPlan(ready(s, 0), { start: cashPrice(c), monthly: 0, years: prepare(c).H / 12, taxRate: c.taxRate, taxYears: c.taxYears, taxLimit: c.taxLimit, taxAllow: c.taxAllow, allowAll: c.allowAll, inflation: 0 }, 0); };
// Loan n with one interest rate for the whole time, and its result against cash (plan i, rule k)
const withRate = (o, rate) => ({ ...o, type: o.type === 'zero' ? 'annuity' : o.type, rate, refixRate: rate, ratesText: o.type === 'variable' ? String(rate) : '' });
const rateGain = (c, i, n, k, rate) => results({ ...c, plans: [c.plans[i]], offers: c.offers.map((o, j) => j === n ? withRate(o, rate) : o) })[0].loans[n][k];
// the highest interest at which the loan still ends as well as cash: null = a lease has no interest, -1 = not even at 0 %, Infinity = any
function rateNeeded(c, i, n, k) { if (c.offers[n].type === 'lease') return null; const f = r => rateGain(c, i, n, k, r); if (f(0) < -.5) return -1; let a = 0, b = 200; if (f(b) >= 0) return Infinity; for (let q = 0; q < 26; q++) { const m = (a + b) / 2; f(m) >= 0 ? a = m : b = m; } return (a + b) / 200; }
let betMemo = {}; // real history is the slow part and does not depend on the savings rate
function quickAnswer(q) {
  const c = quickComp(q), has = q.safe != null, gain = has ? quickGain(c, q.safe) : null, small = has && Math.abs(gain) < c.price * .002, H = prepare(c).H, key = JSON.stringify([lang, { ...q, safe: 0 }]);
  if (betMemo.key !== key) { const h = replay(c, c.plans[1]); betMemo = { key, need: safeNeeded(c), bet: h && histSum(h, H, 'b', 0) }; }
  const spread = c.endSpread / 100, lost = c.price - c.endValue;
  return { c, take: !has ? 'if' : small ? 'same' : gain > 0 ? 'loan' : 'cash', gain: has ? Math.abs(gain) : null, cost: loanFacts(c, c.offers[0]).aprLost, safe: has ? safeGrow(c).ret : null, need: betMemo.need, rate: has ? rateNeeded(c, 0, 0, 'b') : null, bet: betMemo.bet, lost, lostFrom: c.price - c.endValue * (1 + spread), lostTo: c.price - c.endValue * (1 - spread), times: !has || small || lost <= 0 ? 0 : lost / Math.abs(gain) };
}
const winner = (loans, k) => { let b = -1; loans.forEach((x, i) => { if (Math.round(x[k]) > 0 && (b < 0 || x[k] > loans[b][k])) b = i; }); return b; }; // -1 = cash
const says = x => { const a = Math.round(x.a) > 0, b = Math.round(x.b) > 0; return a && b ? 'v_loan' : !a && !b ? 'v_cash' : a ? 'v_spend' : 'v_invest'; };
const maxNet = (r, k) => { const v = [r.cash, ...r.loans].map(x => x['n' + k]), m = Math.max(...v); return { best: v.indexOf(m) - 1, v }; }; // best: -1 = cash
const hasLease = c => c.offers.some(o => o.type === 'lease' || (o.type === 'finlease' && !o.keep));
const verdict = (c, r, k) => { const w = winner(r.loans, k); return w < 0 ? { name: T('payCash'), text: T('betterLoan', { x: money(-Math.max(...r.loans.map(x => x[k])), c.currency) }) } : { name: c.offers[w].name, text: T('betterCash', { x: money(r.loans[w][k], c.currency) }) }; };
function warnings(c) {
  const w = [], P = prepare(c), m = v => money(v, c.currency), miss = cashPrice(c) - c.money; if (miss > 0.5) w.push(T('w_cash', { x: m(miss) }));
  c.plans.forEach(p => { if (!shares(p)) w.push(T('w_share', { n: p.name })); });
  P.sched.forEach((s, i) => { const n = c.offers[i].name; if (s.upfront > c.money) w.push(T('w_up', { n })); if (s.N > P.H && s.bal[P.H] > 1) w.push(T('w_owed', { n, x: m(s.bal[P.H]) })); if (s.lease && s.N > P.H) w.push(T('w_lease', { n })); });
  return w;
}
const loanLine = (c, o) => [T('k_' + o.type), termText(c, o), ...(o.type === 'zero' || o.type === 'lease' ? [] : [rateText(o)])].join(' · ');
if (typeof module !== 'undefined') module.exports = { rateNeeded, rateGain, histSum, resale, badTime, safeNeeded, quickGain, quickComp, quickAnswer, INV, HOME, setCountry, countryName, replay, maxNet, setInv, asset, ready, expected, termText, rateText, KINDS, setKind, offer, LANGS, CURRENCY, setLang: l => { lang = globalThis.lang = l; }, T, num, own, money, signed, pct, years, comp, fresh, example, toFile, fromFile, results, breakdown, winner, says, loanFacts, warnings, verdict, cashPrice, hasLease, loanLine, dec, show, symbol, shares, samples };
