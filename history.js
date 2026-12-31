/* Calendar-year returns in %, in US dollars. first = the first year in the list; the last year is 2025.
   Sources: MSCI World and Nasdaq-100: Wikipedia. S&P 500, T-bills, homes, gold: A. Damodaran, NYU Stern.
   Emerging markets, EAFE, US bonds: novelinvestor.com. Bitcoin: simianx.ai (Coin Metrics prices). */
const HIST = {
  world: { name: 'MSCI World', first: 1970, src: 0, v: [-1.98, 19.56, 23.55, -14.51, -24.48, 34.5, 14.71, 5, 18.22, 12.67, 27.72, -3.3, 11.27, 23.28, 5.77, 41.77, 42.8, 16.76, 23.95, 17.19, -16.52, 18.97, -4.66, 23.13, 5.58, 21.32, 14, 16.23, 24.8, 25.34, -12.92, -16.52, -19.54, 33.76, 15.25, 10.02, 20.65, 9.57, -40.33, 30.79, 12.34, -5.02, 16.54, 27.37, 5.5, -0.32, 8.15, 23.07, -8.2, 28.4, 16.5, 22.35, -17.73, 24.42, 19.19, 21.6] },
  sp: { name: 'S&P 500', first: 1970, src: 1, v: [3.56, 14.22, 18.76, -14.31, -25.9, 37, 23.83, -6.98, 6.51, 18.52, 31.74, -4.7, 20.42, 22.34, 6.15, 31.24, 18.49, 5.81, 16.54, 31.48, -3.06, 30.23, 7.49, 9.97, 1.33, 37.2, 22.68, 33.1, 28.34, 20.89, -9.03, -11.85, -21.97, 28.36, 10.74, 4.83, 15.61, 5.48, -36.55, 25.94, 14.82, 2.1, 15.89, 32.15, 13.52, 1.38, 11.77, 21.61, -4.23, 31.21, 18.02, 28.47, -18.04, 26.06, 24.88, 17.78] },
  nasdaq: { name: 'Nasdaq-100', first: 1986, src: 2, v: [6.89, 10.49, 13.54, 26.17, -10.41, 64.99, 8.86, 10.57, 1.5, 42.54, 42.54, 20.63, 85.31, 101.95, -36.84, -32.65, -37.58, 49.12, 10.44, 1.49, 6.79, 18.67, -41.89, 53.54, 19.22, 2.7, 16.82, 34.99, 17.94, 8.43, 5.89, 31.52, -1.04, 37.96, 47.58, 26.63, -32.97, 53.81, 24.88, 20.17] },
  em: { name: 'MSCI Emerging Markets', first: 1988, src: 3, v: [40.43, 64.96, -10.55, 59.91, 11.4, 74.84, -7.32, -5.21, 6.03, -11.59, -25.34, 66.41, -30.61, -2.37, -6, 56.28, 25.95, 34.54, 32.55, 39.82, -53.18, 79.02, 19.2, -18.17, 18.63, -2.27, -1.82, -14.6, 11.6, 37.75, -14.25, 18.88, 18.69, -2.22, -19.74, 10.27, 8.05, 34.36] },
  eafe: { name: 'MSCI EAFE', first: 1970, src: 3, v: [-10.51, 31.21, 37.6, -14.17, -22.15, 37.1, 3.74, 19.42, 34.3, 6.18, 24.43, -1.03, -0.86, 24.61, 7.86, 56.72, 69.94, 24.93, 28.59, 10.8, -23.2, 12.5, -11.85, 32.94, 8.06, 11.55, 6.36, 2.06, 20.33, 27.3, -13.96, -21.21, -15.66, 39.17, 20.7, 14.02, 26.86, 11.63, -43.06, 32.46, 8.21, -11.73, 17.9, 23.29, -4.48, -0.39, 1.51, 25.62, -13.36, 22.66, 8.28, 11.78, -14.01, 18.85, 4.35, 31.89] },
  agg: { name: 'US Aggregate Bond', first: 1976, src: 3, v: [15.6, 3, 1.4, 1.9, 2.7, 6.3, 32.6, 8.4, 15.15, 22.11, 15.26, 2.76, 7.89, 14.53, 8.96, 16, 7.4, 9.75, -2.92, 18.47, 3.63, 9.65, 8.69, -0.82, 11.63, 8.44, 10.26, 4.1, 4.34, 2.43, 4.33, 6.97, 5.24, 5.93, 6.54, 7.84, 4.21, -2.02, 5.97, 0.55, 2.65, 3.54, 0.01, 8.72, 6.1, -1.54, -13.01, 5.53, 1.25, 7.3] },
  bill: { name: 'US Treasury bills', first: 1970, src: 1, v: [6.39, 4.33, 4.06, 7.04, 7.85, 5.79, 4.98, 5.26, 7.18, 10.05, 11.39, 14.04, 11.09, 8.95, 9.92, 7.72, 6.15, 5.96, 6.89, 8.39, 7.75, 5.54, 3.51, 3.07, 4.37, 5.66, 5.15, 5.2, 4.91, 4.78, 6, 3.48, 1.64, 1.03, 1.4, 3.22, 4.85, 4.48, 1.4, 0.15, 0.14, 0.05, 0.09, 0.06, 0.03, 0.05, 0.32, 0.95, 1.97, 2.11, 0.36, 0.04, 2.09, 5.28, 5.18, 4.21] },
  gold: { name: 'Gold', first: 1970, src: 1, v: [-9.45, 16.69, 48.78, 72.96, 66.15, -24.8, -4.1, 22.64, 37.01, 126.55, 15.19, -32.6, 15.62, -16.8, -19.38, 6, 18.96, 24.53, -15.26, -2.84, -3.11, -8.56, -5.73, 17.68, -2.17, 0.98, -4.59, -21.41, -0.83, 0.85, -5.44, 0.75, 25.57, 19.89, 4.65, 17.77, 23.2, 31.92, 4.32, 25.04, 29.24, 12.02, 5.68, -27.61, 0.12, -12.11, 8.1, 12.66, -0.93, 19.08, 24.17, -3.75, 0.55, 13.26, 25.96, 66.22] },
  homes: { name: 'US homes', first: 1970, src: 1, v: [8.22, 4.24, 2.98, 3.42, 10.07, 6.77, 8.18, 14.65, 15.72, 13.74, 7.4, 5.1, 0.56, 4.75, 4.68, 7.47, 9.61, 7.85, 7.22, 4.39, -0.69, -0.17, 0.82, 2.16, 2.52, 1.79, 2.43, 4.02, 6.44, 7.68, 9.29, 6.68, 9.56, 9.81, 13.64, 13.51, 1.73, -5.4, -12, -3.85, -4.12, -3.89, 6.44, 10.72, 4.5, 5.19, 5.31, 6.21, 4.52, 3.69, 10.43, 18.86, 5.65, 5.68, 3.96, 1.58] },
  btc: { name: 'Bitcoin', first: 2014, src: 4, v: [-56, 34, 126, 1337, -73.5, 94.4, 305, 59.7, -64.4, 155, 121, -6.3] }
};
const HIST_SRC = [['Wikipedia: MSCI World', 'https://en.wikipedia.org/wiki/MSCI_World'], ['A. Damodaran, NYU Stern', 'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html'], ['Wikipedia: Nasdaq-100', 'https://en.wikipedia.org/wiki/Nasdaq-100'], ['Novel Investor', 'https://novelinvestor.com/historical-returns/'], ['SimianX / Coin Metrics', 'https://www.simianx.ai/stories/bitcoin-returns-by-year-every-year-2011-2026-table']];
const LAST = 2025, histAt = (k, y) => HIST[k].v[y - HIST[k].first]; // undefined when there is no data
// which history stands for which kind of investment; mixed = 60 % shares and 40 % bonds
const HKIND = { stock: 'world', dividend: 'world', single: 'world', bondfund: 'agg', gold: 'gold', crypto: 'btc', rental: 'homes', mixed: 'mix' };
const histOf = a => a.hist && HIST[a.hist] ? a.hist : HKIND[a.kind] || '';
// Shares, gold and bitcoin are bought all over the world, so their dollar returns are converted to the person's currency.
// Bonds, bills and homes are mostly bought at home, so the US returns stand in for local ones without conversion.
const WORLDWIDE = ['world', 'sp', 'nasdaq', 'em', 'eafe', 'gold', 'btc'], pathMemo = {};
const steps = s => s.split(' ').map(x => 1 + x / 1e4);
function histPath(k, cur) { // { first: month number (year * 12 + month - 1), v: [growth factor of each month] }
  return pathMemo[k + cur] ||= (() => {
    if (k === 'mix') { const a = histPath('world', cur), b = histPath('agg', cur), f = Math.max(a.first, b.first); return { first: f, v: a.v.slice(f - a.first).map((x, i) => .6 * x + .4 * b.v[f - b.first + i]) }; }
    const r = { first: MRET[k][0] * 12, v: steps(MRET[k][1]) }; if (cur === 'USD' || !WORLDWIDE.includes(k) || !MFX[cur]) return r;
    const x = { first: MFX[cur][0], v: steps(MFX[cur][1]) }, f = Math.max(r.first, x.first); return { first: f, v: r.v.slice(f - r.first).map((q, i) => q * x.v[f - x.first + i]) };
  })();
}
function histStats(k, from = HIST[k].first) { const v = HIST[k].v.slice(from - HIST[k].first), grow = v.reduce((t, x) => t * (1 + x / 100), 1); return { avg: Math.pow(grow, 1 / v.length) - 1, best: Math.max(...v), worst: Math.min(...v), bad: v.filter(x => x < 0).length, n: v.length, grow }; }
if (typeof module !== 'undefined') Object.assign(globalThis, require('./monthly.js'));
if (typeof module !== 'undefined') module.exports = { HIST, HIST_SRC, LAST, histOf, histPath, WORLDWIDE, histStats };
