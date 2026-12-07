// メモの画面の中のキー(Ctrl+Z / Delete / Ctrl+A / Ctrl+C / Ctrl+V)がグリッドへ漏れないか。openCellNote の戻り値。長い値の項目名。
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5786/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const page = await context.newPage();
  const msgs = [];
  page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) msgs.push(m.type() + ' ' + m.text()); });
  page.on('pageerror', (e) => msgs.push('pageerror ' + e.message));
  await page.goto(base + '?app=standard&motion=off', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const xy = async (r, c) => { const b = await page.locator(`.grid-area [data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const st = () => page.evaluate(() => ({ rows: window.__app.rows().slice(0, 6).map((r) => r.applicant + '/' + r.dept), notes: window.__app.notes().map((n) => `${n.rowKey}:${n.columnKey}:${n.text}`), canUndo: window.__app.grid().canUndo(), sel: JSON.stringify(window.__app.grid().getSelection()), ta: document.querySelector('[role=dialog] textarea')?.value ?? null }));
  // まずセルを 1 つ直して履歴を作る
  let [x, y] = await xy(1, 'applicant');
  await page.mouse.click(x, y); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('EDITED'); await page.keyboard.press('Enter');
  await sleep(200);
  console.log('after edit', JSON.stringify(await st()));
  [x, y] = await xy(3, 'applicant');
  await page.mouse.click(x, y); await page.keyboard.press('Shift+F2'); await sleep(300);
  await page.keyboard.type('hello world'); await sleep(50);
  await page.keyboard.press('Control+z'); await sleep(200);
  console.log('ctrl+z in note', JSON.stringify(await st()));
  await page.keyboard.press('Control+a'); await page.keyboard.press('Control+c'); await sleep(100);
  console.log('ctrl+a/c in note clip=', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())), JSON.stringify(await st()));
  await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.keyboard.press('Delete'); await sleep(100);
  console.log('bs/del in note', JSON.stringify(await st()));
  await page.evaluate(() => navigator.clipboard.writeText('PASTED\tX'));
  await page.keyboard.press('Control+v'); await sleep(200);
  console.log('ctrl+v in note', JSON.stringify(await st()));
  await page.keyboard.press('Escape'); await sleep(200);
  // openCellNote の戻り値
  const r = await page.evaluate(() => {
    const g = window.__app.grid();
    const res = {};
    res.rowHeaderCol = g.openCellNote(2, 0); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    res.outOfRange = g.openCellNote(999999, 1);
    res.ok = g.openCellNote(2, 1);
    return res;
  });
  await sleep(200);
  console.log('openCellNote', JSON.stringify(r), 'dialog open', await page.evaluate(() => !!document.querySelector('[role=dialog]')));
  await page.keyboard.press('Escape'); await sleep(200);
  // 編集中に openCellNote
  [x, y] = await xy(4, 'applicant');
  await page.mouse.dblclick(x, y); await sleep(100);
  console.log('while editing', await page.evaluate(() => window.__app.grid().openCellNote(4, 1)));
  await page.keyboard.press('Escape'); await sleep(200);
  // 長い値の項目名
  await page.evaluate(() => {
    const g = window.__app.grid();
    const rows = window.__app.rows();
    g.applyRows(rows.map((r) => (r.id === 5 ? { ...r, applicant: '株式会社サンプル商事 第二営業本部 関西支社 法人営業課 主任 山田 太郎(兼 経理担当)' } : r)));
  });
  await sleep(300);
  [x, y] = await xy(5, 'applicant');
  await page.mouse.click(x, y, { button: 'right' }); await sleep(300);
  const label = await page.evaluate(() => { const i = [...document.querySelectorAll('[role=menu] [role=menuitem]')].find((b) => b.textContent.includes('絞り込む')); const r = i.getBoundingClientRect(); return { text: i.textContent, h: r.height, w: r.width }; });
  console.log('long filter label', JSON.stringify(label));
  await page.screenshot({ path: 'rec/crops/long-label.png' });
  await page.keyboard.press('Escape');
  console.log('console', JSON.stringify(msgs));
  await browser.close();
})();
