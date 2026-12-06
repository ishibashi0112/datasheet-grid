const { open, pt, state } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const seq = async (label, rk, ck, keys) => {
    await page.evaluate((rk) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(rk), { align: 'center' }), rk); await page.waitForTimeout(250);
    const p = await pt(page, rk, ck); await page.mouse.click(p.x, p.y); await page.waitForTimeout(100);
    const res = [];
    for (const k of keys) {
      await page.keyboard.press(k); await page.waitForTimeout(120);
      const s = await state(page);
      res.push(`${k}→ active=${JSON.stringify(s.active)} key=${s.activeKey} sel=${JSON.stringify(s.sel && s.sel.range)}`);
    }
    console.log(label, '\n  ' + res.join('\n  '));
  };
  await seq('氏名20: Home →', 20, 'name', ['Home', 'ArrowRight', 'ArrowRight']);
  await seq('氏名20: Home End', 20, 'name', ['Home', 'End']);
  await seq('氏名20: ←←← End', 20, 'name', ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'End']);
  await seq('氏名20: ←← End (チーム結合から)', 20, 'name', ['ArrowLeft', 'ArrowLeft', 'End']);
  await seq('メモ20: Home(部署) End', 20, 'memo', ['Home', 'End']);
  await seq('メモ6: ←← (在籍) End', 6, 'memo', ['ArrowLeft', 'ArrowLeft', 'End', 'Home', 'End']);
  await seq('氏名20: Ctrl+← End', 20, 'name', ['Control+ArrowLeft', 'End']);
  await seq('氏名20: Ctrl+← Ctrl+→', 20, 'name', ['Control+ArrowLeft', 'Control+ArrowRight']);
  await seq('氏名20: Shift+Home', 20, 'name', ['Shift+Home']);
  await seq('部署 1 (click) End', 20, 'dept', ['End']);
  await seq('在籍3→ Enter', 2, 'ext', ['ArrowLeft', 'Enter', 'Enter', 'Shift+Enter']);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
