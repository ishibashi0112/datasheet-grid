const L = require('./lib');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const tasks = await L.serverTasks();
  const idx = L.indexTree(tasks);
  await L.openWbs(page);
  const b = await page.evaluate(() => {
    const btn = document.querySelector('[role=columnheader][data-ssg-col-key=name] .ssg-icon-btn');
    const r = btn.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, html: btn.outerHTML };
  });
  console.log(b.html);
  await page.mouse.move(b.x - 30, b.y);
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(400);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].map((m) => m.textContent.trim()));
  console.log('menu for name:', items, 'aria-label:', await page.evaluate(() => document.querySelector('[role=menu]')?.getAttribute('aria-label')));
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /asc/i.test(m.textContent)).setAttribute('data-pick', '1'));
  await page.click('[data-pick="1"]');
  await page.waitForTimeout(500);
  console.log('sort state', JSON.stringify((await L.gridState(page)).sort));
  const dom = await L.readDom(page);
  console.log(dom.slice(0, 12).map((d) => `${d.index} L${d.level} ${d.key} ${d.cells.name}`).join('\n'));
  // compute sibling order check: for each consecutive siblings in DOM check order
  await browser.close();
})();
