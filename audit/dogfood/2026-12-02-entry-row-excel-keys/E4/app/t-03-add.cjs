const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const st = async (label) => {
    const s = await page.evaluate(() => {
      const nr = [...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row')).join(',');
      const hdr = document.querySelector('.ssg-row-header-cell--new');
      const ed = document.querySelector('[role=group][aria-label$="を編集"]');
      const sel = window.__e4.grid().getSelection();
      return { nr, hdr: hdr ? hdr.getAttribute('aria-label') + '|' + hdr.textContent : null, ed: ed ? ed.getAttribute('aria-label') : null, sel: JSON.stringify(sel) };
    });
    console.log(label.padEnd(26), 'act=', JSON.stringify(await active(page)), 'rows=', await rowsLen(page), s.nr, s.hdr, 'ed=', s.ed, 'focus=', await focusInfo(page), 'sel=', s.sel);
  };
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown');
  await k.press('Control+End');
  await k.press('ArrowDown');
  await k.press('Home');
  await st('on new row');
  // 1 行目: 日付を打つ
  await k.type('2026-12-18');
  await st('typed date');
  await page.screenshot({ path: SHOTS + '03a-typing-date.png' });
  await k.press('Tab');
  await st('Tab after date');
  await page.screenshot({ path: SHOTS + '03b-draft.png' });
  // 社員: F2 で開いて ↓ で選ぶ
  await k.press('F2');
  await page.waitForTimeout(100);
  await st('F2 on employee');
  await k.press('ArrowDown');
  await k.press('ArrowDown');
  await k.press('Enter');
  await st('Enter on employee');
  await k.press('Tab'); // ? Enter の後は下へ? 
  await st('Tab');
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
