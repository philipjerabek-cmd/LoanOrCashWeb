# Loan or Cash

Compares several loans and investment plans with paying cash. A plain web page in 17 languages. It has no server, stores nothing and sends nothing.

- `index.html`, `style.css`, `app.js`: the page
- `home.js`: the front page with the quick answer
- `learn.js`: the page about loan types, its calculator and the pop-up
- `invest.js`: the same for investment types
- `results.js`: the results page and the page with known investments
- `explain.js`: the "?" buttons that show how each number was calculated
- `monthly.js`: monthly returns and exchange rates, made by `data/build.py`, which names the sources
- `history.js`: yearly returns with their sources, `taxes.js`: taxes by country with their sources
- `engine.js`: the calculations, `core.js`: data and number formats, `export.js`: PDF and Excel files
- `languages/*.txt`: the texts. After any change (texts or code) run `python languages/build.py`: it makes `lang.js` and a new version number in `index.html`
- `node tests.js` and `node tests_files.js`: checks

Add a language code to the address to open it directly, for example `#de`.

The results are estimates, not financial advice. PDF files use DejaVu Sans, a free font: https://dejavu-fonts.github.io/License.html
