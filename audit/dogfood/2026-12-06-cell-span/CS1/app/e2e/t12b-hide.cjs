const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const spans = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 8).map((el) => `${el.getAttribute('data-ssg-col-key')}:${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('data-ssg-row-span')}@${el.closest('[data-pane]').getAttribute('data-pane')}`).join(' '));
  await clickCell(page, 5, 'dept');
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
  await (await page.$('[role=menuitem]:has-text("列の表示")')).click(); await page.waitForTimeout(400);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitemcheckbox],[role=menuitem],[role=checkbox],label')].map((e) => e.getAttribute('role') + ':' + e.textContent.trim()).slice(0, 30));
  pr('items', items);
  await shot(page, 't12b-colvis');
  const cb = await page.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === '部署' && e.getBoundingClientRect().x > 1000); const row = t.parentElement; const c = row.querySelector('[role=checkbox], input[type=checkbox]'); const r = (c || t).getBoundingClientRect(); return { x: r.x + r.width / 2 - (c ? 0 : 20), y: r.y + r.height / 2 }; });
  await page.mouse.click(cb.x, cb.y); await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  pr('after hide dept', await spans(), await state(page));
  await shot(page, 't12b-hidden');
  // 隠した後に在籍のヘッダーをドラッグして 役職 の左へ
  const from = await page.evaluate(() => { const r = document.querySelector('[role=columnheader][data-ssg-col-key="active"]').getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; });
  const to = await page.evaluate(() => { const r = document.querySelector('[role=columnheader][data-ssg-col-key="role"]').getBoundingClientRect(); return { x: r.x + 5, y: r.y + r.height / 2 }; });
  const grip = await page.evaluate(() => { const h = document.querySelector('[role=columnheader][data-ssg-col-key="active"]'); const g = h.querySelector('[class*=grip],[class*=drag]'); return g ? (() => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, cls: g.className }; })() : null; });
  pr('grip', grip);
  const start = grip || from;
  await page.mouse.move(start.x, start.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 15 }); await page.mouse.up(); await page.waitForTimeout(500);
  pr('after move', await page.evaluate(() => [...document.querySelectorAll('[role=columnheader][data-ssg-col-key]')].map((h) => h.getAttribute('data-ssg-col-key')).join(',')), await spans());
  await shot(page, 't12b-moved');
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
