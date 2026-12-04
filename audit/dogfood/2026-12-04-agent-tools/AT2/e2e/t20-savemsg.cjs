const { open, call, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'always'; });
  await sleep(800);
  await page.mouse.move(700, 30);
  await call(page, 'orders_set_cells', { edits: [{ rowKey: 3, column: 'memo', value: 'will fail' }] });
  await sleep(900);
  const info = await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && /Couldn.t save\. The value/.test(e.textContent || ''));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const grid = document.querySelector('.ssg-root').getBoundingClientRect();
    return { text: el.textContent, cls: el.className, rect: [r.left, r.right, r.width], gridRight: grid.right, scrollW: el.scrollWidth, clientW: el.clientWidth, inRoot: !!el.closest('.ssg-root') };
  });
  console.log(J(info));
  await page.screenshot({ path: __dirname + '/../shots/t20-savemsg.png', clip: { x: 560, y: 330, width: 480, height: 90 } });
  await browser.close();
})();
