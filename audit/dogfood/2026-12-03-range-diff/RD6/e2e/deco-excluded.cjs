// 固定行・入力行・合計行のキーを飾りに入れたとき(対象外)と、表の末尾の行
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const logs = [];
  attachLogs(page, logs);
  await page.goto('http://localhost:5676/?view=orders&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(600);
  const top = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration="excluded"]')].map((d) => d.getBoundingClientRect().top));
  await page.evaluate(() => window.__rd6.handles.orders.current.scrollToRow(299));
  await sleep(500);
  const info = await page.evaluate(() => {
    const frames = [...document.querySelectorAll('[data-ssg-range-decoration="excluded"]')].map((d) => { const r = d.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
    const cell = [...document.querySelectorAll('.ssg-body-row')].find((r) => r.getAttribute('data-row-key') === 'J-00290')?.querySelector('[data-ssg-col-key="product"]')?.getBoundingClientRect();
    const nr = [...document.querySelectorAll('.ssg-body-row')].find((r) => r.getAttribute('data-row-key') === '__ssg_new_row__')?.getBoundingClientRect();
    const total = [...document.querySelectorAll('[role="row"]')].find((r) => r.textContent.includes('合計'))?.getBoundingClientRect();
    return { frames, j290: cell && [cell.left, cell.top, cell.right, cell.bottom].map(Math.round), newRow: nr && [nr.top, nr.bottom].map(Math.round), total: total && [total.top, total.bottom].map(Math.round) };
  });
  await page.screenshot({ path: path.join(__dirname, '..', 'out', 'prod', 'deco-excluded.png') });
  console.log(JSON.stringify({ topFrames: top, ...info, logs }));
  await browser.close();
})();
