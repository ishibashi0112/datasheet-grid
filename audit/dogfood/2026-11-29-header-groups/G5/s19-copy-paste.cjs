// 1 月を閉じたまま: 範囲のコピー(TSV)と貼り付けが隠れた列を飛ばすか、CSV の段
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 700));
  await page.waitForTimeout(400);
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(600);
  const a = await box(page, '.ssg-body-row[aria-rowindex="6"] [data-ssg-col-key="actHours"]');
  const b = await box(page, '.ssg-body-row[aria-rowindex="8"] [data-ssg-col-key="w20270208"]');
  await page.mouse.click(a.x + 10, a.y + 10);
  await page.keyboard.down('Shift');
  await page.mouse.click(b.x + 10, b.y + 10);
  await page.keyboard.up('Shift');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const tsv = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copied TSV:', JSON.stringify(tsv));
  // 貼り付け: 2/1週 の列(行 10)から 3 列ぶん
  await page.evaluate(() => navigator.clipboard.writeText('1\t2\t3\n4\t5\t6'));
  const c = await box(page, '.ssg-body-row[aria-rowindex="10"] [data-ssg-col-key="janTotal"]');
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const vals = await page.evaluate(() =>
    ['10', '11'].map((r) =>
      [...document.querySelectorAll(`.ssg-body-row[aria-rowindex="${r}"] .ssg-body-cell`)]
        .filter((x) => /^w2027|Total$/.test(x.dataset.ssgColKey))
        .map((x) => `${x.dataset.ssgColKey}=${x.textContent.trim()}`)
        .join(' '),
    ),
  );
  console.log('after paste (jan closed):\n ', vals.join('\n  '));
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(600);
  const vals2 = await page.evaluate(() =>
    ['10', '11'].map((r) =>
      [...document.querySelectorAll(`.ssg-body-row[aria-rowindex="${r}"] .ssg-body-cell`)]
        .filter((x) => /^w2027(01|02)/.test(x.dataset.ssgColKey))
        .map((x) => `${x.dataset.ssgColKey}=${x.textContent.trim()}`)
        .join(' '),
    ),
  );
  console.log('after reopen jan:\n ', vals2.join('\n  '));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
