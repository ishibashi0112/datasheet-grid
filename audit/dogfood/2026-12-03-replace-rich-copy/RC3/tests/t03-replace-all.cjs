// 10 万行で当たりが 1 万件を超える文字のすべて置換 → 元に戻す
const { open, shot } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const tag = process.argv[3] ?? 'dev';
(async () => {
  const { browser, page, logs } = await open(url);
  const expected = await page.evaluate(() => {
    const rows = window.__rc3.initial;
    let cells = 0, rowsHit = 0;
    for (const r of rows) { let hit = false; for (const k of Object.keys(r)) { if (typeof r[k] === 'string' && r[k].includes('(株)')) { cells++; hit = true; } } if (hit) rowsHit++; }
    return { cells, rowsHit };
  });
  console.log('expected', expected);
  await page.locator('[data-row-key="3"] [data-ssg-col-key="maker"]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForFunction(() => /10000\+/.test(document.querySelector('.ssg-find-bar-count')?.textContent ?? ''), null, { timeout: 20000 });
  const replaceInput = page.locator('.ssg-find-bar input[aria-label="置換後の文字"]');
  await replaceInput.click();
  await page.keyboard.type('株式会社');
  // フレームの隙間を見張る
  await page.evaluate(() => {
    window.__gaps = { max: 0, last: performance.now(), over100: 0, frames: 0, stop: false, samples: [] };
    const tick = () => { const now = performance.now(); const g = now - window.__gaps.last; window.__gaps.frames++; if (g > window.__gaps.max) window.__gaps.max = g; if (g > 100) window.__gaps.over100++; window.__gaps.last = now; if (!window.__gaps.stop) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.__rc3.rowsChangeLog.length = 0;
  });
  const btn = page.locator('.ssg-find-bar button', { hasText: 'すべて置換' });
  const t0 = Date.now();
  await btn.click();
  const tClick = await page.evaluate(() => performance.now());
  // ボタンの様子を追う
  const states = [];
  let done = false;
  for (let i = 0; i < 400 && !done; i++) {
    const s = await page.evaluate(() => {
      const bar = document.querySelector('.ssg-find-bar');
      const b = [...bar.querySelectorAll('button')].map((x) => `${x.textContent}${x.disabled ? '(off)' : ''}`).join(' ');
      return { b, msg: bar.querySelector('.ssg-find-bar-message')?.textContent, count: bar.querySelector('.ssg-find-bar-count')?.textContent, rc: window.__rc3.rowsChangeLog.length, t: performance.now() };
    });
    if (!states.length || states[states.length - 1].b !== s.b || states[states.length - 1].msg !== s.msg || states[states.length - 1].rc !== s.rc) states.push(s);
    if (s.rc > 0 && s.msg && !/置換中/.test(s.msg + s.b)) done = true;
    await page.waitForTimeout(25);
  }
  await page.waitForTimeout(800);
  const gaps = await page.evaluate(() => { window.__gaps.stop = true; return window.__gaps; });
  for (const s of states) console.log(Math.round(s.t - tClick), 'ms', s.b, '|', s.msg, '|', s.count, '| rowsChange', s.rc);
  console.log('elapsed wall', Date.now() - t0, 'ms; frames', gaps.frames, 'max gap', Math.round(gaps.max), 'ms; gaps>100ms', gaps.over100);
  await shot(page, `03-${tag}-after-replace-all`);
  const verify = await page.evaluate(() => {
    const init = window.__rc3.initial; const rows = window.__rc3.rows();
    let changedRows = 0, changedCells = 0, wrong = [], left = 0;
    for (let i = 0; i < rows.length; i++) {
      const a = init[i], b = rows[i];
      if (a.id !== b.id) { wrong.push(`order ${i}`); break; }
      if (a !== b) changedRows++;
      for (const k of Object.keys(a)) {
        const va = a[k], vb = b[k];
        if (va === vb) continue;
        changedCells++;
        const exp = typeof va === 'string' ? va.split('(株)').join('株式会社') : va;
        if (vb !== exp && wrong.length < 5) wrong.push(`${a.id}.${k}: ${va} -> ${vb}`);
      }
      for (const k of Object.keys(b)) if (typeof b[k] === 'string' && b[k].includes('(株)')) left++;
    }
    const ch = window.__rc3.handle().getChanges();
    return { changedRows, changedCells, wrong, left, changes: { rowCount: ch.rowCount, cellCount: ch.cellCount }, log: window.__rc3.rowsChangeLog };
  });
  console.log('verify', JSON.stringify(verify));
  console.log('save label', await page.locator('[data-testid=save]').textContent());
  // 元に戻す: Esc で検索バーを閉じてから Ctrl+Z
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const focusAfterEsc = await page.evaluate(() => document.activeElement?.className);
  console.log('focus after Esc', focusAfterEsc, 'bar open', await page.locator('.ssg-find-bar').count());
  // フォーカスが外れているので、表のセルを押してから(実際の利用者もこうするしかない)
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__undoT0 = performance.now(); });
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => window.__rc3.rowsChangeLog.length > 0, null, { timeout: 20000 });
  const undo = await page.evaluate(() => {
    const t = window.__rc3.rowsChangeLog[0].at - window.__undoT0;
    const init = window.__rc3.initial; const rows = window.__rc3.rows();
    let diff = 0; for (let i = 0; i < rows.length; i++) if (rows[i] !== init[i]) diff++;
    const ch = window.__rc3.handle().getChanges();
    return { ms: Math.round(t), diffRowsVsInitial: diff, changes: { rowCount: ch.rowCount, cellCount: ch.cellCount } };
  });
  await page.waitForTimeout(500);
  const undoPaint = await page.evaluate(() => Math.round(performance.now() - window.__undoT0));
  console.log('undo', JSON.stringify(undo), 'until +500ms idle:', undoPaint);
  await shot(page, `03-${tag}-after-undo`);
  // やり直し
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__undoT0 = performance.now(); });
  await page.keyboard.press('Control+y');
  await page.waitForFunction(() => window.__rc3.rowsChangeLog.length > 0, null, { timeout: 20000 });
  const redo = await page.evaluate(() => { const ch = window.__rc3.handle().getChanges(); return { ms: Math.round(window.__rc3.rowsChangeLog[0].at - window.__undoT0), rowCount: ch.rowCount, cellCount: ch.cellCount }; });
  console.log('redo', JSON.stringify(redo));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
