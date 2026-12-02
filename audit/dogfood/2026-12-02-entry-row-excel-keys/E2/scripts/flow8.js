// Dark mode + English residue scan + tooltips.
const { open, reset, SHOTS, printLogs, state, cellR, addExpense } = require('./lib');
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
async function scan(page, label) {
  const found = await page.evaluate((src) => {
    const re = new RegExp(src);
    const out = [];
    const all = [...document.querySelectorAll('.ssg-root, .ssg-root *, body > div:not(#__next) *')];
    for (const el of all) {
      for (const attr of ['aria-label', 'title', 'aria-description', 'placeholder', 'aria-roledescription', 'aria-valuetext', 'data-tooltip']) {
        const v = el.getAttribute && el.getAttribute(attr);
        if (v && re.test(v)) out.push(`${el.tagName}.${(el.className || '').toString().slice(0, 40)} [${attr}]=${v}`);
      }
    }
    // text nodes outside data cells
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent;
      if (!t || !re.test(t)) continue;
      const el = n.parentElement;
      if (el.closest('[role=gridcell]') && !el.closest('.ssg-new-row-placeholder')) continue; // user data
      if (el.closest('script,style')) continue;
      out.push(`TEXT in ${el.tagName}.${(el.className || '').toString().slice(0, 50)}: ${t.slice(0, 80)}`);
    }
    // aria-describedby targets
    for (const el of document.querySelectorAll('[aria-describedby]')) {
      for (const id of el.getAttribute('aria-describedby').split(/\s+/)) {
        const d = document.getElementById(id);
        if (d && re.test(d.textContent)) out.push(`describedby ${id}: ${d.textContent.slice(0, 80)}`);
      }
    }
    return [...new Set(out)];
  }, CJK.source);
  console.log(`-- ${label}: ${found.length} Japanese strings`);
  for (const f of found) console.log('   ', f);
}
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({ colorScheme: 'dark', scale: 2 });
  const k = page.keyboard;
  await page.screenshot({ path: `${SHOTS}/f8-01-dark-initial.png` });
  await scan(page, 'initial');
  await addExpense(page, { date: '2026-11-30', cat: 't', desc: 'Taxi to 札幌フーズ', amount: 3300 });
  await (await cellR(page, 'exp-00999', 'amount')).dblclick();
  await k.press('Control+A'); await k.type('12345'); await k.press('Enter');
  // draft in new row
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Draft row'); await k.press('Tab');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/f8-02-dark-marks.png` });
  await scan(page, 'with added/unsaved/draft');
  const headers = await page.evaluate(() => [...document.querySelectorAll('[role=rowheader]')].slice(-4).map((h) => ({ label: h.getAttribute('aria-label'), desc: h.getAttribute('aria-description'), cls: h.className, describedby: h.getAttribute('aria-describedby'), text: h.textContent })));
  console.log('row headers', JSON.stringify(headers, null, 1));
  // tooltips: hover unsaved cell, added row header, invalid cell
  const hover = async (loc, name) => {
    const b = await loc.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(900);
    const tip = await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], .ssg-tooltip')].map((t) => t.textContent).join(' | '));
    console.log('tooltip', name, '=>', tip);
    await page.screenshot({ path: `${SHOTS}/f8-tip-${name}.png` });
  };
  await hover(page.locator('[role=row][data-row-key="exp-00999"] [data-ssg-col-key="amount"]').first(), 'unsaved-cell');
  await hover(page.locator('[role=row][data-row-key="exp-00999"] [role=rowheader]').first(), 'unsaved-rowheader');
  const addedKey = (await state(page)).changes.added[0].rowKey;
  await hover(page.locator(`[role=row][data-row-key="${addedKey}"] [role=rowheader]`).first(), 'added-rowheader');
  await hover(page.locator('[data-ssg-new-row] [role=rowheader]').first(), 'newrow-header');
  // column menu, filter popover, tool panel in English
  await (await cellR(page, 'exp-00999', 'description')).click();
  await k.press('Alt+ArrowDown');
  await page.waitForTimeout(400);
  await scan(page, 'column menu open');
  await page.locator('[role=menuitem]').filter({ hasText: 'Filter' }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/f8-03-dark-filter.png` });
  await scan(page, 'filter popover open');
  await k.press('Escape');
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
