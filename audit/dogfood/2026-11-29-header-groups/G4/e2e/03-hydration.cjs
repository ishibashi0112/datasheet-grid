const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3604';
const path = process.argv[2] || '/employees/ssr';
const tag = process.argv[3] || 'ssr';
const scheme = process.argv[4] || 'light';

const measure = () => {
  const q = (s) => [...document.querySelectorAll(s)].map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; });
  const firstBody = document.querySelector('.ssg-body-cell');
  return {
    root: q('.ssg-root'),
    groupBlocks: q('.ssg-col-group-block'),
    headerRows: q('.ssg-header-row'),
    groupCells: document.querySelectorAll('.ssg-col-group-cell').length,
    firstBody: firstBody ? (() => { const r = firstBody.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })() : null,
    bodyCellCount: document.querySelectorAll('.ssg-body-cell').length,
    rootBg: document.querySelector('.ssg-root') ? getComputedStyle(document.querySelector('.ssg-root')).backgroundColor : null,
    headerBg: document.querySelector('.ssg-header-cell') ? getComputedStyle(document.querySelector('.ssg-header-cell')).backgroundColor : null,
  };
};

(async () => {
  const browser = await chromium.launch();
  // 1) JS なし = サーバーの HTML だけ
  const c1 = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, javaScriptEnabled: false, colorScheme: scheme });
  const p1 = await c1.newPage();
  await p1.goto(BASE + path);
  await p1.waitForTimeout(500);
  const ssr = await p1.evaluate(measure).catch((e) => String(e));
  await p1.screenshot({ path: `shots/03-${tag}-nojs-${scheme}.png` });
  // JS disabled: evaluate still works in playwright
  console.log('SSR(no JS):', JSON.stringify(ssr));
  await c1.close();

  // 2) JS あり: 読み込み直後から何回か測る
  const c2 = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
  const p2 = await c2.newPage();
  const logs = [];
  p2.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  p2.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  // 最初の描画から段の位置を rAF ごとに記録する
  await p2.addInitScript(() => {
    window.__frames = [];
    const tick = () => {
      const rows = [...document.querySelectorAll('.ssg-header-row')].map((el) => Math.round(el.getBoundingClientRect().y));
      const blocks = [...document.querySelectorAll('.ssg-col-group-block')].map((el) => Math.round(el.getBoundingClientRect().height));
      const body = document.querySelector('.ssg-body-cell');
      const sc = document.querySelector('.ssg-scroll-container');
      window.__frames.push({ t: Math.round(performance.now()), rows: rows.join(','), blocks: blocks.join(','), body: body ? Math.round(body.getBoundingClientRect().y) : null, groups: document.querySelectorAll('.ssg-col-group-cell').length, scY: sc ? Math.round(sc.getBoundingClientRect().y) : null });
      if (window.__frames.length < 400) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p2.goto(BASE + path);
  await p2.waitForSelector('.ssg-col-group-cell', { timeout: 30000 });
  await p2.waitForTimeout(2500);
  const after = await p2.evaluate(measure);
  console.log('hydrated:', JSON.stringify(after));
  const frames = await p2.evaluate(() => window.__frames);
  // 変化した所だけ出す
  let prev = '';
  for (const f of frames) {
    const k = `${f.rows}|${f.blocks}|${f.body}|${f.groups}|${f.scY}`;
    if (k !== prev) console.log('frame', f.t, k);
    prev = k;
  }
  await p2.screenshot({ path: `shots/03-${tag}-hydrated-${scheme}.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
