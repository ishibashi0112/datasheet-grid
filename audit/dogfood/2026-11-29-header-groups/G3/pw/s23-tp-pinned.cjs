const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 1000 } });
  await L.pinVia(page, 'contact', '左に固定');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  await L.openToolPanelColumns(page, 'company');
  const text = await page.evaluate(() => document.querySelector('[role="dialog"]').innerText);
  console.log(text);
  const toggles = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] .ssg-chooser-toggle')].map((b) => `${b.textContent.trim()}:${b.getAttribute('aria-pressed')}`).join(' '));
  console.log('toggles:', toggles);
  await L.shot(page, '23-tp-pinned');
  // 左固定の 顧客 のチェックを押す
  const g = await page.$$('[role="dialog"] .ssg-chooser-toggle[data-ssg-tooltip]');
  const labels = [];
  for (const h of g) labels.push((await h.textContent()).trim());
  console.log('group toggles:', labels.join(','));
  await g[0].click();
  await page.waitForTimeout(400);
  console.log('左固定の最初のグループのチェックを押す:', await L.order(page));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
