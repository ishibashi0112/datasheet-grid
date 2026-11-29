const { open, shot, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const ad = () => page.evaluate(() => {
    const s = document.querySelector('.ssg-shell');
    const id = s?.getAttribute('aria-activedescendant');
    const el = id ? document.getElementById(id) : null;
    return `ad=${id} -> ${el ? `${el.getAttribute('role')} col=${el.getAttribute('aria-colindex')} row=${el.closest('[role=row]')?.getAttribute('aria-rowindex')} "${(el.textContent||'').trim().slice(0,20)}"` : 'none'}`;
  });
  // 動きの select から Tab でグリッドへ
  await page.focus('.ssg-bar-input');
  await page.keyboard.press('Tab');
  console.log('after Tab from select:', await activeInfo(page), await ad());
  await page.keyboard.press('ArrowDown');
  console.log('after ArrowDown:', await ad());
  await page.keyboard.press('ArrowUp');
  console.log('after ArrowUp:', await ad());
  await page.keyboard.press('ArrowUp');
  console.log('after ArrowUp x2:', await ad());
  await page.keyboard.press('ArrowRight');
  console.log('after ArrowRight:', await ad());
  await page.keyboard.press('ArrowDown');
  console.log('after ArrowDown:', await ad());
  await page.keyboard.press('Home');
  console.log('Home:', await ad());
  await page.keyboard.press('End');
  console.log('End:', await ad());
  await shot(page, '03-end');
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab:', await activeInfo(page), await ad());
  await page.keyboard.press('Tab');
  console.log('Tab at last col:', await activeInfo(page), await ad());
  await page.keyboard.press('Tab');
  console.log('Tab again:', await activeInfo(page), await ad());
  // Shift+Tab から戻る
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab back:', await activeInfo(page), await ad());
  // Alt+ArrowDown 列メニュー
  await page.keyboard.press('Home');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  console.log('right x10:', await ad());
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  const menu = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((m) => m.textContent.trim()));
  console.log('menu items:', menu);
  await shot(page, '03-colmenu');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc:', await activeInfo(page), await ad());
  // 開閉ボタンの tabindex
  const btns = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell button')].map((b) => `${b.getAttribute('aria-label')} tabindex=${b.getAttribute('tabindex')} exp=${b.getAttribute('aria-expanded')} title=${b.getAttribute('title')}`));
  console.log(btns.join('\n'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
