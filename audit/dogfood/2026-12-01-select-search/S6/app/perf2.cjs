// 1 文字ごとの絞り込み(本番)。Event Timing の keydown/input の duration と、値が反映して 2 フレーム後までの時間
const { open, cellLocator } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page } = await open(url);
  await page.evaluate(() => { window.__ev = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ev.push({ n: e.name, d: e.duration }); }).observe({ type: 'event', durationThreshold: 16 }); });
  // 1 回開いて下ごしらえを済ませる
  await (await cellLocator(page, 'r2', 'partCode')).click();
  await page.keyboard.press('F2'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const res = {};
  for (const q of ['p-00012', 'ﾎﾞﾙﾄ m1', 'sus304 黒', 'zzzzzz']) {
    await (await cellLocator(page, 'r3', 'partCode')).click();
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__ev = []; });
    const times = [];
    for (const ch of q) {
      const t = await page.evaluate(async (ch) => {
        const inp = document.querySelector('.ssg-cell-editor-input');
        return null;
      }, ch);
      const t0 = Date.now();
      if (/[\x20-\x7e]/.test(ch)) await page.keyboard.type(ch); else await page.keyboard.insertText(ch);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      times.push(Date.now() - t0);
    }
    const ev = await page.evaluate(() => window.__ev.filter(e => e.n === 'keydown' || e.n === 'input' || e.n === 'keypress').map(e => Math.round(e.d)));
    const setsize = await page.evaluate(() => document.querySelector('[role=option]')?.getAttribute('aria-setsize') ?? document.querySelector('.ssg-select-editor-popover')?.textContent);
    res[q] = { wallPerChar: times, eventDurations: ev, maxEvent: Math.max(0, ...ev), result: setsize };
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  console.log(JSON.stringify(res));
  await browser.close();
})();
