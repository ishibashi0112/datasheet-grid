// 並べ替え・絞り込み・列の入れ替え・列を隠す・グループの開閉・スクロールの後の枠の位置
const { launch, checkDecorations, checkLabels, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const report = async (name) => {
    await sleep(450);
    const c = await checkDecorations(page);
    const l = await checkLabels(page);
    const bad = l.filter((x) => x.hidesText.length || x.overHeader);
    console.log(`== ${name}: cells=${c.checkedCells} frames=${c.checkedFrames} problems=${c.problems.length}`);
    for (const p of c.problems.slice(0, 8)) console.log('   ', p);
    for (const b of bad) console.log('   label', JSON.stringify(b));
    await page.screenshot({ path: `shots/pos-${name}.png` });
  };
  await report('00-initial');

  // 2Q の見出しを Shift+クリックで並べ替え(昇順)
  const hdr = (key) => page.locator(`[role="columnheader"][data-ssg-col-key="${key}"], .ssg-header-cell[data-ssg-col-key="${key}"]`).first();
  console.log('header count q2', await page.locator('.ssg-header-cell[data-ssg-col-key="q2"]').count());
  let box = await hdr('q2').boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.click(box.x + box.width - 18, box.y + box.height / 2);
  await page.keyboard.up('Shift');
  await report('01-sort-q2-asc');
  console.log('sort state', JSON.stringify(await page.evaluate(() => window.__app.grid().getState().sort)));
  await page.keyboard.down('Shift');
  await page.mouse.click(box.x + box.width - 18, box.y + box.height / 2);
  await page.keyboard.up('Shift');
  await report('02-sort-q2-desc');
  // 並べ替えを外す
  await page.keyboard.down('Shift');
  await page.mouse.click(box.x + box.width - 18, box.y + box.height / 2);
  await page.keyboard.up('Shift');
  await sleep(200);

  // グローバルフィルター「営業部」
  await page.locator('.ssg-bar-input').click();
  await page.keyboard.type('費');
  await sleep(600);
  await report('03-filter-hi');
  await page.locator('.ssg-bar-input').fill('');
  await sleep(600);

  // 列の入れ替え: 3Q を 2Q の前へ(見出しの grip を掴む)
  box = await hdr('q3').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(200);
  const grip = page.locator('.ssg-header-cell[data-ssg-col-key="q3"] .ssg-header-grip');
  console.log('grip count', await grip.count(), await grip.isVisible().catch(() => false));
  const gb = await grip.boundingBox();
  if (gb) {
    await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
    await page.mouse.down();
    const q1b = await hdr('q1').boundingBox();
    for (let i = 1; i <= 10; i++) await page.mouse.move(gb.x - ((gb.x - (q1b.x + q1b.width * 0.6)) * i) / 10, gb.y + gb.height / 2);
    await sleep(100);
    await page.mouse.up();
  }
  await sleep(400);
  console.log('cols after drag', (await page.evaluate(() => window.__app.cols().map((c) => c.key))).join(','));
  await report('04-reorder');

  // 4Q を隠す(列の state を直接)、科目を隠す
  await page.evaluate(() => window.__app.setCols((cs) => cs.map((c) => (c.key === 'q2' ? { ...c, visible: false } : c))));
  await report('05-hide-q2');
  await page.evaluate(() => window.__app.setCols((cs) => cs.map((c) => (c.key === 'q2' ? { ...c, visible: true } : c))));
  await sleep(200);

  // 上期を閉じる(ボタン)
  const toggles = page.locator('.ssg-col-group-toggle');
  console.log('group toggles', await toggles.count());
  await toggles.first().click();
  await report('06-collapse-h1');
  await toggles.first().click();
  await sleep(200);
  await page.locator('.ssg-col-group-toggle').nth(1).click();
  await report('07-collapse-h2');
  await page.locator('.ssg-col-group-toggle').nth(1).click();
  await sleep(200);

  // 横スクロール
  await page.mouse.move(700, 500);
  await page.mouse.wheel(300, 0);
  await report('08-hscroll');
  await page.mouse.wheel(-300, 0);
  // 縦スクロール(少し: 確認中の行が一番上に来る)
  await page.mouse.wheel(0, 36 * 3);
  await report('09-vscroll-3rows');
  await page.mouse.wheel(0, 36 * 1 + 10);
  await report('10-vscroll-4rows-plus');
  await page.mouse.wheel(0, 2000);
  await report('11-vscroll-far');
  console.log(logs.join('\n'));
  await browser.close();
})();
