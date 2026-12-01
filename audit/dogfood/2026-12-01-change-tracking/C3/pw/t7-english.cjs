const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, menuItems } = mk(out);
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
async function scan(page, label) {
  const found = await page.evaluate((src) => {
    const re = new RegExp(src);
    const res = [];
    const els = document.querySelectorAll('.ssg-root *, .ssg-root, .ssg-menu-panel *, .ssg-popover *, .ssg-filter-popover *, .ssg-tooltip, body > [class*="ssg"] *');
    const seen = new Set();
    for (const el of els) {
      // データのセルの中身は除く
      const inDataCell = el.closest('.ssg-body-cell') && !el.closest('.ssg-cell-editor');
      for (const a of ['aria-label', 'aria-description', 'title', 'placeholder', 'aria-roledescription', 'aria-valuetext']) {
        const v = el.getAttribute(a);
        if (v && re.test(v)) { const k = a + '=' + v; if (!seen.has(k)) { seen.add(k); res.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), attr: a, v }); } }
      }
      if (!inDataCell && !el.closest('.ssg-body-row') && el.childNodes) {
        for (const n of el.childNodes) {
          if (n.nodeType === 3 && re.test(n.textContent)) { const k = 'text=' + n.textContent; if (!seen.has(k)) { seen.add(k); res.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), text: n.textContent.slice(0, 80) }); } }
        }
      }
    }
    return res;
  }, CJK.source);
  log(`[scan ${label}]`, found.length ? found : 'no CJK in UI text');
}
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await scan(page, 'initial');
  await edit(page, 'E00001', 'nameEn', 'X');
  await edit(page, 'E00002', 'notes', 'memo');
  await (await cell(page, 'E00003', 'remote')).click();
  await page.keyboard.press('Space');
  // 空の値の変更(notes が '' → 'memo' の変更前は空)
  await (await cell(page, 'E00002', 'notes')).hover();
  await page.waitForTimeout(900);
  log('tooltip empty-before:', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  await scan(page, 'after edits (attributes may include data in "was …")');
  // 名前(日本語)の列の変更前
  await edit(page, 'E00004', 'name', 'Test');
  await (await cell(page, 'E00004', 'name')).hover();
  await page.waitForTimeout(900);
  log('tooltip name:', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  // 右クリック
  await (await cell(page, 'E00001', 'nameEn')).click({ button: 'right' });
  await page.waitForTimeout(300);
  await scan(page, 'context menu');
  log('context items:', await menuItems(page));
  await page.keyboard.press('Escape');
  // 列メニュー → Filter…(Department)
  const header = page.locator('[role="columnheader"]:has-text("Department")').first();
  await header.hover();
  await header.locator('button').last().click();
  await page.waitForTimeout(300);
  await scan(page, 'column menu');
  log('colmenu:', await page.evaluate(() => [...document.querySelectorAll('.ssg-menu-panel [role^="menuitem"]')].map((i) => i.textContent.trim())));
  const f = page.locator('.ssg-menu-panel [role^="menuitem"]').filter({ hasText: /Filter/ }).first();
  await f.click();
  await page.waitForTimeout(800);
  await scan(page, 'filter popover');
  await page.screenshot({ path: '../shots/30-filter-popover.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // ツールパネル
  await header.hover();
  await header.locator('button').last().click();
  await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel [role^="menuitem"]').filter({ hasText: /Choose columns/ }).first().click();
  await page.waitForTimeout(1000);
  await scan(page, 'tool panel');
  await page.screenshot({ path: '../shots/31-toolpanel.png' });
  await page.keyboard.press('Escape');
  // 読み上げ用のライブリージョン
  log('live regions:', await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => ({ live: e.getAttribute('aria-live'), text: e.textContent.slice(0, 200) }))));
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t7.txt', out.join('\n'));
  await browser.close();
})();
