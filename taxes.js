/* Usual tax for a private person with ordinary savings, checked in December 2026 in PwC Worldwide Tax Summaries
   (pages reviewed between April and December 2026) and the Tax Foundation tables for 2026.
   gain, div, int = % on sold gains, dividends and interest. years = gains are tax-free after so many years. limit = tax-free yearly sales.
   allow = tax-free gains a year in the country's currency; all = the allowance also covers dividends and interest. rough = the real rules are more complex. */
const TAX = {
  AT: { slug: 'austria', cur: 'EUR', gain: 27.5, div: 27.5, int: 25 }, BE: { slug: 'belgium', cur: 'EUR', gain: 10, div: 30, int: 15, allow: 10000, rough: 1 }, BG: { slug: 'bulgaria', cur: 'EUR', gain: 10, div: 5, int: 0, rough: 1 },
  CH: { slug: 'switzerland', cur: 'CHF', gain: 0, div: 22, int: 22, rough: 1 }, CZ: { slug: 'czech-republic', cur: 'CZK', gain: 15, div: 15, int: 15, years: 3, limit: 100000 }, DE: { slug: 'germany', cur: 'EUR', gain: 26.375, div: 26.375, int: 26.375, allow: 1000, all: 1 },
  DK: { slug: 'denmark', cur: 'DKK', gain: 27, div: 27, int: 42, rough: 1 }, ES: { slug: 'spain', cur: 'EUR', gain: 21, div: 21, int: 21, rough: 1 }, FR: { slug: 'france', cur: 'EUR', gain: 31.4, div: 31.4, int: 31.4 },
  GB: { slug: 'united-kingdom', cur: 'GBP', gain: 18, div: 10.75, int: 20, allow: 3000, rough: 1 }, HR: { slug: 'croatia', cur: 'EUR', gain: 12, div: 12, int: 12, years: 2 }, HU: { slug: 'hungary', cur: 'HUF', gain: 15, div: 15, int: 28, rough: 1 },
  IE: { slug: 'ireland', cur: 'EUR', gain: 33, div: 40, int: 33, allow: 1270, rough: 1 }, IT: { slug: 'italy', cur: 'EUR', gain: 26, div: 26, int: 26 }, NL: { slug: 'netherlands', cur: 'EUR', gain: 0, div: 0, int: 0, rough: 1 },
  PL: { slug: 'poland', cur: 'PLN', gain: 19, div: 19, int: 19 }, PT: { slug: 'portugal', cur: 'EUR', gain: 28, div: 28, int: 28, rough: 1 }, RO: { slug: 'romania', cur: 'RON', gain: 3, div: 16, int: 10, rough: 1 },
  SE: { slug: 'sweden', cur: 'SEK', gain: 30, div: 30, int: 30, rough: 1 }, SK: { slug: 'slovak-republic', cur: 'EUR', gain: 19, div: 7, int: 19, years: 1 }, UA: { slug: 'ukraine', cur: 'UAH', gain: 23, div: 14, int: 23 }
};
const INTEREST = ['savings', 'deposit', 'bond', 'linker', 'p2p', 'rental']; // kinds that pay interest or rent, not dividends
const payTax = (kind, code) => TAX[code] ? TAX[code][INTEREST.includes(kind) ? 'int' : 'div'] : null;
// fills the tax fields of a comparison or calculator; amounts only when the currency is the country's own
function taxFields(code, currency) { const t = TAX[code]; if (!t) return { country: '', taxRate: 20, taxYears: 0, taxLimit: 0, taxAllow: 0, allowAll: false }; const own = t.cur === currency; return { country: code, taxRate: t.gain, taxYears: t.years || 0, taxLimit: own && t.limit || 0, taxAllow: own && t.allow || 0, allowAll: !!t.all }; }
if (typeof module !== 'undefined') module.exports = { TAX, INTEREST, payTax, taxFields };
