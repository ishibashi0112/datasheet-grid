// 16. applyRows の直後(同じ処理の中)に revealRow を呼ぶと見せられる?
const { launch } = require('./lib.cjs');
(async () => {
  for (const how of ['raf', 'raf', 'raf', 'raf', 'raf', 'sync']) {
    const { browser, page, logs } = await launch({ query: '?initial=off' }); // depth 2(係長は閉じている)
    if (how === 'button') {
      // アプリのボタン(React のイベントの中で applyRows → rAF で revealRow)
      const k = await page.evaluate(() => window.__rows.find((x) => x.title === '係長').id);
      await page.evaluate((k) => window.__grid.revealRow(k), k);
      await page.waitForTimeout(300);
      const b = await page.locator(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="title"]`).boundingBox();
      await page.mouse.click(b.x + 20, b.y + b.height / 2);
      await page.getByRole('button', { name: '部下を追加' }).click();
      await page.waitForTimeout(500);
      const added = await page.evaluate(() => window.__rows[window.__rows.length - 1].id);
      console.log('button', await page.evaluate((a) => window.__grid.getViewRowIndex(a), added));
      await browser.close();
      continue;
    }
    const r = await page.evaluate(async (how) => {
      const g = window.__grid;
      const rows = window.__rows;
      const L = rows.find((x) => x.title === '係長');
      const added = { ...L, id: 'NEW1', employeeNo: '999999', name: '新人 一郎', title: '一般', managerId: L.id };
      const before = window.__openLog.length;
      g.applyRows([...rows, added]);
      if (how === 'raf') await new Promise((res) => requestAnimationFrame(() => res()));
      if (how === 'raf2') await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));
      if (how === 'timeout50') await new Promise((res) => setTimeout(res, 50));
      g.revealRow('NEW1');
      await new Promise((res) => setTimeout(res, 500));
      return { view: g.getViewRowIndex('NEW1'), opened: window.__openLog.slice(before), visible: !!document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="NEW1"]') };
    }, how);
    console.log(how, JSON.stringify(r), logs.join(' '));
    await browser.close();
  }
})();
