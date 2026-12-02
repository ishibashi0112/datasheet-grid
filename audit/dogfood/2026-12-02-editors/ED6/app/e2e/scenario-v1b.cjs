// 上げる前と後で比べる手順の続き(1 つ選ぶ select・number・列フィルター・右クリック・キー)
const { chromium } = require('playwright');
const path = require('path');
const { ROOT, BASE, bodyCell, snapshot, takeLog, changes, setupPage, writeJson } = require('./lib.cjs');

const TAG = process.env.TAG || 'run';
const SHOT_DIR = path.join(ROOT, 'shots');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const consoleLog = [];
  setupPage(page, consoleLog);
  const out = { tag: TAG, steps: [] };
  const step = async (name, fn) => {
    const rec = { name };
    try {
      rec.result = await fn();
    } catch (e) {
      rec.error = String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e);
    }
    rec.log = await takeLog(page).catch(() => null);
    rec.console = consoleLog.splice(0);
    out.steps.push(rec);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOT_DIR, `${TAG}-${name}.png`) });
  const key = (k) => page.keyboard.press(k);
  const type = (t) => page.keyboard.type(t, { delay: 20 });
  const settle = (ms = 250) => page.waitForTimeout(ms);
  const popupTexts = () => page.locator('[role="listbox"] [role="option"]').allInnerTexts();

  await page.goto(`${BASE}/#orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);

  await step('select:enter-arrow', async () => {
    await bodyCell(page, 1, 'site').click();
    await key('Enter');
    await settle(300);
    const opts = await popupTexts();
    const aria = await page.locator('[role="combobox"], [role="listbox"]').evaluateAll((els) => els.map((e) => ({ role: e.getAttribute('role'), label: e.getAttribute('aria-label'), expanded: e.getAttribute('aria-expanded') })));
    await shot('select-open');
    await key('ArrowDown');
    await key('ArrowDown');
    await key('Enter');
    await settle();
    return { opts, aria, text: await bodyCell(page, 1, 'site').innerText() };
  });
  await step('select:typeahead', async () => {
    await bodyCell(page, 2, 'category').click();
    await type('k');
    await settle(300);
    const open = await page.locator('[role="listbox"]').count();
    await key('Escape');
    await bodyCell(page, 2, 'category').click();
    await key('F2');
    await settle(200);
    await key('ArrowUp');
    await key('Enter');
    await settle();
    return { open, text: await bodyCell(page, 2, 'category').innerText() };
  });
  await step('number:type', async () => {
    await bodyCell(page, 3, 'hours').click();
    await type('12');
    await key('Enter');
    await settle();
    await bodyCell(page, 4, 'cost').click();
    await type('-5');
    await key('Enter');
    await settle();
    await bodyCell(page, 5, 'cost').click();
    await type('１，２３４');
    await key('Enter');
    await settle();
    return { hours3: await bodyCell(page, 3, 'hours').innerText(), cost4: [await bodyCell(page, 4, 'cost').innerText(), await bodyCell(page, 4, 'cost').getAttribute('class')], cost5: await bodyCell(page, 5, 'cost').innerText() };
  });
  await step('number:paste', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('1,234\n¥500\n abc '));
    await bodyCell(page, 6, 'cost').click();
    await key('Control+v');
    await settle(300);
    return { rows: (await snapshot(page)).rows.filter((r) => ['6', '7', '8'].includes(r.id)).map((r) => [r.cells.cost?.text, r.cells.cost?.cls]), changes: (await changes(page))?.rows.map((r) => [r.rowKey, r.columnKeys, r.row.cost]) };
  });
  await step('filter:set-site', async () => {
    await bodyCell(page, 1, 'site').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitem"]').filter({ hasText: 'フィルター' }).first().click();
    await settle(800);
    await shot('filter-site');
    const texts = await page.locator('.ssg-filter-popover, [class*="filter-popover"]').first().innerText().catch(() => null);
    await key('Escape');
    await settle(300);
    return { texts };
  });
  await step('filter:dateset-workdate', async () => {
    await bodyCell(page, 1, 'workDate').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitem"]').filter({ hasText: 'フィルター' }).first().click();
    await settle(800);
    await shot('filter-workdate');
    const texts = await page.locator('.ssg-filter-popover, [class*="filter-popover"]').first().innerText().catch(() => null);
    await key('Escape');
    await settle(300);
    return { texts };
  });
  await step('filter:text-start', async () => {
    await bodyCell(page, 1, 'startTime').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitem"]').filter({ hasText: 'フィルター' }).first().click();
    await settle(800);
    await shot('filter-start');
    const texts = await page.locator('.ssg-filter-popover, [class*="filter-popover"]').first().innerText().catch(() => null);
    await key('Escape');
    await settle(300);
    return { texts };
  });
  await step('contextmenu', async () => {
    await bodyCell(page, 3, 'hours').click({ button: 'right' });
    await settle(400);
    const items = await page.locator('[role="menuitem"]').allInnerTexts();
    await shot('contextmenu');
    await key('Escape');
    return { items };
  });
  await step('keys:ctrl-end-home', async () => {
    await bodyCell(page, 1, 'title').click();
    await key('Control+End');
    await settle(400);
    const a = await page.locator('.ssg-bar, [class*="bottom-bar"]').allInnerTexts();
    await key('Control+Home');
    await settle(400);
    const b = await page.locator('.ssg-bar, [class*="bottom-bar"]').allInnerTexts();
    return { a, b };
  });
  await step('tooltip-unsaved', async () => {
    await bodyCell(page, 3, 'hours').hover();
    await settle(800);
    const tip = await page.locator('[role="tooltip"]').allInnerTexts();
    await shot('tooltip-unsaved');
    return { tip };
  });

  out.console = consoleLog;
  writeJson(`scenario-v1b-${TAG}.json`, out);
  console.log('steps', out.steps.length, 'errors', out.steps.filter((s) => s.error).map((s) => `${s.name}: ${s.error}`));
  await browser.close();
})();
