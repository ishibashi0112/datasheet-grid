const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const dark = process.argv[2] === 'dark';
  const { browser, page, logs } = await L.open('/', { mobile: true, viewport: { width: 390, height: 844 }, dsf: 2, colorScheme: dark ? 'dark' : 'light' });
  const tag = dark ? 'dark' : 'light';
  console.log('coarse?', await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'hover none?', await page.evaluate(() => matchMedia('(hover: none)').matches));
  await L.shot(page, `m-${tag}-0.png`);
  // tap the toolbar button
  await page.tap('[data-testid="btn-replace"]');
  await page.waitForTimeout(500);
  const st = await L.findState(page);
  console.log('after tap Find & replace:', st);
  await L.shot(page, `m-${tag}-1-open.png`);
  const geo = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar');
    const root = document.querySelector('.ssg-root');
    const r = bar.getBoundingClientRect(); const rr = root.getBoundingClientRect();
    const els = [...bar.querySelectorAll('button, input')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { name: e.getAttribute('aria-label') || e.textContent || e.type, x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height), fs: cs.fontSize, right: Math.round(b.right) }; });
    return { bar: { x: r.x, w: r.width, right: r.right, h: r.height }, root: { x: rr.x, right: rr.right, w: rr.width }, vw: innerWidth, scrollW: document.documentElement.scrollWidth, els };
  });
  console.log(JSON.stringify(geo, null, 1));
  // type (soft keyboard)
  await page.keyboard.type('Kyoto Craft Works');
  await page.waitForTimeout(800);
  console.log('after typing:', await L.findState(page));
  await page.tap(L.F.repl);
  await page.keyboard.type('Kyoto Craft Works Ltd.');
  await L.shot(page, `m-${tag}-2-typed.png`);
  await page.tap('.ssg-find-bar button:text-is("Replace")');
  await page.waitForTimeout(500);
  console.log('after tap Replace:', await L.findState(page));
  await L.shot(page, `m-${tag}-3-replaced1.png`);
  await page.tap('.ssg-find-bar button:text-is("Replace all")');
  await page.waitForTimeout(1000);
  console.log('after tap Replace all:', await L.findState(page), 'unsaved', (await L.appState(page)).unsavedRows);
  await L.shot(page, `m-${tag}-4-all.png`);
  // In selection on touch
  await page.tap(L.F.check);
  await page.waitForTimeout(300);
  console.log('tap In selection:', await L.findState(page));
  // tap a cell then another cell: can we make a range?
  // close with ×
  await page.tap('.ssg-find-bar button[aria-label="Close find"]');
  await page.waitForTimeout(300);
  console.log('after ×:', await L.findState(page));
  // save
  await page.selectOption('[data-testid="sim"]', 'ok');
  await page.tap('[data-testid="btn-save"]');
  await page.waitForFunction(() => window.__rc2.refreshes > 0, null, { timeout: 10000 });
  await page.waitForTimeout(500);
  console.log('saved; unsaved', (await L.appState(page)).unsavedRows, await page.textContent('[data-testid="app-message"]'));
  await L.shot(page, `m-${tag}-5-saved.png`);
  console.log('JP scan', (await L.scanJapaneseUi(page)).filter((s) => !/Unsaved \(was/.test(s)));
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
