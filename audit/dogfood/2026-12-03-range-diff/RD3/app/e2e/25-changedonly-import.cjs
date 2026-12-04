// changedOnly を入れたまま取り込む: 比べ直す間の表示(CPU 4 倍遅く)
const { chromium } = require('playwright');
const { shot, sleep, BASE } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.goto(BASE + '?deco=200');
  await page.waitForSelector('.ssg-root');
  await sleep(2500);
  await page.click('[data-testid=opt-changed-only]');
  await sleep(800);
  await shot(page, '25-changedonly-zero');
  console.log('zero changes view:', await page.evaluate(() => ({ chip: [...document.querySelectorAll('.ssg-bar-chip')][0].textContent, overlay: document.querySelector('.ssg-root')?.innerText.match(/一致する行|行がありません|データがありません/)?.[0] ?? null, rows: document.querySelectorAll('.ssg-body-row[data-pane="center"]').length })));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => { window.__s = []; const t = () => { const s = [...document.querySelectorAll('.ssg-bar-chip')][0]?.textContent + ' | ' + document.querySelector('.ssg-bar-chip--diff')?.textContent; if (window.__s[window.__s.length - 1]?.[1] !== s) window.__s.push([Math.round(performance.now()), s]); requestAnimationFrame(t); }; t(); });
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 50, timeout: 60000 });
  await sleep(500);
  console.log(JSON.stringify(await page.evaluate(() => window.__s)));
  await browser.close();
})();
