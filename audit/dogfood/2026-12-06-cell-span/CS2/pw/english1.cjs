const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/', { clipboard: true });
  const scan = async (label) => {
    const found = await page.evaluate(() => {
      const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
      const out = new Set();
      const dataText = new Set();
      for (const el of document.querySelectorAll('*')) {
        for (const a of el.attributes) {
          if (['class', 'style', 'data-row-key'].includes(a.name)) continue;
          if (CJK.test(a.value)) out.add(`${el.tagName.toLowerCase()}[${a.name}]="${a.value.slice(0, 80)}"`);
        }
      }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const t = n.textContent.trim();
        if (!t || !CJK.test(t)) continue;
        const p = n.parentElement;
        if (p.closest('.ssg-body-cell, [role="gridcell"], pre, .ssg-cell-value')) continue;
        out.add(`text(${p.className?.toString().slice(0, 40)}): ${t.slice(0, 80)}`);
      }
      return [...out];
    });
    console.log(label, found.length ? '\n  ' + found.join('\n  ') : 'none');
  };
  await scan('initial');
  // 結合を選んで(アクティブセルの読み上げの説明を見る)
  await page.mouse.click(100, 300);
  await page.waitForTimeout(300);
  const a11y = await page.evaluate(() => {
    const root = document.querySelector('[role="grid"], [role="treegrid"]');
    const act = document.activeElement;
    const desc = act?.getAttribute('aria-activedescendant');
    const live = [...document.querySelectorAll('[aria-live]')].map((e) => `${e.getAttribute('aria-live')}: ${e.textContent.slice(0, 120)}`);
    return { role: root?.getAttribute('role'), label: root?.getAttribute('aria-label'), active: act?.tagName + ' ' + (act?.getAttribute('aria-label') || '') , desc, live };
  });
  console.log('a11y', JSON.stringify(a11y, null, 1));
  await scan('after select merge');
  await page.mouse.click(800, 396);
  await page.keyboard.press('Shift+ArrowDown');
  await page.waitForTimeout(300);
  await scan('after shift');
  // 列メニュー
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
  await scan('column menu');
  await page.keyboard.press('Escape');
  // コピーしたときの知らせ / 貼り付け
  await page.mouse.click(100, 300);
  await page.evaluate(() => navigator.clipboard.writeText('X\nY'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  await scan('after paste skip');
  await page.keyboard.press('Control+z');
  // ツールパネル(Choose columns)
  await page.mouse.click(210, 180); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
  await page.locator('[role="menuitem"]').filter({ hasText: 'Choose columns' }).click(); await page.waitForTimeout(800);
  await scan('tool panel');
  await page.screenshot({ path: 'shots/30-toolpanel.png' });
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
