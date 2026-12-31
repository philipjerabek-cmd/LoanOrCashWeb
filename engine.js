/* ============ CALCULATIONS (no page code here) ============
   Month 0 = the day you buy. Month 1 = the first instalment. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./monthly.js'));

// Reads "300 000", "7,96", "7.96", "12.500,50". In money boxes "12.500" and "12,500" mean twelve thousand five hundred.
function num(t, isMoney) {
  let s = String(t).replace(/[\s\u00a0\u202f'’]/g, '').replace('−', '-'); if (s === '') return 0;
  const a = s.lastIndexOf(','), b = s.lastIndexOf('.');
  if (a >= 0 && b >= 0) s = a > b ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (/^-?\d{1,3}([.,]\d{3}){2,}$/.test(s) || (isMoney && /^-?[1-9]\d{0,2}[.,]\d{3}$/.test(s))) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return /^-?\d*\.?\d*$/.test(s) && /\d/.test(s) ? Number(s) : NaN;
}
const own = t => String(t).split(/[;\n]/).map(x => x.trim()).filter(x => x).map(x => num(x)); // "7; -20; 15"

const MAXCARD = 480; // a card paid by minimum instalments is followed for at most 40 years
// The equal instalment that turns debt d into "end" after n months at monthly rate r
const annuity = (d, r, n, end = 0) => r ? (d - end * Math.pow(1 + r, -n)) * r / (1 - Math.pow(1 + r, -n)) : (d - end) / n;

// What one loan costs, month by month. "pay" = regular instalment, "lump" = big one-off payment.
// Every payment is also split into parts: ip = interest, pp = repaid loan, fp = fees, sp = saving (building savings) or rent (lease).
function schedule(o, price, H) {
  const t = o.type, full = o.price > 0 ? o.price : price, down = Math.min(o.down, full), P = t === 'lease' ? 0 : full - down;
  const n0 = t === 'card' ? MAXCARD : Math.max(1, Math.round(o.years * 12)), returned = t === 'finlease' && !o.keep, lease = t === 'lease' || returned;
  const L = Math.max(H, n0) + 1, z = () => new Array(L).fill(0), pay = z(), lump = z(), debts = z(), ip = z(), pp = z(), fp = z(), sp = z(), refund = z();
  const end = t === 'balloon' || t === 'finlease' ? Math.min(o.balloon, P) : t === 'bullet' ? P : 0; // what is left for the last day
  const grace = t === 'grace' ? Math.min(Math.round(o.grace), n0 - 1) : 0, phase = t === 'bridge' ? Math.min(Math.round(o.refixYears * 12), n0 - 1) : 0, rates = t === 'variable' ? own(o.ratesText) : [];
  let debt = P, saved = 0, N = n0, rate = (rates.length ? rates[0] : t === 'zero' ? 0 : o.rate) / 1200, owned = lease ? Infinity : 0, inst = annuity(P, rate, n0, end);
  if (t === 'growing') { let v = 0; for (let m = 1; m <= n0; m++) v += Math.pow(1 + o.step / 100, Math.floor((m - 1) / 12)) * Math.pow(1 + rate, -m); inst = P / v; } // first year's instalment
  debts[0] = debt;
  for (let m = 1; m <= n0; m++) {
    fp[m] = o.monthlyFee;
    if (t === 'lease') { sp[m] = o.rent; if (m === N && o.buyout > 0) { pp[m] = lump[m] = o.buyout; owned = m; } pay[m] = sp[m] + fp[m]; continue; }
    const again = r => { rate = r / 1200; inst = annuity(debt, rate, n0 - m + 1); }; // new rate, new instalment for the months left
    if (t === 'mortgage' && o.refixYears > 0 && m === Math.round(o.refixYears * 12) + 1) again(o.refixRate);
    if (rates.length > 1 && m % 12 === 1 && m > 1) { const r = rates[Math.min(rates.length - 1, (m - 1) / 12)]; if (r / 1200 !== rate) again(r); }
    if (t === 'grace' && m === grace + 1) again(o.rate);
    if (t === 'bridge' && m === phase + 1) { debt = Math.max(0, debt - saved); saved = 0; if (debt <= .005) { fp[m] = 0; N = m - 1; break; } again(o.refixRate); } // savings repay a part, the rest becomes a normal loan
    let i = debt * rate, p = inst - i;
    if (t === 'bullet' || m <= grace) p = 0;
    if (t === 'linear') p = P / n0;
    if (t === 'flat') { i = P * rate; p = P / n0; } // interest always from the whole original amount
    if (t === 'growing') p = inst * Math.pow(1 + o.step / 100, Math.floor((m - 1) / 12)) - i;
    if (t === 'card') p = Math.min(debt, Math.max(debt * o.minPct / 100, o.minAmt - i));
    if (m <= phase) { p = 0; saved *= 1 + o.saveRate / 1200; sp[m] = Math.min(o.save, Math.max(0, debt - saved)); saved += sp[m]; }
    const covered = m <= phase && saved >= debt - .005; // the savings already cover the whole debt, so the loan ends
    ip[m] = i; pp[m] = p; debt -= p; pay[m] = i + p + sp[m] + fp[m]; if (covered) debt = saved = 0;
    if (m === n0 && debt > .005) { lump[m] = returned ? 0 : debt; pp[m] += lump[m]; debt = 0; }
    if (o.payoff > 0 && m === Math.round(o.payoff) && debt - saved > .005) { const d = debt - saved, fee = d * o.earlyFee / 100; lump[m] += d + fee; pp[m] += d; fp[m] += fee; debt = saved = 0; owned = 0; }
    if (debt <= .005) debt = 0; // rounding crumbs
    debts[m] = debt - saved;
    if (debt <= .005) { N = m; break; }
  }
  // Home-loan deduction: a part of the yearly interest comes back from tax (deductCap 0 = no limit)
  if (t === 'mortgage' && o.deduct) for (let y = 0; y * 12 + 1 < L; y++) {
    let s = 0; for (let m = y * 12 + 1; m <= y * 12 + 12 && m < L; m++) s += ip[m];
    refund[Math.min(L - 1, y * 12 + 12)] += (o.deductCap > 0 ? Math.min(s, o.deductCap) : s) * o.deductRate / 100;
  }
  // a returned leased item: there is no debt to subtract and nothing to own
  const bal = lease && owned === Infinity ? z() : debts;
  return { N, P, down, fee: o.fee, upfront: down + o.fee, pay, lump, bal, debts, ip, pp, fp, sp, refund, owned, lease: lease && owned === Infinity, full, earlyFee: o.earlyFee, interest: ip.reduce((a, b) => a + b, 0) };
}

// Yearly cost of the loan (RPSN / APR): the rate at which all payments equal the money received.
function apr(s, received) {
  const got = received - s.down - s.fee; if (s.lease || got <= 0) return null;
  const pv = r => { let t = 0; for (let m = 1; m < s.pay.length; m++) t += (s.pay[m] + s.lump[m]) / Math.pow(1 + r, m / 12); return t; };
  let a = -0.9, b = 10; if (pv(b) > got) return null;
  for (let k = 0; k < 80; k++) { const c = (a + b) / 2; pv(c) > got ? a = c : b = c; }
  return (a + b) / 2;
}

// The investment account. f = {init, pay, lump, dep}: starting money, instalments, big payments, monthly deposits.
// budget = all the money available each month; what the payments leave of it is invested too.
// opt: H months, fromPot (instalments paid by selling), shocks (random months), shift (extra % growth), every (how often to record value), crash = { m, fall in % }
function invest(assets, f, opt) {
  const { H, fromPot, shocks, shift = 0, every = 1, taxRate = 0, taxMonths = Infinity, taxLimit = 0, taxAllow = 0, allowAll = false } = opt; // gains are tax-free after taxMonths, or while yearly sales stay within taxLimit
  const sum = assets.reduce((t, a) => t + a.share, 0) || 1;
  const A = assets.map(a => ({ a, w: a.share / sum, price: 1, units: 0, put: 0, out: 0, lots: [], head: 0, cash: !a.path && !a.growth && !a.vol && !(a.own || []).length }));
  let aside = 0, taxPaid = 0, endTax = 0, divs = 0, yearDiv = 0, yearDivTax = 0, gross = 0, gainRule = 0, gainAlways = 0;
  const value = [], oop = new Array(H + 1).fill(0);
  const buy = (x, money, m, fee) => { const u = money * (1 - fee / 100) / x.price; if (u > 0) { x.units += u; x.lots.push({ m, u, cost: money / u }); } };
  const total = () => A.reduce((t, x) => t + x.units * x.price, 0);
  const book = (x, lot, u, m) => { // note a sale for the tax return
    if (x.cash) return; const g = u * (x.price - lot.cost);
    if (x.a.rule3) { gross += u * x.price; if (m - lot.m < taxMonths) gainRule += g; } else gainAlways += g;
  };
  const sell = (need, m) => { // sell from every investment in proportion, oldest pieces first; returns what is missing
    const V = total(), part = V > 0 ? Math.min(1, need / V) : 0;
    for (const x of A) {
      let u = x.units * part; x.units -= u; x.out += u * x.price;
      while (u > 1e-12 && x.head < x.lots.length) { const l = x.lots[x.head], k = Math.min(u, l.u); book(x, l, k, m); l.u -= k; u -= k; if (l.u <= 1e-12) x.head++; }
    }
    return Math.max(0, need - V);
  };
  const taxDue = () => { // the yearly allowance first covers gains; where the law allows it, the rest gives back tax on dividends and interest
    const gain = Math.max(0, (gross > taxLimit ? gainRule : 0) + gainAlways), left = Math.max(0, taxAllow - gain);
    return Math.max(0, gain - taxAllow) * taxRate / 100 - (allowAll && yearDiv > 0 ? Math.min(left, yearDiv) / yearDiv * yearDivTax : 0); };
  const cashOut = m => { // value after tax if everything were sold today (nothing is really sold)
    const keep = [gross, gainRule, gainAlways];
    for (const x of A) for (let k = x.head; k < x.lots.length; k++) book(x, x.lots[k], x.lots[k].u, m);
    const t = taxDue(); [gross, gainRule, gainAlways] = keep; return { v: total() + aside - t, t };
  };
  const deposit = (money, m) => { for (const x of A) { x.put += money * x.w; buy(x, money * x.w, m, x.a.entry); } };
  deposit(Math.max(0, f.init), 0);
  const rest = m => { if (f.budget) deposit(Math.max(0, f.budget[m] - oop[m]), m); };
  oop[0] = Math.max(0, -f.init); rest(0); value[0] = cashOut(0).v;
  for (let m = 1; m <= H; m++) {
    let regular = f.pay ? f.pay[m] || 0 : 0;
    const big = f.lump ? f.lump[m] || 0 : 0, year = Math.floor((m - 1) / 12);
    for (const x of A) {
      const a = x.a, own = a.own && a.own[year] != null ? a.own[year] : a.growth;
      const g = Math.max(-99, own + shift);
      if (a.path) x.price *= a.path[a.at + m] * Math.pow(1 - a.ter / 100, 1 / 12); // real history, month by month
      else x.price *= Math.pow((1 + g / 100) * (1 - a.ter / 100), 1 / 12) * (shocks ? Math.exp(a.vol / 100 / Math.sqrt(12) * shocks[m]) : 1);
      if (opt.crash && opt.crash.m === m) x.price *= 1 - Math.min(.95, opt.crash.fall / 100 * a.vol / 15); // a sudden fall; 15 = volatility of world shares
      const full = x.units * x.price * a.div / 1200, d = full * (1 - a.divTax / 100); divs += d; yearDiv += full; yearDivTax += full - d;
      if (a.divMode !== 'reinvest') x.out += d; // paid out, so it leaves this investment
      if (a.divMode === 'reinvest') buy(x, d, m, 0);
      else if (a.divMode === 'loan') { const k = Math.min(d, regular); regular -= k; aside += d - k; }
      else aside += d;
    }
    if (f.dep && f.dep[m] > 0) deposit(f.dep[m], m);
    let need = big + (fromPot ? regular : 0); if (!fromPot) oop[m] += regular;
    const k = Math.min(aside, need); aside -= k; need -= k;
    if (need > 0) oop[m] += sell(need, m);
    if (m % 12 === 0 && m < H) { const t = taxDue(); taxPaid += t; gross = gainRule = gainAlways = yearDiv = yearDivTax = 0; if (t < 0) aside -= t; if (t > 0) { const q = Math.min(aside, t); aside -= q; oop[m] += sell(t - q, m); } }
    rest(m);
    if (m % every === 0 || m === H) { const c = cashOut(m); value[m] = c.v; if (m === H) { taxPaid += c.t; endTax = c.t; } }
  }
  // for each investment: put in - taken out + earned = worth at the end (before the final tax)
  const parts = A.map(x => { const end = x.units * x.price; return { put: x.put, out: x.out, earned: end + x.out - x.put, end }; });
  return { value, oop, taxPaid, divs, parts, aside, endTax };
}

// Net worth of every option. All options get the same money each month (the biggest payment any of them needs);
// what an option does not need stays in the account (rule a) or is invested (rule b). So nobody has more money than anybody else.
function compare(S, opt) {
  const H = opt.H, cashPrice = S.price * (1 - S.discount / 100), infl = S.today ? S.inflation / 100 : 0, defl = m => Math.pow(1 + infl, -m / 12);
  const o2 = { ...opt, fromPot: S.source === 'pot', taxRate: S.taxRate, taxMonths: S.taxYears > 0 ? S.taxYears * 12 : Infinity, taxLimit: S.taxLimit, taxAllow: S.taxAllow, allowAll: S.allowAll };
  const item = m => S.price * Math.pow(Math.max(1, S.endValue) / Math.max(1, S.price), m / H); // the item loses value steadily
  const cashRun = invest(S.assets, { init: S.money - cashPrice }, o2), none = new Array(H + 1).fill(0);
  const all = [{ r: cashRun, plan: { init: S.money - cashPrice }, refund: none, flow: cashRun.oop, bal: none, owned: 0, fee: 0, N: 0 }, ...S.offers.map((o, n) => { const s = opt.sched[n], plan = { init: S.money - s.upfront, pay: s.pay, lump: s.lump }, r = invest(S.assets, plan, o2); return { r, plan, refund: s.refund, flow: r.oop.map((x, m) => x - s.refund[m]), bal: s.bal, owned: s.owned, fee: s.earlyFee / 100, N: s.N }; })];
  const budget = none.map((_, m) => Math.max(0, ...all.map(x => x.flow[m])));
  for (const x of all) {
    const left = budget.map((b, m) => b - x.flow[m]), any = left.some(v => v > 1e-9), both = any ? invest(S.assets, { ...x.plan, budget: budget.map((b, m) => b + x.refund[m]) }, o2) : x.r; let kept = 0; // one person has one account and one tax allowance, so everything is invested together
    x.a = []; x.b = []; x.kept = []; x.grown = []; x.rest = [];
    for (let m = 0; m <= H; m++) { kept += left[m]; if (x.r.value[m] == null) continue; const base = x.r.value[m] + (m >= x.owned ? item(m) : 0) - x.bal[m] * (1 + (m < x.N ? x.fee : 0)), g = both.value[m] - x.r.value[m]; x.a[m] = (base + kept) * defl(m); x.b[m] = (base + g) * defl(m); x.kept[m] = kept * defl(m); x.grown[m] = g * defl(m); }
    x.end = { inv: x.r.value[H] * defl(H), kept: x.kept[H], grown: x.grown[H], item: H >= x.owned ? item(H) * defl(H) : 0, owed: x.bal[H] * (1 + (H < x.N ? x.fee : 0)) * defl(H), paid: x.flow.reduce((t, v) => t + v, 0), na: x.a[H], nb: x.b[H], parts: x.r.parts, aside: x.r.aside, endTax: x.r.endTax, infl: x.r.value[H] * (defl(H) - 1) };
  }
  const [cash, ...loans] = all;
  return { cash: cashRun, cashEnd: cash.end, cashNet: cash, offers: loans.map(x => ({ r: x.r, net: x, end: x.end, adv: x.a.map((v, m) => v - cash.a[m]), strict: x.b.map((v, m) => v - cash.b[m]) })) };
}

function prepare(S) { const H = Math.max(12, Math.round(S.horizon * 12)); return { H, sched: S.offers.map(o => schedule(o, S.price, H)) }; }
const meanReturn = S => { const w = S.assets.reduce((t, a) => t + a.share, 0) || 1; return S.assets.reduce((t, a) => t + a.share * (a.growth + a.div - a.ter), 0) / w; };

// The yearly return at which loan and cash end equal. Result is the shift to add to the expected growth.
function breakEven(S, P, n, key) {
  const one = { ...S, offers: [S.offers[n]] }, f = x => compare(one, { H: P.H, sched: [P.sched[n]], shift: x, every: P.H }).offers[0][key][P.H];
  let a = -40, b = 60; const lo = f(a), hi = f(b); if (lo > 0 && hi > 0) return -Infinity; if (lo < 0 && hi < 0) return Infinity; if (lo > hi) return null;
  for (let k = 0; k < 28; k++) { const c = (a + b) / 2; f(c) < 0 ? a = c : b = c; } return (a + b) / 2;
}

// Many random futures. Same seed every time, so the result does not jump around.
const PIECE = 12, YEARS = 56; // random futures are made of 12-month pieces of the real history of world shares; the history has 56 years
let ZW; // monthly returns of world shares: logarithm, moved to average 0 and scaled to size 1
function worldMoves() { if (ZW) return ZW; const v = MRET.world[1].split(' ').map(x => Math.log(1 + x / 1e4)), a = v.reduce((t, x) => t + x, 0) / v.length, sd = Math.sqrt(v.reduce((t, x) => t + (x - a) ** 2, 0) / v.length); return ZW = v.map(x => (x - a) / sd); }
// Returns a function that gives the next future. Crashes stay as sharp as they really were.
// Nobody knows the true long-term average either: 56 years of history leave an error of volatility / sqrt(56) a year, so each future gets its own average.
function futures(H) {
  let seed = 12345; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = worldMoves(); let e = 0, k = 0;
  return () => {
    e = k++ % 2 ? -e : Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()); // every higher average is paired with an equally lower one: steadier results
    const s = [0], drift = e / Math.sqrt(12 * YEARS); let at = 0; for (let m = 1; m <= H; m++) { if ((m - 1) % PIECE === 0) at = Math.floor(rnd() * Z.length); s.push(Z[(at + (m - 1) % PIECE) % Z.length] + drift); } return s; };
}
function simulate(S, P, runs) {
  const next = futures(P.H), all = S.offers.map(() => ({ win: 0, winStrict: 0, years: {}, ends: [[], []] }));
  for (let k = 0; k < runs; k++) {
    const shocks = next();
    compare(S, { ...P, shocks, every: 12 }).offers.forEach((o, n) => {
      if (o.adv[P.H] > 0) all[n].win++; if (o.strict[P.H] > 0) all[n].winStrict++; all[n].ends[0].push(o.adv[P.H]); all[n].ends[1].push(o.strict[P.H]);
      o.adv.forEach((v, m) => (all[n].years[m] = all[n].years[m] || []).push(v));
    });
  }
  return all.map(x => ({ win: x.win / runs, winStrict: x.winStrict / runs, ends: x.ends.map(v => v.sort((a, b) => a - b)), fan: Object.entries(x.years).map(([m, v]) => { v.sort((a, b) => a - b); const q = p => v[Math.floor(p * (v.length - 1))]; return { m: +m, lo: q(.1), mid: q(.5), hi: q(.9) }; }) }));
}

// Random futures of the net worth of one option: n = -1 cash, 0.. = a loan; rule = 'a' or 'b'
function netFan(S, P, n, rule, runs) { const next = futures(P.H), all = {};
  for (let k = 0; k < runs; k++) { const shocks = next();
    const R = compare(S, { ...P, shocks, every: 12 }), x = n < 0 ? R.cashNet : R.offers[n].net; x[rule].forEach((v, m) => (all[m] = all[m] || []).push(v)); }
  return Object.entries(all).map(([m, v]) => { v.sort((a, b) => a - b); return { m: +m, lo: v[Math.floor(.1 * (v.length - 1))], hi: v[Math.floor(.9 * (v.length - 1))] }; }); }

/* One investment on its own, year by year. f = { start, monthly, years, taxRate, taxYears, taxLimit, inflation }
   The same investment is run again without tax, without fees and without dividends; the differences show what each of them does. */
function growPlan(a, f, runs = 500) {
  const H = Math.round(f.years * 12), dep = Array.from({ length: H + 1 }, (_, m) => m ? f.monthly : 0), tax = { taxRate: f.taxRate, taxMonths: f.taxYears > 0 ? f.taxYears * 12 : Infinity, taxLimit: f.taxLimit, taxAllow: f.taxAllow || 0, allowAll: f.allowAll };
  const run = (x, t, shocks) => invest([{ ...a, share: 100, ...x }], { init: f.start, dep }, { H, every: 12, shocks, ...t }).value, none = { taxRate: 0 };
  const full = run({}, tax), noTax = run({ divTax: 0 }, none), gross = run({ divTax: 0, ter: 0, entry: 0 }, none), flat = run({ div: 0 }, tax), rows = [];
  for (let m = 0; m <= H; m++) if (full[m] != null) rows.push({ m, year: m / 12, put: f.start + f.monthly * m, value: full[m], growth: flat[m] - f.start - f.monthly * m, divs: full[m] - flat[m], fees: gross[m] - noTax[m], tax: noTax[m] - full[m] });
  const end = rows[rows.length - 1], worth = r => { let v = f.start * Math.pow(1 + r, H / 12); if (f.monthly) for (let m = 1; m <= H; m++) v += f.monthly * Math.pow(1 + r, (H - m) / 12); return v; };
  let lo = -0.99, hi = 5; for (let k = 0; k < 80; k++) { const c = (lo + hi) / 2; worth(c) < end.value ? lo = c : hi = c; }
  let below = 0; const next = futures(H), all = {}, ends = [];
  for (let k = 0; k < runs; k++) { const shocks = next();
    const v = run({}, tax, shocks); if (v[H] < end.put - .5) below++; ends.push(v[H]); v.forEach((x, m) => (all[m] = all[m] || []).push(x)); }
  const fan = Object.entries(all).map(([m, v]) => { v.sort((x, y) => x - y); const q = p => v[Math.floor(p * (v.length - 1))]; return { m: +m, lo: q(.1), mid: q(.5), hi: q(.9) }; });
  return { H, rows, end, ret: end.put > 0 ? (lo + hi) / 2 : 0, real: end.value / Math.pow(1 + f.inflation / 100, H / 12), fan, below: runs ? below / runs : 0, ends: ends.sort((x, y) => x - y) };
}

if (typeof module !== 'undefined') module.exports = { futures, worldMoves, num, own, annuity, schedule, apr, invest, compare, prepare, breakEven, simulate, netFan, meanReturn, growPlan };
