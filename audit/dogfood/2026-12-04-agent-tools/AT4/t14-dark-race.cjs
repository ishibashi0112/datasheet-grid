const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log('##', step, JSON.stringify(data).slice(0, 900)); }
(async () => {
  const { browser, page, logs } = await open({ colorScheme: 'dark' });
  const doneCount = () => page.evaluate(() => window.__scriptDone ?? 0);
  const waitDone = (b) => page.waitForFunction((b) => (window.__scriptDone ?? 0) > b, b, { timeout: 60000 });
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  // 列フィルターを開く(地域)
  const hdr = page.locator('[data-slot="dialog-content"] [role="columnheader"][data-ssg-col-key="region"]');
  await hdr.hover();
  const btn = hdr.locator('button').first();
  await btn.click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: __dirname + '/shots/14-dark-filter.png' });
  rec('dark-colors', await page.evaluate(() => {
    const root = document.querySelector('.ssg-root'); const dlg = document.querySelector('[data-slot="dialog-content"]');
    const pop = document.querySelector('.ssg-filter-popover, [role="menu"]');
    return { root: getComputedStyle(root).backgroundColor, rootColor: getComputedStyle(root).color, dialog: getComputedStyle(dlg).backgroundColor, pop: pop ? getComputedStyle(pop).backgroundColor : null, popClass: pop?.className };
  }));
  await page.keyboard.press('Escape');
  // 閉じる直後の get_view を 3 回
  for (let i = 0; i < 3; i++) {
    if (i > 0) { await page.getByRole('button', { name: '顧客の一覧を開く' }).click(); await page.waitForSelector('[data-slot="dialog-content"][data-open] .ssg-root [data-pane="center"].ssg-body-row'); }
    const b = await doneCount();
    await page.locator('[data-script="close"]').click();
    await waitDone(b);
    const last = await page.evaluate(() => (window.__toolLog || []).slice(-1)[0]);
    rec('close-race-' + i, { name: last.name, ok: last.output.ok, err: last.output.error });
    await page.waitForTimeout(400);
  }
  save('t14-dark-race.json', out);
  await browser.close();
})();
