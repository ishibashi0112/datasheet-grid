const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto('http://127.0.0.1:5636/?initial=off');
  await page.waitForSelector('.ssg-tree-cell');
  const info = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ssg-tree-cell')].slice(0, 3).map((c) => c.outerHTML);
    const row = document.querySelector('.ssg-body-row[data-pane="center"]');
    return { cells, centerRowAttrs: row && [...row.attributes].map((a) => `${a.name}=${a.value}`).join(' '), panes: [...new Set([...document.querySelectorAll('.ssg-body-row')].map((r) => r.getAttribute('data-pane')))] };
  });
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
