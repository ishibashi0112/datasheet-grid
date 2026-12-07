// 列の入れ替え(ghost / live)で欄が付いてくるか
const { open, counts, filters, activeEl, filterInput } = require('./lib.cjs');
const mode = process.argv[2] || '';
(async () => {
  const { browser, page, logs } = await open(mode);
  const out = [];
  const layout = async (label) => {
    const g = await page.evaluate(() => {
      const hs = [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].filter((e) => !e.classList.contains('ssg-header-filter-cell')).map((e) => [e.getAttribute('data-ssg-col-key'), Math.round(e.getBoundingClientRect().left)]);
      const fs = [...document.querySelectorAll('.ssg-header-filter-cell')].map((e) => [e.getAttribute('data-ssg-header-filter-key'), Math.round(e.getBoundingClientRect().left), e.querySelector('input')?.value ?? e.textContent.trim().slice(0, 10)]);
      const mism = hs.filter(([k, x]) => { const f = fs.find((ff) => ff[0] === k); return !f || f[1] !== x; });
      return { order: hs.map((h) => h[0]).join(','), fields: fs.map((f) => `${f[0]}=${f[2]}`).join(' | '), mismatch: mism };
    });
    out.push(`${label}: ${JSON.stringify(g)}`);
  };
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤', { delay: 20 });
  await page.keyboard.press('Enter');
  await (await filterInput(page, 'count')).click();
  await page.keyboard.type('>=20');
  await page.waitForTimeout(500);
  await layout('前');
  // 担当 の見出しを 内容 の後ろへ
  const h = page.locator('.ssg-header-cell[data-ssg-col-key="staff"]').filter({ hasNot: page.locator('input') }).first();
  const hb = await h.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForTimeout(300);
  const grip = await page.evaluate(() => { const g = document.querySelector('.ssg-header-cell[data-ssg-col-key="staff"] [class*="grip"]'); return g ? g.getBoundingClientRect().toJSON() : null; });
  out.push('grip=' + JSON.stringify(grip));
  const tb = await page.locator('.ssg-header-cell[data-ssg-col-key="content"]').first().boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(grip.x + (tb.x + tb.width - 20 - grip.x) * (i / steps), grip.y + 5);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(200);
  await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t4-drag-${mode.includes('live') ? 'live' : 'ghost'}.png` });
  await page.mouse.up();
  await page.waitForTimeout(700);
  await layout('後');
  out.push('filters=' + JSON.stringify((await filters(page)).columnFilters) + ' counts=' + JSON.stringify(await counts(page)));
  await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t4-after-${mode.includes('live') ? 'live' : 'ghost'}.png` });
  // 動かした後の欄に打つ
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' 一郎');
  await page.waitForTimeout(500);
  out.push('移動後に打つ filters=' + JSON.stringify((await filters(page)).columnFilters) + ' counts=' + JSON.stringify(await counts(page)));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
