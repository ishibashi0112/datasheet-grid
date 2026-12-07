// Shift+F2 を押してから、メモの入力欄にフォーカスが移るまでの時間と、その間に打った文字の行き先を測る。
// node focus-timing.cjs <baseUrl> <delayMs...>
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5786/';
const delays = (process.argv[3] || '0,16,33,50,80,120,200').split(',').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto(base + '?app=standard&motion=off', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await sleep(500);
  const results = [];
  let row = 2;
  for (const delay of delays) {
    for (let rep = 0; rep < 2; rep++) {
      row += 1;
      const loc = page.locator(`.grid-area [data-row-key="${row}"] [data-ssg-col-key="applicant"]`).first();
      const b = await loc.boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await sleep(150);
      const before = await page.evaluate((row) => window.__app.rows().find((r) => r.id === row).applicant, row);
      // 入力欄にフォーカスが来た時刻をページの中で測る
      await page.evaluate(() => {
        window.__t0 = performance.now();
        window.__tFocus = null;
        const onFocus = (e) => {
          if (e.target instanceof HTMLTextAreaElement && window.__tFocus == null) window.__tFocus = performance.now() - window.__t0;
        };
        document.addEventListener('focusin', onFocus, { once: false });
      });
      await page.keyboard.press('Shift+F2');
      if (delay) await sleep(delay);
      await page.keyboard.press('q');
      await sleep(400);
      const r = await page.evaluate((row) => ({
        tFocus: window.__tFocus,
        textarea: document.querySelector('[role="dialog"] textarea')?.value ?? null,
        cell: window.__app.rows().find((x) => x.id === row).applicant,
        editing: document.activeElement?.getAttribute('aria-label'),
      }), row);
      results.push({ delay, rep, row, before, ...r });
      await page.keyboard.press('Escape');
      await sleep(100);
      await page.keyboard.press('Escape');
      await sleep(100);
    }
  }
  for (const r of results) console.log(JSON.stringify(r));
  await browser.close();
})();
