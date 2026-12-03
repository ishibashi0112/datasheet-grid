// V2 の手順の共通部分
const { chromium } = require('playwright');
const path = require('path');
const { ROOT, BASE, bodyCell, snapshot, takeLog, changes, dragFill, setupPage, writeJson } = require('./lib.cjs');

async function start(name, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1500, height: 820 },
    deviceScaleFactor: opts.dpr || 1,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const consoleLog = [];
  setupPage(page, consoleLog);
  const out = { name, steps: [] };
  const TAG = process.env.TAG || 'v2';
  const h = {
    browser,
    context,
    page,
    out,
    consoleLog,
    step: async (stepName, fn) => {
      const rec = { name: stepName };
      try {
        rec.result = await fn();
      } catch (e) {
        rec.error = String(e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e);
      }
      rec.log = await takeLog(page).catch(() => null);
      rec.console = consoleLog.splice(0);
      out.steps.push(rec);
      const brief = JSON.stringify(rec.result ?? null);
      console.log(`## ${stepName}${rec.error ? ' ERROR ' + rec.error : ''}\n   ${brief && brief.length > 900 ? brief.slice(0, 900) + '…' : brief}`);
      if (rec.log && rec.log.length) console.log('   log:', JSON.stringify(rec.log).slice(0, 900));
      if (rec.console.length) console.log('   console:', rec.console.join(' || ').slice(0, 900));
    },
    shot: (n, o) => page.screenshot({ path: path.join(ROOT, 'shots', `${TAG}-${n}.png`), ...(o || {}) }),
    key: (k) => page.keyboard.press(k),
    type: (t) => page.keyboard.type(t, { delay: 25 }),
    typeJa: async (t) => {
      await page.keyboard.insertText(t);
    },
    settle: (ms = 250) => page.waitForTimeout(ms),
    cell: (r, c) => bodyCell(page, r, c),
    snapshot: (o) => snapshot(page, o),
    changes: () => changes(page),
    dragFill: (to) => dragFill(page, to),
    rowValue: (id, key) => page.evaluate(([id, key]) => window.__rows.find((r) => r.id === id)?.[key], [id, key]),
    rowsValue: (ids, key) => page.evaluate(([ids, key]) => ids.map((id) => window.__rows.find((r) => r.id === id)?.[key]), [ids, key]),
    clip: () => page.evaluate(() => navigator.clipboard.readText()),
    setClip: (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t),
    editorInfo: () =>
      page.evaluate(() => {
        const ed = document.querySelector('.ssg-cell-editor');
        const inputs = [...document.querySelectorAll('.ssg-cell-editor input, .ssg-cell-editor textarea')].map((i) => ({ type: i.type, value: i.value, role: i.getAttribute('role'), label: i.getAttribute('aria-label'), inputmode: i.getAttribute('inputmode') }));
        const dialogs = [...document.querySelectorAll('[role="dialog"], [role="listbox"]')].map((d) => ({ role: d.getAttribute('role'), label: d.getAttribute('aria-label'), text: d.innerText.replace(/\s+/g, ' ').slice(0, 300) }));
        const alerts = [...document.querySelectorAll('[role="alert"], [role="status"], .ssg-editor-error, [class*="error-bubble"], [class*="invalid-bubble"]')].map((a) => a.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean);
        return { open: !!ed, inputs, dialogs, alerts };
      }),
    finish: async (file) => {
      out.console = consoleLog;
      writeJson(file, out);
      console.log('steps', out.steps.length, 'errors', out.steps.filter((s) => s.error).map((s) => s.name));
      await browser.close();
    },
  };
  return h;
}

module.exports = { start, BASE };
