// メニューを付けない表・読み取り専用の表・タッチの長押しを、同じ操作で記録する。
// node record2.cjs <label> <baseUrl>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const label = process.argv[2];
const base = process.argv[3] || 'http://127.0.0.1:5786/';
const outDir = path.join(__dirname, 'rec', label);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const steps = [];
  const consoleMsgs = [];
  async function open(query, ctxOpts = {}) {
    const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1, locale: 'ja-JP', ...ctxOpts });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
    const page = await context.newPage();
    page.on('console', (m) => {
      if (/\[vite\]|React DevTools/.test(m.text())) return;
      consoleMsgs.push({ query, type: m.type(), text: m.text() });
    });
    page.on('pageerror', (e) => consoleMsgs.push({ query, type: 'pageerror', text: e.message }));
    await page.addInitScript(() => {
      window.__ctx = [];
      window.addEventListener('contextmenu', (e) => window.__ctx.push({ defaultPrevented: e.defaultPrevented }));
      window.__keys = [];
      window.addEventListener('keydown', (e) => window.__keys.push({ key: e.key, defaultPrevented: e.defaultPrevented }));
    });
    await page.goto(base + query, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ssg-body-cell');
    await sleep(400);
    return { context, page };
  }
  let logSeen = 0, ctxSeen = 0, keySeen = 0;
  async function capture(page, name) {
    await sleep(300);
    const snap = await page.evaluate(({ logSeen, ctxSeen, keySeen }) => {
      const grid = window.__app.grid();
      const a = document.activeElement;
      const r = {
        log: window.__log.slice(logSeen).map((l) => ({ type: l.type, payload: l.payload })),
        ctx: window.__ctx.slice(ctxSeen),
        keys: window.__keys.slice(keySeen),
        active: a ? `${a.tagName}|${a.getAttribute('role')}|${a.getAttribute('aria-label')}` : null,
        menus: [...document.querySelectorAll('[role="menu"]')].map((m) => [...m.querySelectorAll('[role^="menuitem"]')].map((i) => i.textContent.trim())),
        dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label')),
        rowsLen: window.__app.rows().length,
        changes: grid.getChanges() ? { r: grid.getChanges().rowCount, c: grid.getChanges().cellCount } : null,
        selection: grid.getSelection(),
        html: document.querySelector('.grid-area').innerHTML.length,
      };
      return [r, window.__log.length, window.__ctx.length, window.__keys.length];
    }, { logSeen, ctxSeen, keySeen });
    [, logSeen, ctxSeen, keySeen] = snap;
    let clip = null;
    try { clip = await page.evaluate(() => navigator.clipboard.readText()); } catch (e) { clip = 'ERR'; }
    snap[0].clipboard = clip;
    steps.push({ name, ...snap[0] });
    await page.screenshot({ path: path.join(outDir, `${String(steps.length - 1).padStart(2, '0')}-${name}.png`) });
  }
  async function cellXY(page, rowKey, colKey) {
    const b = await page.locator(`[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first().boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }

  // メニューを付けない表
  {
    logSeen = ctxSeen = keySeen = 0;
    const { context, page } = await open('?motion=off&menu=off');
    let c = await cellXY(page, 3, 'dept');
    await page.mouse.click(c.x, c.y);
    await capture(page, 'off-click');
    await page.mouse.click(c.x, c.y, { button: 'right' });
    await capture(page, 'off-rclick');
    await page.keyboard.press('Escape');
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Shift+F10');
    await capture(page, 'off-shift-f10');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ContextMenu');
    await capture(page, 'off-contextmenu-key');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+F2');
    await capture(page, 'off-shift-f2');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Control+c');
    await capture(page, 'off-copy');
    await page.keyboard.press('Control+x');
    await capture(page, 'off-cut');
    c = await cellXY(page, 6, 'dept');
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Control+v');
    await capture(page, 'off-paste-after-cut');
    await page.keyboard.press('Control+z');
    await capture(page, 'off-undo');
    await page.keyboard.press('Delete');
    await capture(page, 'off-delete');
    await context.close();
  }
  // 読み取り専用の表(メニューあり)
  {
    logSeen = ctxSeen = keySeen = 0;
    const { context, page } = await open('?motion=off&ro=1');
    const c = await cellXY(page, 4, 'applicant');
    await page.mouse.click(c.x, c.y, { button: 'right' });
    await capture(page, 'ro-rclick');
    await page.keyboard.press('Escape');
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Control+x');
    await capture(page, 'ro-cut');
    await page.keyboard.press('Shift+F2');
    await capture(page, 'ro-shift-f2');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+F10');
    await capture(page, 'ro-shift-f10');
    await page.keyboard.press('Escape');
    await context.close();
  }
  // タッチの長押し(メニューあり)
  {
    logSeen = ctxSeen = keySeen = 0;
    const { context, page } = await open('?motion=off', { hasTouch: true, isMobile: true, viewport: { width: 800, height: 700 } });
    const c = await cellXY(page, 4, 'applicant');
    await page.touchscreen.tap(c.x, c.y);
    await capture(page, 'touch-tap');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
    await sleep(900);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await capture(page, 'touch-longpress');
    await page.mouse.click(5, 5);
    await context.close();
  }
  fs.writeFileSync(path.join(outDir, 'steps.json'), JSON.stringify({ steps, console: consoleMsgs }, null, 1));
  for (const s of steps) console.log(s.name, JSON.stringify({ log: s.log.map((l) => l.type), ctx: s.ctx, keys: s.keys.map((k) => `${k.key}:${k.defaultPrevented}`), active: s.active, menus: s.menus, dialogs: s.dialogs, rows: s.rowsLen, ch: s.changes, clip: s.clipboard }));
  console.log('console', JSON.stringify(consoleMsgs));
  await browser.close();
})();
