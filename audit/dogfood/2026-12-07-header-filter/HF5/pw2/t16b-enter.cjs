// Enter で絞るときに、状態と表の行がいつ変わるか(25ms ごと)
const { open, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || '');
  const res = [];
  for (const [key, text] of [['staff', '佐藤'], ['count', '>=20'], ['staff', '']]) {
    await (await filterInput(page, key)).click();
    await page.keyboard.press('Control+a');
    if (text) await page.keyboard.type(text); else await page.keyboard.press('Backspace');
    await page.evaluate(() => { window.__t = []; const t0 = performance.now(); const tick = () => { const f = JSON.stringify(window.__grid.getState().filters.columnFilters); const bar = document.querySelector('.ssg-bar-chip')?.textContent; const last = window.__t[window.__t.length - 1]; if (!last || last.f !== f || last.bar !== bar) window.__t.push({ ms: Math.round(performance.now() - t0), f, bar }); if (performance.now() - t0 < 1500) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1600);
    res.push(`${key}="${text}" + Enter: ` + (await page.evaluate(() => window.__t.map((x) => `${x.ms}ms bar=${x.bar} f=${x.f.slice(0, 60)}`).join(' | '))));
  }
  console.log(res.join('\n'));
  await browser.close();
})();
