// 欄にフォーカスを置いたまま横に流す
const { open, counts, filters, activeEl, filterInput, activeCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const geo = async (label) => {
    const g = await page.evaluate(() => {
      const r = {};
      for (const k of ['priority', 'temperature', 'visitors', 'sales', 'note', 'staff']) {
        const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`);
        const h = [...document.querySelectorAll('.ssg-header-cell')].find((e) => !e.classList.contains('ssg-header-filter-cell') && e.getAttribute('data-ssg-col-key') === k);
        const b = document.querySelector(`.ssg-body-row .ssg-body-cell[data-ssg-col-key="${k}"]`);
        r[k] = { f: c ? Math.round(c.getBoundingClientRect().left) : null, h: h ? Math.round(h.getBoundingClientRect().left) : null, b: b ? Math.round(b.getBoundingClientRect().left) : null };
      }
      const a = document.activeElement;
      const shell = document.querySelector('.ssg-shell');
      const scrollers = [...document.querySelectorAll('*')].filter((e) => e.scrollLeft > 0).map((e) => `${e.className.split(' ')[0]}:${e.scrollLeft}`);
      return { r, focus: a ? `${a.tagName}.${a.className} ${a.getAttribute('aria-label') ?? ''} val=${a.value ?? ''}` : null, scrollers, gridRight: Math.round(shell.getBoundingClientRect().right) };
    });
    out.push(`${label}: ${JSON.stringify(g)}`);
  };
  await (await filterInput(page, 'priority')).click();
  await geo('優先度 click');
  for (const n of [1, 2, 3]) { await page.keyboard.press('Tab'); await page.waitForTimeout(250); await geo(`Tab ${n}`); }
  await page.keyboard.type('>1,500,000');
  await page.waitForTimeout(500);
  out.push('filters=' + JSON.stringify((await filters(page)).columnFilters));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t3-tab-right.png' });
  // body の上でホイールで左へ流す(欄にフォーカスがあるまま)
  const box = await page.locator('.ssg-shell').boundingBox();
  await page.mouse.move(box.x + 600, box.y + 400);
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(-120, 0); await page.waitForTimeout(40); }
  await page.waitForTimeout(400);
  await geo('ホイールで左へ');
  await page.keyboard.type('0');
  await page.waitForTimeout(500);
  await geo('左に流したまま "0" を打つ');
  out.push('filters=' + JSON.stringify((await filters(page)).columnFilters));
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(120, 0); await page.waitForTimeout(40); }
  await page.waitForTimeout(400);
  await geo('ホイールで右へ戻す');
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t3-back-right.png' });
  // 横スクロールバーを直接ドラッグ相当: scrollLeft を 0 に
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
