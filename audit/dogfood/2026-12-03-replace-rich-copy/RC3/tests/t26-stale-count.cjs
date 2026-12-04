const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/');
  await L.openReplace(page, '(株)', '株式会社');
  const r = await L.clickReplaceAll(page);
  const t = await page.evaluate(async () => { const t0 = performance.now(); const seen = []; for (let i = 0; i < 500; i++) { const c = document.querySelector('.ssg-find-bar-count')?.textContent; if (!seen.length || seen.at(-1)[1] !== c) seen.push([Math.round(performance.now() - t0), c, document.querySelector('.ssg-find-bar button:nth-last-of-type(1)')?.disabled]); if (c === '0 件') break; await new Promise((r) => setTimeout(r, 20)); } return seen; });
  console.log(r, JSON.stringify(t));
  await browser.close();
})();
