const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3681/';

async function open(opts = {}) {
  const browser = await chromium.launch(opts.launch || {});
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (/React DevTools|\[HMR\]|Fast Refresh/.test(t)) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const chatBodies = [];
  page.on('request', (req) => {
    if (req.url().endsWith('/api/chat')) chatBodies.push(req.postDataJSON());
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root .ssg-body-cell');
  await page.waitForTimeout(800);
  return { browser, page, logs, chatBodies };
}

// 頼みごとを送り、返事(文)が来て落ち着くまで待つ
async function ask(page, text, { timeout = 30000 } = {}) {
  const before = await page.locator('[data-role="assistant"]').count();
  const startLog = await page.evaluate(() => (window.__log || []).length);
  await page.getByLabel('在庫について頼む').fill(text);
  await page.keyboard.press('Enter');
  const t0 = Date.now();
  // 送る ボタンが再び押せる & 最後の assistant の最後の部品が text になるまで
  while (Date.now() - t0 < timeout) {
    await page.waitForTimeout(200);
    const done = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button[type="submit"]')][0];
      const msgs = document.querySelectorAll('[data-role="assistant"]');
      const lastMsg = msgs[msgs.length - 1];
      const lastChild = lastMsg?.lastElementChild;
      return !!btn && !btn.disabled && !!lastChild && lastChild.tagName === 'P' && !document.querySelector('[role="dialog"]');
    });
    const n = await page.locator('[data-role="assistant"]').count();
    if (done && n >= before) {
      await page.waitForTimeout(300);
      const done2 = await page.evaluate(() => !document.querySelector('[data-role="assistant"]:last-of-type details summary span')?.textContent?.includes('input-available'));
      if (done2) break;
    }
    if (await page.locator('[role="dialog"]').count()) return { dialog: true, tools: await toolsSince(page, startLog) };
  }
  const reply = await page.evaluate(() => {
    const msgs = document.querySelectorAll('[data-role="assistant"]');
    const lastMsg = msgs[msgs.length - 1];
    const ps = lastMsg ? [...lastMsg.querySelectorAll('p')] : [];
    return ps.length ? ps[ps.length - 1].textContent : null;
  });
  return { reply, tools: await toolsSince(page, startLog) };
}

async function toolsSince(page, start) {
  return page.evaluate((s) => (window.__log || []).slice(s).filter((e) => e.kind === 'tool').map((e) => e.data), start);
}

module.exports = { open, ask, toolsSince };
