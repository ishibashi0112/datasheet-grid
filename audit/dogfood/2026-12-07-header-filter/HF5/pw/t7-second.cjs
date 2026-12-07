// 2 つの条件: ref の applyState・要約・フィルター画面・× ・保存した表示
const { open, counts, filters, filterInput } = require('./lib.cjs');
const { createHandovers } = require('./data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const cell = (k) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); return { html: c.innerText.replace(/\n/g, '⏎'), summary: c.querySelector('.ssg-header-filter-summary')?.getAttribute('aria-label'), clear: !!c.querySelector('.ssg-header-filter-clear'), active: c.hasAttribute('data-ssg-filter-active') }; }, k);
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(400);
  const exp = all.filter((r) => r.count !== null && (r.count < 3 || r.count >= 20)).length;
  out.push(`ボタン後: shown=${(await counts(page)).shown} exp=${exp} cell=${JSON.stringify(await cell('count'))}`);
  const chips = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip, [class*="filter-chip"]')].map((c) => c.textContent.trim()));
  out.push('chips=' + JSON.stringify(chips));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t7-summary.png' });
  // 要約を押す → フィルター画面
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-summary').click();
  await page.waitForTimeout(700);
  const pop = await page.evaluate(() => { const p = document.querySelector('.ssg-filter-popover'); return p ? p.innerText.replace(/\n/g, ' ⏎ ').slice(0, 400) : null; });
  out.push('要約を押す popover=' + pop);
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t7-popover.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  out.push('Esc focus=' + await page.evaluate(() => `${document.activeElement?.className} ${document.activeElement?.getAttribute('aria-label')}`));
  // ↑ で入って要約にフォーカス → Enter で開く?
  // × で外す
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(400);
  out.push(`× 後: shown=${(await counts(page)).shown} f=${JSON.stringify((await filters(page)).columnFilters.count ?? null)} cell=${JSON.stringify(await cell('count'))} focus=${await page.evaluate(() => `${document.activeElement?.className} ${document.activeElement?.getAttribute('aria-label')}`)}`);
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
