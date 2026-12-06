const { open, pt, state, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const seq = async (label, rk, ck, keys) => {
    await page.evaluate((rk) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(rk), { align: 'center' }), rk); await page.waitForTimeout(250);
    const p = await pt(page, rk, ck); await page.mouse.click(p.x, p.y); await page.waitForTimeout(100);
    const res = [];
    for (const k of keys) {
      await page.keyboard.press(k); await page.waitForTimeout(120);
      const s = await state(page);
      const st = await page.evaluate(() => document.querySelector('.ssg-body-scroll, [class*="scroll"]') ? [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible')?.scrollTop : null);
      res.push(`${k}→ active=${JSON.stringify(s.active)} key=${s.activeKey} sel=${JSON.stringify(s.sel.range)} scrollTop=${st}`);
    }
    console.log(label, '\n  ' + res.join('\n  '));
  };
  await seq('氏名20: Home End (scroll)', 20, 'name', ['Home', 'End']);
  await seq('氏名60: Home ↓ →', 60, 'name', ['Home', 'ArrowDown', 'ArrowUp', 'ArrowRight']);
  await seq('氏名50: Ctrl+← (部署へ) →', 50, 'name', ['Control+ArrowLeft', 'ArrowRight', 'ArrowRight']);
  await seq('在籍: Tab/Shift+Tab 内線2 ', 2, 'ext', ['Shift+Tab', 'Shift+Tab', 'Tab', 'Tab']);
  await seq('在籍3→ Enter で下', 2, 'ext', ['ArrowLeft', 'Enter', 'Escape']);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
