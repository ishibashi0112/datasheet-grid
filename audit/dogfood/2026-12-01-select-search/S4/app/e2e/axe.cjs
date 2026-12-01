const path = require('path');
const { open, shot, clickCell } = require('./lib.cjs');
const AXE = require.resolve('axe-core/axe.min.js', { paths: [path.resolve(__dirname, '..')] });
async function runAxe(page, label) {
  await page.addScriptTag({ path: AXE }).catch(() => {});
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { resultTypes: ['violations'] });
    return res.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map(n => n.target.join(' ') + ' :: ' + n.failureSummary.replace(/\n/g, ' ').slice(0, 300)) }));
  });
  console.log(`== axe ${label}: ${r.length} violations`);
  for (const v of r) console.log(' -', v.id, v.impact, v.help, '\n   ', v.nodes.join('\n    '));
  return r;
}
async function popInfo(page) {
  return page.evaluate(() => {
    const input = document.activeElement;
    const pop = document.querySelector('.ssg-select-editor-popover');
    const notices = [...document.querySelectorAll('.ssg-select-editor-popover [role="status"], .ssg-select-editor-popover [role="alert"], [role="status"], [role="alert"]')].map(n => ({ role: n.getAttribute('role'), cls: n.className, text: n.textContent, live: n.getAttribute('aria-live'), inPop: !!pop?.contains(n) }));
    return {
      inputAttrs: input ? Object.fromEntries([...input.attributes].filter(a => a.name.startsWith('aria') || a.name === 'role').map(a => [a.name, a.value])) : null,
      popHTML: pop?.outerHTML.slice(0, 900), notices,
    };
  });
}
(async () => {
  const { browser, page, logs } = await open();
  // 1. 候補あり
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.type('P-01', { delay: 30 });
  await page.waitForTimeout(400);
  await runAxe(page, '候補あり');
  // 名前の計算(アクセシビリティツリー)
  const cdp = await page.context().newCDPSession(page);
  const ax = await cdp.send('Accessibility.getFullAXTree');
  const opts = ax.nodes.filter(n => n.role?.value === 'option').slice(0, 3).map(n => n.name?.value);
  const lb = ax.nodes.filter(n => n.role?.value === 'listbox').map(n => n.name?.value);
  const cb = ax.nodes.filter(n => n.role?.value === 'combobox').map(n => ({ name: n.name?.value, props: (n.properties || []).map(p => `${p.name}=${JSON.stringify(p.value.value)}`).join(' ') }));
  console.log('AX option names', opts, 'listbox', lb, 'combobox', cb);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 3. 一致なし
  await clickCell(page, 'IN-00004', 'equipmentId');
  await page.keyboard.type('zzzq', { delay: 30 });
  await page.waitForTimeout(400);
  console.log('一致なし', JSON.stringify(await popInfo(page), null, 1));
  await shot(page, '03-nomatch');
  await runAxe(page, '一致なし');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  console.log('Enter on no match → still open?', await page.evaluate(() => document.activeElement?.getAttribute('role')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 2. 読み込み中(60 秒)
  await page.selectOption('select', '60000');
  await clickCell(page, 'IN-00006', 'partId');
  await page.keyboard.press('F2');
  await page.waitForTimeout(500);
  console.log('読み込み中', JSON.stringify(await popInfo(page), null, 1));
  await shot(page, '04-loading');
  await runAxe(page, '読み込み中');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('calls', JSON.stringify(await page.evaluate(() => window.__partsCalls)));
  // 4. 失敗
  await page.selectOption('select', '500');
  await page.locator('label:has-text("失敗させる") input').check();
  await clickCell(page, 'IN-00006', 'partId');
  await page.keyboard.press('F2');
  await page.waitForTimeout(900);
  console.log('失敗', JSON.stringify(await popInfo(page), null, 1));
  await shot(page, '05-failed');
  await runAxe(page, '失敗');
  // 再試行(失敗を外してからボタンを押す)
  await page.evaluate(() => { window.__serverSettings.fail = false; });
  const retry = page.locator('.ssg-select-editor-retry');
  console.log('retry button', await retry.count(), await retry.getAttribute('type'), await retry.getAttribute('tabindex'));
  const rb = await retry.boundingBox();
  await page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.waitForTimeout(150);
  console.log('after retry click focus', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  await page.waitForTimeout(800);
  console.log('after retry', JSON.stringify(await popInfo(page)).slice(0, 600));
  await shot(page, '05b-after-retry');
  console.log('opts after retry', await page.locator('[role="option"]').count());
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
