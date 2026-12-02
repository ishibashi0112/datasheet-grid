const { openMin } = require('./minlib.cjs');
(async () => {
  for (const q of ['', '&pin=1', '&font=mantine', '&font=mantine&pin=1', '&font=mantine&ed=native', '&font=mantine&ed=text']) {
    for (const v of ['110', 'cand']) {
      if (v === '110' && !q.includes('ed=')) { /* 1.10 has no calendar picker: treated as native */ }
      const { browser, page } = await openMin(v, 'autosize2', { query: q });
      const h = page.locator('[role="columnheader"][data-ssg-col-key="day"]').first();
      await h.hover(); await h.locator('button').last().click(); await page.waitForTimeout(200);
      await page.locator('[role="menuitem"]', { hasText: 'この列の幅を自動調整' }).click(); await page.waitForTimeout(600);
      const w = await h.evaluate((e) => e.getBoundingClientRect().width);
      await page.evaluate(() => window.__min.grid().scrollToBottom()); await page.waitForTimeout(400);
      const tr = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-col-key="day"].ssg-body-cell')].filter((c) => { const s = c.querySelector('.ssg-cell-value') || c; return s.scrollWidth > s.clientWidth + 0.5; }).length);
      console.log(`${v} q=${q || '(none)'} width=${w} truncatedAtBottom=${tr}`);
      await browser.close();
    }
  }
})();
