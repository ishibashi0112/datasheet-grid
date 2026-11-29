const fs = require('fs');
const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-col-group-cell');
  await page.waitForTimeout(1000);
  // 状態を作る: 今月を閉じ、セルを選ぶ
  const b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="attCur"] .ssg-col-group-toggle').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  const c = await page.locator('.ssg-body-cell[data-ssg-col-key="email"]').first().boundingBox();
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.waitForTimeout(300);
  const file = 'app/employees/columns.tsx';
  const src = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, src.replace("title: '連絡先',", "title: '連絡先(社内)',"));
  await page.waitForTimeout(4000);
  const titles1 = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.textContent).join(','));
  const st1 = await page.evaluate(() => window.__grid?.getState().closedColumnGroups);
  const bar1 = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).join(' | '));
  // employees-grid.tsx(createSpreadsheetGrid を呼ぶファイル)も書き換える
  const gfile = 'app/employees/employees-grid.tsx';
  const gsrc = fs.readFileSync(gfile, 'utf8');
  fs.writeFileSync(gfile, gsrc.replace('<h1 className="mr-auto text-lg font-semibold">社員一覧</h1>', '<h1 className="mr-auto text-lg font-semibold">社員一覧 </h1>'));
  await page.waitForTimeout(4000);
  const titles2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.textContent).join(','));
  const st2 = await page.evaluate(() => window.__grid?.getState().closedColumnGroups);
  fs.writeFileSync(file, src);
  fs.writeFileSync(gfile, gsrc);
  await page.waitForTimeout(3000);
  console.log({ titles1, st1, bar1, titles2, st2 });
  console.log(logs.filter((l) => !/DevTools|HMR\] connected/.test(l)).join('\n'));
  await browser.close();
})();
