const { open, BASE } = require('./lib.cjs');
(async () => {
  for (const v of ['nocg', 'noreorder']) {
    const { browser, page, logs } = await open();
    await page.goto(BASE + '/employees/variants?v=' + v);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const g = window.__grid;
      const s0 = g.getState().closedColumnGroups;
      g.setColumnGroupOpen('attCur', false);
      return { s0, s1: g.getState().closedColumnGroups, groups: document.querySelectorAll('.ssg-col-group-cell').length };
    });
    await page.waitForTimeout(300);
    r.after = await page.evaluate(() => ({ s: window.__grid.getState().closedColumnGroups, hdr: [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(',') }));
    // 掴み手
    const cell = page.locator('.ssg-col-group-cell[data-ssg-col-group="basic"]');
    if (await cell.count()) {
      const b = await cell.boundingBox();
      await page.mouse.move(b.x + 40, b.y + b.height / 2);
      await page.waitForTimeout(300);
      r.groupGrip = await page.locator('.ssg-col-group-cell[data-ssg-col-group="basic"] .ssg-col-group-grip').count();
    }
    const h = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
    await page.waitForTimeout(300);
    r.colGrip = await page.locator('.ssg-header-row [data-ssg-col-key="name"] .ssg-header-grip').count();
    // ツールパネルの列のつまみで、同じグループの中で並べ替え(部署 を 氏名 の上へ)
    const mb = await page.locator('.ssg-header-row [data-ssg-col-key="name"] .ssg-icon-btn').boundingBox();
    await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
    await page.waitForTimeout(300);
    await page.getByRole('menuitem', { name: '列の表示' }).click();
    await page.waitForTimeout(800);
    const handles = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] [data-ssg-tooltip]')].map((e) => e.getAttribute('data-ssg-tooltip')).filter((t) => /ドラッグ|移動/.test(t)).slice(0, 3));
    r.panelHandles = handles;
    const dept = page.locator('[role=dialog]').getByText('部署', { exact: true }).first();
    const name = page.locator('[role=dialog]').getByText('氏名', { exact: true }).first();
    const db = await dept.boundingBox(), nb = await name.boundingBox();
    // つまみはラベルの左にある
    const row = await dept.evaluate((e) => { let p = e; while (p && !p.querySelector('[draggable], .ssg-chooser-grip, [class*=grip]')) p = p.parentElement; const g = p && p.querySelector('[draggable], .ssg-chooser-grip, [class*=grip]'); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, cls: g.className }; });
    r.gripInfo = row;
    if (row) {
      await page.mouse.move(row.x, row.y);
      await page.mouse.down();
      for (let i = 1; i <= 6; i++) await page.mouse.move(row.x, row.y + ((nb.y - 4 - row.y) * i) / 6);
      await page.mouse.up();
      await page.waitForTimeout(500);
      r.afterPanelDrag = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).slice(0, 5).join(','));
    }
    console.log(v, JSON.stringify(r));
    console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
    await browser.close();
  }
})();
