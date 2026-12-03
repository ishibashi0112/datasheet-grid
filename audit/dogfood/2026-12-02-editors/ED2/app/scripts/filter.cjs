const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const count = () => page.evaluate(() => window.__grid.getState ? document.querySelector('.ssg-bottom-bar, [class*="bottom"]')?.innerText : '');
  const shown = () => page.locator('.ssg-top-bar, .ssg-root').first().innerText().then((t) => (t.match(/Rows \d+ of \d+/) || [''])[0]);
  // global filter on datetime display text
  const gf = page.getByPlaceholder('Filter all columns');
  for (const q of []) {
    await gf.fill(q);
    await page.waitForTimeout(600);
    log('global', JSON.stringify(q), await shown());
  }
  await gf.fill('');
  await page.waitForTimeout(500);
  // column filter via applyState: tags set
  const st = await page.evaluate(() => JSON.stringify(window.__grid.getState().filters ?? window.__grid.getState()));
  // open tags filter popover via menu and uncheck all then check Urgent
  await page.locator('.ssg-header-cell[data-ssg-col-key="tags"]').hover();
  await page.locator('.ssg-header-cell[data-ssg-col-key="tags"] button').first().click();
  await page.getByRole('menuitem', { name: /Filter/ }).click();
  await page.waitForTimeout(600);
  await page.getByText('(Select all)').click();
  await page.locator('[role="dialog"] label, [role="dialog"] [role="checkbox"], [role="dialog"] .ssg-filter-option').filter({ hasText: 'Urgent' }).first().click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/filter-urgent.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  log('tags filter Urgent ->', await shown());
  const rowsShown = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 5).map((r) => r.getAttribute('data-row-key')));
  const tagsOf = await Promise.all(rowsShown.map(async (k) => (await row(page, Number(k))).tags));
  log('first rows tags', JSON.stringify(tagsOf));
  log('state filters', JSON.stringify(await page.evaluate(() => window.__grid.getState().filters)));
  // sort by time and approvedAt
  await page.evaluate(() => window.__grid.applyState({ filters: {}, sort: [{ columnKey: 'time', direction: 'asc' }] }));
  await page.waitForTimeout(500);
  const ks = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((r) => r.getAttribute('data-row-key')));
  log('sort time asc first', JSON.stringify(await Promise.all(ks.map(async (k) => (await row(page, Number(k))).time))));
  log('state', JSON.stringify(await page.evaluate(() => window.__grid.getState().sort)));
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'approvedAt', direction: 'desc' }] }));
  await page.waitForTimeout(500);
  const ks2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 8).map((r) => r.getAttribute('data-row-key')));
  log('sort approvedAt desc first', JSON.stringify(await Promise.all(ks2.map(async (k) => (await row(page, Number(k))).approvedAt))));
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'tags', direction: 'asc' }] }));
  await page.waitForTimeout(500);
  const ks3 = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((r) => r.getAttribute('data-row-key')));
  log('sort tags asc first', JSON.stringify(await Promise.all(ks3.map(async (k) => (await row(page, Number(k))).tags))));
  // approvedAt column filter: auto -> dateSet?
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.evaluate(() => window.__grid.revealRow(1, { columnKey: 'approvedAt' }));
  await page.waitForTimeout(300);
  await page.locator('.ssg-header-cell[data-ssg-col-key="approvedAt"]').hover();
  await page.locator('.ssg-header-cell[data-ssg-col-key="approvedAt"] button').first().click();
  await page.getByRole('menuitem', { name: /Filter/ }).click();
  await page.waitForTimeout(600);
  log('approvedAt filter popover', (await page.locator('[role="dialog"]').last().innerText()).slice(0, 300).replace(/\n/g, ' | '));
  await page.screenshot({ path: 'shots/filter-approvedAt.png' });
  await page.keyboard.press('Escape');

  console.log(logs.join('\n'));
  await browser.close();
})();
