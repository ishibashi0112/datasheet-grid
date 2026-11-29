const { open, BASE } = require('./lib.cjs');
const box = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error('no box ' + sel); return b; };
const center = (b) => [b.x + b.width / 2, b.y + b.height / 2];
const bar = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).join(' | '));
const headers = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-row .ssg-header-cell[data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(','));

(async () => {
  const path = process.argv[2] || '/employees';
  const tag = process.argv[3] || 'dev';
  const { browser, page, logs } = await open({ clipboard: true });
  await page.goto(BASE + path);
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1500);
  const out = {};

  // 1. 連絡先を閉じる(ボタン)
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle')));
  await page.waitForTimeout(400);
  out.afterCloseContact = await headers(page);
  out.lastEvent = await page.locator('[data-testid=last-event]').textContent();
  out.stateClosed = await page.evaluate(() => window.__grid.getState().closedColumnGroups);
  await page.screenshot({ path: `shots/06-${tag}-close-contact.png`, clip: { x: 0, y: 110, width: 1400, height: 260 } });
  // 2. 今月を閉じる
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="attCur"] .ssg-col-group-toggle')));
  await page.waitForTimeout(400);
  out.afterCloseCur = await headers(page);
  await page.screenshot({ path: `shots/06-${tag}-close-cur.png`, clip: { x: 0, y: 110, width: 1400, height: 260 } });
  // 3. 開き直す
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle')));
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="attCur"] .ssg-col-group-toggle')));
  await page.waitForTimeout(400);
  out.afterReopen = await headers(page);
  out.groupEvents = await page.evaluate(() => window.__events.filter((e) => e.type === 'groupOpen').map((e) => `${e.groupKey}:${e.open}:${e.closedGroups.join('/')}`));

  // 4. グループの見出しを押して列を選ぶ → コピー
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="basic"] .ssg-col-group-title')));
  await page.waitForTimeout(300);
  out.barAfterGroupClick = await bar(page);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(500);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  out.clipLines = clip.split(/\r?\n/).length;
  out.clipHead = clip.split(/\r?\n/).slice(0, 2);
  // 5. Shift+クリックで連絡先まで広げる
  await page.keyboard.down('Shift');
  await page.mouse.click(...center(await box(page, '.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-title')));
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  out.barAfterShift = await bar(page);
  await page.screenshot({ path: `shots/06-${tag}-select-groups.png`, clip: { x: 0, y: 110, width: 1400, height: 400 } });

  // 6. グループの右端を引いて幅を変える(基本情報 390px → +130)
  const before = await page.evaluate(() => ['name', 'department', 'position'].map((k) => Math.round(document.querySelector(`.ssg-header-row [data-ssg-col-key="${k}"]`).getBoundingClientRect().width)));
  const gb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="basic"]');
  const sx = gb.x + gb.width - 2, sy = gb.y + gb.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(sx + 26 * i, sy);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const afterW = await page.evaluate(() => ['name', 'department', 'position'].map((k) => Math.round(document.querySelector(`.ssg-header-row [data-ssg-col-key="${k}"]`).getBoundingClientRect().width)));
  out.resize = { before, afterW, groupW: Math.round((await box(page, '.ssg-col-group-cell[data-ssg-col-group="basic"]')).width) };
  out.widthsState = await page.evaluate(() => window.__grid.getState().columnWidths);

  // 7. 列 部署 を掴んでグループの外(入社日の後ろ)へ動かす
  const hb = await box(page, '.ssg-header-row [data-ssg-col-key="department"]');
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height - 10);
  await page.waitForTimeout(300);
  const grip = await box(page, '.ssg-header-row [data-ssg-col-key="department"] .ssg-header-grip');
  const target = await box(page, '.ssg-header-row [data-ssg-col-key="joinedAt"]');
  await page.mouse.move(...center(grip));
  await page.mouse.down();
  const steps = 8;
  const [gx, gy] = center(grip);
  for (let i = 1; i <= steps; i++) await page.mouse.move(gx + ((target.x + target.width - 10 - gx) * i) / steps, gy);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `shots/06-${tag}-drag-out.png`, clip: { x: 0, y: 110, width: 1400, height: 300 } });
  await page.mouse.up();
  await page.waitForTimeout(500);
  out.afterDragOut = await headers(page);

  // 8. 連絡先のグループを掴んで勤怠の後ろへ
  const cg = await box(page, '.ssg-col-group-cell[data-ssg-col-group="contact"]');
  await page.mouse.move(cg.x + 40, cg.y + cg.height / 2);
  await page.waitForTimeout(300);
  const ggrip = await box(page, '.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-grip');
  const [ggx, ggy] = center(ggrip);
  await page.mouse.move(ggx, ggy);
  await page.mouse.down();
  const tx = 1370;
  for (let i = 1; i <= 10; i++) await page.mouse.move(ggx + ((tx - ggx) * i) / 10, ggy);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/06-${tag}-group-drag.png`, clip: { x: 0, y: 110, width: 1400, height: 300 } });
  await page.mouse.up();
  await page.waitForTimeout(600);
  out.afterGroupDrag = await headers(page);
  await page.screenshot({ path: `shots/06-${tag}-after-group-drag.png`, clip: { x: 0, y: 110, width: 1400, height: 300 } });

  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
