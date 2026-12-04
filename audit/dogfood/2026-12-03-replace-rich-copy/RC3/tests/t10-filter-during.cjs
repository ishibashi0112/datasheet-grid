// すべて置換の途中で全体フィルターに打つ
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const throttle = Number(process.argv[3] ?? 4);
const word = process.argv[4] ?? 'ベトナム';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__raT0 = performance.now(); });
  // replaceAll の Promise も見る(ボタンと同じ処理か確かめるため、ここではボタン)
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  const gf = page.locator('.ssg-bar--top input');
  await gf.click(); await page.keyboard.type(word);
  const st = async (label) => console.log(label, JSON.stringify(await page.evaluate(() => { const bar = document.querySelector('.ssg-find-bar'); return { t: Math.round(performance.now() - window.__raT0), msg: bar?.querySelector('.ssg-find-bar-message')?.textContent, count: bar?.querySelector('.ssg-find-bar-count')?.textContent, btns: bar ? [...bar.querySelectorAll('button')].map((b) => b.textContent + (b.disabled ? '(off)' : '')).join(' ') : null, top: document.querySelector('.ssg-bar--top')?.textContent.slice(0, 30), log: window.__rc3.rowsChangeLog.length }; })));
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(2000); await st('wait'); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  for (let i = 0; i < 3; i++) { await page.waitForTimeout(2000); await st('unthrottled'); }
  const left = await page.evaluate(() => window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length);
  console.log('left (株)', left);
  await L.shot(page, '10-filter-during');
  // もう一度すべて置換を押せるか
  const btn = page.locator('.ssg-find-bar button', { hasText: /すべて置換|置換中/ });
  console.log('button', await btn.textContent(), await btn.isDisabled());
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
