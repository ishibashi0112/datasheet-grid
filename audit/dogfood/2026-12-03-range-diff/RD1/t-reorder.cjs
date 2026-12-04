const { launch, checkDecorations, checkLabels, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const report = async (name) => {
    await sleep(450);
    const c = await checkDecorations(page);
    const l = await checkLabels(page);
    console.log(`== ${name}: cols=${(await page.evaluate(() => window.__app.cols().map((c) => c.key + (c.visible === false ? '(隠)' : '') + (c.pinned ? '[' + c.pinned + ']' : '')))).join(',')} cells=${c.checkedCells} frames=${c.checkedFrames} problems=${c.problems.length}`);
    for (const p of c.problems.slice(0, 8)) console.log('   ', p);
    for (const b of l.filter((x) => x.hidesText.length || x.overHeader)) console.log('   label', JSON.stringify(b));
    console.log('   labels', l.map((x) => `${x.id}:${x.cls.replace('ssg-range-decoration-label', '').trim() || 'left'}`).join(' '));
    await page.screenshot({ path: `shots/re-${name}.png` });
  };
  const hdr = (key) => page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"]`).first();
  const drag = async (from, to, ratio) => {
    const b = await hdr(from).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await sleep(200);
    const gb = await page.locator(`.ssg-header-cell[data-ssg-col-key="${from}"] .ssg-header-grip`).boundingBox();
    await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
    await page.mouse.down();
    const tb = await hdr(to).boundingBox();
    const tx = tb.x + tb.width * ratio;
    for (let i = 1; i <= 12; i++) await page.mouse.move(gb.x + ((tx - gb.x) * i) / 12, gb.y + gb.height / 2);
    await sleep(120);
    await page.mouse.up();
  };
  // 3Q を 4Q の後ろへ(同じグループの中)
  await drag('q3', 'q4', 0.85);
  await report('01-q3-after-q4');
  // メモを年計の前へ
  await drag('memo', 'total', 0.15);
  await report('02-memo-before-total');
  // 年計を左に固定(列メニュー → 列の固定 → 左)
  await page.evaluate(() => window.__app.setCols((cs) => cs.map((c) => (c.key === 'total' ? { ...c, pinned: 'left' } : c))));
  await report('03-total-pinned-left');
  await page.evaluate(() => window.__app.setCols((cs) => cs.map((c) => (c.key === 'total' ? { ...c, pinned: undefined } : c))));
  await sleep(200);
  // ツールパネルで「部門」を隠す
  const db = await hdr('dept').boundingBox();
  await page.mouse.click(db.x + db.width / 2, db.y + db.height / 2, { button: 'right' });
  await sleep(300);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await sleep(800);
  await page.screenshot({ path: 'shots/re-toolpanel.png' });
  const items = await page.locator('.ssg-toolpanel label, .ssg-chooser-item, [role=dialog] label').allTextContents();
  console.log('toolpanel items', items.slice(0, 20).join(' / '));
  const deptLabel = page.locator('[role=dialog]').getByText('部門', { exact: true }).first();
  await deptLabel.click();
  await sleep(300);
  await page.keyboard.press('Escape');
  await report('04-hide-dept');
  // 一番上の行に人を置く(名札が枠の内側になるか)
  await page.evaluate(() => { const k = window.__app.rows()[0].code; window.__app.placePresence('u-sato', k, 'account'); window.__app.placePresence('u-suzuki', k, 'q1'); });
  await report('05-top-row-presence');
  console.log(logs.join('\n'));
  await browser.close();
})();
