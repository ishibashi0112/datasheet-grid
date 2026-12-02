const { open, cell, row } = require('./lib.cjs');
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const scan = async (label, sel) => {
    const info = await page.evaluate((sel) => {
      const els = [...document.querySelectorAll(sel)];
      const out = [];
      for (const root of els) {
        const walker = [root, ...root.querySelectorAll('*')];
        for (const el of walker) {
          for (const a of ['aria-label', 'title', 'placeholder', 'aria-description', 'aria-roledescription', 'aria-valuetext']) {
            const v = el.getAttribute(a);
            if (v) out.push(`${a}=${v}`);
          }
        }
        out.push('TEXT=' + root.innerText.replace(/\n/g, ' | '));
      }
      return out;
    }, sel);
    const bad = info.filter((s) => CJK.test(s));
    log(`== ${label}: ${info.length} strings; with CJK: ${bad.length}`);
    for (const s of info.slice(0, 40)) log('   ', s.slice(0, 300));
    for (const s of bad) log('  !!', s.slice(0, 300));
  };
  // time list
  await (await cell(page, 1, 'time')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/timelist.png', clip: { x: 100, y: 120, width: 400, height: 400 } });
  log('time input attrs', JSON.stringify(await page.evaluate(() => { const a = document.activeElement; return { role: a.getAttribute('role'), exp: a.getAttribute('aria-expanded'), ad: a.getAttribute('aria-activedescendant'), controls: a.getAttribute('aria-controls'), label: a.getAttribute('aria-label'), labelledby: a.getAttribute('aria-labelledby') }; })));
  await scan('time list', '.ssg-select-editor-popover');
  await page.keyboard.type('25');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await scan('time list invalid', '.ssg-select-editor-popover');
  await page.screenshot({ path: 'shots/timelist-invalid.png', clip: { x: 100, y: 120, width: 400, height: 400 } });
  await page.keyboard.press('Escape');
  // calendar
  await (await cell(page, 1, 'date')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await scan('calendar', '.ssg-date-editor-popover');
  await page.keyboard.press('Escape');
  await (await cell(page, 1, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await scan('datetime calendar', '.ssg-date-editor-popover');
  log('time input accessible name', await page.locator('.ssg-date-editor-popover input').evaluate((e) => (e.labels && [...e.labels].map((l) => l.textContent).join()) || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')));
  await page.keyboard.type('zz');
  await page.keyboard.press('Enter');
  await scan('datetime invalid', '.ssg-date-editor-popover');
  await page.keyboard.press('Escape');
  // multi
  await (await cell(page, 1, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await scan('multi editor cell', '.ssg-cell-editor-input--multi');
  await scan('multi list', '.ssg-select-editor-popover');
  await page.keyboard.press('Escape');
  await (await cell(page, 1, 'attendees')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await scan('multi search editor', '.ssg-cell-editor-input--multi');
  await page.keyboard.press('Escape');
  // column filter of tags: open column menu
  await page.locator('.ssg-header-cell[data-ssg-col-key="tags"]').hover();
  const menuBtn = page.locator('.ssg-header-cell[data-ssg-col-key="tags"] button').first();
  log('header buttons', await page.locator('.ssg-header-cell[data-ssg-col-key="tags"] button').count());
  await menuBtn.click();
  await page.waitForTimeout(300);
  await scan('column menu', '[role="menu"]');
  await page.getByRole('menuitem', { name: /Filter/ }).click();
  await page.waitForTimeout(600);
  await scan('filter popover', '.ssg-filter-popover, [role="dialog"]');
  await page.screenshot({ path: 'shots/filter-tags.png' });
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
