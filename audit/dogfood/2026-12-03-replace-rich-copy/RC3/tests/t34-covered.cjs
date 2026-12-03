// 今の当たりが検索バーの下に隠れないか
const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000');
  await page.locator('[data-row-key="5"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('新規'); await page.waitForTimeout(500);
  const check = async (label) => {
    const r = await page.evaluate(() => {
      const cur = document.querySelector('.ssg-find-mark--current');
      const bar = document.querySelector('.ssg-find-bar').getBoundingClientRect();
      if (!cur) return { cur: null };
      const c = cur.getBoundingClientRect();
      const overlap = !(c.right < bar.left || c.left > bar.right || c.bottom < bar.top || c.top > bar.bottom);
      return { cell: cur.closest('[data-row-key]')?.getAttribute('data-row-key') + '.' + cur.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key'), rect: [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)], bar: [Math.round(bar.left), Math.round(bar.top), Math.round(bar.right), Math.round(bar.bottom)], hiddenUnderBar: overlap };
    });
    console.log(label, JSON.stringify(r));
  };
  await check('first hit');
  await L.shot(page, '34-covered');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); await check('next');
  await browser.close();
})();
