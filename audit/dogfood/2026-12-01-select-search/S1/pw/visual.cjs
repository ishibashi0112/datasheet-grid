// 画面の下の方 / 合計行の近く / Modal の中 / ダーク / 狭い画面
const { open, shot, clickCell, dblCell, sleep, listState, rows, MAIN, MODAL, cellSel } = require('./lib.cjs');
const popRect = (page) => page.evaluate(() => {
  const p = document.querySelector('.ssg-select-editor-popover');
  const ed = document.querySelector('.ssg-cell-editor');
  if (!p) return null;
  const r = p.getBoundingClientRect(); const e = ed?.getBoundingClientRect();
  const cs = getComputedStyle(p);
  return { pop: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], editor: e && [Math.round(e.left), Math.round(e.top), Math.round(e.width), Math.round(e.height)], vw: innerWidth, vh: innerHeight, parent: p.parentElement?.className || p.parentElement?.tagName, z: cs.zIndex, bg: cs.backgroundColor, color: cs.color };
});
(async () => {
  const scene = process.argv[2] || 'bottom';
  if (scene === 'bottom') {
    const { browser, page, logs } = await open({ viewport: { width: 1440, height: 800 } });
    // 見えている一番下の行(合計行の上)
    await page.locator(`${MAIN} .ssg-scroller, ${MAIN}`).first();
    await clickCell(page, 12, 'customer');
    await page.keyboard.type('C-00');
    await sleep(250);
    console.log('row12', JSON.stringify(await popRect(page)));
    await shot(page, '15-bottom-row12');
    await page.keyboard.press('Escape');
    // スクロールして最後の行
    await clickCell(page, 12, 'customer');
    await page.keyboard.press('Control+ArrowDown');
    await sleep(300);
    await page.keyboard.press('F2');
    await sleep(250);
    console.log('last row F2', JSON.stringify(await popRect(page)), JSON.stringify(await listState(page)).slice(0, 200));
    await shot(page, '16-bottom-lastrow');
    // 開いたまま表をホイールでスクロール
    const g = await page.locator(cellSel(15, 'note')).first().boundingBox();
    await page.mouse.move(g.x + 20, g.y + 10);
    await page.mouse.wheel(0, -200);
    await sleep(400);
    console.log('after grid wheel', JSON.stringify(await popRect(page)), JSON.stringify(await listState(page)).slice(0, 120));
    await shot(page, '17-after-wheel');
    await page.keyboard.press('Escape').catch(() => {});
    // ページをスクロール(ウィンドウ)
    await clickCell(page, 5, 'customer');
    await page.keyboard.press('F2');
    await sleep(200);
    await page.mouse.move(700, 60);
    await page.mouse.wheel(0, 120);
    await sleep(400);
    console.log('after page wheel', JSON.stringify(await popRect(page)), JSON.stringify(await listState(page)).slice(0, 120));
    await shot(page, '18-after-page-wheel');
    console.log(logs.join('\n'));
    await browser.close();
  }
  if (scene === 'modal') {
    const { browser, page, logs } = await open();
    await page.locator('[data-testid="open-modal"]').click();
    await sleep(600);
    await clickCell(page, 0, 'customer', { grid: MODAL });
    await page.keyboard.type('C-01');
    await sleep(250);
    console.log('modal list', JSON.stringify(await popRect(page)));
    await shot(page, '19-modal-list');
    // 一覧の 3 番目をクリック
    const opt = page.locator('[role="option"]').nth(2);
    const t = await opt.textContent();
    const ob = await opt.boundingBox();
    const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.closest('[role="option"]')?.textContent ?? e?.className; }, [ob.x + ob.width / 2, ob.y + ob.height / 2]);
    console.log('elementFromPoint at option', hit);
    await page.mouse.click(ob.x + ob.width / 2, ob.y + ob.height / 2);
    await sleep(300);
    console.log('modal clicked', t, '→', JSON.stringify((await page.evaluate(() => window.__s1.deliveries()))[0]));
    console.log('modal still open?', await page.locator('.mantine-Modal-content').isVisible());
    // モーダルの下の方の行で開く(一覧がモーダルの外に出るか)
    await clickCell(page, 4, 'customer', { grid: MODAL });
    await page.keyboard.press('F2');
    await sleep(250);
    console.log('modal row4', JSON.stringify(await popRect(page)));
    await shot(page, '20-modal-row4');
    // Escape は編集だけ閉じ、Modal は閉じないか
    await page.keyboard.press('Escape');
    await sleep(300);
    console.log('after Esc: modal open?', await page.locator('.mantine-Modal-content').isVisible(), 'list', JSON.stringify(await listState(page)).slice(0, 60));
    // Tab で確定
    await page.keyboard.press('F2');
    await page.keyboard.type('おおさか'); // insertText
    await sleep(200);
    console.log('modal type kana', JSON.stringify(await listState(page)).slice(0, 200));
    await page.keyboard.press('Tab');
    await sleep(200);
    console.log('modal row4 →', JSON.stringify((await page.evaluate(() => window.__s1.deliveries()))[4]));
    console.log(logs.join('\n'));
    await browser.close();
  }
  if (scene === 'dark') {
    const { browser, page, logs } = await open({ query: '?scheme=dark' });
    await clickCell(page, 0, 'customer');
    await page.keyboard.type('C-01');
    await page.keyboard.press('ArrowDown');
    await sleep(250);
    console.log('dark', JSON.stringify(await popRect(page)));
    await shot(page, '21-dark-list');
    await page.keyboard.press('Escape');
    // loading/no match 表示 in dark
    await page.keyboard.type('zzzz');
    await sleep(200);
    await shot(page, '22-dark-nomatch');
    await page.keyboard.press('Escape');
    // 担当の列(右の方)
    await clickCell(page, 0, 'staff');
    await page.keyboard.press('F2');
    await sleep(200);
    await shot(page, '23-dark-staff');
    console.log(logs.join('\n'));
    await browser.close();
  }
  if (scene === 'narrow') {
    const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, context: { hasTouch: false } });
    await shot(page, '24-narrow-initial');
    await clickCell(page, 0, 'customer');
    await page.keyboard.type('C-0');
    await sleep(250);
    console.log('narrow customer', JSON.stringify(await popRect(page)));
    await shot(page, '25-narrow-customer');
    await page.keyboard.press('Escape');
    await clickCell(page, 0, 'productCode');
    await page.keyboard.type('BRG');
    await sleep(250);
    console.log('narrow product', JSON.stringify(await popRect(page)));
    await shot(page, '26-narrow-product');
    await page.keyboard.press('Tab');
    await sleep(200);
    console.log('docScrollW', await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
