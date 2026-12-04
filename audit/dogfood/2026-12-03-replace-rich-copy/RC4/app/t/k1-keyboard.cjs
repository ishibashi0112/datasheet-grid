// キーボードだけで置換を最後まで使う
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag}${a.type ? '[' + a.type + ']' : ''} label=${a.label ?? ''} text=${a.text} findbar=${a.inFindBar}` : 'null';
(async () => {
  const { browser, page, logs } = await open({ query: process.env.Q || '/?fail=0' });
  const bar = async () => page.evaluate(() => ({
    count: document.querySelector('.ssg-root .ssg-find-bar-count')?.textContent,
    msg: document.querySelector('.ssg-root .ssg-find-bar-message')?.textContent,
    btns: [...document.querySelectorAll('.ssg-root .ssg-find-bar-text-btn')].map((b) => `${b.textContent}${b.disabled ? '(disabled)' : ''}`),
  }));
  const log = () => page.evaluate(() => window.__app.rowsChangeLog.map((e) => ({ src: e.source, n: e.diffs.length, keys: [...new Set(e.diffs.map((d) => d.key))], sample: e.diffs.slice(0, 2) })));
  const expectedIds = await page.evaluate(() => window.__app.rows().filter((r) => r.description.includes('問合せ')).map((r) => r.id));
  console.log('問合せ を含む行', expectedIds.length, expectedIds.slice(0, 5));
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.hasAttribute('data-ssg-ime-input'))) break;
  }
  console.log('グリッドに入った:', fmt(await activeInfo(page)));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('Ctrl+H 後:', fmt(await activeInfo(page)));
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(500);
  console.log('検索後:', await bar());
  const activeCellAfterQuery = await page.evaluate(() => document.querySelector('.ssg-root .ssg-shell')?.getAttribute('aria-activedescendant'));
  console.log('aria-activedescendant', activeCellAfterQuery);
  // Tab の順を記録
  const stops = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    const a = await activeInfo(page);
    stops.push(fmt(a));
    if (!a?.inFindBar) break;
  }
  console.log('検索の欄からの Tab の順:\n  ' + stops.join('\n  '));
  // Shift+Tab で戻って置換後の欄へ
  for (let i = 0; i < 10; i++) {
    const a = await activeInfo(page);
    if (a?.label === '置換後の文字') break;
    await page.keyboard.press('Shift+Tab');
  }
  console.log('置換後の欄:', fmt(await activeInfo(page)));
  await page.keyboard.type('問い合わせ');
  await page.waitForTimeout(100);
  console.log('置換後を打った:', await bar());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('Enter 後:', await bar(), fmt(await activeInfo(page)));
  console.log('log:', JSON.stringify(await log()));
  await page.keyboard.press('Tab');
  console.log('Tab →', fmt(await activeInfo(page)));
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  console.log('置換ボタン Space 後:', await bar(), fmt(await activeInfo(page)));
  console.log('log:', JSON.stringify(await log()));
  await page.keyboard.press('Tab');
  console.log('Tab →', fmt(await activeInfo(page)));
  await page.keyboard.press('Enter');
  const t0 = Date.now();
  await page.waitForTimeout(100);
  console.log('すべて置換 直後:', await bar());
  await page.waitForFunction(() => !/置換中/.test(document.querySelector('.ssg-root .ssg-find-bar-message')?.textContent || '') && document.querySelector('.ssg-root .ssg-find-bar-message')?.textContent, null, { timeout: 10000 });
  console.log('すべて置換 後:', Date.now() - t0, 'ms', await bar(), fmt(await activeInfo(page)));
  await shot(page, '03-replaced-all');
  const l = await log();
  console.log('log:', JSON.stringify(l.map(({ sample, ...x }) => x)));
  const check = await page.evaluate((ids) => {
    const rows = window.__app.rows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    const bad = ids.filter((id) => { const d = byId.get(id).description; return d.includes('問合せ') || !d.includes('問い合わせ'); });
    const all = window.__app.rowsChangeLog.flatMap((e) => e.diffs);
    const wrong = all.filter((d) => d.key !== 'description' || String(d.after) !== String(d.before).replaceAll('問合せ', '問い合わせ'));
    return { bad, totalDiffs: all.length, wrong: wrong.slice(0, 3), changes: window.__app.main().getChanges().rowCount };
  }, expectedIds);
  console.log('照合:', JSON.stringify(check));
  // Esc でグリッドへ
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('Esc 後:', fmt(await activeInfo(page)), 'バー:', await page.evaluate(() => !!document.querySelector('.ssg-root .ssg-find-bar')));
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  const afterUndo = await page.evaluate(() => ({ remain: window.__app.rows().filter((r) => r.description.includes('問合せ')).length, changes: window.__app.main().getChanges().rowCount, logLen: window.__app.rowsChangeLog.length }));
  console.log('Ctrl+Z 後:', afterUndo);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  const afterRedo = await page.evaluate(() => ({ remain: window.__app.rows().filter((r) => r.description.includes('問合せ')).length, changes: window.__app.main().getChanges().rowCount }));
  console.log('Ctrl+Y 後:', afterRedo);
  // 保存までキーボードで
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Shift+Tab');
    const a = await activeInfo(page);
    if (a?.text?.startsWith('保存')) break;
  }
  console.log('保存ボタン:', fmt(await activeInfo(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const saved = await page.evaluate(() => ({
    status: document.querySelector('[data-testid=app-status]').textContent,
    log: window.__server.log.map((e) => ({ ok: e.ok, n: e.items.length, keys: [...new Set(e.items.flatMap((i) => i.columnKeys))] })),
    serverRemain: [...window.__server.db.values()].filter((r) => r.description.includes('問合せ')).length,
    changes: window.__app.main().getChanges().rowCount,
  }));
  console.log('保存後:', JSON.stringify(saved));
  console.log('--- console');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
