const { open, shot, rowVal, editorState, ensureVisible } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-01-E1002';
  for (const col of ['day', 'start', 'rest', 'approvedAt', 'note']) {
    const loc = await ensureVisible(page, k, col);
    await loc.dblclick();
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => ({ ed: !!document.querySelector('.ssg-cell-editor'), val: document.querySelector('.ssg-cell-editor input')?.value, pop: [...document.querySelectorAll('[role="dialog"],[role="listbox"]')].map((e) => e.getAttribute('aria-label')) }));
    console.log('dblclick', col, JSON.stringify(st));
    await page.keyboard.press('Escape');
  }
  // wheel scroll while calendar open
  const loc = await ensureVisible(page, k, 'day');
  await loc.dblclick(); await page.waitForTimeout(300);
  const before = await page.evaluate(() => document.querySelector('[role="dialog"]')?.getBoundingClientRect().top);
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 72); await page.waitForTimeout(400);
  const after = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const c = document.querySelector('.ssg-cell-editor'); return { pop: d?.getBoundingClientRect().top, vis: d && getComputedStyle(d).visibility, cell: c?.getBoundingClientRect().top }; });
  console.log('wheel while calendar open: before', before, 'after', JSON.stringify(after), 'editor', JSON.stringify(await editorState(page)));
  await shot(page, 'wheel-calendar');
  await page.keyboard.press('Escape');
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
