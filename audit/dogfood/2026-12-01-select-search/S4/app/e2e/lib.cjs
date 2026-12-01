const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://127.0.0.1:5614';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.hasTouch,
    isMobile: !!opts.isMobile,
    reducedMotion: opts.reducedMotion,
    forcedColors: opts.forcedColors,
    locale: 'ja-JP',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || '/'));
  await page.waitForSelector('[role="grid"]');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

async function shot(page, name, clip) {
  const file = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: file, clip });
  return file;
}

// 表示中の行キー + 列キーのセルの中心をクリックする
async function cellBox(page, rowKey, colKey, gridSel = 'main') {
  const loc = page.locator(`${gridSel} [data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  return loc.boundingBox();
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  const box = await cellBox(page, rowKey, colKey, opts.gridSel);
  if (!box) throw new Error(`cell not found ${rowKey} ${colKey}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (opts.dbl) await page.mouse.dblclick(x, y);
  else await page.mouse.click(x, y);
  return box;
}

async function cellText(page, rowKey, colKey, gridSel = 'main') {
  return page.locator(`${gridSel} [data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first().innerText();
}

module.exports = { open, shot, clickCell, cellBox, cellText, SHOTS, BASE };
// 行の設備の種類で当たる部品の打ち始め(カナ)
function partQueryFor(eqLabel) {
  if (/給水ポンプ|空調機|送風機|冷却塔/.test(eqLabel)) return ['べ', 'ベ'];
  if (/非常用発電機|受変電設備|昇降機/.test(eqLabel)) return ['ひゅ', 'ヒュ'];
  return ['ぱ', 'パ'];
}
async function imeType(page, cdp, kana, text) {
  await cdp.send('Input.imeSetComposition', { text: kana, selectionStart: kana.length, selectionEnd: kana.length });
  await page.waitForTimeout(50);
  await cdp.send('Input.insertText', { text });
}
module.exports.partQueryFor = partQueryFor;
module.exports.imeType = imeType;
// 一覧の中で見えている候補の中から n 番目(0 始まり)の中心座標と名前
async function visibleOption(page, n = 2) {
  return page.evaluate((n) => {
    const sc = document.querySelector('.ssg-select-editor-scroller');
    if (!sc) return null;
    const s = sc.getBoundingClientRect();
    const vis = [...document.querySelectorAll('[role=option]')].filter((o) => { const r = o.getBoundingClientRect(); return r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5; });
    const o = vis[n]; if (!o) return null;
    const r = o.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: o.querySelector('.ssg-select-editor-option-label')?.textContent ?? o.textContent, id: o.id, visibleCount: vis.length };
  }, n);
}
module.exports.visibleOption = visibleOption;
