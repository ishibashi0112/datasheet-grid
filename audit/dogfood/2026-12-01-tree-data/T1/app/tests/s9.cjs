const L = require('./lib.cjs');
(async () => {
  for (const q of ['', '?revealFix=1']) {
    const { browser, page, logs } = await L.open({ query: q });
    const g = (fn, ...a) => page.evaluate(fn, ...a);
    await g(() => window.__app.grid().collapseAllTreeRows());
    await page.waitForTimeout(300);
    await page.getByTestId('dept-search').click();
    await page.keyboard.insertText('製造本部 › 大阪工場 › 推進課 › D');
    await page.waitForTimeout(400);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    const j = await g(() => { const gr = window.__app.grid(); return { log: window.__revealLog, ac: gr.getActiveCell(), view: gr.getViewRowIndex('mfg-d2-s5-t4'), focus: document.activeElement?.className.slice(0, 50) }; });
    console.log(q || '(そのまま)', JSON.stringify(j));
    await L.shot(page, `18-reveal${q ? '-fix' : ''}.png`);
    // 続けて打つ(アクティブセルに入るか)
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
    console.log('  打った後の activeElement', await g(() => document.activeElement?.tagName + ' ' + document.activeElement?.className.slice(0, 40) + ' value=' + (document.activeElement?.value ?? '')));
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
