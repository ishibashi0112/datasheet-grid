// 20,000 セルの前後の範囲のコピー
const L = require('./lib.cjs');
const fs = require('fs'); const path = require('path');
const url = process.argv[2] ?? 'http://localhost:5663/';
const tag = process.argv[3] ?? 'dev';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const rh = await page.evaluate(() => document.querySelector('[data-row-key="1"]')?.querySelector('[role=rowheader]')?.outerHTML?.slice(0, 200));
  console.log('rowheader', rh);
  for (const n of [1428, 1429]) {
    await page.goto(url); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
    await L.selectRowsByHeader(page, 1, n - 1);
    console.log(n, 'bottom bar:', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent));
    await L.clearClipboard(page);
    await page.evaluate(() => { window.__c0 = performance.now(); });
    await page.keyboard.press('Control+c');
    const t = await page.evaluate(async () => { for (let i = 0; i < 400; i++) { const t = await navigator.clipboard.readText(); if (t !== '__empty__') return Math.round(performance.now() - window.__c0); await new Promise((r) => setTimeout(r, 10)); } return -1; });
    await page.waitForTimeout(300);
    const clip = await L.readClipboard(page);
    const tsv = clip['text/plain'] ?? '';
    const lines = tsv.split('\n');
    console.log(`${n} rows × 14 = ${n * 14} cells: ready ${t}ms; types=${Object.keys(clip).join(',')}; tsv lines=${lines.length} first="${lines[0].slice(0, 80)}" html=${clip['text/html'] ? clip['text/html'].length + ' chars' : 'none'}`);
    if (clip['text/html']) fs.writeFileSync(path.join(__dirname, `clip-${tag}-${n}.html`), clip['text/html']);
  }
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
