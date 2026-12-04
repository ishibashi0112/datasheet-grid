// 最小の再現で RD2-02〜06 を確かめ直す
const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  // 390px・タッチ
  let ctx = await b.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  let p = await ctx.newPage();
  const logs = []; p.on('console', (m) => logs.push(m.type() + ' ' + m.text())); p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.goto('http://localhost:3672/trap/min', { waitUntil: 'networkidle' }); await p.waitForSelector('.ssg-root'); await sleep(600);
  console.log('390 touch:', JSON.stringify(await p.evaluate(() => {
    const c = document.querySelector('.ssg-bar-chip--diff'); const root = document.querySelector('.ssg-root').getBoundingClientRect(); const cb = c.getBoundingClientRect();
    const btns = [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; });
    const sep = document.querySelector('.ssg-bar-diff-sep');
    return { chip: c.textContent, overflowPx: Math.round(cb.right - root.right), navButtons: btns, sepWidth: sep?.getBoundingClientRect().width };
  })));
  const cb = await p.locator('.ssg-bar-chip--diff').boundingBox();
  await p.screenshot({ path: '../shots/min-bar-390.png', clip: { x: 0, y: cb.y - 30, width: 390, height: 90 } });
  await ctx.close();
  // デスクトップ: 名札と showOriginal
  ctx = await b.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 });
  p = await ctx.newPage();
  p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.goto('http://localhost:3672/trap/min', { waitUntil: 'networkidle' }); await p.waitForSelector('.ssg-root'); await sleep(600);
  // 行 id=51 が見えている一番上の行になるようにスクロール
  const vi = await p.evaluate(() => [...document.querySelectorAll('[data-row-key]')].length);
  void vi;
  const sc = await p.evaluate(() => { const root = document.querySelector('.ssg-root'); const s = [...root.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)); return !!s; });
  await p.evaluate(() => { const root = document.querySelector('.ssg-root'); const s = [...root.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)); const row = document.querySelector('[data-row-key="51"]'); s.scrollTop = Number(row?.dataset.rowIndex ?? 0) * 36; });
  await sleep(300);
  // 行 51 が DOM に無いときは行の index で
  await p.evaluate(() => { const root = document.querySelector('.ssg-root'); const s = [...root.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)); const r = document.querySelector('[data-row-key="51"]'); if (r) s.scrollTop = Number(r.dataset.rowIndex) * 36; });
  await sleep(400);
  const lab = await p.evaluate(() => { const hdr = document.querySelector('[role=columnheader]').getBoundingClientRect().bottom; const l = document.querySelector('.ssg-range-decoration-label'); const f = document.querySelector('.ssg-range-decoration'); return l && { frameTopMinusHeader: Math.round(f.getBoundingClientRect().top - hdr), labelHiddenPx: Math.round(hdr - l.getBoundingClientRect().top) }; });
  console.log('label at top visible row:', JSON.stringify(lab), 'scroller found', sc);
  await p.screenshot({ path: '../shots/min-label.png', clip: { x: 0, y: 0, width: 450, height: 220 } });
  // showOriginal の日付の列
  const d = await p.evaluate(() => { const c = document.querySelector('.ssg-body-cell--unsaved[data-ssg-col-key="date"]'); if (!c) return null; const o = c.querySelector('.ssg-diff-original'); const v = [...c.querySelectorAll('span')].find((s) => !s.classList.contains('ssg-diff-original') && s.textContent.trim() && !o?.contains(s) && !s.contains(o)); const cr = c.getBoundingClientRect(); const vr = v?.getBoundingClientRect(); return { cellText: c.textContent, cellRight: Math.round(cr.right), valueLeft: vr && Math.round(vr.left), valueRight: vr && Math.round(vr.right), html: c.innerHTML.slice(0, 300) }; });
  console.log('showOriginal date cell:', JSON.stringify(d));
  console.log(logs.join('\n'));
  await b.close();
})();
