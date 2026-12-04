// router.refresh() で rows と baseline が新しい配列になった後の表示(印が一瞬消えないか)
const { open, barText } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(require('./common').BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  await page.click('[data-testid=changedOnly]');
  await sleep(500);
  const watch = () => page.evaluate(() => {
    window.__seen = [];
    let raf;
    const tick = () => {
      window.__seen.push({ t: Math.round(performance.now()), unsaved: document.querySelectorAll('.ssg-body-cell--unsaved').length, rows: document.querySelectorAll('[data-pane=left][data-row-key]').length, chip: document.querySelector('.ssg-bar-chip--diff')?.textContent, rowsChip: document.querySelector('.ssg-bar-chip')?.textContent, removed: document.querySelectorAll('.ssg-body-row--removed[data-pane=left]').length });
      raf = requestAnimationFrame(tick);
    };
    tick();
    window.__stop = () => cancelAnimationFrame(raf);
  });
  for (const mode of ['november', 'saved']) {
    await page.selectOption('[data-testid=mode]', mode);
    await sleep(400);
    if (mode === 'saved') { await page.click('[data-testid=changedOnly]'); await sleep(300); const c = page.locator('[data-row-key="SKU-0002"] [data-ssg-col-key="qty"]').first(); await c.click(); await page.keyboard.type('3'); await page.keyboard.press('Enter'); await sleep(200); await page.click('[data-testid=changedOnly]'); await sleep(400); }
    await watch();
    await page.click(mode === 'saved' ? '[data-testid=save]' : '[data-testid=reload]');
    await sleep(3000);
    const seen = await page.evaluate(() => { window.__stop(); return window.__seen; });
    const uniq = [];
    for (const s of seen) { const k = JSON.stringify({ ...s, t: 0 }); if (!uniq.length || uniq[uniq.length - 1].k !== k) uniq.push({ k, s }); }
    console.log(mode, 'frames', seen.length, 'distinct states:');
    for (const u of uniq) console.log('   ', JSON.stringify(u.s));
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
